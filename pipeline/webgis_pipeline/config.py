import glob
import re
from dataclasses import dataclass
from pathlib import Path

import yaml


@dataclass(frozen=True)
class PipelineConfig:
    slug: str
    name: str
    version: str
    srid: int
    ortho: Path
    las: list[Path]
    point_spacing_m: float
    ground_spacing_m: float
    dem_resolution_m: float
    ortho_crop: tuple[float, float, float, float] | None  # xmin, ymin, xmax, ymax in srid


def load_config(path: Path) -> PipelineConfig:
    values = yaml.safe_load(path.read_text(encoding="utf-8"))
    crop = values["ortho_crop"]

    # slug and version become folder names and URL parts
    for key in ("slug", "version"):
        if not re.fullmatch(r"[a-z0-9-]+", str(values[key])):
            raise ValueError(f"{key} may only use a-z, 0-9 and '-': {values[key]!r}")

    if crop is not None and not (crop[0] < crop[2] and crop[1] < crop[3]):
        raise ValueError(f"ortho_crop must be [xmin, ymin, xmax, ymax]: {crop}")

    return PipelineConfig(
        **values
        | {
            "version": str(values["version"]),
            "ortho": Path(values["ortho"]),
            "las": _find_las_files(values["las"]),
            "ortho_crop": tuple(map(float, crop)) if crop is not None else None,
        }
    )


def _find_las_files(patterns: list[str]) -> list[Path]:
    las_files = set()

    for pattern in patterns:
        matches = glob.glob(pattern)
        if not matches:
            raise ValueError(f"no LAS file matches {pattern}")
        las_files.update(map(Path, matches))

    return sorted(las_files)
