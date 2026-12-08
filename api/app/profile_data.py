from __future__ import annotations

from typing import Any

from psycopg import AsyncConnection

PROFILE_COLUMNS = """
id, tenth_percent, twelfth_percent, cgpa, active_backlogs,
graduation_date, branch, full_name, phone, location,
github_url, linkedin_url, portfolio_url, updated_at
"""


async def fetch_profile(conn: AsyncConnection) -> dict[str, Any] | None:
    row = await (
        await conn.execute(
            f"select {PROFILE_COLUMNS} from applicant_profile where id = 1"
        )
    ).fetchone()
    return dict(row) if row is not None else None


async def fetch_resume_levels(conn: AsyncConnection) -> dict[str, int]:
    rows = await (
        await conn.execute(
            """
            select skill_id, max(level)::int as level
            from resume_item_skills
            group by skill_id
            """
        )
    ).fetchall()
    return {row["skill_id"]: int(row["level"]) for row in rows}


async def fetch_tracked_levels(conn: AsyncConnection) -> dict[str, int]:
    rows = await (
        await conn.execute(
            """
            select skill_id, level
            from prep_skill_progress
            """
        )
    ).fetchall()
    return {row["skill_id"]: int(row["level"]) for row in rows}
