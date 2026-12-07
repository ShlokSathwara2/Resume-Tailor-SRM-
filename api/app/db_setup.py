from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from pathlib import Path
from typing import Any

import psycopg
from dotenv import load_dotenv
from psycopg import sql
from psycopg.types.json import Jsonb

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS_DIR = ROOT / "db" / "migrations"
SEED_DIR = ROOT / "db" / "seed"
COMPANY_NAMESPACE = uuid.UUID("6f6f6c4e-2f5f-4f8e-9d5a-1b2c3d4e5f60")


def company_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(COMPANY_NAMESPACE, slug)


def _load_json(name: str) -> Any:
    path = SEED_DIR / name
    if not path.exists():
        raise SystemExit(
            f"Missing seed file: {path}\nRun `node scripts/build-phase0-seed.mjs` first."
        )
    return json.loads(path.read_text(encoding="utf-8"))


def _executemany(conn: psycopg.Connection, query: str, rows: list[tuple]) -> None:
    with conn.cursor() as cur:
        cur.executemany(query, rows)


def ensure_reader_role(conn: psycopg.Connection, password: str | None) -> bool:
    exists = conn.execute(
        "select 1 from pg_roles where rolname = 'app_reader'"
    ).fetchone()
    if exists:
        return True
    if not password:
        return False
    conn.execute(
        sql.SQL("create role app_reader login password {}").format(
            sql.Literal(password)
        )
    )
    print("created role app_reader")
    return True


def run_migrations(conninfo: str, reader_password: str | None = None) -> None:
    with psycopg.connect(conninfo, autocommit=False) as conn:
        conn.execute(
            """
            create table if not exists schema_migrations (
                version text primary key,
                applied_at timestamptz not null default now()
            )
            """
        )
        conn.commit()

        reader_ready = ensure_reader_role(conn, reader_password)
        conn.commit()

        migration_files = sorted(MIGRATIONS_DIR.glob("*.sql"))
        if not migration_files:
            raise SystemExit(f"No migrations found in {MIGRATIONS_DIR}")

        for path in migration_files:
            version = path.stem
            applied = conn.execute(
                "select 1 from schema_migrations where version = %s", (version,)
            ).fetchone()
            if applied:
                print(f"skip {version} (already applied)")
                continue

            if version.startswith("002") and not reader_ready:
                raise SystemExit(
                    "Migration 002 needs the app_reader role. Set APP_READER_PASSWORD "
                    "and rerun `python -m app.db_setup migrate`."
                )

            script = path.read_text(encoding="utf-8")
            with conn.transaction():
                conn.execute(script)
                conn.execute(
                    "insert into schema_migrations (version) values (%s)", (version,)
                )
            print(f"applied {version}")


def seed_database(conninfo: str) -> None:
    companies = _load_json("companies.json")
    aliases = _load_json("company_aliases.json")
    roles = _load_json("company_roles.json")
    skills = _load_json("skills.json")
    requirements = _load_json("skill_requirements.json")
    comp_bands = _load_json("comp_bands.json")
    eligibility = _load_json("eligibility.json")

    with psycopg.connect(conninfo, autocommit=False) as conn:
        with conn.transaction():
            _executemany(conn, 
                """
                insert into skills
                    (id, name, category, why, levels, resources, resume_keywords)
                values (%s, %s, %s, %s, %s, %s, %s::text[])
                on conflict (id) do update set
                    name = excluded.name,
                    category = excluded.category,
                    why = excluded.why,
                    levels = excluded.levels,
                    resources = excluded.resources,
                    resume_keywords = excluded.resume_keywords
                """,
                [
                    (
                        skill["id"],
                        skill["name"],
                        skill["category"],
                        skill["why"],
                        Jsonb(skill["levels"]),
                        Jsonb(skill["resources"]),
                        skill["resume_keywords"],
                    )
                    for skill in skills
                ],
            )

            _executemany(conn, 
                """
                insert into companies
                    (id, name, slug, segment, tier, batches, listings_count, jd_count, notes)
                values (%s, %s, %s, %s, %s::smallint, %s::smallint[], %s, %s, %s)
                on conflict (slug) do update set
                    name = excluded.name,
                    segment = excluded.segment,
                    tier = excluded.tier,
                    batches = excluded.batches,
                    listings_count = excluded.listings_count,
                    jd_count = excluded.jd_count,
                    notes = excluded.notes,
                    updated_at = now()
                """,
                [
                    (
                        company_id(company["slug"]),
                        company["name"],
                        company["slug"],
                        company["segment"],
                        company["tier"],
                        company["batches"],
                        company["listings_count"],
                        company["jd_count"],
                        company["notes"],
                    )
                    for company in companies
                ],
            )

            rows = conn.execute("select slug, id from companies").fetchall()
            ids = {slug: cid for slug, cid in rows}

            missing_aliases = sorted({a["company_key"] for a in aliases if a["company_key"] not in ids})
            if missing_aliases:
                raise SystemExit(f"Aliases reference unknown companies: {missing_aliases[:10]}")

            _executemany(conn, 
                """
                insert into company_aliases
                    (company_id, alias, normalized_alias, source)
                values (%s, %s, %s, %s)
                on conflict (normalized_alias) do update set
                    company_id = excluded.company_id,
                    alias = excluded.alias,
                    source = excluded.source
                """,
                [
                    (ids[alias["company_key"]], alias["alias"], alias["normalized_alias"], alias["source"])
                    for alias in aliases
                ],
            )

            missing_roles = sorted({r["company_key"] for r in roles if r["company_key"] not in ids})
            if missing_roles:
                raise SystemExit(f"Roles reference unknown companies: {missing_roles[:10]}")

            _executemany(conn, 
                """
                insert into company_roles
                    (company_id, batch, title, cycle, role_family, is_cse, has_jd, source_company)
                values (%s, %s::smallint, %s, %s, %s, %s, %s, %s)
                on conflict (company_id, batch, title) do update set
                    cycle = excluded.cycle,
                    role_family = excluded.role_family,
                    is_cse = excluded.is_cse,
                    has_jd = excluded.has_jd,
                    source_company = excluded.source_company
                """,
                [
                    (
                        ids[role["company_key"]],
                        role["batch"],
                        role["title"],
                        role["cycle"],
                        role["role_family"],
                        role["is_cse"],
                        role["has_jd"],
                        role["source_company"],
                    )
                    for role in roles
                ],
            )

            skill_ids = {skill["id"] for skill in skills}
            missing_skills = sorted({r["skill_id"] for r in requirements if r["skill_id"] not in skill_ids})
            if missing_skills:
                raise SystemExit(f"Requirements reference unknown skills: {missing_skills}")
            missing_req_companies = sorted(
                {r["company_key"] for r in requirements if r["company_key"] not in ids}
            )
            if missing_req_companies:
                raise SystemExit(
                    f"Requirements reference unknown companies: {missing_req_companies[:10]}"
                )

            _executemany(conn, 
                """
                insert into skill_requirements
                    (company_id, role_family, skill_id, target_level,
                     source_type, source_ref, confidence, last_verified)
                values (%s, %s, %s, %s::smallint, %s, %s, %s, %s::date)
                on conflict (company_id, skill_id) do update set
                    role_family = excluded.role_family,
                    target_level = excluded.target_level,
                    source_type = excluded.source_type,
                    source_ref = excluded.source_ref,
                    confidence = excluded.confidence,
                    last_verified = excluded.last_verified
                """,
                [
                    (
                        ids[req["company_key"]],
                        req["role_family"],
                        req["skill_id"],
                        req["target_level"],
                        req["source_type"],
                        req["source_ref"],
                        req["confidence"],
                        req["last_verified"],
                    )
                    for req in requirements
                ],
            )

            conn.execute("delete from comp_bands")
            band_rows = [b for b in comp_bands if b["company_key"] in ids]
            _executemany(conn, 
                """
                insert into comp_bands
                    (company_id, batch, kind, low, high, flag, source_type, notes)
                values (%s, %s::smallint, %s, %s, %s, %s, 'user-provided', %s)
                """,
                [
                    (
                        ids[band["company_key"]],
                        band.get("batch"),
                        band["kind"],
                        band.get("low"),
                        band.get("high"),
                        band.get("flag", "ok"),
                        band.get("notes"),
                    )
                    for band in band_rows
                ],
            )

            conn.execute("delete from eligibility_rules")
            eligibility_rows = [r for r in eligibility if r["company_key"] in ids]
            _executemany(conn, 
                """
                insert into eligibility_rules
                    (company_id, min_10th, min_12th, min_cgpa, either_or,
                     max_backlogs, branches, notes, source_type, last_verified)
                values (%s, %s, %s, %s, %s, %s, %s::text[], %s, %s, %s::date)
                """,
                [
                    (
                        ids[rule["company_key"]],
                        rule.get("min_10th"),
                        rule.get("min_12th"),
                        rule.get("min_cgpa"),
                        rule.get("either_or", False),
                        rule.get("max_backlogs"),
                        rule.get("branches"),
                        rule.get("notes"),
                        rule.get("source_type", "user-provided"),
                        rule.get("last_verified"),
                    )
                    for rule in eligibility_rows
                ],
            )

    print(
        "seeded:",
        f"{len(companies)} companies,",
        f"{len(aliases)} aliases,",
        f"{len(roles)} roles,",
        f"{len(requirements)} skill requirements,",
        f"{len(band_rows)} comp bands,",
        f"{len(eligibility_rows)} eligibility rules",
    )


def main() -> None:
    load_dotenv(ROOT / "api" / ".env")
    load_dotenv()

    parser = argparse.ArgumentParser(prog="python -m app.db_setup")
    subparsers = parser.add_subparsers(dest="command", required=True)
    for name, help_text in (
        ("migrate", "apply SQL migrations"),
        ("seed", "load db/seed/*.json"),
        ("all", "migrate, then seed"),
    ):
        sub = subparsers.add_parser(name, help=help_text)
        sub.add_argument(
            "--database-url",
            default=None,
            help="owner/direct connection string (defaults to MIGRATION_DATABASE_URL or DATABASE_URL)",
        )
    args = parser.parse_args()

    conninfo = (
        args.database_url
        or os.getenv("MIGRATION_DATABASE_URL")
        or os.getenv("DATABASE_URL_UNPOOLED")
        or os.getenv("DATABASE_URL")
    )
    if not conninfo:
        raise SystemExit(
            "Set MIGRATION_DATABASE_URL (owner/direct) or pass --database-url."
        )

    if args.command in ("migrate", "all"):
        run_migrations(conninfo, os.getenv("APP_READER_PASSWORD"))
    if args.command in ("seed", "all"):
        seed_database(conninfo)


if __name__ == "__main__":
    main()
