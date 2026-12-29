import json
import signal

import laspy
import numpy as np
import pdal
import pytest
from conftest import random_points, write_las
from py3dtiles.tileset.tileset import TileSet
from pyproj import Transformer

from webgis_pipeline.points import build_pointcloud, thin_pipeline
from webgis_pipeline.sources import inventory


def thin(src, out, spacing=0.25) -> np.ndarray:
    pdal.Pipeline(json.dumps(thin_pipeline(src, out, spacing))).execute()
    return laspy.read(out).xyz


def read_tiles(tileset_path) -> tuple[np.ndarray, np.ndarray]:
    """Return EPSG:4978 positions and colours shown at full detail, applying every parent transform."""
    positions, colors = [], []

    def visit(tile, parent_transform, folder):
        transform = parent_transform @ np.array(tile.transform).reshape(4, 4)
        # children of a REPLACE tile are drawn instead of it, so it is only an overview
        is_overview = tile.children and tile.get_refine_mode() == "REPLACE"
        if tile.has_content() and not is_overview:
            points = tile.get_or_fetch_content(folder)
            if isinstance(points, TileSet):
                visit(points.root_tile, transform, (folder / tile.content_uri).parent)
            else:
                vertices = np.array(points.body.get_points(None).positions, dtype=np.float64)
                positions.append(vertices @ transform[:3, :3].T + transform[:3, 3])
                colors.append(points.body.get_points(None).colors)
        for child in tile.children:
            visit(child, transform, folder)

    visit(TileSet.from_file(tileset_path).root_tile, np.eye(4), tileset_path.parent)
    return np.concatenate(positions), np.concatenate(colors)


def test_thinned_points_respect_spacing(tmp_path):
    dense_las = write_las(tmp_path / "dense.las", 9217, random_points(20_000, 10, 1))

    xyz = thin(dense_las, tmp_path / "out.laz")
    distances = np.linalg.norm(xyz[:, None] - xyz[None], axis=2)
    np.fill_diagonal(distances, np.inf)

    assert 0 < len(xyz) < 20_000
    # both ends are rounded to the 1 mm LAS scale
    assert distances.min() >= 0.25 - 0.002


def test_noise_is_removed(tmp_path):
    ground = random_points(5000, 30, 0.1)
    bird = [[530_015, 1_551_015, 700]]
    las = write_las(tmp_path / "noisy.las", 9217, np.vstack([ground, bird]))

    assert thin(las, tmp_path / "out.laz")[:, 2].max() < 501


@pytest.fixture
def flat_tiles(tmp_path, make_config):
    xyz = random_points(5000, 100, 0)
    xyz[:, 2] = 520
    cfg = make_config(write_las(tmp_path / "flat 520m.las", 9217, xyz))
    work, out = tmp_path / "work", tmp_path / "web"
    point_count = build_pointcloud(cfg, inventory(cfg), work, out)
    return cfg, work, out, point_count


def test_tileset_keeps_position_height_and_color(flat_tiles):
    _, work, out, point_count = flat_tiles
    positions, colors = read_tiles(out / "pointcloud" / "tileset.json")
    longitude, latitude, heights = Transformer.from_crs(4978, 4979, always_xy=True).transform(*positions.T)

    source = laspy.read(next((work / "thin").glob("*.laz"))).xyz
    expected = Transformer.from_crs(9217, 4326, always_xy=True).transform(source[:, 0], source[:, 1])

    assert len(positions) == point_count
    assert abs(heights - 520).max() < 0.05
    assert (longitude.min(), longitude.max()) == pytest.approx((expected[0].min(), expected[0].max()), abs=1e-6)
    assert (latitude.min(), latitude.max()) == pytest.approx((expected[1].min(), expected[1].max()), abs=1e-6)
    assert (colors == [255, 128, 0]).all()


def test_second_run_reuses_finished_output(flat_tiles):
    cfg, work, out, point_count = flat_tiles
    finished = {path: path.stat().st_mtime_ns for root in (work, out) for path in root.rglob("*")}

    assert build_pointcloud(cfg, inventory(cfg), work, out) == point_count
    assert {path: path.stat().st_mtime_ns for path in finished} == finished


def test_large_files_do_not_hang(tmp_path, make_config):
    # small files never reach the multi-threaded LAZ reader that used to hang
    files = [
        write_las(tmp_path / f"{name}.las", 9217, random_points(150_000, 300, 1) + [offset, 0, 0])
        for name, offset in (("west", 0), ("east", 300))
    ]
    cfg = make_config(*files)

    signal.alarm(60)
    try:
        point_count = build_pointcloud(cfg, inventory(cfg), tmp_path / "work", tmp_path / "web")
    finally:
        signal.alarm(0)

    positions, _ = read_tiles(tmp_path / "web" / "pointcloud" / "tileset.json")
    assert len(positions) == point_count


def test_geometric_error_allows_coarse_tiles(tmp_path, make_config):
    # viewers multiply the error by the scale of the tile transforms; an inflated error
    # makes them download every point even when the camera is far away
    cfg = make_config(write_las(tmp_path / "a.las", 9217, random_points(150_000, 300, 1)))
    build_pointcloud(cfg, inventory(cfg), tmp_path / "work", tmp_path / "web")
    errors = []

    def collect_errors(tile: dict, folder, scale: float, parent_error: float):
        scale *= np.linalg.norm(tile.get("transform", [1, 0, 0])[:3])
        error = tile["geometricError"] * scale
        assert error <= parent_error * 1.001
        errors.append(error)

        uri = tile.get("content", {}).get("uri", "")
        if uri.endswith(".json"):
            collect_errors(json.loads((folder / uri).read_text())["root"], (folder / uri).parent, scale, error)
        for child in tile.get("children", []):
            collect_errors(child, folder, scale, error)

    tileset_path = tmp_path / "web" / "pointcloud" / "tileset.json"
    collect_errors(json.loads(tileset_path.read_text())["root"], tileset_path.parent, 1, np.inf)

    # the tile below the preview holds one point every 1.7 m (424 m diagonal / 250),
    # and py3dtiles writes 10 times that spacing
    assert errors[1] == pytest.approx(17, rel=0.05)
    assert len(errors) > 5
