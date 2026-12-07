from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

# Uvicorn creates its event loop before importing app.main, so the Windows
# selector policy must be set here, before uvicorn starts.
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

import uvicorn  # noqa: E402

os.chdir(Path(__file__).resolve().parent)

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=os.getenv("API_HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        reload=os.getenv("RELOAD", "0") == "1",
        loop="app.loop:selector_loop_factory",
    )
