"""Resume Tailor API — Phase 0."""

import asyncio
import sys

# psycopg's async connections cannot use Windows' default ProactorEventLoop.
# Linux (Render) is unaffected; this only makes local Windows development work.
if sys.platform == "win32" and not isinstance(
    asyncio.get_event_loop_policy(), asyncio.WindowsSelectorEventLoopPolicy
):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
