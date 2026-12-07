from __future__ import annotations

import asyncio


def selector_loop_factory(
    use_subprocess: bool = False,
) -> asyncio.AbstractEventLoop:
    """Force a selector loop on Windows; psycopg async cannot use Proactor."""

    del use_subprocess
    return asyncio.SelectorEventLoop()
