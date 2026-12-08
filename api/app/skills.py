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


def readiness_summary(
    requirements: Iterable[tuple[str, int]],
    levels: dict[str, int],
) -> tuple[int | None, int, int]:
    total = 0
    earned = 0
    for skill_id, target_level in requirements:
        target = int(target_level)
        total += target
        earned += min(your_level(skill_id, levels), target)
    score = round(earned / total * 100) if total > 0 else None
    return score, earned, total
