from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator
from uuid import UUID

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool


class Database:
    """Thin async pool wrapper.

    Reads use the SELECT-only app_reader role. Resume mutations use a separate
    app_writer pool with CRUD rights on resume_* tables only.
    """

    def __init__(self, conninfo: str) -> None:
        self._pool = AsyncConnectionPool(
            conninfo=conninfo,
            min_size=1,
            max_size=10,
            open=False,
            timeout=15,
            kwargs={
                "row_factory": dict_row,
                "application_name": "resume-tailor-api",
            },
        )

    async def open(self) -> None:
        await self._pool.open(wait=True, timeout=20)

    async def close(self) -> None:
        await self._pool.close()

    @asynccontextmanager
    async def connection(self) -> AsyncIterator[AsyncConnection]:
        async with self._pool.connection() as conn:
            yield conn

    @asynccontextmanager
    async def user_connection(
        self, user_id: UUID
    ) -> AsyncIterator[AsyncConnection]:
        """Open a transaction whose RLS context is the authenticated user."""
        async with self._pool.connection() as conn:
            async with conn.transaction():
                await conn.execute(
                    "select set_config('app.user_id', %s, true)",
                    (str(user_id),),
                )
                yield conn

    async def ping(self) -> None:
        async with self.connection() as conn:
            await conn.execute("select 1")
