from __future__ import annotations

import io
import re
from datetime import date
from typing import Any

from docx import Document as DocxDocument
from pypdf import PdfReader

MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MIN_TEXT_CHARS = 40
MAX_TEXT_CHARS = 120_000

PDF_MIME = "application/pdf"
DOCX_MIME = (
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
)
ALLOWED_MIME_TYPES = {PDF_MIME, DOCX_MIME}


class ResumeImportError(ValueError):
    """A file cannot be imported without guessing or losing content."""


SECTION_ALIASES: dict[str, set[str]] = {
    "education": {
        "EDUCATION",
        "ACADEMIC BACKGROUND",
        "ACADEMICS",
        "EDUCATIONAL QUALIFICATION",
        "EDUCATIONAL QUALIFICATIONS",
        "QUALIFICATIONS",
    },
    "experience": {
        "EXPERIENCE",
        "WORK EXPERIENCE",
        "PROFESSIONAL EXPERIENCE",
        "EMPLOYMENT",
        "EMPLOYMENT HISTORY",
        "INTERNSHIP",
        "INTERNSHIPS",
        "WORK HISTORY",
    },
    "project": {
        "PROJECT",
        "PROJECTS",
        "ACADEMIC PROJECTS",
        "PERSONAL PROJECTS",
        "SELECTED PROJECTS",
        "TECHNICAL PROJECTS",
    },
    "research": {
        "RESEARCH",
        "RESEARCH EXPERIENCE",
        "PUBLICATIONS",
        "PAPERS",
        "RESEARCH PAPERS",
    },
    "achievement": {
        "ACHIEVEMENT",
        "ACHIEVEMENTS",
        "AWARD",
        "AWARDS",
        "HONORS",
        "HONOURS",
        "ACCOMPLISHMENTS",
        "ACHIEVEMENTS AND AWARDS",
    },
    "certification": {
        "CERTIFICATION",
        "CERTIFICATIONS",
        "CERTIFICATE",
        "CERTIFICATES",
        "LICENSES",
        "LICENSES AND CERTIFICATIONS",
        "COURSES",
    },
}

SKILLS_ALIASES = {
    "SKILLS",
    "TECHNICAL SKILLS",
    "CORE COMPETENCIES",
    "COMPETENCIES",
    "TECHNOLOGIES",
    "TOOLS AND TECHNOLOGIES",
    "SKILL SET",
    "SKILLSET",
}

IGNORED_ALIASES = {
    "SUMMARY",
    "PROFILE",
    "OBJECTIVE",
    "ABOUT",
    "ABOUT ME",
    "CONTACT",
    "CONTACT DETAILS",
    "PERSONAL DETAILS",
    "LEADERSHIP",
    "ACTIVITIES",
    "EXTRACURRICULAR",
    "EXTRACURRICULARS",
    "EXTRACURRICULAR ACTIVITIES",
    "VOLUNTEER",
    "VOLUNTEERING",
    "INTERESTS",
    "HOBBIES",
    "LANGUAGES",
    "DECLARATION",
    "REFERENCES",
}

MONTHS = {
    "jan": 1,
    "january": 1,
    "feb": 2,
    "february": 2,
    "mar": 3,
    "march": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "aug": 8,
    "august": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
}

_MONTH_PATTERN = (
    r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|"
    r"Dec(?:ember)?)"
)
_RANGE_RE = re.compile(
    rf"(?P<start>(?:{_MONTH_PATTERN})\.?\s+\d{{4}}|\d{{4}})"
    r"\s*(?:-|–|—|to)\s*"
    rf"(?P<end>present|current|ongoing|(?:{_MONTH_PATTERN})\.?\s+\d{{4}}|\d{{4}})",
    re.IGNORECASE,
)
_BULLET_RE = re.compile(r"^\s*(?:[•▪◦‣·●○■□*]|[-–—](?=\s))\s*")
_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
_PHONE_RE = re.compile(r"\+?\d[\d\s().-]{7,}\d")


def _normalize_heading(line: str) -> str:
    cleaned = re.sub(r"[:|]+", " ", line.strip())
    cleaned = re.sub(r"[^A-Za-z0-9 ]+", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip().upper()


def _heading_kind(line: str) -> tuple[str, str | None]:
    normalized = _normalize_heading(line)
    if not normalized or len(normalized) > 60:
        return "content", None
    for kind, aliases in SECTION_ALIASES.items():
        if normalized in aliases:
            return "section", kind
    if normalized in SKILLS_ALIASES:
        return "skills", None
    if normalized in IGNORED_ALIASES:
        return "ignore", None
    return "content", None


def _is_bullet(line: str) -> bool:
    return bool(_BULLET_RE.match(line))


def _clean_line(line: str) -> str:
    return re.sub(r"\s+", " ", _BULLET_RE.sub("", line)).strip()


def _looks_like_header(line: str) -> bool:
    cleaned = _clean_line(line)
    if not cleaned or _is_bullet(line):
        return False
    if _EMAIL_RE.search(cleaned) or _URL_RE.search(cleaned):
        return False
    if len(cleaned) > 180:
        return False
    first = cleaned[0]
    return first.isupper() or first.isdigit()


def _month_date(token: str, *, end: bool) -> date | None:
    cleaned = token.strip().rstrip(".").lower()
    match = re.fullmatch(r"(?P<month>[a-z]+)?\s*(?P<year>\d{4})", cleaned)
    if not match:
        return None
    year = int(match.group("year"))
    month_token = match.group("month")
    if month_token:
        month = MONTHS.get(month_token)
        if month is None:
            return None
    else:
        month = 12 if end else 1
    try:
        return date(year, month, 1)
    except ValueError:
        return None


def _extract_dates(text: str) -> tuple[str, dict[str, Any] | None]:
    match = _RANGE_RE.search(text)
    if not match:
        return text, None
    start = _month_date(match.group("start"), end=False)
    end_token = match.group("end")
    is_current = end_token.lower() in {"present", "current", "ongoing"}
    end = None if is_current else _month_date(end_token, end=True)
    cleaned = (text[: match.start()] + " " + text[match.end() :]).strip(" |,-–—")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned, {
        "dates_text": match.group(0),
        "start_date": start.isoformat() if start else None,
        "end_date": end.isoformat() if end else None,
        "is_current": is_current,
    }


def _split_parts(line: str) -> list[str]:
    cleaned, _dates = _extract_dates(line)
    parts = [part.strip(" |,-–—") for part in re.split(r"\s*[|•]\s*", cleaned)]
    return [part for part in parts if part]


def _flush_entry(
    kind: str,
    header: list[str],
    bullets: list[str],
    url_hint: str | None = None,
) -> dict[str, Any] | None:
    header = [value for value in header if value]
    bullets = [value for value in bullets if value]
    if not header and not bullets:
        return None

    date_info: dict[str, Any] | None = None
    cleaned_header: list[str] = []
    for line in header:
        cleaned, found = _extract_dates(line)
        if found and date_info is None:
            date_info = found
        if cleaned:
            cleaned_header.extend(_split_parts(cleaned))

    # If the parser found only bullets, use the first few words as the title.
    # This still copies text; it does not invent a title.
    if not cleaned_header and bullets:
        first_words = bullets[0].split()[:10]
        title = " ".join(first_words) + ("..." if len(bullets[0].split()) > 10 else "")
        return {
            "kind": kind,
            "title": title,
            "organization": None,
            "location": None,
            "summary": None,
            "bullets": bullets,
            "url": url_hint or _first_url(" ".join(bullets)),
            **(date_info or {}),
        }

    title = cleaned_header[0] if cleaned_header else ""
    if not title:
        return None

    remaining = cleaned_header[1:]
    organization: str | None = None
    summary: str | None = None
    if kind == "education":
        organization = " | ".join(remaining) if remaining else None
        if not bullets and organization and len(remaining) > 2:
            summary = " ".join(remaining[2:])
            organization = " | ".join(remaining[:2])
    else:
        if remaining:
            organization = remaining[0]
        if len(remaining) > 1 and not bullets:
            summary = " ".join(remaining[1:])
        elif len(remaining) > 1:
            # Extra header text is kept as a summary only when it carries
            # content beyond a location/date. It is never discarded silently.
            summary = " ".join(remaining[1:])

    return {
        "kind": kind,
        "title": title,
        "organization": organization,
        "location": None,
        "summary": summary,
        "bullets": bullets,
        "url": url_hint or _first_url(" ".join(header + bullets)),
        **(date_info or {}),
    }


def _first_url(text: str) -> str | None:
    match = _URL_RE.search(text)
    return match.group(0).rstrip(").,;") if match else None


def _parse_section(kind: str, lines: list[str]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    header: list[str] = []
    bullets: list[str] = []
    url_hint: str | None = None

    def flush() -> None:
        nonlocal url_hint
        entry = _flush_entry(kind, header, bullets, url_hint)
        if entry is not None:
            entries.append(entry)
        header.clear()
        bullets.clear()
        url_hint = None

    for line in lines:
        if not line.strip():
            flush()
            continue
        if _is_bullet(line):
            bullets.append(_clean_line(line))
            continue

        cleaned = _clean_line(line)
        if not cleaned:
            continue
        if _URL_RE.fullmatch(cleaned):
            # A bare proof link belongs to the current item, not to its header.
            url_hint = url_hint or cleaned
            continue
        if bullets and _looks_like_header(line):
            flush()
            header.append(cleaned)
            continue
        if header and not bullets:
            _without_dates, existing_dates = _extract_dates(" ".join(header))
            _line_without_dates, line_dates = _extract_dates(cleaned)
            if existing_dates and line_dates:
                flush()
        header.append(cleaned)

    flush()
    return entries


def _parse_skills(lines: list[str]) -> list[str]:
    names: list[str] = []
    seen: set[str] = set()
    for line in lines:
        cleaned = _clean_line(line)
        if not cleaned:
            continue
        cleaned = re.sub(r"^[A-Za-z /&+-]{2,40}:\s*", "", cleaned)
        for value in re.split(r"[,;|•·/]|(?:\s{2,})", cleaned):
            name = value.strip(" .-–—")
            if not name or len(name) > 60:
                continue
            if _EMAIL_RE.search(name) or _URL_RE.search(name):
                continue
            key = name.casefold()
            if key in seen:
                continue
            seen.add(key)
            names.append(name)
            if len(names) >= 80:
                return names
    return names


def parse_resume_text(text: str) -> dict[str, Any]:
    """Split resume text into reviewable drafts using headings only.

    Every extracted value is copied from the source text. The parser does not
    infer employers, dates, metrics or skills that are not written down.
    """
    raw_lines = [
        line.replace("\u00a0", " ").rstrip()
        for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    ]
    sections: dict[str, list[str]] = {kind: [] for kind in SECTION_ALIASES}
    skills_lines: list[str] = []
    current: str | None = None
    ignored_headings: list[str] = []

    for line in raw_lines:
        heading_type, kind = _heading_kind(line)
        if heading_type in {"section", "skills"}:
            current = kind if heading_type == "section" else "skills"
            continue
        if heading_type == "ignore":
            ignored_headings.append(line.strip())
            current = None
            continue
        if current == "skills":
            skills_lines.append(line)
        elif current is not None:
            sections[current].append(line)

    items: list[dict[str, Any]] = []
    for kind in SECTION_ALIASES:
        items.extend(_parse_section(kind, sections[kind]))

    skills = _parse_skills(skills_lines)
    warnings: list[str] = []
    if not items:
        warnings.append(
            "No standard resume sections were detected. Add your items manually "
            "in the master resume instead of trusting a guess."
        )
    if ignored_headings:
        warnings.append(
            "These sections were left out on purpose because they are not "
            "resume items: " + ", ".join(sorted(set(ignored_headings))[:8]) + "."
        )
    if not skills:
        warnings.append(
            "No skills section was detected. Attach skills to each item in the "
            "master resume so the readiness checks can use them."
        )
    warnings.append(
        "Review every parsed field before importing. The parser only copies "
        "text; it cannot tell whether a claim is accurate."
    )

    return {
        "items": items,
        "skills": skills,
        "warnings": warnings,
        "source": "deterministic",
    }


def extract_resume_text(
    *, filename: str, mime_type: str | None, data: bytes
) -> tuple[str, str]:
    """Validate an uploaded file and return (mime_type, extracted text)."""
    if not filename or len(filename) > 255:
        raise ResumeImportError("The file name is missing or too long.")
    if not data:
        raise ResumeImportError("The uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise ResumeImportError("The file is larger than 4 MB.")

    detected = _detect_mime(filename, mime_type, data)
    if detected == PDF_MIME:
        text = _extract_pdf(data)
    elif detected == DOCX_MIME:
        text = _extract_docx(data)
    else:
        raise ResumeImportError("Upload a PDF or DOCX file.")

    text = _normalize_text(text)
    if len(text) < MIN_TEXT_CHARS:
        raise ResumeImportError(
            "No selectable text was found. Scanned PDFs and image-only files "
            "cannot be imported; upload a text-based PDF or DOCX."
        )
    if len(text) > MAX_TEXT_CHARS:
        raise ResumeImportError("The extracted resume text is too long.")
    return detected, text


def _detect_mime(
    filename: str, mime_type: str | None, data: bytes
) -> str:
    if data.startswith(b"%PDF"):
        return PDF_MIME
    if data.startswith(b"PK"):
        return DOCX_MIME
    suffix = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if suffix == "pdf":
        return PDF_MIME
    if suffix == "docx":
        return DOCX_MIME
    if mime_type in ALLOWED_MIME_TYPES:
        return str(mime_type)
    raise ResumeImportError("Upload a PDF or DOCX file.")


def _extract_pdf(data: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ResumeImportError("Password-protected PDFs cannot be imported.")
        return "\n".join((page.extract_text() or "") for page in reader.pages)
    except ResumeImportError:
        raise
    except Exception as exc:  # noqa: BLE001 - surface a safe message
        raise ResumeImportError("The PDF could not be read.") from exc


def _extract_docx(data: bytes) -> str:
    try:
        document = DocxDocument(io.BytesIO(data))
        lines: list[str] = [paragraph.text for paragraph in document.paragraphs]
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    lines.append(" | ".join(cells))
        return "\n".join(lines)
    except Exception as exc:  # noqa: BLE001 - surface a safe message
        raise ResumeImportError("The DOCX file could not be read.") from exc


def _normalize_text(text: str) -> str:
    text = text.replace("\x00", " ").replace("\u00a0", " ")
    text = "\n".join(re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines())
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()
