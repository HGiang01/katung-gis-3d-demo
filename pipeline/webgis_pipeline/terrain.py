import json
import math
from pathlib import Path

import numpy as np
import pdal
from osgeo import gdal

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.points import thin_sources
from webgis_pipeline.sources import LasSource
from webgis_pipeline.stage import atomic_output, run_parallel

gdal.UseExceptions()

Box = tuple[float, float, float, float]  # xmin, ymin, xmax, ymax

NODATA = -9999
NEIGHBOUR_MARGIN_M = 30
PROJECT_MARGIN_M = 200
COARSE_CELL_M = 10


def build_dem(cfg: PipelineConfig, sources: list[LasSource], work: Path) -> Path:
    """Return a ground height model in EPSG:4326 that covers the whole project without gaps."""
    dem = work / "dem.tif"

    if not dem.exists():
        tiles = _build_ground_tiles(cfg, sources, work)
        with atomic_output(dem) as temporary:
            _merge_ground_tiles(cfg, sources, tiles, temporary)

    return dem


def _build_ground_tiles(cfg: PipelineConfig, sources: list[LasSource], work: Path) -> list[Path]:
    thinned_files = thin_sources(cfg, sources, work)
    ground_inputs = [work / "ground-input" / thinned.name for thinned in thinned_files]
    ground_tiles = [work / "ground" / f"{thinned.stem}.tif" for thinned in thinned_files]
    boxes = [_box_of(source) for source in sources]

    run_parallel(_sample_file, [
        (thinned, sampled, cfg.ground_spacing_m)
        for thinned, sampled in zip(thinned_files, ground_inputs)
        if not sampled.exists()
    ])

    ground_jobs = []
    for box, sampled, ground_tile in zip(boxes, ground_inputs, ground_tiles):
        wide_box = _grow(box, NEIGHBOUR_MARGIN_M)
        # the file itself comes along, because its own box overlaps
        nearby_files = [path for other, path in zip(boxes, ground_inputs) if _overlaps(wide_box, other)]
        if not ground_tile.exists():
            ground_jobs.append((nearby_files, wide_box, box, cfg.dem_resolution_m, ground_tile))
    run_parallel(_write_ground_tile, ground_jobs)

    return ground_tiles


def _sample_file(thinned: Path, sampled: Path, spacing: float) -> None:
    with atomic_output(sampled) as temporary:
        pdal.Pipeline(json.dumps([
            {"type": "readers.las", "filename": str(thinned)},
            {"type": "filters.sample", "radius": spacing},
            {"type": "writers.las", "filename": str(temporary), "forward": "all"},
        ])).execute()


def _write_ground_tile(las_files: list[Path], wide_box: Box, box: Box, cell_m: float, output: Path) -> None:
    xmin, ymin, xmax, ymax = wide_box
    left, bottom, right, top = _snap(box, cell_m)

    with atomic_output(output) as temporary:
        pdal.Pipeline(json.dumps([
            *({"type": "readers.las", "filename": str(path)} for path in las_files),
            {"type": "filters.merge"},
            {"type": "filters.crop", "bounds": f"([{xmin},{xmax}],[{ymin},{ymax}])"},
            {"type": "filters.smrf"},
            {"type": "filters.expression", "expression": "Classification == 2"},
            {
                "type": "writers.gdal",
                "filename": str(temporary),
                "output_type": "idw",
                "data_type": "float32",
                "nodata": NODATA,
                "resolution": cell_m,
                # the 30 m margin is left out here
                "origin_x": left,
                "origin_y": bottom,
                "width": round((right - left) / cell_m),
                "height": round((top - bottom) / cell_m),
                "allow_empty": True,
            },
        ])).execute()


def _merge_ground_tiles(cfg: PipelineConfig, sources: list[LasSource], tiles: list[Path], output: Path) -> None:
    project_box = _project_box(cfg, sources)
    wide_box = _snap(_grow(project_box, PROJECT_MARGIN_M), COARSE_CELL_M)
    cell_m = cfg.dem_resolution_m

    mosaic = gdal.BuildVRT(
        "", [str(tile) for tile in tiles],
        outputBounds=wide_box, resolution="user", xRes=cell_m, yRes=cell_m, srcNodata=NODATA, VRTNodata=NODATA,
    )
    heights = gdal.Translate("", mosaic, format="MEM")
    band = heights.GetRasterBand(1)

    # a 10 m copy fills the wide gaps quickly, small gaps get detail from their edges
    coarse = gdal.Warp("", heights, format="MEM", xRes=COARSE_CELL_M, yRes=COARSE_CELL_M, resampleAlg="average")
    coarse_size = math.hypot(coarse.RasterXSize, coarse.RasterYSize)
    gdal.FillNodata(coarse.GetRasterBand(1), None, coarse_size, 0)
    background = gdal.Warp(
        "", coarse, format="MEM", outputBounds=wide_box, xRes=cell_m, yRes=cell_m, resampleAlg="bilinear",
    ).ReadAsArray()

    gdal.FillNodata(band, None, 2 * COARSE_CELL_M, 0)
    filled = band.ReadAsArray()
    band.WriteArray(np.where(filled == NODATA, background, filled))
    band.DeleteNoDataValue()

    gdal.Warp(
        str(output), heights, format="GTiff", srcSRS=f"EPSG:{cfg.srid}", dstSRS="EPSG:4326", resampleAlg="bilinear",
        outputBounds=project_box, outputBoundsSRS=f"EPSG:{cfg.srid}",
        # the terrain image reads this file with GDAL 2.4
        creationOptions=["GEOTIFF_VERSION=1.0", "COMPRESS=DEFLATE", "TILED=YES"],
    )


def _project_box(cfg: PipelineConfig, sources: list[LasSource]) -> Box:
    boxes = [_box_of(source) for source in sources]

    if cfg.ortho_crop is not None:
        boxes.append(cfg.ortho_crop)
    else:
        image = gdal.Open(str(cfg.ortho))
        left, width, _, top, _, height = image.GetGeoTransform()
        boxes.append((left, top + image.RasterYSize * height, left + image.RasterXSize * width, top))

    xmin, ymin, xmax, ymax = zip(*boxes)
    return min(xmin), min(ymin), max(xmax), max(ymax)


def _box_of(source: LasSource) -> Box:
    return source.bounds[0], source.bounds[1], source.bounds[3], source.bounds[4]


def _grow(box: Box, margin: float) -> Box:
    return box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin


def _overlaps(a: Box, b: Box) -> bool:
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


def _snap(box: Box, cell_m: float) -> Box:
    """Grow the box to whole cells, so that all grids line up."""
    return (
        math.floor(box[0] / cell_m) * cell_m,
        math.floor(box[1] / cell_m) * cell_m,
        math.ceil(box[2] / cell_m) * cell_m,
        math.ceil(box[3] / cell_m) * cell_m,
    )
