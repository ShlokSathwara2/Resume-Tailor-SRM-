from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

from db_backup_common import connect, read_manifest


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Read-only verification of a backup archive against a database. "
            "Use a restored Neon branch, not production."
        )
    )
    parser.add_argument("--url", required=True, help="Postgres URL to verify")
    parser.add_argument("--input", required=True, help="Backup directory")
    parser.add_argument(
        "--checksums",
        action="store_true",
        help="Also re-hash every CSV file",
    )
    args = parser.parse_args()

    directory = Path(args.input)
    manifest = read_manifest(directory)
    tables = manifest["tables"]
    failures: list[str] = []

    with connect(args.url) as conn:
        for name, info in tables.items():
            row = conn.execute(
                f'select count(*) as count from "{name}"'
            ).fetchone()
            count = int(row["count"]) if row else 0
            expected = int(info["rows"])
            if count != expected:
                failures.append(f"{name}: expected {expected} rows, got {count}")

    if args.checksums:
        for name, info in tables.items():
            path = directory / f"{name}.csv"
            if not path.is_file():
                failures.append(f"{name}: missing {path}")
                continue
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest != info["sha256"]:
                failures.append(f"{name}: checksum mismatch")

    if failures:
        print("verification FAILED")
        for failure in failures:
            print(f"- {failure}")
        return 1
    print(
        f"verification passed: {len(tables)} tables, "
        f"{sum(int(info['rows']) for info in tables.values())} rows"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
