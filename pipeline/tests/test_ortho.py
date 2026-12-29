import sqlite3
from pathlib import Path

import numpy as np
import pytest
from osgeo import gdal, osr
from pyproj import Transformer

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.ortho import build_ortho

gdal.UseExceptions()

FULL_IMAGE = Path("/source/ortho/KATUNG 1-5000.jpg")
LEFT, TOP = 530_000, 1_551_200  # 2000 x 2000 pixels of 0.1 m
MARKER = (530_120.5, 1_551_140.0)  # centre of a red 1 m square


@pytest.fixture(scope="module")
def ortho_image(tmp_path_factory) -> Path:
    pixels = np.full((3, 2000, 2000), 255, np.uint8)
    pixels[:, 300:1700, 300:1700] = 120
    pixels[:, 595:605, 1200:1210] = np.array([255, 0, 0])[:, None, None]
    # a white roof inside the photo must stay visible
    pixels[:, 1000:1100, 1000:1100] = 255

    memory = gdal.GetDriverByName("MEM").Create("", 2000, 2000, 3)
    memory.SetGeoTransform([LEFT, 0.1, 0, TOP, 0, -0.1])
    memory.WriteArray(pixels)
    path = tmp_path_factory.mktemp("source") / "KATUNG 1-5000.jpg"
    gdal.GetDriverByName("JPEG").CreateCopy(str(path), memory, options=["WORLDFILE=YES", "QUALITY=95"])
    return path


@pytest.fixture(scope="module")
def ortho_out(ortho_image, tmp_path_factory):
    return _build(ortho_image, tmp_path_factory.mktemp("ortho"), crop=None)


def _build(image, folder, crop):
    cfg = PipelineConfig(
        slug="test", name="Test", version="v1", srid=9217, ortho=image, las=[],
        point_spacing_m=0.25, ground_spacing_m=0.5, dem_resolution_m=1.0, ortho_crop=crop,
    )
    info = build_ortho(cfg, folder / "work", folder / "web")
    return info, folder / "web" / "ortho.mbtiles"


def pixel_at(mbtiles: Path, x: float, y: float) -> np.ndarray:
    """Return RGBA at a position in EPSG:9217."""
    web_x, web_y = Transformer.from_crs(9217, 3857, always_xy=True).transform(x, y)
    dataset = gdal.Open(str(mbtiles))
    left, width, _, top, _, height = dataset.GetGeoTransform()
    return dataset.ReadAsArray(int((web_x - left) / width), int((web_y - top) / height), 1, 1).ravel()


def test_zoom_range(ortho_out):
    info, mbtiles = ortho_out
    levels = sqlite3.connect(mbtiles).execute("SELECT DISTINCT zoom_level FROM tiles ORDER BY 1").fetchall()

    # GDAL skips zoom levels where this 200 m image would fill less than about half a tile
    assert (info.min_zoom, info.max_zoom) == (17, 21)
    assert [level for (level,) in levels] == list(range(17, 22))


def test_white_border_is_transparent(ortho_out):
    _, mbtiles = ortho_out

    assert pixel_at(mbtiles, LEFT + 10, TOP - 100)[3] == 0
    assert pixel_at(mbtiles, LEFT + 50, TOP - 50)[3] == 255


def test_white_roof_stays_visible(ortho_out):
    _, mbtiles = ortho_out
    roof = pixel_at(mbtiles, LEFT + 105, TOP - 105)

    assert roof[3] == 255
    assert roof[:3].min() > 240


def test_position_matches_point_cloud_projection(ortho_out):
    # pyproj also projects the point cloud, so both layers line up
    _, mbtiles = ortho_out

    assert pixel_at(mbtiles, *MARKER)[0] > 200 and pixel_at(mbtiles, *MARKER)[1] < 80
    for dx, dy in ((-0.8, 0), (0.8, 0), (0, -0.8), (0, 0.8)):
        assert pixel_at(mbtiles, MARKER[0] + dx, MARKER[1] + dy)[1] > 80


def test_bounds_are_longitude_and_latitude(ortho_out):
    info, _ = ortho_out
    west, south = Transformer.from_crs(9217, 4326, always_xy=True).transform(LEFT, TOP - 200)

    # the edges may move by one z21 tile
    assert info.bounds[:2] == pytest.approx((west, south), abs=2e-4)
    assert info.bounds[0] < info.bounds[2] and info.bounds[1] < info.bounds[3]


def test_crop_keeps_only_the_requested_area(ortho_image, tmp_path):
    crop = (LEFT + 90, TOP - 120, LEFT + 125, TOP - 55)
    _, mbtiles = _build(ortho_image, tmp_path, crop)

    # the white roof touches no image edge before cropping, so it must survive
    assert pixel_at(mbtiles, LEFT + 105, TOP - 105)[3] == 255
    # 35 m wide
    assert gdal.Open(str(mbtiles)).RasterXSize * 0.0724 == pytest.approx(35, abs=0.5)


@pytest.mark.skipif(not FULL_IMAGE.exists(), reason="needs the source data")
def test_full_image_corners_match_kml():
    left, width, _, top, _, height = gdal.Open(str(FULL_IMAGE)).GetGeoTransform()
    source, target = osr.SpatialReference(), osr.SpatialReference()
    source.ImportFromEPSG(9217)
    target.ImportFromEPSG(4326)
    for srs in (source, target):
        srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    to_wgs84 = osr.CoordinateTransformation(source, target)

    northwest = to_wgs84.TransformPoint(left, top)[:2]
    southeast = to_wgs84.TransformPoint(left + 64387 * width, top + 61981 * height)[:2]

    # 0.1 m is about 9e-7 degrees
    assert northwest == pytest.approx((108.4970383112, 14.0669429415), abs=9e-7)
    assert southeast == pytest.approx((108.5565852312, 14.0108491337), abs=9e-7)
