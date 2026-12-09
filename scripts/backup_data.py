from __future__ import annotations

import argparse
import os
from datetime import datetime, timezone
from pathlib import Path

from db_backup_common import (
    connect,
    copy_out,
    dependency_order,
    write_json,
)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Export every public table to CSV with a checksummed manifest. "
            "Use the owner/direct Neon URL, never the pooled app URL."
        )
    )
    parser.add_argument(
        "--url",
        default=os.environ.get("MIGRATION_DATABASE_URL"),
        help="Postgres URL (default: MIGRATION_DATABASE_URL)",
    )
    parser.add_argument(
        "--output",
        default=None,
        help="Directory to write (default: backups/<UTC timestamp>)",
    )
    args = parser.parse_args()
    if not args.url:
        raise SystemExit("MIGRATION_DATABASE_URL or --url is required")

    root = Path(__file__).resolve().parent.parent
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    output = (
        Path(args.output)
        if args.output
        else root / "backups" / f"resume-tailor-{stamp}"
    )
    output.mkdir(parents=True, exist_ok=True)

    with connect(args.url) as conn:
        with conn.transaction():
            order = dependency_order(conn)
            tables: dict[str, dict[str, object]] = {}
            for table in order:
                path = output / f"{table}.csv"
                rows, digest = copy_out(conn, table, path)
                tables[table] = {
                    "rows": rows,
                    "bytes": path.stat().st_size,
                    "sha256": digest,
                }
            version = conn.execute("select version() as version").fetchone()
            database = conn.execute(
                "select current_database() as name"
            ).fetchone()

    manifest = {
        "format": "resume-tailor-csv-v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "database": database["name"] if database else None,
        "server_version": version["version"] if version else None,
        "tables": tables,
    }
    write_json(output / "manifest.json", manifest)
    print(f"backup written to {output}")
    print(f"{len(tables)} tables, {sum(int(t['rows']) for t in tables.values())} rows")
    print("This archive contains personal data. Store it privately.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
