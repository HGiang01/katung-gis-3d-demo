import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml
from pyproj import Transformer

from webgis_pipeline.config import PipelineConfig
from webgis_pipeline.ortho import read_ortho_info
from webgis_pipeline.points import thin_sources
from webgis_pipeline.sources import LasSource, inspect_las
from webgis_pipeline.stage import atomic_output
from webgis_pipeline.terrain import project_box


def write_manifest(cfg: PipelineConfig, sources: list[LasSource], work: Path, out: Path) -> Path:
    """Describe the finished layers in out/manifest.json, which the backend imports."""
    for layer_file in ("ortho.mbtiles", "pointcloud/tileset.json", "terrain/layer.json"):
        if not (out / layer_file).exists():
            raise FileNotFoundError(f"build this layer first: {out / layer_file}")

    ortho_info = read_ortho_info(out / "ortho.mbtiles")
    # heights come from the thinned files, because these have no noise points
    thinned = [inspect_las(path) for path in thin_sources(cfg, sources, work)]
    to_wgs84 = Transformer.from_crs(cfg.srid, 4326, always_xy=True)
    las_sources = _describe_files([(source.path, source.point_count) for source in sources])

    static_url = f"/tiles/static/{cfg.slug}/{cfg.version}"
    manifest = {
        "slug": cfg.slug,
        "name": cfg.name,
        "version": cfg.version,
        "bounds": to_wgs84.transform_bounds(*project_box(cfg, sources)),
        "layers": [
            {
                "kind": "terrain",
                "name": "Địa hình",
                "url": f"{static_url}/terrain",
                "sourceSrid": cfg.srid,
                "options": {},
                "sources": las_sources,
            },
            {
                "kind": "orthophoto",
                "name": "Ảnh trực giao",
                "url": f"/tiles/ortho/{cfg.slug}-{cfg.version}/{{z}}/{{x}}/{{y}}",
                "sourceSrid": cfg.srid,
                "options": {"minZoom": ortho_info.min_zoom, "maxZoom": ortho_info.max_zoom},
                "sources": _describe_files([(cfg.ortho, None)]),
            },
            {
                "kind": "pointcloud",
                "name": "Point cloud",
                "url": f"{static_url}/pointcloud/tileset.json",
                "sourceSrid": cfg.srid,
                "options": {
                    "minHeight": min(source.bounds[2] for source in thinned),
                    "maxHeight": max(source.bounds[5] for source in thinned),
                    "pointCount": sum(source.point_count for source in thinned),
                },
                "sources": las_sources,
            },
        ],
    }

    manifest_path = out / "manifest.json"
    with atomic_output(manifest_path) as temporary:
        temporary.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest_path


def write_martin_config(data_dir: Path) -> Path:
    """List the orthophoto of every project version, so that Martin can serve old versions too."""
    # shared by all versions; Martin reads it only at startup
    config_path = data_dir / "martin" / "config.yaml"
    mbtiles_files = sorted((data_dir / "web").glob("*/*/ortho.mbtiles"))
    config = {
        "listen_addresses": "0.0.0.0:3000",
        "mbtiles": {
            "sources": {f"{path.parent.parent.name}-{path.parent.name}": str(path) for path in mbtiles_files}
        },
    }

    with atomic_output(config_path) as temporary:
        temporary.write_text(yaml.safe_dump(config), encoding="utf-8")
    return config_path


def _describe_files(files: list[tuple[Path, int | None]]) -> list[dict]:
    with ThreadPoolExecutor(4) as executor:
        checksums = list(executor.map(_sha256, [path for path, _ in files]))

    return [
        {"path": str(path), "sizeBytes": path.stat().st_size, "sha256": checksum, "pointCount": point_count}
        for (path, point_count), checksum in zip(files, checksums)
    ]


def _sha256(path: Path) -> str:
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()
