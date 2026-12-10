"""Main entry point for the ``ephemeralrag`` CLI."""

from __future__ import annotations

import argparse
from typing import Sequence

from ephemeralrag import __version__
from ephemeralrag.cli.commands import (
    cmd_benchmark,
    cmd_config_show,
    cmd_doctor,
    cmd_examples,
    cmd_info,
    cmd_inspect,
    cmd_test,
)
from ephemeralrag.cli.display import Display


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="ephemeralrag",
        description="EphemeralRAG — RAM-only, session-isolated conversational memory for RAG.",
    )
    parser.add_argument(
        "--version",
        action="version",
        version=f"ephemeralrag {__version__}",
    )

    subparsers = parser.add_subparsers(dest="command", metavar="COMMAND")

    p_doctor = subparsers.add_parser(
        "doctor", help="Verify Python version, installation, config, and optional adapters."
    )
    p_doctor.add_argument("--json", action="store_true", help="Output JSON.")

    p_info = subparsers.add_parser(
        "info", help="Show framework version, storage mode, and adapter support."
    )
    p_info.add_argument("--json", action="store_true", help="Output JSON.")

    p_config = subparsers.add_parser("config", help="Configuration commands.")
    config_sub = p_config.add_subparsers(dest="config_cmd", metavar="SUBCOMMAND")
    p_config_show = config_sub.add_parser(
        "show", help="Show effective default configuration."
    )
    p_config_show.add_argument("--json", action="store_true", help="Output JSON.")

    p_bench = subparsers.add_parser(
        "benchmark", help="Run reproducible local RAM-memory benchmarks."
    )
    p_bench.add_argument("--sessions", type=int, default=200, help="Number of sessions.")
    p_bench.add_argument("--turns", type=int, default=10, help="Turns per session.")
    p_bench.add_argument(
        "--export", type=str, default=None, help="Optional JSON file path to export results."
    )

    subparsers.add_parser("test", help="Run the pytest test suite in the current workspace.")
    subparsers.add_parser("examples", help="List available integration examples.")

    p_inspect = subparsers.add_parser(
        "inspect", help="Show safe runtime/session statistics (no message content)."
    )
    p_inspect.add_argument("--json", action="store_true", help="Output JSON.")

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    display = Display()

    if args.command == "doctor":
        return cmd_doctor(display, as_json=args.json)
    if args.command == "info":
        return cmd_info(display, as_json=args.json)
    if args.command == "config":
        if args.config_cmd == "show":
            return cmd_config_show(display, as_json=args.json)
        parser.parse_args(["config", "--help"])
        return 0
    if args.command == "benchmark":
        return cmd_benchmark(
            display,
            sessions=args.sessions,
            turns=args.turns,
            export_path=args.export,
        )
    if args.command == "test":
        return cmd_test(display)
    if args.command == "examples":
        return cmd_examples(display)
    if args.command == "inspect":
        return cmd_inspect(display, as_json=args.json)

    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
