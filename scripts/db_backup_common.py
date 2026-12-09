from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row


def connect(url: str) -> psycopg.Connection:
    return psycopg.connect(url, row_factory=dict_row, autocommit=False)


def public_tables(conn: psycopg.Connection) -> list[str]:
    rows = conn.execute(
        """
        select table_name
        from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'
        order by table_name
        """
    ).fetchall()
    return [str(row["table_name"]) for row in rows]


def dependency_order(conn: psycopg.Connection) -> list[str]:
    """Return parents before children, with cycles appended deterministically."""
    tables = set(public_tables(conn))
    parents: dict[str, set[str]] = {name: set() for name in tables}
    rows = conn.execute(
        """
        select child.relname as child, parent.relname as parent
        from pg_constraint c
        join pg_class child on child.oid = c.conrelid
        join pg_class parent on parent.oid = c.confrelid
        join pg_namespace n on n.oid = child.relnamespace
        where c.contype = 'f' and n.nspname = 'public'
        """
    ).fetchall()
    for row in rows:
        child = str(row["child"])
        parent = str(row["parent"])
        if child in tables and parent in tables and child != parent:
            parents[child].add(parent)

    order: list[str] = []
    remaining = {name: set(deps) for name, deps in parents.items()}
    while remaining:
        ready = sorted(name for name, deps in remaining.items() if not deps)
        if not ready:
            # A cycle (or self-reference) cannot be topologically sorted.
            order.extend(sorted(remaining))
            break
        for name in ready:
            order.append(name)
            remaining.pop(name)
        for deps in remaining.values():
            deps.difference_update(ready)
    return order


def copy_out(conn: psycopg.Connection, table: str, path: Path) -> tuple[int, str]:
    digest = hashlib.sha256()
    rows = 0
    with path.open("wb") as handle:
        with conn.cursor() as cur:
            with cur.copy(
                f'COPY (SELECT * FROM "{table}") TO STDOUT '
                "WITH (FORMAT csv, HEADER true)"
            ) as copy:
                for chunk in copy:
                    data = bytes(chunk)
                    handle.write(data)
                    digest.update(data)
                    rows += data.count(b"\n") - 1
    count_row = conn.execute(f'select count(*) as count from "{table}"').fetchone()
    actual = int(count_row["count"]) if count_row else 0
    if rows != actual:
        # A quoted CSV field can contain a newline; trust the database count.
        rows = actual
    return rows, digest.hexdigest()


def copy_in(conn: psycopg.Connection, table: str, path: Path) -> int:
    with path.open("rb") as handle:
        with conn.cursor() as cur:
            with cur.copy(
                f'COPY "{table}" FROM STDIN WITH (FORMAT csv, HEADER true)'
            ) as copy:
                while True:
                    chunk = handle.read(1024 * 1024)
                    if not chunk:
                        break
                    copy.write(chunk)
    row = conn.execute(f'select count(*) as count from "{table}"').fetchone()
    return int(row["count"]) if row else 0


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.write_text(
        json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )


def read_manifest(directory: Path) -> dict[str, Any]:
    path = directory / "manifest.json"
    if not path.is_file():
        raise SystemExit(f"No manifest.json found in {directory}")
    return json.loads(path.read_text(encoding="utf-8"))
