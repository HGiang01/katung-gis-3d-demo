from dataclasses import dataclass
from pathlib import Path

import laspy

from webgis_pipeline.config import PipelineConfig


@dataclass(frozen=True)
class LasSource:
    path: Path
    size_bytes: int
    point_count: int
    bounds: tuple[float, float, float, float, float, float]  # minx, miny, minz, maxx, maxy, maxz


def inspect_las(path: Path) -> LasSource:
    return _to_source(path, _read_header(path))


def inventory(cfg: PipelineConfig) -> list[LasSource]:
    sources = []

    for path in cfg.las:
        header = _read_header(path)
        crs = header.parse_crs()
        srid = crs.to_epsg() if crs is not None else None

        if srid != cfg.srid:
            raise ValueError(f"{path}: expected EPSG:{cfg.srid}, found {srid}")
        sources.append(_to_source(path, header))

    return sources


def _read_header(path: Path) -> laspy.LasHeader:
    with laspy.open(path) as reader:
        return reader.header


def _to_source(path: Path, header: laspy.LasHeader) -> LasSource:
    return LasSource(
        path=path,
        size_bytes=path.stat().st_size,
        point_count=header.point_count,
        bounds=tuple(map(float, (*header.mins, *header.maxs))),
    )
