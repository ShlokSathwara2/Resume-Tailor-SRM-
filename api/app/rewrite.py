from __future__ import annotations

import json
import re
from typing import Any, Literal

import httpx

from .config import Settings

Style = Literal["amazon", "google"]
Tense = Literal["past", "present", "other"]
Provider = Literal["deterministic", "gemini", "groq"]

STYLE_BY_ARCHETYPE: dict[str, Style] = {
    "product-sde": "amazon",
    "it-services": "amazon",
    "core-semiconductor": "amazon",
    "cybersecurity": "amazon",
    "bfsi-gcc": "google",
    "consulting": "google",
    "data-ai": "google",
}

FORMULAS: dict[Style, str] = {
    "amazon": "Action + technology + measurable outcome",
    "google": "Accomplished X, measured by Y, by doing Z",
}

# Common acronyms are expanded once, and only when the item already claims the
# expanded term. This mirrors a JD keyword without introducing a new claim.
ACRONYM_EXPANSIONS: dict[str, tuple[str, str]] = {
    "js": ("JavaScript", "JS"),
    "ts": ("TypeScript", "TS"),
    "ml": ("Machine Learning", "ML"),
    "dl": ("Deep Learning", "DL"),
    "nlp": ("Natural Language Processing", "NLP"),
    "dbms": ("Database Management Systems", "DBMS"),
    "oop": ("Object-Oriented Programming", "OOP"),
    "dsa": ("Data Structures and Algorithms", "DSA"),
    "api": ("Application Programming Interface", "API"),
    "rest": ("Representational State Transfer", "REST"),
    "sql": ("Structured Query Language", "SQL"),
    "llm": ("Large Language Model", "LLM"),
    "genai": ("Generative AI", "GenAI"),
    "aws": ("Amazon Web Services", "AWS"),
    "gcp": ("Google Cloud Platform", "GCP"),
    "k8s": ("Kubernetes", "K8s"),
    "ci/cd": ("Continuous Integration/Continuous Deployment", "CI/CD"),
}

TERM_ALIASES: dict[str, list[str]] = {
    "javascript": ["js"],
    "typescript": ["ts"],
    "postgresql": ["postgres", "psql"],
    "machine learning": ["ml"],
    "deep learning": ["dl"],
    "natural language processing": ["nlp"],
    "database management systems": ["dbms"],
    "object-oriented programming": ["oop", "oops"],
    "data structures and algorithms": ["dsa"],
    "kubernetes": ["k8s"],
    "node.js": ["nodejs", "node"],
    "react": ["reactjs", "react.js"],
    "continuous integration": ["ci/cd", "cicd"],
    "large language model": ["llm"],
    "generative ai": ["genai", "gen ai"],
    "amazon web services": ["aws"],
    "google cloud platform": ["gcp"],
    "application programming interface": ["api"],
    "representational state transfer": ["rest"],
    "structured query language": ["sql"],
    "user interface": ["ui"],
    "user experience": ["ux"],
    "power bi": ["powerbi"],
}

# Verb forms used for one-tense normalization. Only the leading verb changes.
_VERB_BASE: dict[str, str] = {}
_VERB_TENSE: dict[str, dict[str, str]] = {
    "build": {"past": "Built", "present": "Build"},
    "develop": {"past": "Developed", "present": "Develop"},
    "create": {"past": "Created", "present": "Create"},
    "design": {"past": "Designed", "present": "Design"},
    "implement": {"past": "Implemented", "present": "Implement"},
    "lead": {"past": "Led", "present": "Lead"},
    "improve": {"past": "Improved", "present": "Improve"},
    "reduce": {"past": "Reduced", "present": "Reduce"},
    "increase": {"past": "Increased", "present": "Increase"},
    "migrate": {"past": "Migrated", "present": "Migrate"},
    "deploy": {"past": "Deployed", "present": "Deploy"},
    "automate": {"past": "Automated", "present": "Automate"},
    "analyze": {"past": "Analyzed", "present": "Analyze"},
    "optimize": {"past": "Optimized", "present": "Optimize"},
    "integrate": {"past": "Integrated", "present": "Integrate"},
    "launch": {"past": "Launched", "present": "Launch"},
    "ship": {"past": "Shipped", "present": "Ship"},
    "write": {"past": "Wrote", "present": "Write"},
    "test": {"past": "Tested", "present": "Test"},
    "maintain": {"past": "Maintained", "present": "Maintain"},
    "support": {"past": "Supported", "present": "Support"},
    "manage": {"past": "Managed", "present": "Manage"},
    "coordinate": {"past": "Coordinated", "present": "Coordinate"},
    "collaborate": {"past": "Collaborated", "present": "Collaborate"},
    "mentor": {"past": "Mentored", "present": "Mentor"},
    "own": {"past": "Owned", "present": "Own"},
    "drive": {"past": "Drove", "present": "Drive"},
    "deliver": {"past": "Delivered", "present": "Deliver"},
    "refactor": {"past": "Refactored", "present": "Refactor"},
    "scale": {"past": "Scaled", "present": "Scale"},
    "monitor": {"past": "Monitored", "present": "Monitor"},
    "document": {"past": "Documented", "present": "Document"},
    "research": {"past": "Researched", "present": "Research"},
    "present": {"past": "Presented", "present": "Present"},
    "win": {"past": "Won", "present": "Win"},
    "achieve": {"past": "Achieved", "present": "Achieve"},
    "earn": {"past": "Earned", "present": "Earn"},
    "run": {"past": "Ran", "present": "Run"},
    "use": {"past": "Used", "present": "Use"},
    "apply": {"past": "Applied", "present": "Apply"},
    "explore": {"past": "Explored", "present": "Explore"},
    "evaluate": {"past": "Evaluated", "present": "Evaluate"},
    "benchmark": {"past": "Benchmarked", "present": "Benchmark"},
    "profile": {"past": "Profiled", "present": "Profile"},
    "secure": {"past": "Secured", "present": "Secure"},
    "audit": {"past": "Audited", "present": "Audit"},
    "validate": {"past": "Validated", "present": "Validate"},
    "verify": {"past": "Verified", "present": "Verify"},
    "tune": {"past": "Tuned", "present": "Tune"},
    "train": {"past": "Trained", "present": "Train"},
    "fine-tune": {"past": "Fine-tuned", "present": "Fine-tune"},
    "visualize": {"past": "Visualized", "present": "Visualize"},
}


def _verb_variants() -> None:
    for base in _VERB_TENSE:
        _VERB_BASE[base] = base
        _VERB_BASE[f"{base}s"] = base
        _VERB_BASE[f"{base}es"] = base
        _VERB_BASE[f"{base}ed"] = base
        _VERB_BASE[f"{base}d"] = base
        _VERB_BASE[f"{base}ing"] = base
        # Common doubled-consonant forms (shipped, planned, dropped).
        if len(base) >= 3 and base[-1] not in "aeiou" and base[-2] in "aeiou":
            _VERB_BASE[f"{base}{base[-1]}ed"] = base
            _VERB_BASE[f"{base}{base[-1]}ing"] = base
        for tense_form in _VERB_TENSE[base].values():
            _VERB_BASE.setdefault(tense_form.lower(), base)


_verb_variants()

COMMON_TOOLS: set[str] = {
    "python",
    "java",
    "javascript",
    "typescript",
    "c++",
    "c#",
    "go",
    "rust",
    "sql",
    "postgresql",
    "mysql",
    "mongodb",
    "redis",
    "kafka",
    "docker",
    "kubernetes",
    "aws",
    "azure",
    "gcp",
    "terraform",
    "jenkins",
    "git",
    "github",
    "linux",
    "react",
    "angular",
    "vue",
    "node.js",
    "django",
    "flask",
    "fastapi",
    "spring",
    "tensorflow",
    "pytorch",
    "pandas",
    "numpy",
    "scikit-learn",
    "spark",
    "hadoop",
    "airflow",
    "graphql",
    "rest",
    "grpc",
    "html",
    "css",
    "tailwind",
    "figma",
    "excel",
    "tableau",
    "power bi",
    "jira",
    "confluence",
    "machine learning",
    "deep learning",
    "natural language processing",
    "computer vision",
    "system design",
    "ci/cd",
    "unit testing",
}

STOPWORDS: set[str] = {
    "a",
    "an",
    "and",
    "as",
    "at",
    "by",
    "for",
    "from",
    "in",
    "into",
    "of",
    "on",
    "or",
    "the",
    "to",
    "with",
    "using",
    "via",
    "that",
    "this",
    "while",
    "which",
    "where",
    "across",
    "through",
    "over",
    "under",
    "within",
    "per",
}

_NUMBER_RE = re.compile(r"\d[\d,]*(?:\.\d+)?\s*(?:%|x\b|k\b|m\b|b\b)?", re.IGNORECASE)
_WORD_RE = re.compile(r"[A-Za-z][A-Za-z0-9.+#/-]*")
_PROPER_RE = re.compile(r"\b[A-Z][A-Za-z0-9.+#-]*\b")
_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{7,}\d)(?!\d)")
_SENTENCE_START_RE = re.compile(r"(^|[.!?]\s+)([A-Za-z])")


def resolve_style(archetype_key: str, requested: str) -> Style:
    if requested in {"amazon", "google"}:
        return requested  # type: ignore[return-value]
    return STYLE_BY_ARCHETYPE.get(archetype_key, "amazon")


def target_tense(item: dict[str, Any]) -> Tense:
    if item.get("is_current"):
        return "present"
    return "past"


def normalize_tense(bullet: str, tense: Tense) -> tuple[str, str | None]:
    match = re.match(r"^([A-Za-z][A-Za-z-]*)(\b.*)$", bullet.strip())
    if not match:
        return bullet, None
    word, rest = match.groups()
    base = _VERB_BASE.get(word.lower())
    if base is None or tense not in {"past", "present"}:
        return bullet, None
    replacement = _VERB_TENSE[base][tense]
    if word[:1].isupper():
        replacement = replacement[:1].upper() + replacement[1:]
    if replacement.lower() == word.lower():
        return bullet, None
    return f"{replacement}{rest}", f"Normalized the leading verb to {tense} tense."


def _claimed_text(item: dict[str, Any]) -> str:
    parts = [
        str(item.get("title") or ""),
        str(item.get("organization") or ""),
        str(item.get("summary") or ""),
        " ".join(str(value) for value in item.get("tags") or []),
        " ".join(
            str(skill.get("name") or "") for skill in item.get("skills") or []
        ),
        " ".join(str(value) for value in item.get("bullets") or []),
    ]
    return " ".join(parts).lower()


def expand_acronyms(
    bullet: str, item: dict[str, Any]
) -> tuple[str, list[str], list[str]]:
    """Expand a known acronym once when the item already claims the term."""
    text = bullet
    claimed = _claimed_text(item)
    expansions: list[str] = []
    mirrors: list[str] = []
    for acronym, (canonical, label) in ACRONYM_EXPANSIONS.items():
        if canonical.lower() in text.lower():
            continue
        if canonical.lower() not in claimed:
            continue
        pattern = re.compile(
            rf"(?<![A-Za-z0-9]){re.escape(acronym.upper())}(?![A-Za-z0-9])"
        )
        if pattern.search(text):
            text = pattern.sub(f"{canonical} ({label})", text, count=1)
            expansions.append(f"{label} → {canonical}")
            mirrors.append(canonical)
    return text, expansions, mirrors


def mirror_keywords(
    bullet: str, item: dict[str, Any], keywords: list[str]
) -> tuple[str, list[str]]:
    text = bullet
    claimed = _claimed_text(item)
    mirrored: list[str] = []
    seen: set[str] = set()

    for keyword in keywords:
        canonical = str(keyword).strip()
        if len(canonical) < 2:
            continue
        lowered = canonical.lower()
        if lowered in seen:
            continue
        seen.add(lowered)
        if lowered not in claimed:
            continue
        if re.search(rf"(?<![a-z0-9]){re.escape(lowered)}(?![a-z0-9])", text.lower()):
            continue
        for alias in TERM_ALIASES.get(lowered, []):
            pattern = re.compile(
                rf"(?<![A-Za-z0-9]){re.escape(alias)}(?![A-Za-z0-9])",
                re.IGNORECASE,
            )
            if pattern.search(text):
                text = pattern.sub(canonical, text, count=1)
                mirrored.append(canonical)
                break
    return text, mirrored


def deterministic_rewrite(
    bullet: str,
    *,
    item: dict[str, Any],
    keywords: list[str],
    tense: Tense,
) -> tuple[str, list[str], list[str], list[str]]:
    """Rephrase without adding claims: tense, acronyms and keyword mirrors."""
    text, change = normalize_tense(bullet, tense)
    changes: list[str] = [change] if change else []

    text, expansions, acronym_mirrors = expand_acronyms(text, item)
    if expansions:
        changes.append("Expanded an acronym once: " + ", ".join(expansions) + ".")

    text, mirrored = mirror_keywords(text, item, keywords)
    if mirrored:
        changes.append("Mirrored JD terms already claimed by this item: " + ", ".join(mirrored) + ".")

    if not changes:
        changes.append("No safe mechanical rewrite found; kept the bullet as written.")

    return text, changes, acronym_mirrors + mirrored, expansions


def _numbers(text: str) -> set[str]:
    found: set[str] = set()
    for match in _NUMBER_RE.findall(text):
        found.add(re.sub(r"[\s,]", "", match).lower())
    return found


def _item_claim_text(item: dict[str, Any]) -> str:
    return " ".join(
        [
            str(item.get("title") or ""),
            str(item.get("organization") or ""),
            str(item.get("summary") or ""),
            " ".join(str(value) for value in item.get("tags") or []),
            " ".join(
                str(skill.get("name") or "") for skill in item.get("skills") or []
            ),
            str(item.get("metric") or ""),
            str(item.get("metric_how_measured") or ""),
            " ".join(str(value) for value in item.get("bullets") or []),
        ]
    ).lower()


def _term_present(term: str, text: str) -> bool:
    pattern = rf"(?<![a-z0-9]){re.escape(term.lower())}(?:s|es)?(?![a-z0-9])"
    return re.search(pattern, text.lower()) is not None


def _proper_noun_violations(
    original: str, suggested: str, item: dict[str, Any]
) -> list[dict[str, str]]:
    allowed = set(_WORD_RE.findall(_item_claim_text(item) + " " + original.lower()))
    allowed = {word.lower() for word in allowed}
    allowed_verbs = set(_VERB_TENSE)
    violations: list[dict[str, str]] = []

    first_word_skipped = False
    for match in _PROPER_RE.finditer(suggested):
        token = match.group(0)
        if not first_word_skipped:
            first_word_skipped = True
            continue
        lowered = token.lower()
        if lowered in allowed or lowered in STOPWORDS or lowered in allowed_verbs:
            continue
        if lowered.rstrip("s") in allowed:
            continue
        # All-caps acronyms and camel-case tokens are the strongest signal of a
        # tool/entity that the bullet did not previously claim.
        looks_like_tech = (
            token.isupper()
            or any(char.isupper() for char in token[1:])
            or lowered in COMMON_TOOLS
        )
        if looks_like_tech:
            violations.append(
                {
                    "kind": "entity",
                    "value": token,
                    "message": f"“{token}” was not present in the original claim.",
                }
            )

    return violations


def validate_rewrite(
    original: str,
    suggested: str,
    item: dict[str, Any],
    skill_lexicon: set[str] | None = None,
) -> list[dict[str, str]]:
    """Return guardrail violations for a proposed rewrite.

    Rules: no new numbers, tools, skills or named entities. Acronym expansions
    are allowed because the expanded name is already claimed by the item.
    """
    violations: list[dict[str, str]] = []

    allowed_numbers = _numbers(original) | _numbers(
        f"{item.get('metric') or ''} {item.get('metric_how_measured') or ''}"
    )
    for number in sorted(_numbers(suggested) - allowed_numbers):
        violations.append(
            {
                "kind": "number",
                "value": number,
                "message": f"“{number}” is not in the original claim or its metric.",
            }
        )

    original_lower = original.lower()
    claims = _item_claim_text(item)
    skill_terms = {term.lower() for term in (skill_lexicon or set())}
    lexicon = COMMON_TOOLS | skill_terms
    for term in sorted(lexicon):
        if len(term) < 2:
            continue
        if not _term_present(term, suggested):
            continue
        if _term_present(term, original_lower) or _term_present(term, claims):
            continue
        kind = "skill" if term in skill_terms else "tool"
        violations.append(
            {
                "kind": kind,
                "value": term,
                "message": f"“{term}” is not claimed by this item.",
            }
        )

    violations.extend(_proper_noun_violations(original, suggested, item))
    return violations


def redact_personal(text: str) -> tuple[str, dict[str, list[str]]]:
    """Mask emails and phone numbers before sending text to a provider."""
    replacements: dict[str, list[str]] = {"[email]": [], "[phone]": []}

    def swap_email(match: re.Match[str]) -> str:
        replacements["[email]"].append(match.group(0))
        return "[email]"

    def swap_phone(match: re.Match[str]) -> str:
        digits = re.sub(r"\D", "", match.group(0))
        if not 10 <= len(digits) <= 15:
            return match.group(0)
        replacements["[phone]"].append(match.group(0))
        return "[phone]"

    redacted = _EMAIL_RE.sub(swap_email, text)
    redacted = _PHONE_RE.sub(swap_phone, redacted)
    return redacted, replacements


def restore_personal(text: str, replacements: dict[str, list[str]]) -> str:
    restored = text
    for placeholder, values in replacements.items():
        for value in values:
            restored = restored.replace(placeholder, value, 1)
    return restored


def select_provider(settings: Settings, requested: str) -> Provider:
    if requested == "deterministic":
        return "deterministic"
    if settings.gemini_api_key:
        return "gemini"
    if settings.groq_api_key:
        return "groq"
    return "deterministic"


def _prompt(
    *,
    bullet: str,
    item: dict[str, Any],
    keywords: list[str],
    style: Style,
    tense: Tense,
) -> str:
    skills = ", ".join(
        str(skill.get("name") or "") for skill in item.get("skills") or []
    )
    tags = ", ".join(str(value) for value in item.get("tags") or [])
    style_line = (
        "Use an Amazon-style bullet: strong action verb, the technology already "
        "named in the original, and the measurable outcome only if it exists."
        if style == "amazon"
        else "Use the X-Y-Z structure (accomplished X, measured by Y, by doing Z) "
        "only for the parts that exist in the original. Never invent Y."
    )
    return (
        "You are a resume bullet editor. Rewrite ONE existing bullet.\n"
        "HARD RULES:\n"
        "- Only rephrase and reorder facts present in the original bullet and item context.\n"
        "- Never add or change numbers, percentages, metrics, dates, companies, tools, "
        "skills, technologies or outcomes.\n"
        "- If the bullet has no metric, do not invent one.\n"
        f"- Use only {tense} tense, consistently.\n"
        "- Start with a strong action verb. No first person or pronouns. One bullet only.\n"
        f"- {style_line}\n"
        f"- JD keywords that may be mirrored only if already claimed: {', '.join(keywords[:12])}\n"
        "- Max 320 characters. Return JSON only: "
        '{"suggested": "...", "changes": ["short note"]}\n\n'
        f"ITEM TITLE: {item.get('title') or ''}\n"
        f"ORGANIZATION: {item.get('organization') or ''}\n"
        f"SKILLS: {skills}\n"
        f"TAGS: {tags}\n"
        f"ITEM METRIC: {item.get('metric') or ''}\n"
        f"METRIC METHOD: {item.get('metric_how_measured') or ''}\n"
        f"ORIGINAL BULLET: {bullet}\n"
    )


def _parse_suggested(raw: str) -> str | None:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        payload = json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None
    suggested = payload.get("suggested")
    return suggested.strip() if isinstance(suggested, str) and suggested.strip() else None


async def _call_gemini(
    settings: Settings, prompt: str
) -> tuple[str | None, str | None]:
    if not settings.gemini_api_key:
        return None, "gemini key missing"
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "maxOutputTokens": 500,
        },
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.rewrite_timeout_seconds
        ) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": settings.gemini_api_key},
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text")
        )
        return _parse_suggested(text) if isinstance(text, str) else None, None
    except Exception as exc:  # noqa: BLE001 - provider failures fall back safely
        return None, type(exc).__name__


async def _call_groq(
    settings: Settings, prompt: str
) -> tuple[str | None, str | None]:
    if not settings.groq_api_key:
        return None, "groq key missing"
    payload = {
        "model": settings.groq_model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": "You rewrite resume bullets under strict honesty rules.",
            },
            {"role": "user", "content": prompt},
        ],
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.rewrite_timeout_seconds
        ) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.groq_api_key}"},
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
        text = data.get("choices", [{}])[0].get("message", {}).get("content")
        return _parse_suggested(text) if isinstance(text, str) else None, None
    except Exception as exc:  # noqa: BLE001 - provider failures fall back safely
        return None, type(exc).__name__


async def propose_with_provider(
    settings: Settings,
    provider: Provider,
    prompt: str,
) -> tuple[str | None, str | None]:
    if provider == "gemini":
        return await _call_gemini(settings, prompt)
    if provider == "groq":
        return await _call_groq(settings, prompt)
    return None, None


def _tense_of(text: str) -> Tense:
    match = re.match(r"^([A-Za-z][A-Za-z-]*)", text.strip())
    if not match:
        return "other"
    base = _VERB_BASE.get(match.group(1).lower())
    if base is None:
        return "other"
    past = _VERB_TENSE[base]["past"].lower()
    present = _VERB_TENSE[base]["present"].lower()
    lowered = match.group(1).lower()
    if lowered == past or (lowered == base and lowered.endswith("ed")):
        return "past"
    if lowered == present or lowered == base:
        return "present"
    return "other"


def has_metric(bullet: str) -> bool:
    return bool(_NUMBER_RE.search(bullet))


async def rewrite_item_bullets(
    *,
    item: dict[str, Any],
    keywords: list[str],
    archetype_key: str,
    requested_style: str,
    requested_provider: str,
    settings: Settings,
    skill_lexicon: set[str] | None = None,
) -> dict[str, Any]:
    """Suggest rewrites for every bullet in one item. Read-only and pure.

    The master-resume row is never mutated. LLM suggestions are validated by the
    same guardrails as deterministic suggestions; violations block the rewrite.
    """
    style = resolve_style(archetype_key, requested_style)
    tense = target_tense(item)
    selected_provider = select_provider(settings, requested_provider)
    active_provider: Provider = selected_provider
    provider_failure_noted = False
    bullets = [str(value) for value in item.get("bullets") or []]
    results: list[dict[str, Any]] = []
    notes: list[str] = []

    if not bullets:
        notes.append("This item has no bullets to rewrite.")

    for index, original in enumerate(bullets):
        suggested, changes, mirrors, expansions = deterministic_rewrite(
            original,
            item=item,
            keywords=keywords,
            tense=tense,
        )
        used_provider: Provider = "deterministic"
        raw_suggestion: str | None = None
        violations: list[dict[str, str]] = []

        if active_provider != "deterministic":
            prompt_text = _prompt(
                bullet=original,
                item=item,
                keywords=keywords,
                style=style,
                tense=tense,
            )
            prompt, replacements = redact_personal(prompt_text)
            candidate, failure = await propose_with_provider(
                settings, active_provider, prompt
            )
            if failure:
                if not provider_failure_noted:
                    notes.append(
                        f"{active_provider} was unavailable ({failure}); deterministic suggestions were used."
                    )
                    provider_failure_noted = True
                active_provider = "deterministic"
            elif candidate:
                restored = restore_personal(candidate, replacements)
                violations = validate_rewrite(
                    original, restored, item, skill_lexicon
                )
                if violations:
                    raw_suggestion = restored
                    suggested = original
                    used_provider = active_provider
                    changes = [
                        "Blocked by the honesty guardrail; the original bullet was kept."
                    ]
                    mirrors = []
                    expansions = []
                else:
                    suggested = restored
                    used_provider = active_provider
                    changes = ["Rewritten by the provider; honesty guardrail passed."]
                    mirrors = []
                    expansions = []
            else:
                if not provider_failure_noted:
                    notes.append(
                        f"{active_provider} returned no usable suggestion; deterministic suggestions were used."
                    )
                    provider_failure_noted = True
                active_provider = "deterministic"

        if used_provider == "deterministic":
            deterministic_violations = validate_rewrite(
                original, suggested, item, skill_lexicon
            )
            if deterministic_violations:
                violations = deterministic_violations
                raw_suggestion = suggested
                suggested = original

        blocked = bool(violations)
        results.append(
            {
                "index": index,
                "original": original,
                "suggested": suggested,
                "raw_suggestion": raw_suggestion,
                "blocked": blocked,
                "violations": violations,
                "changes": changes,
                "keyword_mirrors": mirrors,
                "acronym_expansions": expansions,
                "tense": _tense_of(suggested),
                "metric_present": has_metric(original),
                "provider": used_provider,
            }
        )

    if not any(result["metric_present"] for result in results):
        notes.append(
            "No bullet carries a measurable outcome. The engine will not invent one; add a real metric in the master resume if you have it."
        )

    notes.append(
        "Preview only. Approving a rewrite in the UI does not edit the master resume or any saved JD."
    )

    used_providers = {result["provider"] for result in results}
    final_provider: Provider = (
        selected_provider
        if selected_provider in used_providers
        else "deterministic"
    )

    return {
        "style": style,
        "formula": FORMULAS[style],
        "tense": tense,
        "provider": final_provider,
        "bullets": results,
        "notes": notes,
    }
