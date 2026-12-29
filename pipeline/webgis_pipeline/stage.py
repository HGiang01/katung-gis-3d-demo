import multiprocessing
import shutil
from collections.abc import Callable, Iterable, Iterator
from concurrent.futures import ProcessPoolExecutor
from contextlib import contextmanager
from pathlib import Path

# One file of 36 million points needs about 4 GB of memory.
# shortcut: fixed for Docker with 16 GB, make it a config value when machines differ
PARALLEL_FILES = 3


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


def run_parallel(function: Callable, argument_lists: Iterable[tuple]) -> None:
    """Call `function` once per argument list in separate processes and raise the first error."""
    with ProcessPoolExecutor(PARALLEL_FILES, multiprocessing.get_context("spawn")) as executor:
        jobs = [executor.submit(function, *arguments) for arguments in argument_lists]
        for job in jobs:
            job.result()


def _remove(path: Path) -> None:
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)
