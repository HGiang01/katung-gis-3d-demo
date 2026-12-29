import shlex
import subprocess
import sys


class CommandError(RuntimeError):
    pass


def run(cmd: list[str]) -> None:
    result = subprocess.run(cmd, stderr=subprocess.PIPE, text=True)

    if result.returncode != 0:
        raise CommandError(f"exit code {result.returncode}: {shlex.join(cmd)}\n{result.stderr}")

    # keep warnings from tools that succeeded
    sys.stderr.write(result.stderr)
