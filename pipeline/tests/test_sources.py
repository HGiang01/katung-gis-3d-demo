import laspy
import pytest
from conftest import random_points, write_las

from webgis_pipeline.cli import main
from webgis_pipeline.run import CommandError, run
from webgis_pipeline.sources import inspect_las, inventory


def test_inspect_reads_point_count_and_bounds(small_las):
    source = inspect_las(small_las)
    las = laspy.read(small_las)

    assert source.point_count == 1000
    assert source.size_bytes == small_las.stat().st_size
    assert source.bounds == pytest.approx(
        (las.x.min(), las.y.min(), las.z.min(), las.x.max(), las.y.max(), las.z.max())
    )


@pytest.mark.parametrize("epsg", [4326, None])
def test_rejects_wrong_srid(tmp_path, make_config, epsg):
    wrong_las = write_las(tmp_path / "wrong.las", epsg)

    with pytest.raises(ValueError, match="9217"):
        inventory(make_config(wrong_las))


def test_run_handles_spaces(tmp_path):
    source_file = tmp_path / "KATUNG 1-5000.txt"
    source_file.write_text("ok")

    run(["cp", str(source_file), str(tmp_path / "out file.txt")])

    assert (tmp_path / "out file.txt").read_text() == "ok"


def test_run_reports_failed_command(tmp_path):
    with pytest.raises(CommandError, match="missing.txt"):
        run(["cat", str(tmp_path / "missing.txt")])


def test_inventory_command_prints_totals(tmp_path, small_las, write_config, capsys):
    write_las(tmp_path / "second.las", 9217, random_points(500))
    config_path = write_config(las=[str(tmp_path / "*.las")])

    assert main(["inventory", "--config", str(config_path)]) == 0
    assert "2 files, 1,500 points" in capsys.readouterr().out
