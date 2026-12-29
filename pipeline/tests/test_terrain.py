import dataclasses

import numpy as np
import pytest
from conftest import write_las
from osgeo import gdal
from pyproj import Transformer

from webgis_pipeline.sources import inventory
from webgis_pipeline.terrain import build_dem

gdal.UseExceptions()

LEFT, BOTTOM = 530_000, 1_551_000


def ground(x_range, y_range=(0, 120), house=None, slope=0.0) -> np.ndarray:
    """Return a point every 0.5 m at 500 m height, with a 6 m high house at (xmin, ymin, xmax, ymax)."""
    x, y = np.meshgrid(np.arange(*x_range, 0.5), np.arange(*y_range, 0.5))
    z = 500 + slope * x
    if house is not None:
        inside = (x >= house[0]) & (y >= house[1]) & (x < house[2]) & (y < house[3])
        z = np.where(inside, z + 6, z)
    return np.c_[LEFT + x.ravel(), BOTTOM + y.ravel(), z.ravel()]


def build(make_config, tmp_path, crop, *point_sets):
    files = [write_las(tmp_path / f"part{i}.las", 9217, xyz) for i, xyz in enumerate(point_sets)]
    xmin, ymin, xmax, ymax = crop
    cfg = dataclasses.replace(
        make_config(*files), ortho_crop=(LEFT + xmin, BOTTOM + ymin, LEFT + xmax, BOTTOM + ymax)
    )
    return build_dem(cfg, inventory(cfg), tmp_path / "work")


def height_at(dem, x, y) -> float:
    dataset = gdal.Open(str(dem))
    left, width, _, top, _, height = dataset.GetGeoTransform()
    longitude, latitude = Transformer.from_crs(9217, 4326, always_xy=True).transform(LEFT + x, BOTTOM + y)
    column, row = int((longitude - left) / width), int((latitude - top) / height)
    return float(dataset.ReadAsArray(column, row, 1, 1)[0, 0])


def test_ground_filter_removes_house(make_config, tmp_path):
    dem = build(make_config, tmp_path, (0, 0, 120, 120), ground((0, 120), house=(55, 55, 65, 65)))

    assert height_at(dem, 60, 60) == pytest.approx(500, abs=0.5)


def test_no_seam_between_neighbours(make_config, tmp_path):
    # the house stands on the border, so each file alone sees only half of it
    house = (95, 55, 105, 65)
    dem = build(
        make_config, tmp_path, (0, 0, 200, 120),
        ground((0, 100), house=house, slope=0.05), ground((100, 200), house=house, slope=0.05),
    )

    for y in (20, 60, 100):
        # compare without the 0.05 m rise per metre of the ground itself
        west, east = height_at(dem, 99, y) - 0.05 * 99, height_at(dem, 101, y) - 0.05 * 101
        assert west == pytest.approx(east, abs=0.2)
        assert height_at(dem, 100, y) == pytest.approx(505, abs=0.5)


def test_dem_has_no_nodata(make_config, tmp_path):
    # 600 m without points between the parts, and an orthophoto 40 m wider than the points
    dem = build(make_config, tmp_path, (-40, -40, 840, 160), ground((0, 100)), ground((700, 800)))
    dataset = gdal.Open(str(dem))
    heights = dataset.ReadAsArray()

    assert dataset.GetRasterBand(1).GetNoDataValue() is None
    assert np.isfinite(heights).all()
    assert heights.min() == pytest.approx(500, abs=0.5)
    assert heights.max() == pytest.approx(500, abs=0.5)
    assert height_at(dem, -39, -39) == pytest.approx(500, abs=0.5)
    assert height_at(dem, 839, 159) == pytest.approx(500, abs=0.5)
