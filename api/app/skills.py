from __future__ import annotations

from collections.abc import Iterable

# JD taxonomy skills do not always share an id with the master-resume catalog.
# Treat a proven adjacent skill as evidence for the broader requirement.
SKILL_LEVEL_SOURCES: dict[str, tuple[str, ...]] = {
    "dsa": ("dsa",),
    "oop": ("oop",),
    "dbms": ("dbms", "sql", "sql-server", "mysql"),
    "os": ("os",),
    "cn": ("cn", "network-security"),
    "system-design": ("system-design",),
    "java": ("java",),
    "python": ("python",),
    "cpp": ("cpp",),
    "c": ("c",),
    "javascript": ("javascript", "typescript"),
    "go": ("go",),
    "csharp": ("csharp", "dotnet", "aspnet"),
    "frontend": (
        "frontend",
        "react",
        "nextjs",
        "typescript",
        "tailwind",
        "framer-motion",
        "threejs",
        "html-css",
    ),
    "backend": (
        "backend",
        "fastapi",
        "nodejs",
        "express",
        "spring-boot",
        "dotnet",
        "aspnet",
        "flask",
        "jwt",
        "spring-security",
    ),
    "mobile": ("mobile",),
    "cloud": ("cloud", "azure-ad", "entra-id", "oracle-apex"),
    "devops": ("devops", "github-actions"),
    "linux": ("linux",),
    "git": ("git",),
    "testing": ("testing",),
    "security": ("security", "cybersecurity", "owasp", "network-security"),
    "ml": ("ml", "recommender-systems"),
    "genai": ("genai", "ai-integration", "gemini", "groq", "ollama"),
    "data-engineering": ("data-engineering", "pgvector", "supabase"),
    "data-analysis": ("data-analysis", "openpyxl", "streamlit"),
    "uiux": ("uiux",),
    "agile": ("agile",),
    "communication": ("communication",),
    "aptitude": ("aptitude",),
    "business": ("business",),
    "embedded": ("embedded",),
    "core-engineering": ("core-engineering",),
    "sap": ("sap",),
}


def your_level(skill_id: str, levels: dict[str, int]) -> int:
    sources = SKILL_LEVEL_SOURCES.get(skill_id, (skill_id,))
    return max((levels.get(source, 0) for source in sources), default=0)


def effective_level(
    skill_id: str,
    levels: dict[str, int],
    tracked_levels: dict[str, int] | None = None,
) -> int:
    """Return the best evidence of a skill: resume proof or self-tracked level."""
    resume = your_level(skill_id, levels)
    tracked = int((tracked_levels or {}).get(skill_id, 0))
    return max(resume, tracked)


def level_source(resume_level: int, tracked_level: int | None) -> str:
    """Describe where the effective level came from for the UI."""
    if resume_level and tracked_level:
        return "both"
    if tracked_level:
        return "tracked"
    if resume_level:
        return "resume"
    return "none"


def readiness_summary(
    requirements: Iterable[tuple[str, int]],
    levels: dict[str, int],
    tracked_levels: dict[str, int] | None = None,
) -> tuple[int | None, int, int]:
    total = 0
    earned = 0
    for skill_id, target_level in requirements:
        target = int(target_level)
        total += target
        earned += min(
            effective_level(skill_id, levels, tracked_levels),
            target,
        )
    score = round(earned / total * 100) if total > 0 else None
    return score, earned, total
