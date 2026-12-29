import json
import multiprocessing
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pdal

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.run import run
from webgis_pipeline.sources import LasSource, inspect_las
from webgis_pipeline.stage import atomic_output

# One file of 36 million points needs about 4 GB of memory.
# shortcut: fixed for Docker with 16 GB, make it a config value when machines differ
PARALLEL_FILES = 3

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


def build_pointcloud(cfg: PipelineConfig, sources: list[LasSource], work: Path, out: Path) -> int:
    """Write out/pointcloud/tileset.json and return the number of points left after thinning."""
    tileset_dir = out / "pointcloud"
    thinned_files = [work / "thin" / f"{source.path.stem}.laz" for source in sources]

    with ProcessPoolExecutor(PARALLEL_FILES, multiprocessing.get_context("spawn")) as executor:
        thinning_jobs = [
            executor.submit(_thin_file, source.path, thinned, cfg.point_spacing_m)
            for source, thinned in zip(sources, thinned_files)
            if not thinned.exists()
        ]
        for job in thinning_jobs:
            job.result()

    if not tileset_dir.exists():
        with atomic_output(tileset_dir) as temporary:
            run([
                *PY3DTILES, "convert", *map(str, thinned_files),
                "--srs_in", str(cfg.srid), "--srs_out", "4978", "--out", str(temporary),
            ])

    return sum(inspect_las(thinned).point_count for thinned in thinned_files)


def _thin_file(src: Path, thinned: Path, spacing: float) -> None:
    with atomic_output(thinned) as temporary:
        pdal.Pipeline(json.dumps(thin_pipeline(src, temporary, spacing))).execute()

    print(f"thinned {src.name}", flush=True)
