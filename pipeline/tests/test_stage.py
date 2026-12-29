import pytest

from webgis_pipeline.stage import atomic_output


def test_interrupted_stage_leaves_no_final(tmp_path):
    final = tmp_path / "a.laz"

    with pytest.raises(RuntimeError):
        with atomic_output(final) as temporary:
            temporary.write_bytes(b"x")
            raise RuntimeError

    assert list(tmp_path.iterdir()) == []


def test_leftovers_of_a_killed_run_are_replaced(tmp_path):
    final = tmp_path / "tiles"
    with atomic_output(final) as temporary:
        temporary_name = temporary.name
        temporary.mkdir()
    final.rmdir()
    (tmp_path / temporary_name).mkdir()
    (tmp_path / temporary_name / "half-written").touch()

    with atomic_output(final) as temporary:
        temporary.mkdir()
        (temporary / "complete").touch()

    assert [path.name for path in final.iterdir()] == ["complete"]
    assert list(tmp_path.iterdir()) == [final]
