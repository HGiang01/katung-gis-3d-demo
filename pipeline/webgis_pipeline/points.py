import json
import math
from pathlib import Path

import pdal

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.run import run
from webgis_pipeline.sources import LasSource, inspect_las
from webgis_pipeline.stage import atomic_output, run_parallel

# py3dtiles starts its workers with fork, which hangs forever in the LAZ reader on larger files
PY3DTILES = [
    "python", "-c",
    "import multiprocessing, sys; from py3dtiles.command_line import main; "
    "multiprocessing.set_start_method('spawn'); sys.exit(main())",
]


def thin_pipeline(src: Path, out: Path, spacing: float) -> list[dict]:
    return [
        {"type": "readers.las", "filename": str(src)},
        # thin first, so that the noise filter needs less memory
        {"type": "filters.sample", "radius": spacing},
        # marks noise as class 7
        {"type": "filters.outlier", "method": "statistical", "mean_k": 8, "multiplier": 3},
        {"type": "filters.expression", "expression": "Classification != 7"},
        {
            "type": "writers.las",
            "filename": str(out),
            "minor_version": 4,
            "dataformat_id": 7,
            "scale_x": 0.001,
            "scale_y": 0.001,
            "scale_z": 0.001,
            "offset_x": "auto",
            "offset_y": "auto",
            "offset_z": "auto",
        },
    ]


def thin_sources(cfg: PipelineConfig, sources: list[LasSource], work: Path) -> list[Path]:
    """Return one thinned, noise-free LAZ file per source, in the same order."""
    thinned_files = [work / "thin" / f"{source.path.stem}.laz" for source in sources]

    run_parallel(_thin_file, [
        (source.path, thinned, cfg.point_spacing_m)
        for source, thinned in zip(sources, thinned_files)
        if not thinned.exists()
    ])
    return thinned_files


def build_pointcloud(cfg: PipelineConfig, sources: list[LasSource], work: Path, out: Path) -> int:
    """Write out/pointcloud/tileset.json and return the number of points left after thinning."""
    tileset_dir = out / "pointcloud"
    thinned_files = thin_sources(cfg, sources, work)

    if not tileset_dir.exists():
        with atomic_output(tileset_dir) as temporary:
            run([
                *PY3DTILES, "convert", *map(str, thinned_files),
                "--srs_in", str(cfg.srid), "--srs_out", "4978", "--out", str(temporary),
            ])
            _correct_geometric_errors(temporary / "tileset.json")

    return sum(inspect_las(thinned).point_count for thinned in thinned_files)


def _thin_file(src: Path, thinned: Path, spacing: float) -> None:
    with atomic_output(thinned) as temporary:
        pdal.Pipeline(json.dumps(thin_pipeline(src, temporary, spacing))).execute()

    print(f"thinned {src.name}", flush=True)


def _correct_geometric_errors(tileset_path: Path, parent_scale: float = 1) -> None:
    """Undo the tile scale in the errors, because viewers apply that scale themselves.

    py3dtiles stores points 100 times smaller and scales them back with a transform, but it
    writes the errors in metres. Uncorrected, viewers always load the finest level.
    """
    tileset = json.loads(tileset_path.read_text(encoding="utf-8"))

    def correct_tile(tile: dict, scale: float) -> None:
        # length of the transform's first column, 1 if the tile has no transform
        scale *= math.hypot(*tile.get("transform", [1, 0, 0])[:3])
        tile["geometricError"] /= scale

        content_uri = tile.get("content", {}).get("uri", "")
        if content_uri.endswith(".json"):
            _correct_geometric_errors(tileset_path.parent / content_uri, scale)
        for child in tile.get("children", []):
            correct_tile(child, scale)

    correct_tile(tileset["root"], parent_scale)
    tileset["geometricError"] = tileset["root"]["geometricError"]
    tileset_path.write_text(json.dumps(tileset), encoding="utf-8")
