"""Clean, zero-dependency terminal formatting helpers for the EphemeralRAG CLI."""

from __future__ import annotations

import os
import sys
from typing import Iterable


def _supports_color() -> bool:
    if os.environ.get("NO_COLOR") is not None:
        return False
    return hasattr(sys.stdout, "isatty") and sys.stdout.isatty()


class Display:
    """Minimal, readable terminal output helper."""

    def __init__(self, use_color: bool | None = None) -> None:
        self.color = _supports_color() if use_color is None else use_color

    def _wrap(self, code: str, text: str) -> str:
        if not self.color:
            return text
        return f"\033[{code}m{text}\033[0m"

    def bold(self, text: str) -> str:
        return self._wrap("1", text)

    def dim(self, text: str) -> str:
        return self._wrap("2", text)

    def green(self, text: str) -> str:
        return self._wrap("32", text)

    def yellow(self, text: str) -> str:
        return self._wrap("33", text)

    def red(self, text: str) -> str:
        return self._wrap("31", text)

    def cyan(self, text: str) -> str:
        return self._wrap("36", text)

    def header(self, title: str) -> None:
        print(self.bold(title))
        print(self.dim("-" * len(title)))

    def kv(self, key: str, value: str, width: int = 26) -> None:
        print(f"  {self.dim(key.ljust(width))} {value}")

    def status_line(self, ok: bool | None, label: str, detail: str) -> None:
        if ok is True:
            badge = self.green("[OK]  ")
        elif ok is False:
            badge = self.red("[FAIL]")
        else:
            badge = self.yellow("[OPT] ")
        print(f"  {badge} {label:<26} {detail}")

    def table(self, headers: list[str], rows: Iterable[list[str]]) -> None:
        row_list = list(rows)
        widths = [len(h) for h in headers]
        for row in row_list:
            for idx, cell in enumerate(row):
                widths[idx] = max(widths[idx], len(cell))
        fmt = "  " + "  ".join(f"{{:<{w}}}" for w in widths)
        print(self.bold(fmt.format(*headers)))
        print("  " + "  ".join("-" * w for w in widths))
        for row in row_list:
            print(fmt.format(*row))
