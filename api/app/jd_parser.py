from __future__ import annotations

import re
from typing import Any, Literal

from .jd_taxonomy import load_taxonomy

Section = Literal["required", "preferred", "other"]
Signal = Literal["required", "preferred", "mentioned"]


class JDParseError(ValueError):
    """Raised when the pasted text is not a usable job description."""


_HEADING_RULES: tuple[tuple[str, Section], ...] = (
    ("mandatory technical & functional skills", "required"),
    ("mandatory technical and functional skills", "required"),
    ("generative ai (genai) expectations", "required"),
    ("the skills that are key to this role", "required"),
    ("required qualifications", "required"),
    ("basic qualifications", "required"),
    ("minimum qualifications", "required"),
    ("required skills", "required"),
    ("skills required", "required"),
    ("core technical skills", "required"),
    ("technical skills", "required"),
    ("skill requirements", "required"),
    ("what we're looking for", "required"),
    ("what you'll need", "required"),
    ("minimum requirements", "required"),
    ("must have", "required"),
    ("must-have", "required"),
    ("requirements", "required"),
    ("qualifications", "required"),
    ("skillset", "required"),
    ("skills", "required"),
    ("preferred qualifications", "preferred"),
    ("preferred skills", "preferred"),
    ("nice to have skills", "preferred"),
    ("nice to have", "preferred"),
    ("nice-to-have", "preferred"),
    ("good to have exposure on", "preferred"),
    ("good to have", "preferred"),
    ("desired skills", "preferred"),
    ("additional skills", "preferred"),
    ("bonus / nice-to-have", "preferred"),
    ("preferred", "preferred"),
    ("desired", "preferred"),
    ("bonus", "preferred"),
    ("key responsibilities", "other"),
    ("responsibilities", "other"),
    ("about the role", "other"),
    ("about us", "other"),
    ("job description", "other"),
    ("why join us", "other"),
    ("benefits", "other"),
    ("how to apply", "other"),
    ("company", "other"),
    ("apply", "other"),
    ("who you are", "required"),
    ("eligibility", "other"),
)
_HEADING_RULES = tuple(
    sorted(_HEADING_RULES, key=lambda item: len(item[0]), reverse=True)
)

_META_RE = re.compile(
    r"^(role|job title|position|title|job location|work location|location)\s*:\s*(.*)$",
    re.IGNORECASE,
)
_PREFERENCE_MARKERS = re.compile(
    r"\b(preferred|preferably|nice to have|good to have|desirable|is an advantage|"
    r"is a plus|a plus|bonus|advantageous)\b",
    re.IGNORECASE,
)
_ROLE_WORDS = re.compile(
    r"\b(intern|internship|engineer|developer|analyst|consultant|scientist|architect|"
    r"manager|designer|administrator|specialist|trainee|associate|lead|sde|sdet)\b",
    re.IGNORECASE,
)
_INTERN_RE = re.compile(r"\b(intern|internship|summer intern|apprentice|co-op)\b", re.IGNORECASE)
_FTE_RE = re.compile(r"\b(full[-\s]?time|permanent|fte|fresher|graduate engineer trainee)\b", re.IGNORECASE)
_YEARS_RE = re.compile(r"(\d{1,2})\s*\+?\s*(?:years?|yrs?)", re.IGNORECASE)
_CGPA_RE = re.compile(
    r"(?:cgpa|gpa)\s*(?:of|:)?\s*(\d{1,2}(?:\.\d{1,2})?)"
    r"|(?:minimum|min)\s*(?:cgpa|gpa)\s*(?:of|:)?\s*(\d{1,2}(?:\.\d{1,2})?)"
    r"|(\d{1,2}(?:\.\d{1,2})?)\s*(?:cgpa|gpa)\b",
    re.IGNORECASE,
)
_PERCENT_RE = re.compile(r"(\d{2,3}(?:\.\d{1,2})?)\s*%")
_BACKLOG_RE = re.compile(
    r"\b(?:no|zero|0)\s+(?:active\s+)?backlogs?\b"
    r"|\b(?:maximum|max|up to)\s+(?:of\s+)?(\d+)\s+(?:active\s+)?backlogs?\b"
    r"|\b(\d+)\s+(?:active\s+)?backlogs?\s+(?:allowed|permitted)\b",
    re.IGNORECASE,
)
_GRAD_YEAR_RE = re.compile(
    r"\b(20(?:2[4-9]|3[0-5]))\b(?=[^.\n]{0,60}\b(?:graduat|batch|passing|pass out|passed out)\b)"
    r"|\b(?:graduat(?:ing|ion)?|batch|passing|pass out|passed out)\b[^.\n]{0,60}\b(20(?:2[4-9]|3[0-5]))\b",
    re.IGNORECASE,
)
_ELIGIBILITY_KEYWORDS = re.compile(
    r"\b(eligib\w*|cgpa|gpa|cpi|percentage|backlog\w*|branch\w*|b\.?\s?tech|"
    r"b\.?\s?e\.?|graduat\w*|batch of 20\d\d|passing out|fresher|"
    r"only candidates|minimum|must have|years? of experience)\b",
    re.IGNORECASE,
)
_CITY_RE = re.compile(
    r"\b(Bengaluru|Bangalore|Hyderabad|Pune|Chennai|Mumbai|Delhi|New Delhi|"
    r"Gurugram|Gurgaon|Noida|Kolkata|Ahmedabad|Coimbatore|Jaipur|Indore|"
    r"Chandigarh|Trivandrum|Thiruvananthapuram|Kochi|Mangalore|Mysore|"
    r"Remote|Hybrid|On-?site)\b",
    re.IGNORECASE,
)
_LOCATION_LINE_RE = re.compile(
    r"^\s*(?:job\s+|work\s+)?location\s*[:\-]\s*(.+)$"
    r"|^\s*based\s+in\s+(.+)$",
    re.IGNORECASE,
)
_BRANCH_TERMS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("CSE", ("cse", "computer science", "computer science and engineering", "cs")),
    ("IT", ("it", "information technology")),
    ("ECE", ("ece", "electronics and communication")),
    ("EEE", ("eee", "electrical and electronics")),
    ("Mechanical", ("mechanical", "mech")),
    ("Civil", ("civil",)),
    ("AI/ML", ("ai", "aiml", "artificial intelligence", "machine learning")),
    ("Data Science", ("data science", "ds")),
)


def _clean_line(line: str) -> str:
    return re.sub(r"[ \t]+", " ", line).strip(" \t-•◦▪●")


def _normalize(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
    text = re.sub(r"[\u2022\u25e6\u25aa\u25cf\u2023\u2043]", "\n- ", text)
    text = re.sub(r"[ \t]+", " ", text)

    # Split headings that are glued to their content, e.g. "Required Skills:Python".
    # Use one longest-first alternation so "Required Skills" is not split at
    # the inner word "Skills".
    inline_headings = [
        phrase
        for phrase, _section in _HEADING_RULES
        if " " in phrase and phrase not in {"bonus / nice-to-have", "good to have exposure on"}
    ]
    if inline_headings:
        alternation = "|".join(
            re.escape(phrase)
            for phrase in sorted(inline_headings, key=len, reverse=True)
        )
        pattern = re.compile(
            rf"(?i)(?<![\w])({alternation})\s*:",
        )
        text = pattern.sub(lambda match: "\n" + match.group(1) + ":", text)

    # Two portal JDs glue these subheadings to the next word.
    text = re.sub(
        r"(?i)(Bonus\s*/\s*Nice-to-Have)(?=[A-Z])",
        r"\n\1\n",
        text,
    )
    text = re.sub(
        r"(?i)(Good to have exposure on)(?=[A-Z])",
        r"\n\1\n",
        text,
    )

    # Keep labelled sub-sections on their own line. Portal JDs often glue
    # "Role:", "Programming Languages:" and the next sentence together.
    subheadings = (
        "Programming Languages",
        "Data Tools",
        "Cloud Platforms",
        "Database Management",
        "AI/ML Concepts",
        "Generative AI (GenAI) Expectations",
        "Tool/Skill",
    )
    for label in subheadings:
        text = re.sub(
            rf"(?i)(?<![\n])({re.escape(label)})\s*:",
            lambda match: "\n" + match.group(1) + ":",
            text,
        )
    text = re.sub(
        r"(?i)(?<![\w\n])(Role|Job Title|Position|Title)\s*:",
        lambda match: "\n" + match.group(1) + ":",
        text,
    )
    return text


def _match_heading(line: str) -> tuple[Section, str] | None:
    stripped = line.strip()
    for phrase, section in _HEADING_RULES:
        pattern = re.compile(
            rf"^{re.escape(phrase)}\s*:?\s*(.*)$",
            re.IGNORECASE,
        )
        match = pattern.match(stripped)
        if match:
            remainder = match.group(1) or ""
            return section, remainder.strip()
    return None


def _effective_section(line: str, section: Section) -> Section:
    if section == "other":
        return "other"
    if _PREFERENCE_MARKERS.search(line):
        return "preferred"
    return section


def _split_chunks(line: str) -> list[str]:
    # Do not split the dot in ".NET" or "Node.js"; only split at a sentence
    # boundary that follows a word character or a closing parenthesis.
    chunks = re.split(r"(?<=[A-Za-z0-9)][.!?])\s*(?=[A-Z])|\s*;\s*", line)
    return [_clean_line(chunk) for chunk in chunks if _clean_line(chunk)]


def _extract_sections(text: str) -> tuple[list[tuple[Section, str]], list[str]]:
    sections: list[tuple[Section, str]] = []
    headings: list[str] = []
    current: Section = "other"

    for raw_line in text.splitlines():
        line = _clean_line(raw_line)
        if not line:
            continue

        meta = _META_RE.match(line)
        if meta:
            # Location is handled by the location extractor; role/title by the title extractor.
            continue

        heading = _match_heading(line)
        if heading is not None:
            section, remainder = heading
            headings.append(line)
            current = section
            if remainder:
                meta = _META_RE.match(remainder)
                if meta:
                    continue
                sections.append((current, remainder))
            continue

        sections.append((current, line))

    return sections, headings


def _extract_title(text: str, sections: list[tuple[Section, str]], hint: str | None) -> str | None:
    if hint and hint.strip():
        return _clean_line(hint)[:160]

    for raw_line in text.splitlines():
        line = _clean_line(raw_line)
        meta = _META_RE.match(line)
        if meta:
            value = _clean_line(meta.group(2))
            if value:
                return value[:160]

    for _section, line in sections:
        if _match_heading(line) is not None:
            continue
        if len(line) > 120 or len(line.split()) > 14:
            continue
        if _ROLE_WORDS.search(line) and not line.lower().startswith(("about ", "we ", "the ")):
            return line[:160]
    return None


def _employment_type(text: str, title: str | None) -> str:
    haystack = f"{title or ''}\n{text}"
    if _INTERN_RE.search(haystack):
        return "intern"
    if _FTE_RE.search(haystack):
        return "fte"
    if title and _ROLE_WORDS.search(title):
        return "fte"
    return "unknown"


def _seniority(text: str, title: str | None, employment: str) -> str:
    if employment == "intern":
        return "intern"
    haystack = f"{title or ''}\n{text}".lower()
    if re.search(r"\b(principal|staff|architect|manager|head of|director)\b", haystack):
        return "lead"
    if re.search(r"\b(senior|sr\.?|lead)\b", haystack):
        return "senior"
    if re.search(
        r"\b(junior|jr\.?|associate|entry[-\s]?level|fresher|graduate|trainee|"
        r"sde[-\s]?1|engineer[-\s]?i|analyst)\b",
        haystack,
    ):
        return "entry"
    years = [int(value) for value in _YEARS_RE.findall(haystack)]
    if years:
        if max(years) >= 5:
            return "senior"
        if max(years) >= 3:
            return "mid"
        return "entry"
    return "unknown"


def _extract_location(text: str) -> tuple[str | None, str]:
    location: str | None = None
    for line in text.splitlines():
        match = _LOCATION_LINE_RE.match(line)
        if not match:
            continue
        value = _clean_line(match.group(1) or match.group(2) or "")
        if value:
            location = value[:160]
            break

    if location is None:
        # Only use a city mention when it appears in a location-like context.
        for line in text.splitlines():
            lowered = line.lower()
            if "location" in lowered or "based in" in lowered or "work from" in lowered:
                city = _CITY_RE.search(line)
                if city:
                    location = city.group(1)
                    break

    lowered = text.lower()
    if re.search(r"\bhybrid\b", lowered):
        mode = "hybrid"
    elif re.search(r"\b(remote|work from home|wfh)\b", lowered):
        mode = "remote"
    elif re.search(r"\b(on-?site|in-office|in office)\b", lowered):
        mode = "onsite"
    else:
        mode = "unknown"

    return location, mode


def _split_sentences(text: str) -> list[str]:
    chunks = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [_clean_line(chunk) for chunk in chunks if _clean_line(chunk)]


def _extract_eligibility(text: str) -> dict[str, Any]:
    lines: list[str] = []
    seen: set[str] = set()
    for sentence in _split_sentences(text):
        if len(sentence) > 360:
            sentence = sentence[:360].rsplit(" ", 1)[0]
        if not _ELIGIBILITY_KEYWORDS.search(sentence):
            continue
        if sentence.lower() in seen:
            continue
        seen.add(sentence.lower())
        lines.append(sentence)
        if len(lines) >= 12:
            break

    joined = "\n".join(lines)
    cgpa: float | None = None
    for match in _CGPA_RE.finditer(joined):
        raw = next((group for group in match.groups() if group), None)
        if raw is not None:
            cgpa = float(raw)
            break

    max_backlogs: int | None = None
    backlog_match = _BACKLOG_RE.search(joined)
    if backlog_match:
        raw = next((group for group in backlog_match.groups() if group is not None), None)
        max_backlogs = int(raw) if raw is not None else 0

    branches: list[str] = []
    lowered = joined.lower()
    if not re.search(r"\b(all|any)\s+(?:the\s+)?(?:branches|streams|disciplines)\b", lowered):
        for label, aliases in _BRANCH_TERMS:
            if any(re.search(rf"\b{re.escape(alias)}\b", lowered) for alias in aliases):
                branches.append(label)

    years: set[int] = set()
    for match in _GRAD_YEAR_RE.finditer(joined):
        raw = next((group for group in match.groups() if group), None)
        if raw:
            years.add(int(raw))

    percentages = [float(value) for value in _PERCENT_RE.findall(joined)]
    min_percentage = min(percentages) if percentages else None

    return {
        "min_cgpa": cgpa,
        "min_percentage": min_percentage,
        "max_backlogs": max_backlogs,
        "branches": branches,
        "graduation_years": sorted(years),
        "lines": lines,
    }


def _tool_matches(chunk: str, tools: list[dict[str, Any]]) -> list[dict[str, Any]]:
    matches: list[tuple[int, int, dict[str, Any]]] = []
    for tool in tools:
        best: tuple[int, int] | None = None
        for pattern in tool["_patterns"]:
            match = pattern.search(chunk)
            if match is None:
                continue
            span = (match.start(), match.end())
            if best is None or (span[1] - span[0]) > (best[1] - best[0]):
                best = span
        if best is not None:
            matches.append((best[0], best[1], tool))

    # "GitHub Copilot" is one tool, not GitHub (version control). Suppress a
    # shorter tool match when a longer tool name contains it.
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    for start, end, tool in sorted(
        matches, key=lambda item: (item[1] - item[0]), reverse=True
    ):
        if tool["name"] in seen:
            continue
        contained = any(
            other_start <= start
            and end <= other_end
            and (other_end - other_start) > (end - start)
            for other_start, other_end, other in matches
            if other["name"] != tool["name"]
        )
        if contained:
            continue
        seen.add(tool["name"])
        result.append(tool)
    return result


def _skill_out(skill: dict[str, Any]) -> dict[str, Any]:
    return {
        "skill_id": skill["id"],
        "name": skill["name"],
        "category": skill["category"],
    }


def parse_jd(text: str, *, title_hint: str | None = None) -> dict[str, Any]:
    """Parse a JD deterministically.

    The parser is intentionally conservative: it only emits skills/tools it can
    match against the curated taxonomy and raises JDParseError when the text
    does not contain enough structure or recognized requirements.
    """
    if not isinstance(text, str):
        raise JDParseError("Could not parse this JD: expected text.")
    normalized = _normalize(text)
    if len(normalized) < 60:
        raise JDParseError(
            "Could not parse this JD: the text is too short to contain a complete job description."
        )

    sections, headings = _extract_sections(normalized)
    if not sections:
        raise JDParseError(
            "Could not parse this JD: no requirements or responsibilities were found."
        )

    taxonomy = load_taxonomy()
    skill_order: dict[str, int] = {}
    tool_order: dict[str, int] = {}
    skill_signals: dict[str, Signal] = {}
    tool_signals: dict[str, Signal] = {}
    signal_rank = {"mentioned": 0, "preferred": 1, "required": 2}

    def add_skill(skill_id: str, signal: Signal, order: int) -> None:
        previous = skill_signals.get(skill_id)
        if previous is None or signal_rank[signal] > signal_rank[previous]:
            skill_signals[skill_id] = signal
        skill_order.setdefault(skill_id, order)

    def add_tool(name: str, signal: Signal, order: int) -> None:
        previous = tool_signals.get(name)
        if previous is None or signal_rank[signal] > signal_rank[previous]:
            tool_signals[name] = signal
        tool_order.setdefault(name, order)

    order = 0
    for section, line in sections:
        for chunk in _split_chunks(line):
            order += 1
            signal: Signal
            if section == "other":
                signal = "mentioned"
            elif _effective_section(chunk, section) == "preferred":
                signal = "preferred"
            else:
                signal = "required"

            for skill in taxonomy["skills"]:
                if any(pattern.search(chunk) for pattern in skill["_patterns"]):
                    add_skill(skill["id"], signal, order)

            for tool in _tool_matches(chunk, taxonomy["tools"]):
                add_tool(tool["name"], signal, order)
                if tool.get("skill_id"):
                    add_skill(tool["skill_id"], signal, order)

    title = _extract_title(normalized, sections, title_hint)
    employment = _employment_type(normalized, title)
    seniority = _seniority(normalized, title, employment)
    location, work_mode = _extract_location(normalized)
    eligibility = _extract_eligibility(normalized)

    all_skill_ids = set(skill_signals)
    all_tool_names = set(tool_signals)
    required_section_found = any(section == "required" for section in (s for s, _ in sections))
    recognized = len(all_skill_ids) + len(all_tool_names)

    if recognized == 0:
        raise JDParseError(
            "Could not parse this JD: no recognized skills, tools or requirements were found. "
            "Paste the full job description instead of a summary."
        )
    if not required_section_found and recognized < 3:
        raise JDParseError(
            "Could not parse this JD: no requirements section was found and too few skills were recognized."
        )

    warnings: list[str] = []
    if not required_section_found:
        warnings.append(
            "No required-skills heading was found; the parser used the full JD text and marked matches as mentioned."
        )
    if not title:
        warnings.append("No role title was found in the JD.")
    if employment == "unknown":
        warnings.append("The JD does not clearly say intern or full-time.")
    if location is None:
        warnings.append("No explicit location was found.")
    if eligibility["min_cgpa"] is None and eligibility["max_backlogs"] is None and not eligibility["lines"]:
        warnings.append("No eligibility lines were found.")

    if required_section_found and len(all_skill_ids) >= 4 and (title or title_hint):
        confidence = "high"
    elif required_section_found and len(all_skill_ids) >= 2:
        confidence = "medium"
    elif recognized >= 5:
        confidence = "medium"
    else:
        confidence = "low"

    skills_by_id = {skill["id"]: skill for skill in taxonomy["skills"]}
    tools_by_name = {tool["name"]: tool for tool in taxonomy["tools"]}

    def ordered_skills(matches: list[str]) -> list[dict[str, Any]]:
        return [_skill_out(skills_by_id[skill_id]) for skill_id in matches]

    required_ids = sorted(
        (skill_id for skill_id, signal in skill_signals.items() if signal == "required"),
        key=lambda skill_id: (skill_order[skill_id], skills_by_id[skill_id]["name"]),
    )
    preferred_ids = sorted(
        (skill_id for skill_id, signal in skill_signals.items() if signal == "preferred"),
        key=lambda skill_id: (skill_order[skill_id], skills_by_id[skill_id]["name"]),
    )
    mentioned_ids = sorted(
        (skill_id for skill_id, signal in skill_signals.items() if signal == "mentioned"),
        key=lambda skill_id: (skill_order[skill_id], skills_by_id[skill_id]["name"]),
    )

    tools_out = []
    for name in sorted(tool_signals, key=lambda tool_name: (tool_order[tool_name], tool_name)):
        tool = tools_by_name[name]
        tools_out.append(
            {
                "name": tool["name"],
                "category": tool["category"],
                "skill_id": tool.get("skill_id"),
                "signal": tool_signals[name],
            }
        )

    return {
        "title": title,
        "employment_type": employment,
        "seniority": seniority,
        "location": location,
        "work_mode": work_mode,
        "required_skills": ordered_skills(required_ids),
        "preferred_skills": ordered_skills(preferred_ids),
        "mentioned_skills": ordered_skills(mentioned_ids),
        "tools": tools_out,
        "eligibility": eligibility,
        "requirement_headings": headings,
        "warnings": warnings,
        "confidence": confidence,
    }
