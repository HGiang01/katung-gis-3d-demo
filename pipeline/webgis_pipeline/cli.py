import argparse
from pathlib import Path

from webgis_pipeline.config import load_config
from webgis_pipeline.points import build_pointcloud
from webgis_pipeline.sources import inventory

DATA_DIR = Path("/data")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="webgis_pipeline")
    parser.add_argument("command", choices=["inventory", "pointcloud"])
    parser.add_argument("--config", type=Path, required=True)
    args = parser.parse_args(argv)

    cfg = load_config(args.config)
    sources = inventory(cfg)

    if args.command == "inventory":
        for source in sources:
            print(f"{source.path.name}\t{source.point_count:,} points")

        total_points = sum(source.point_count for source in sources)
        total_gb = sum(source.size_bytes for source in sources) / 1e9
        print(f"{len(sources)} files, {total_points:,} points, {total_gb:.1f} GB")
    else:
        work = DATA_DIR / "work" / cfg.slug / cfg.version
        out = DATA_DIR / "web" / cfg.slug / cfg.version
        point_count = build_pointcloud(cfg, sources, work, out)
        print(f"{point_count:,} points in {out / 'pointcloud'}")

    return 0
