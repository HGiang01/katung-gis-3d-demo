import argparse
from pathlib import Path

from webgis_pipeline.config import load_config
from webgis_pipeline.manifest import write_manifest, write_martin_config
from webgis_pipeline.ortho import build_ortho
from webgis_pipeline.points import build_pointcloud
from webgis_pipeline.sources import inventory
from webgis_pipeline.terrain import build_dem

DATA_DIR = Path("/data")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="webgis_pipeline")
    parser.add_argument("command", choices=["inventory", "pointcloud", "ortho", "dem", "manifest"])
    parser.add_argument("--config", type=Path, required=True)
    args = parser.parse_args(argv)

    cfg = load_config(args.config)
    work = DATA_DIR / "work" / cfg.slug / cfg.version
    out = DATA_DIR / "web" / cfg.slug / cfg.version

    if args.command == "inventory":
        sources = inventory(cfg)
        for source in sources:
            print(f"{source.path.name}\t{source.point_count:,} points")

        total_points = sum(source.point_count for source in sources)
        total_gb = sum(source.size_bytes for source in sources) / 1e9
        print(f"{len(sources)} files, {total_points:,} points, {total_gb:.1f} GB")
    elif args.command == "pointcloud":
        point_count = build_pointcloud(cfg, inventory(cfg), work, out)
        print(f"{point_count:,} points in {out / 'pointcloud'}")
    elif args.command == "ortho":
        print(build_ortho(cfg, work, out))
    elif args.command == "dem":
        print(build_dem(cfg, inventory(cfg), work))
    else:
        print(write_manifest(cfg, inventory(cfg), work, out))
        print(write_martin_config(DATA_DIR))

    return 0
