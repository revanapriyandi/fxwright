"""Command line: `web` for the graphical interface, or `init`, `doctor` and `run`."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from fxwright import __version__
from fxwright.cli import operate, research, setup
from fxwright.cli.common import Command
from fxwright.domain import BrokerError, FatalError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="fxwright", description=__doc__)
    parser.add_argument("--version", action="version", version=__version__)
    parser.add_argument("-c", "--config", type=Path, default=Path("config.yaml"))
    commands = parser.add_subparsers(required=True, metavar="command")

    def add(name: str, run: Command, text: str) -> argparse.ArgumentParser:
        command = commands.add_parser(name, help=text, description=text)
        command.set_defaults(run=run)
        return command

    for group in (setup, operate, research):
        group.register(add)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.run(args))
    except FatalError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2  # tells the supervisor not to restart
    except BrokerError as exc:
        print(f"broker error: {exc}", file=sys.stderr)
        return 1
