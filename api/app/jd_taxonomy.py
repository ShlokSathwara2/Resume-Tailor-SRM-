from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA_PATH = Path(__file__).with_name("data") / "jd_taxonomy.json"


def _alias_pattern(alias: str) -> re.Pattern[str]:
    escaped = re.escape(alias).replace(r"\ ", r"\s+")
    flags = 0 if alias == "Go" else re.IGNORECASE
    return re.compile(
        rf"(?<![A-Za-z0-9+#]){escaped}(?![A-Za-z0-9+#])",
        flags,
    )


@lru_cache
def load_taxonomy() -> dict[str, Any]:
    raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    skills: list[dict[str, Any]] = []
    for skill in raw["skills"]:
        skills.append(
            {
                **skill,
                "_patterns": [
                    _alias_pattern(alias) for alias in skill.get("aliases", [])
                ],
            }
        )

    tools: list[dict[str, Any]] = []
    for tool in raw["tools"]:
        tools.append(
            {
                **tool,
                "_patterns": [
                    _alias_pattern(alias) for alias in tool.get("aliases", [])
                ],
            }
        )

    return {"skills": skills, "tools": tools}


def skill_by_id() -> dict[str, dict[str, Any]]:
    return {skill["id"]: skill for skill in load_taxonomy()["skills"]}


def tool_by_name() -> dict[str, dict[str, Any]]:
    return {tool["name"]: tool for tool in load_taxonomy()["tools"]}
