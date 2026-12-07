from __future__ import annotations

from collections import Counter
from typing import Any, Callable

Check = dict[str, Any]
Item = dict[str, Any]


def _skill_level(ctx: dict[str, Any], *skill_ids: str) -> int:
    levels: dict[str, int] = ctx["levels"]
    return max((levels.get(skill_id, 0) for skill_id in skill_ids), default=0)


def _has_skill(ctx: dict[str, Any], minimum: int, *skill_ids: str) -> bool:
    return _skill_level(ctx, *skill_ids) >= minimum


def _count(ctx: dict[str, Any], kind: str) -> int:
    return int(ctx["counts"].get(kind, 0))


def _items_of(ctx: dict[str, Any], *kinds: str) -> list[Item]:
    return [item for item in ctx["items"] if item["kind"] in kinds]


def _has_any_skill(item: Item, *skill_ids: str) -> bool:
    return any(skill_id in item["skills"] for skill_id in skill_ids)


def _check(label: str, passed: bool, detail: str) -> Check:
    return {"label": label, "passed": passed, "detail": detail}


def _metric_quality(ctx: dict[str, Any], *, minimum: int = 2) -> Check:
    with_metric = [item for item in ctx["items"] if item.get("metric")]
    missing = [
        item["title"]
        for item in with_metric
        if not item.get("metric_how_measured")
    ]
    documented = len(with_metric) - len(missing)
    passed = documented >= minimum and not missing
    if not with_metric:
        detail = "Add at least two measurable proof points."
    elif missing:
        detail = f"{documented} documented; missing how-measured on {len(missing)}."
    else:
        detail = f"{documented} measurable proof points documented."
    return _check(
        "Metrics have a measurement method",
        passed,
        detail,
    )


def _product_sde(ctx: dict[str, Any]) -> list[Check]:
    projects = _count(ctx, "project")
    linked = len([item for item in _items_of(ctx, "project") if item.get("url")])
    metrics = len(
        [
            item
            for item in _items_of(ctx, "project", "research")
            if item.get("metric") and item.get("metric_how_measured")
        ]
    )
    return [
        _check(
            "Education with graduation month",
            ctx["education_graduation"],
            "Graduation month present." if ctx["education_graduation"] else "Add an education item with end month.",
        ),
        _check(
            "At least one experience",
            _count(ctx, "experience") >= 1,
            f"{_count(ctx, 'experience')} experience item(s).",
        ),
        _check(
            "At least three projects",
            projects >= 3,
            f"{projects} project(s).",
        ),
        _check(
            "Every project has a proof link",
            projects >= 3 and linked == projects,
            f"{linked}/{projects} projects linked.",
        ),
        _check(
            "DSA at L3+",
            _has_skill(ctx, 3, "dsa"),
            f"Current level: L{_skill_level(ctx, 'dsa') or 0}.",
        ),
        _check(
            "System design at L2+",
            _has_skill(ctx, 2, "system-design"),
            f"Current level: L{_skill_level(ctx, 'system-design') or 0}.",
        ),
        _check(
            "Frontend or backend at L3+",
            _has_skill(
                ctx,
                3,
                "react",
                "nextjs",
                "typescript",
                "html-css",
                "fastapi",
                "spring-boot",
                "nodejs",
                "express",
                "flask",
                "aspnet",
            ),
            "At least one strong build skill.",
        ),
        _check(
            "Two documented project/research metrics",
            metrics >= 2,
            f"{metrics} documented metric(s).",
        ),
    ]


def _bfsi_gcc(ctx: dict[str, Any]) -> list[Check]:
    db_level = _skill_level(ctx, "sql", "dbms", "mysql", "sql-server")
    language_level = _skill_level(ctx, "java", "python")
    backend_project = any(
        _has_any_skill(
            item,
            "sql",
            "dbms",
            "mysql",
            "sql-server",
            "fastapi",
            "spring-boot",
            "express",
            "aspnet",
        )
        for item in _items_of(ctx, "project")
    )
    return [
        _check(
            "At least one experience",
            _count(ctx, "experience") >= 1,
            f"{_count(ctx, 'experience')} experience item(s).",
        ),
        _check(
            "SQL/DBMS at L3+",
            db_level >= 3,
            f"Current level: L{db_level or 0}.",
        ),
        _check(
            "Java or Python at L3+",
            language_level >= 3,
            f"Current level: L{language_level or 0}.",
        ),
        _check(
            "DSA at L2+",
            _has_skill(ctx, 2, "dsa"),
            f"Current level: L{_skill_level(ctx, 'dsa') or 0}.",
        ),
        _check(
            "A project with SQL or backend evidence",
            backend_project,
            "At least one project proves the stack." if backend_project else "Add a project with SQL/backend skills.",
        ),
        _metric_quality(ctx),
    ]


def _consulting(ctx: dict[str, Any]) -> list[Check]:
    project_metrics = len(
        [
            item
            for item in _items_of(ctx, "project")
            if item.get("metric") and item.get("metric_how_measured")
        ]
    )
    return [
        _check(
            "At least one experience",
            _count(ctx, "experience") >= 1,
            f"{_count(ctx, 'experience')} experience item(s).",
        ),
        _check(
            "Communication at L3+",
            _has_skill(ctx, 3, "communication"),
            f"Current level: L{_skill_level(ctx, 'communication') or 0}.",
        ),
        _check(
            "Data analysis at L2+",
            _has_skill(ctx, 2, "data-analysis"),
            f"Current level: L{_skill_level(ctx, 'data-analysis') or 0}.",
        ),
        _check(
            "Two projects with documented impact",
            project_metrics >= 2,
            f"{project_metrics} project metric(s) documented.",
        ),
        _check(
            "At least one certification",
            _count(ctx, "certification") >= 1,
            f"{_count(ctx, 'certification')} certification(s).",
        ),
        _metric_quality(ctx),
    ]


def _it_services(ctx: dict[str, Any]) -> list[Check]:
    return [
        _check(
            "One language at L2+",
            _has_skill(ctx, 2, "java", "python", "c", "cpp", "csharp", "javascript"),
            "Java, Python, C/C++, C# or JavaScript.",
        ),
        _check(
            "SQL/DBMS at L2+",
            _has_skill(ctx, 2, "sql", "dbms", "mysql", "sql-server"),
            f"Current level: L{_skill_level(ctx, 'sql', 'dbms', 'mysql', 'sql-server') or 0}.",
        ),
        _check(
            "OOP at L2+",
            _has_skill(ctx, 2, "oop"),
            f"Current level: L{_skill_level(ctx, 'oop') or 0}.",
        ),
        _check(
            "DSA at L2+",
            _has_skill(ctx, 2, "dsa"),
            f"Current level: L{_skill_level(ctx, 'dsa') or 0}.",
        ),
        _check(
            "At least one certification",
            _count(ctx, "certification") >= 1,
            f"{_count(ctx, 'certification')} certification(s).",
        ),
        _check(
            "At least two projects",
            _count(ctx, "project") >= 2,
            f"{_count(ctx, 'project')} project(s).",
        ),
    ]


def _data_ai(ctx: dict[str, Any]) -> list[Check]:
    ai_projects = len(
        [
            item
            for item in _items_of(ctx, "project")
            if _has_any_skill(item, "ml", "ai-integration", "gemini", "data-analysis")
        ]
    )
    return [
        _check(
            "Python at L3+",
            _has_skill(ctx, 3, "python"),
            f"Current level: L{_skill_level(ctx, 'python') or 0}.",
        ),
        _check(
            "ML or AI integration at L3+",
            _has_skill(ctx, 3, "ml", "ai-integration"),
            f"Current level: L{_skill_level(ctx, 'ml', 'ai-integration') or 0}.",
        ),
        _check(
            "Data analysis at L2+",
            _has_skill(ctx, 2, "data-analysis"),
            f"Current level: L{_skill_level(ctx, 'data-analysis') or 0}.",
        ),
        _check(
            "Two AI/data projects",
            ai_projects >= 2,
            f"{ai_projects} AI/data project(s).",
        ),
        _check(
            "At least one research item",
            _count(ctx, "research") >= 1,
            f"{_count(ctx, 'research')} research item(s).",
        ),
        _metric_quality(ctx),
    ]


def _cybersecurity(ctx: dict[str, Any]) -> list[Check]:
    security_proof = any(
        _has_any_skill(item, "cybersecurity", "network-security")
        and item.get("metric")
        and item.get("metric_how_measured")
        for item in _items_of(ctx, "project", "research")
    )
    return [
        _check(
            "At least one research item",
            _count(ctx, "research") >= 1,
            f"{_count(ctx, 'research')} research item(s).",
        ),
        _check(
            "Cybersecurity at L3+",
            _has_skill(ctx, 3, "cybersecurity"),
            f"Current level: L{_skill_level(ctx, 'cybersecurity') or 0}.",
        ),
        _check(
            "Computer networks at L2+",
            _has_skill(ctx, 2, "cn"),
            f"Current level: L{_skill_level(ctx, 'cn') or 0}.",
        ),
        _check(
            "Python at L2+",
            _has_skill(ctx, 2, "python"),
            f"Current level: L{_skill_level(ctx, 'python') or 0}.",
        ),
        _check(
            "A security project/research with a documented metric",
            security_proof,
            "Metric and measurement method found." if security_proof else "Add a security item with a documented metric.",
        ),
        _metric_quality(ctx),
    ]


def _core_semiconductor(ctx: dict[str, Any]) -> list[Check]:
    return [
        _check(
            "C or C++ at L2+",
            _has_skill(ctx, 2, "c", "cpp"),
            f"Current level: L{_skill_level(ctx, 'c', 'cpp') or 0}.",
        ),
        _check(
            "A project with C/C++ evidence",
            any(_has_any_skill(item, "c", "cpp") for item in _items_of(ctx, "project")),
            "Add a project if targeting embedded/core roles.",
        ),
    ]


ARCHETYPES: list[dict[str, Any]] = [
    {
        "key": "product-sde",
        "label": "Product / SDE",
        "description": "DSA-first, projects lead, one-page intern resume.",
        "active": True,
        "builder": _product_sde,
    },
    {
        "key": "bfsi-gcc",
        "label": "BFSI / GCC",
        "description": "SQL, Java/Python and data-integrity evidence.",
        "active": True,
        "builder": _bfsi_gcc,
    },
    {
        "key": "consulting",
        "label": "Consulting / Big 4",
        "description": "Impact-first, SQL and stakeholder communication.",
        "active": True,
        "builder": _consulting,
    },
    {
        "key": "it-services",
        "label": "IT Services",
        "description": "ATS-simple, language + OOP + SQL + certifications.",
        "active": True,
        "builder": _it_services,
    },
    {
        "key": "data-ai",
        "label": "Data / AI",
        "description": "Portfolio-first, Python + ML metrics + research.",
        "active": True,
        "builder": _data_ai,
    },
    {
        "key": "cybersecurity",
        "label": "Cybersecurity",
        "description": "Research, networks and security tooling evidence.",
        "active": True,
        "builder": _cybersecurity,
    },
    {
        "key": "core-semiconductor",
        "label": "Core / Semiconductor",
        "description": "Hidden by default for CSE; kept for embedded-adjacent roles.",
        "active": False,
        "builder": _core_semiconductor,
    },
]


def build_readiness(items: list[Item]) -> list[dict[str, Any]]:
    counts = Counter(item["kind"] for item in items)
    levels: dict[str, int] = {}
    for item in items:
        for skill_id, level in item["skills"].items():
            levels[skill_id] = max(levels.get(skill_id, 0), level)

    ctx: dict[str, Any] = {
        "items": items,
        "counts": counts,
        "levels": levels,
        "education_graduation": any(
            item["kind"] == "education" and bool(item.get("end_date"))
            for item in items
        ),
    }

    out: list[dict[str, Any]] = []
    for archetype in ARCHETYPES:
        builder: Callable[[dict[str, Any]], list[Check]] = archetype["builder"]
        checks = builder(ctx)
        passed = sum(1 for check in checks if check["passed"])
        score = round((passed / len(checks)) * 100) if checks else 0
        out.append(
            {
                "key": archetype["key"],
                "label": archetype["label"],
                "description": archetype["description"],
                "active": archetype["active"],
                "score": score,
                "checks": checks,
            }
        )
    return out
