import dataclasses
import hashlib
import json

import pytest
import yaml
from conftest import random_points, write_las

from webgis_pipeline.manifest import write_manifest, write_martin_config
from webgis_pipeline.ortho import OrthoInfo
from webgis_pipeline.sources import inventory


@pytest.fixture
def project(tmp_path, make_config, monkeypatch):
    # tile files are only checked for existence, their content has its own tests
    monkeypatch.setattr(
        "webgis_pipeline.manifest.read_ortho_info", lambda _: OrthoInfo(13, 21, (108.5, 14.0, 108.6, 14.1))
    )
    las_files = [
        write_las(tmp_path / "a.las", 9217, random_points(1000)),
        write_las(tmp_path / "b.las", 9217, random_points(700)),
    ]
    cfg = dataclasses.replace(make_config(*las_files), ortho_crop=(529_900, 1_550_900, 530_200, 1_551_200))
    cfg.ortho.write_bytes(b"image")
    out = tmp_path / "web" / cfg.slug / cfg.version
    for name in ("ortho.mbtiles", "pointcloud/tileset.json", "terrain/layer.json"):
        (out / name).parent.mkdir(parents=True, exist_ok=True)
        (out / name).touch()
    return cfg, tmp_path / "work", out


def test_manifest_describes_three_layers(project):
    cfg, work, out = project
    sources = inventory(cfg)
    manifest = json.loads(write_manifest(cfg, sources, work, out).read_text(encoding="utf-8"))
    layers = {layer["kind"]: layer for layer in manifest["layers"]}

    assert (manifest["slug"], manifest["name"], manifest["version"]) == ("test", "Test", "v1")
    assert set(layers) == {"orthophoto", "pointcloud", "terrain"}
    assert layers["orthophoto"]["url"] == "/tiles/ortho/test-v1/{z}/{x}/{y}"
    assert layers["orthophoto"]["options"] == {"minZoom": 13, "maxZoom": 21}
    assert layers["pointcloud"]["url"] == "/tiles/static/test/v1/pointcloud/tileset.json"
    assert layers["terrain"]["url"] == "/tiles/static/test/v1/terrain"
    assert all(layer["sourceSrid"] == 9217 for layer in layers.values())

    options = layers["pointcloud"]["options"]
    assert 500 <= options["minHeight"] < options["maxHeight"] <= 520
    assert 0 < options["pointCount"] <= 1700


def test_manifest_lists_every_source_file(project):
    cfg, work, out = project
    manifest = json.loads(write_manifest(cfg, inventory(cfg), work, out).read_text(encoding="utf-8"))
    layers = {layer["kind"]: layer for layer in manifest["layers"]}

    for kind in ("pointcloud", "terrain"):
        assert sum(source["pointCount"] for source in layers[kind]["sources"]) == 1700
    assert layers["orthophoto"]["sources"] == [{
        "path": str(cfg.ortho), "sizeBytes": 5,
        "sha256": hashlib.sha256(b"image").hexdigest(), "pointCount": None,
    }]


def test_bounds_cover_points_and_orthophoto(project):
    cfg, work, out = project
    manifest = json.loads(write_manifest(cfg, inventory(cfg), work, out).read_text(encoding="utf-8"))
    west, south, east, north = manifest["bounds"]

    # the 300 m crop is larger than the points; 300 m is about 0.0028 degrees
    assert east - west == pytest.approx(0.0028, abs=1e-4)
    assert north - south == pytest.approx(0.0027, abs=1e-4)
    assert 108 < west < 109 and 14 < south < 15


def test_missing_layer_is_an_error(project):
    cfg, work, out = project
    (out / "terrain" / "layer.json").unlink()

    with pytest.raises(FileNotFoundError, match="layer.json"):
        write_manifest(cfg, inventory(cfg), work, out)
    assert not (out / "manifest.json").exists()


def test_martin_config_names_each_version(tmp_path):
    for version in ("v1", "v2"):
        (tmp_path / "web" / "test" / version).mkdir(parents=True)
        (tmp_path / "web" / "test" / version / "ortho.mbtiles").touch()
    (tmp_path / "web" / "test" / "v2" / "tmp-ortho.mbtiles").touch()

    config = yaml.safe_load(write_martin_config(tmp_path).read_text())

    assert config["mbtiles"]["sources"] == {
        f"test-{version}": str(tmp_path / "web" / "test" / version / "ortho.mbtiles") for version in ("v1", "v2")
    }
