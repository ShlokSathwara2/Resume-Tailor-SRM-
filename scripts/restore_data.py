from __future__ import annotations

import argparse
from pathlib import Path

from db_backup_common import (
    connect,
    copy_in,
    dependency_order,
    public_tables,
    read_manifest,
)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Restore a backup_data.py archive into an EMPTY or disposable "
            "database. This truncates every public table in the target."
        )
    )
    parser.add_argument("--url", required=True, help="Target Postgres URL")
    parser.add_argument("--input", required=True, help="Backup directory")
    parser.add_argument(
        "--yes",
        action="store_true",
        help="Required acknowledgement that the target will be overwritten",
    )
    args = parser.parse_args()
    if not args.yes:
        raise SystemExit(
            "Refusing to overwrite data without --yes. Restore only into a "
            "fresh Neon branch, never production."
        )

    directory = Path(args.input)
    manifest = read_manifest(directory)
    if manifest.get("format") != "resume-tailor-csv-v1":
        raise SystemExit("Unsupported backup format")

    expected = {name: int(info["rows"]) for name, info in manifest["tables"].items()}
    with connect(args.url) as conn:
        with conn.transaction():
            actual = set(public_tables(conn))
            missing = sorted(set(expected) - actual)
            extra = sorted(actual - set(expected))
            if missing or extra:
                raise SystemExit(
                    "Schema mismatch. Missing tables: "
                    f"{missing or 'none'}; extra tables: {extra or 'none'}"
                )

            order = dependency_order(conn)
            quoted = ", ".join(f'"{name}"' for name in reversed(order))
            conn.execute(f"TRUNCATE TABLE {quoted} RESTART IDENTITY CASCADE")

            for table in order:
                path = directory / f"{table}.csv"
                if not path.is_file():
                    raise SystemExit(f"Missing CSV for table {table}: {path}")
                copy_in(conn, table, path)

            mismatched = []
            for table in order:
                row = conn.execute(
                    f'select count(*) as count from "{table}"'
                ).fetchone()
                count = int(row["count"]) if row else 0
                if count != expected[table]:
                    mismatched.append((table, expected[table], count))
            if mismatched:
                details = ", ".join(
                    f"{name}: expected {want}, got {got}"
                    for name, want, got in mismatched
                )
                raise SystemExit(f"Restore count mismatch: {details}")

    print(f"restored {len(expected)} tables from {directory}")
    print("Counts match the manifest. Run verify_restore.py for a read-only check.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
