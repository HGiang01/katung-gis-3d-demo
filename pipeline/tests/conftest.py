from pathlib import Path

import laspy
import numpy as np
import pytest
import yaml
from pyproj import CRS

from webgis_pipeline.config import PipelineConfig


def write_las(path: Path, epsg: int | None, xyz: np.ndarray | None = None) -> Path:
    if xyz is None:
        xyz = random_points()

    header = laspy.LasHeader(point_format=7, version="1.4")
    header.scales = [0.001, 0.001, 0.001]
    header.offsets = [530_000, 1_551_000, 0]
    if epsg is not None:
        header.add_crs(CRS.from_epsg(epsg))

    las = laspy.LasData(header)
    las.x, las.y, las.z = xyz.T
    # 16-bit colour: 255, 128 and 0 after conversion to 8 bits
    las.red = np.full(len(xyz), 65535)
    las.green = np.full(len(xyz), 32896)
    las.blue = np.zeros(len(xyz))
    # the ground filter only looks at last and only returns
    las.return_number = np.ones(len(xyz), np.uint8)
    las.number_of_returns = np.ones(len(xyz), np.uint8)
    las.write(path)
    return path


def random_points(count: int = 1000, size_m: float = 100, height_m: float = 20) -> np.ndarray:
    low = [530_000, 1_551_000, 500]
    high = [530_000 + size_m, 1_551_000 + size_m, 500 + height_m]
    return np.random.default_rng(0).uniform(low, high, (count, 3))


@pytest.fixture
def small_las(tmp_path: Path) -> Path:
    return write_las(tmp_path / "small.las", 9217)


@pytest.fixture
def make_config(tmp_path: Path):
    def _make_config(*las: Path) -> PipelineConfig:
        return PipelineConfig(
            slug="test", name="Test", version="v1", srid=9217,
            ortho=tmp_path / "ortho.jpg", las=list(las),
            point_spacing_m=0.25, ground_spacing_m=0.5, dem_resolution_m=1.0,
            ortho_crop=None,
        )

    return _make_config


@pytest.fixture
def write_config(tmp_path: Path):
    def _write_config(**overrides) -> Path:
        values = {
            "slug": "test", "name": "Test", "version": "v1", "srid": 9217,
            "ortho": str(tmp_path / "ortho.jpg"), "las": [],
            "point_spacing_m": 0.25, "ground_spacing_m": 0.5, "dem_resolution_m": 1.0,
            "ortho_crop": [0, 0, 10, 10],
        }
        path = tmp_path / "config.yaml"
        path.write_text(yaml.safe_dump(values | overrides))
        return path

    return _write_config
