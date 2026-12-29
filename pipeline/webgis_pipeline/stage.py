import shutil
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def atomic_output(final: Path) -> Iterator[Path]:
    """Yield a temporary path that becomes `final` only when the block succeeds.

    A `with` block cannot be skipped, so callers check `final.exists()` first.
    """
    # keep the file extension: PDAL picks the writer from it
    temporary = final.with_name(f"tmp-{final.name}")
    final.parent.mkdir(parents=True, exist_ok=True)
    _remove(temporary)

    try:
        yield temporary
        temporary.rename(final)
    except BaseException:
        _remove(temporary)
        raise


def _remove(path: Path) -> None:
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)
