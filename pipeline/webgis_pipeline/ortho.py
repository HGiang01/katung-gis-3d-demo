import sqlite3
from dataclasses import dataclass
from pathlib import Path

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.run import run
from webgis_pipeline.stage import atomic_output

ZOOM_21_PIXEL_M = "0.07464553543474244"
OVERVIEW_LEVELS = [str(2**step) for step in range(1, 10)]  # zoom 20 down to 12
GEOTIFF_OPTIONS = [
    "-co", "TILED=YES", "-co", "COMPRESS=ZSTD", "-co", "PREDICTOR=2",
    "-co", "BIGTIFF=YES", "-co", "NUM_THREADS=ALL_CPUS",
]


@dataclass(frozen=True)
class OrthoInfo:
    min_zoom: int
    max_zoom: int
    bounds: tuple[float, float, float, float]  # west, south, east, north in EPSG:4326


def build_ortho(cfg: PipelineConfig, work: Path, out: Path) -> OrthoInfo:
    """Write out/ortho.mbtiles with WebP tiles for zoom 12 to 21."""
    mbtiles = out / "ortho.mbtiles"
    transparent = work / "ortho-transparent.tif"

    if not mbtiles.exists():
        if not transparent.exists():
            with atomic_output(transparent) as temporary:
                _write_transparent_image(cfg, temporary)

        with atomic_output(mbtiles) as temporary:
            _write_mbtiles(cfg, transparent, temporary)

        # many gigabytes, and quick to make again
        transparent.unlink()

    return read_ortho_info(mbtiles)


def _write_transparent_image(cfg: PipelineConfig, output: Path) -> None:
    georeferenced = output.with_name("tmp-ortho-georeferenced.vrt")

    try:
        run(["gdal_translate", "-q", "-of", "VRT", "-a_srs", f"EPSG:{cfg.srid}", str(cfg.ortho), str(georeferenced)])
        # works inwards from the edges, so white roofs inside the photo stay
        # not compressed: nearblack writes line by line and would compress every block again and again
        run([
            "nearblack", "-q", "-white", "-near", "10", "-setalpha",
            "-of", "GTiff", "-co", "BIGTIFF=YES", "-o", str(output), str(georeferenced),
        ])
    finally:
        georeferenced.unlink(missing_ok=True)


def _write_mbtiles(cfg: PipelineConfig, transparent: Path, output: Path) -> None:
    cropped = output.with_name("tmp-ortho-cropped.vrt")
    projected = output.with_name("tmp-ortho-projected.tif")
    crop_options = []

    if cfg.ortho_crop is not None:
        xmin, ymin, xmax, ymax = cfg.ortho_crop
        crop_options = ["-projwin", str(xmin), str(ymax), str(xmax), str(ymin)]

    try:
        run(["gdal_translate", "-q", "-of", "VRT", *crop_options, str(transparent), str(cropped)])
        run([
            "gdalwarp", "-q", "-overwrite", "-t_srs", "EPSG:3857",
            "-tr", ZOOM_21_PIXEL_M, ZOOM_21_PIXEL_M, "-tap", "-r", "bilinear",
            "-multi", "-wo", "NUM_THREADS=ALL_CPUS", "-wm", "1024", *GEOTIFF_OPTIONS,
            str(cropped), str(projected),
        ])
        run([
            "gdal_translate", "-q", "-of", "MBTiles", "-co", "TILE_FORMAT=WEBP", "-co", "QUALITY=80",
            str(projected), str(output),
        ])
        run(["gdaladdo", "-q", "-r", "average", str(output), *OVERVIEW_LEVELS])
    finally:
        cropped.unlink(missing_ok=True)
        projected.unlink(missing_ok=True)


def read_ortho_info(mbtiles: Path) -> OrthoInfo:
    connection = sqlite3.connect(mbtiles)
    min_zoom, max_zoom = connection.execute("SELECT min(zoom_level), max(zoom_level) FROM tiles").fetchone()
    (bounds,) = connection.execute("SELECT value FROM metadata WHERE name = 'bounds'").fetchone()
    connection.close()

    return OrthoInfo(min_zoom, max_zoom, tuple(map(float, bounds.split(","))))
