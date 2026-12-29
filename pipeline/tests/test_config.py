import pytest

from webgis_pipeline.config import load_config


def test_expands_patterns_without_duplicates(tmp_path, small_las, write_config):
    config = load_config(write_config(las=[str(tmp_path / "*.las"), str(small_las)]))

    assert config.las == [small_las]
    assert config.ortho_crop == (0.0, 0.0, 10.0, 10.0)


def test_rejects_pattern_without_files(tmp_path, write_config):
    with pytest.raises(ValueError, match="nothing"):
        load_config(write_config(las=[str(tmp_path / "nothing*.las")]))


@pytest.mark.parametrize(
    "invalid", [{"slug": "../up"}, {"version": "V 1"}, {"ortho_crop": [10, 0, 0, 10]}]
)
def test_rejects_invalid_values(small_las, write_config, invalid):
    with pytest.raises(ValueError, match=next(iter(invalid))):
        load_config(write_config(las=[str(small_las)], **invalid))
