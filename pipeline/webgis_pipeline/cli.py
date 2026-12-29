import argparse
from pathlib import Path

from webgis_pipeline.config import load_config
from webgis_pipeline.sources import inventory


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="webgis_pipeline")
    commands = parser.add_subparsers(dest="command", required=True)
    inventory_command = commands.add_parser("inventory", help="list the source LAS files")
    inventory_command.add_argument("--config", type=Path, required=True)
    args = parser.parse_args(argv)

    sources = inventory(load_config(args.config))
    for source in sources:
        print(f"{source.path.name}\t{source.point_count:,} points")

    total_points = sum(source.point_count for source in sources)
    total_gb = sum(source.size_bytes for source in sources) / 1e9
    print(f"{len(sources)} files, {total_points:,} points, {total_gb:.1f} GB")
    return 0
