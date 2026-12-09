from __future__ import annotations

import asyncio
import io
import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from html import escape as xml_escape
from typing import Any
from urllib.parse import urlsplit

import httpx
from docx import Document as DocxDocument
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Mm, Pt, RGBColor
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate

from .jd_fetch import JDUrlError, ensure_public_url
from .rewrite import validate_rewrite

SECTION_ORDER: tuple[tuple[str, str], ...] = (
    ("education", "Education"),
    ("experience", "Experience"),
    ("project", "Projects"),
    ("research", "Research"),
    ("achievement", "Achievements"),
    ("certification", "Certifications"),
)

_MONTHS = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)

_DATE_RE = re.compile(
    r"^[A-Z][a-z]{2} \d{4}(?: - (?:Present|[A-Z][a-z]{2} \d{4}))?$"
)
_FILENAME_RE = re.compile(r"^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*-Resume$")
_LINK_BLUE = "#1f4f9a"
_GRAY = RGBColor(0x55, 0x55, 0x55)

_REPLACEMENTS = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u2022": "-",
        "\u2026": "...",
        "\u00a0": " ",
        "\u00b7": "|",
    }
)


class RenderValidationError(ValueError):
    """A tailored request cannot be rendered without inventing or losing data."""


@dataclass
class RenderItem:
    item_id: str
    kind: str
    title: str
    organization: str | None
    location: str | None
    dates: str
    bullets: list[str]
    summary: str | None
    url: str | None


@dataclass
class RenderSection:
    heading: str
    items: list[RenderItem]


@dataclass
class RenderSkillGroup:
    category: str
    skills: list[str]


@dataclass
class ResumeDocument:
    name: str
    email: str
    phone: str | None
    location: str | None
    profile_links: list[str]
    sections: list[RenderSection]
    skill_groups: list[RenderSkillGroup]
    filename_base: str

    def all_links(self) -> list[str]:
        links: list[str] = []
        seen: set[str] = set()
        for url in [
            *self.profile_links,
            *(item.url for section in self.sections for item in section.items),
        ]:
            if not url:
                continue
            key = url.rstrip("/").casefold()
            if key in seen:
                continue
            seen.add(key)
            links.append(url)
        return links

    @property
    def item_count(self) -> int:
        return sum(len(section.items) for section in self.sections)

    @property
    def bullet_count(self) -> int:
        return sum(
            len(item.bullets) for section in self.sections for item in section.items
        )


@dataclass
class LinkCheck:
    url: str
    present: bool = False
    visible: bool = False
    status: int | None = None
    reachable: bool | None = None
    detail: str | None = None


_REACHABLE_STATUSES = frozenset({401, 403, 405, 406, 429, 999})


def is_reachable_status(status: int) -> bool:
    """A link is usable when it resolves, even if the site blocks bots."""
    return status < 400 or status in _REACHABLE_STATUSES


def _clean(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _one_line(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _pdf_text(value: Any) -> str:
    """Return ASCII-safe, paragraph-safe text for the PDF.

    The PDF uses the built-in Helvetica family, so accented Latin characters are
    transliterated and unsupported symbols are dropped. DOCX output keeps the
    original Unicode.
    """
    text = str(value or "").translate(_REPLACEMENTS)
    text = unicodedata.normalize("NFKD", text)
    text = text.encode("ascii", "ignore").decode("ascii")
    text = "".join(ch for ch in text if ch == "\n" or ch >= " ")
    return text


def _esc(value: Any) -> str:
    return xml_escape(_pdf_text(value), quote=False)


def _pdf_link(url: str) -> str:
    safe = _pdf_text(url)
    href = xml_escape(safe, quote=True)
    return (
        f'<link href="{href}" color="{_LINK_BLUE}">'
        f"{xml_escape(safe, quote=False)}</link>"
    )


def _month(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        try:
            parsed = date.fromisoformat(value[:10])
        except ValueError:
            return ""
    elif isinstance(value, date):
        parsed = value
    else:
        return ""
    return f"{_MONTHS[parsed.month - 1]} {parsed.year}"


def format_dates(item: dict[str, Any]) -> str:
    start = _month(item.get("start_date"))
    end = _month(item.get("end_date"))
    if item.get("kind") == "education":
        return end or start
    if item.get("is_current"):
        return f"{start} - Present" if start else ""
    if start and end:
        return f"{start} - {end}"
    return start or end


def _slug_name(full_name: str) -> str:
    parts = re.findall(r"[A-Za-z0-9]+", full_name)
    if not parts:
        raise RenderValidationError(
            "Use a full name with Latin letters so the PDF filename can be built."
        )
    return "-".join(parts) + "-Resume"


def _matches_keyword(name: str, keywords: list[str]) -> bool:
    name_folded = name.casefold().strip()
    if not name_folded:
        return False
    for keyword in keywords:
        term = keyword.casefold().strip()
        if not term:
            continue
        if name_folded == term:
            return True
        if len(term) < 3 and len(name_folded) < 3:
            continue
        pattern = rf"(?<![A-Za-z0-9]){re.escape(term)}(?![A-Za-z0-9])"
        if re.search(pattern, name_folded):
            return True
        pattern = rf"(?<![A-Za-z0-9]){re.escape(name_folded)}(?![A-Za-z0-9])"
        if re.search(pattern, term):
            return True
    return False


def _skill_groups(
    items: list[dict[str, Any]],
    keywords: list[str],
    requirement_skill_ids: set[str],
) -> list[RenderSkillGroup]:
    skills: dict[str, dict[str, Any]] = {}
    for item in items:
        for skill in item.get("skills") or []:
            skill_id = str(skill.get("id") or "").strip()
            name = _one_line(skill.get("name"))
            category = _one_line(skill.get("category"))
            if not skill_id or not name or not category:
                continue
            level = int(skill.get("level") or 0)
            entry = skills.get(skill_id)
            if entry is None:
                entry = {"name": name, "category": category, "level": 0}
                skills[skill_id] = entry
            entry["level"] = max(entry["level"], level)

    scored: list[dict[str, Any]] = []
    for skill_id, entry in skills.items():
        score = 0.0
        if skill_id in requirement_skill_ids:
            score += 6.0
        if _matches_keyword(entry["name"], keywords):
            score += 2.0
        score += entry["level"] * 0.1
        scored.append({**entry, "score": score})

    grouped: dict[str, list[dict[str, Any]]] = {}
    for entry in scored:
        grouped.setdefault(entry["category"], []).append(entry)

    groups: list[tuple[float, str, list[str]]] = []
    for category, entries in grouped.items():
        entries.sort(
            key=lambda entry: (
                -entry["score"],
                -entry["level"],
                entry["name"].casefold(),
            )
        )
        names: list[str] = []
        seen: set[str] = set()
        for entry in entries:
            key = entry["name"].casefold()
            if key in seen:
                continue
            seen.add(key)
            names.append(entry["name"])
        groups.append((sum(entry["score"] for entry in entries), category, names))

    groups.sort(key=lambda group: (-group[0], group[1].casefold()))
    return [
        RenderSkillGroup(category=category, skills=names)
        for _score, category, names in groups
    ]


def build_document(
    *,
    profile: dict[str, Any],
    email: str,
    items_by_id: dict[str, dict[str, Any]],
    item_order: list[str],
    approved: dict[str, dict[int, str]],
    keywords: list[str],
    requirement_skill_ids: set[str],
    skill_lexicon: set[str] | None = None,
) -> tuple[ResumeDocument, int]:
    """Assemble a render document from selected master-resume items only.

    Approved bullets are re-validated with the same honesty guardrails used by
    the rewrite preview. Nothing is written to the database.
    """
    full_name = _one_line(profile.get("full_name"))
    if not full_name:
        raise RenderValidationError(
            "Add your full name in the resume identity section before building a file."
        )
    email_clean = _one_line(email)
    if not email_clean:
        raise RenderValidationError(
            "Add a resume email to your profile before building a file."
        )

    unique_order: list[str] = []
    seen_items: set[str] = set()
    for item_id in item_order:
        if item_id in seen_items:
            raise RenderValidationError("Each selected item can appear only once.")
        seen_items.add(item_id)
        unique_order.append(item_id)
    if not unique_order:
        raise RenderValidationError("Select at least one resume item before building.")

    missing = [item_id for item_id in unique_order if item_id not in items_by_id]
    if missing:
        raise RenderValidationError("A selected resume item no longer exists.")

    section_items: dict[str, list[RenderItem]] = {
        kind: [] for kind, _heading in SECTION_ORDER
    }
    selected_items: list[dict[str, Any]] = []
    rewrite_count = 0

    for item_id in unique_order:
        item = items_by_id[item_id]
        kind = str(item.get("kind") or "")
        if kind not in section_items:
            raise RenderValidationError(f"Unsupported resume section: {kind or 'unknown'}")

        originals = [str(value) for value in (item.get("bullets") or [])]
        submitted = approved.get(item_id, {})
        unknown_indexes = sorted(set(submitted) - set(range(len(originals))))
        if unknown_indexes:
            raise RenderValidationError(
                f"“{_one_line(item.get('title'))}” has no bullet at index "
                f"{unknown_indexes[0] + 1}."
            )

        bullets: list[str] = []
        for index, original in enumerate(originals):
            candidate = submitted.get(index)
            if candidate is None:
                bullets.append(_one_line(original))
                continue
            candidate = _one_line(candidate)
            if not candidate:
                raise RenderValidationError(
                    f"“{_one_line(item.get('title'))}” bullet {index + 1} is empty."
                )
            if len(candidate) > 500:
                raise RenderValidationError(
                    f"“{_one_line(item.get('title'))}” bullet {index + 1} is too long."
                )
            if candidate != _one_line(original):
                violations = validate_rewrite(
                    original,
                    candidate,
                    item,
                    skill_lexicon,
                )
                if violations:
                    reasons = "; ".join(v["message"] for v in violations)
                    raise RenderValidationError(
                        f"“{_one_line(item.get('title'))}” bullet {index + 1} "
                        f"introduces a new claim: {reasons}"
                    )
            bullets.append(candidate)
            rewrite_count += 1

        selected_items.append(item)
        summary = None if bullets else _one_line(item.get("summary")) or None
        section_items[kind].append(
            RenderItem(
                item_id=item_id,
                kind=kind,
                title=_one_line(item.get("title")) or "Untitled",
                organization=_clean(item.get("organization")),
                location=_clean(item.get("location")),
                dates=_clean(item.get("dates_text")) or format_dates(item),
                bullets=bullets,
                summary=summary,
                url=_clean(item.get("url")),
            )
        )

    sections = [
        RenderSection(heading=heading, items=section_items[kind])
        for kind, heading in SECTION_ORDER
        if section_items[kind]
    ]
    if not sections:
        raise RenderValidationError("Select at least one resume item before building.")

    profile_links: list[str] = []
    seen_links: set[str] = set()
    for value in (
        profile.get("github_url"),
        profile.get("linkedin_url"),
        profile.get("portfolio_url"),
    ):
        url = _clean(value)
        if not url or not url.lower().startswith(("http://", "https://")):
            continue
        key = url.rstrip("/").casefold()
        if key in seen_links:
            continue
        seen_links.add(key)
        profile_links.append(url)

    document = ResumeDocument(
        name=full_name,
        email=email_clean,
        phone=_clean(profile.get("phone")),
        location=_clean(profile.get("location")),
        profile_links=profile_links,
        sections=sections,
        skill_groups=_skill_groups(
            selected_items, keywords, requirement_skill_ids
        ),
        filename_base=_slug_name(full_name),
    )
    return document, rewrite_count


def _contact_parts(document: ResumeDocument) -> list[str]:
    return [
        part
        for part in (document.email, document.phone, document.location)
        if part
    ]


def _pdf_styles(compact: bool) -> dict[str, ParagraphStyle]:
    scale = 0.92 if compact else 1.0
    return {
        "name": ParagraphStyle(
            "Name",
            fontName="Helvetica-Bold",
            fontSize=19 * scale,
            leading=22 * scale,
            textColor=colors.HexColor("#111111"),
            spaceAfter=2,
            alignment=TA_LEFT,
        ),
        "contact": ParagraphStyle(
            "Contact",
            fontName="Helvetica",
            fontSize=8.8 * scale,
            leading=11.2 * scale,
            textColor=colors.HexColor("#444444"),
            spaceAfter=1,
        ),
        "section": ParagraphStyle(
            "Section",
            fontName="Helvetica-Bold",
            fontSize=10.2 * scale,
            leading=12.2 * scale,
            textColor=colors.HexColor("#111111"),
            spaceBefore=8 * scale,
            spaceAfter=1,
        ),
        "item": ParagraphStyle(
            "Item",
            fontName="Helvetica-Bold",
            fontSize=9.8 * scale,
            leading=12 * scale,
            textColor=colors.HexColor("#111111"),
            spaceBefore=3.5 * scale,
            spaceAfter=0,
        ),
        "meta": ParagraphStyle(
            "Meta",
            fontName="Helvetica",
            fontSize=8.5 * scale,
            leading=10.6 * scale,
            textColor=colors.HexColor("#555555"),
            spaceAfter=1,
        ),
        "summary": ParagraphStyle(
            "Summary",
            fontName="Helvetica-Oblique",
            fontSize=9.2 * scale,
            leading=12 * scale,
            textColor=colors.HexColor("#333333"),
            spaceAfter=1,
        ),
        "bullet": ParagraphStyle(
            "Bullet",
            fontName="Helvetica",
            fontSize=9.4 * scale,
            leading=12.3 * scale,
            leftIndent=11,
            bulletIndent=0,
            spaceAfter=1.4,
        ),
        "skill": ParagraphStyle(
            "Skill",
            fontName="Helvetica",
            fontSize=9.2 * scale,
            leading=12 * scale,
            textColor=colors.HexColor("#222222"),
            spaceAfter=2,
        ),
    }


def render_pdf(document: ResumeDocument, *, compact: bool = False) -> bytes:
    """Build a single-column, selectable-text PDF with clickable links."""
    buffer = io.BytesIO()
    margin = (0.45 if compact else 0.56) * inch
    styles = _pdf_styles(compact)
    pdf = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=margin,
        rightMargin=margin,
        topMargin=margin,
        bottomMargin=margin,
        title=f"{_pdf_text(document.name)} - Resume",
        author=_pdf_text(document.name),
        subject="Tailored resume",
    )
    story: list[Any] = []
    story.append(Paragraph(_esc(document.name), styles["name"]))
    contact = " | ".join(_pdf_text(part) for part in _contact_parts(document))
    if contact:
        story.append(Paragraph(_esc(contact), styles["contact"]))
    if document.profile_links:
        story.append(
            Paragraph(
                " | ".join(_pdf_link(url) for url in document.profile_links),
                styles["contact"],
            )
        )

    for section in document.sections:
        story.append(Paragraph(_esc(section.heading.upper()), styles["section"]))
        story.append(
            HRFlowable(
                width="100%",
                thickness=0.5,
                color=colors.HexColor("#bbbbbb"),
                spaceBefore=0,
                spaceAfter=3,
            )
        )
        for item in section.items:
            story.append(Paragraph(_esc(item.title), styles["item"]))
            meta_parts = [
                _pdf_text(value)
                for value in (item.organization, item.location, item.dates)
                if value
            ]
            if item.url:
                meta_parts.append(_pdf_link(item.url))
            if meta_parts:
                story.append(Paragraph(" | ".join(meta_parts), styles["meta"]))
            if item.summary:
                story.append(Paragraph(_esc(item.summary), styles["summary"]))
            for bullet in item.bullets:
                story.append(
                    Paragraph(_esc(bullet), styles["bullet"], bulletText="-")
                )

    if document.skill_groups:
        story.append(Paragraph("SKILLS", styles["section"]))
        story.append(
            HRFlowable(
                width="100%",
                thickness=0.5,
                color=colors.HexColor("#bbbbbb"),
                spaceBefore=0,
                spaceAfter=3,
            )
        )
        for group in document.skill_groups:
            story.append(
                Paragraph(
                    f"<b>{_esc(group.category)}:</b> {_esc(', '.join(group.skills))}",
                    styles["skill"],
                )
            )

    pdf.build(story)
    return buffer.getvalue()


def _add_hyperlink(
    paragraph: Any,
    url: str,
    text: str,
    *,
    size: float = 9,
) -> None:
    part = paragraph.part
    relationship_id = part.relate_to(url, RT.HYPERLINK, is_external=True)
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), relationship_id)

    run = OxmlElement("w:r")
    properties = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), "Calibri")
    fonts.set(qn("w:hAnsi"), "Calibri")
    properties.append(fonts)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "1F4F9A")
    properties.append(color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    properties.append(underline)
    size_element = OxmlElement("w:sz")
    size_element.set(qn("w:val"), str(int(size * 2)))
    properties.append(size_element)
    run.append(properties)

    text_element = OxmlElement("w:t")
    text_element.set(qn("xml:space"), "preserve")
    text_element.text = text
    run.append(text_element)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


def _docx_run(
    paragraph: Any,
    text: str,
    *,
    size: float = 10,
    bold: bool = False,
    italic: bool = False,
    color: RGBColor | None = None,
) -> None:
    run = paragraph.add_run(text)
    run.bold = bold
    run.italic = italic
    run.font.name = "Calibri"
    run.font.size = Pt(size)
    if color is not None:
        run.font.color.rgb = color


def _docx_bottom_border(paragraph: Any) -> None:
    properties = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), "BBBBBB")
    borders.append(bottom)
    properties.append(borders)


def render_docx(document: ResumeDocument, *, compact: bool = False) -> bytes:
    """Build a single-column, table-free DOCX with selectable text and links."""
    scale = 0.94 if compact else 1.0
    margin = Inches(0.45 if compact else 0.56)
    doc = DocxDocument()

    section = doc.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.top_margin = margin
    section.bottom_margin = margin
    section.left_margin = margin
    section.right_margin = margin

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10 * scale)
    normal.paragraph_format.space_after = Pt(0)
    normal.paragraph_format.line_spacing = 1.0
    fonts = normal.element.get_or_add_rPr().get_or_add_rFonts()
    fonts.set(qn("w:ascii"), "Calibri")
    fonts.set(qn("w:hAnsi"), "Calibri")

    properties = doc.core_properties
    properties.title = f"{document.name} - Resume"
    properties.author = document.name
    properties.subject = "Tailored resume"
    properties.comments = "Generated by Resume Tailor. ATS-checked PDF accompanies this file."

    name_paragraph = doc.add_paragraph()
    name_paragraph.paragraph_format.space_after = Pt(1)
    _docx_run(name_paragraph, document.name, size=18 * scale, bold=True)

    contact_parts = _contact_parts(document)
    if contact_parts:
        contact_paragraph = doc.add_paragraph()
        contact_paragraph.paragraph_format.space_after = Pt(1)
        for index, part in enumerate(contact_parts):
            if index:
                _docx_run(contact_paragraph, " | ", size=9 * scale, color=_GRAY)
            _docx_run(contact_paragraph, part, size=9 * scale, color=_GRAY)

    if document.profile_links:
        link_paragraph = doc.add_paragraph()
        link_paragraph.paragraph_format.space_after = Pt(1)
        for index, url in enumerate(document.profile_links):
            if index:
                _docx_run(link_paragraph, " | ", size=9 * scale, color=_GRAY)
            _add_hyperlink(link_paragraph, url, url, size=9 * scale)

    for doc_section in document.sections:
        heading = doc.add_paragraph()
        heading.paragraph_format.space_before = Pt(7 * scale)
        heading.paragraph_format.space_after = Pt(2)
        _docx_run(
            heading,
            doc_section.heading.upper(),
            size=10.3 * scale,
            bold=True,
        )
        _docx_bottom_border(heading)

        for item in doc_section.items:
            title = doc.add_paragraph()
            title.paragraph_format.space_before = Pt(3.5 * scale)
            title.paragraph_format.space_after = Pt(0)
            _docx_run(title, item.title, size=9.8 * scale, bold=True)

            meta_parts = [
                value
                for value in (item.organization, item.location, item.dates)
                if value
            ]
            if meta_parts or item.url:
                meta = doc.add_paragraph()
                meta.paragraph_format.space_after = Pt(1)
                for index, part in enumerate(meta_parts):
                    if index:
                        _docx_run(meta, " | ", size=8.5 * scale, color=_GRAY)
                    _docx_run(meta, part, size=8.5 * scale, color=_GRAY)
                if item.url:
                    if meta_parts:
                        _docx_run(meta, " | ", size=8.5 * scale, color=_GRAY)
                    _add_hyperlink(meta, item.url, item.url, size=8.5 * scale)

            if item.summary:
                summary = doc.add_paragraph()
                summary.paragraph_format.space_after = Pt(1)
                _docx_run(
                    summary,
                    item.summary,
                    size=9.2 * scale,
                    italic=True,
                    color=RGBColor(0x33, 0x33, 0x33),
                )

            for bullet in item.bullets:
                paragraph = doc.add_paragraph()
                paragraph.paragraph_format.left_indent = Inches(0.18)
                paragraph.paragraph_format.first_line_indent = Inches(-0.18)
                paragraph.paragraph_format.space_after = Pt(1.5 * scale)
                _docx_run(paragraph, f"- {bullet}", size=9.4 * scale)

    if document.skill_groups:
        heading = doc.add_paragraph()
        heading.paragraph_format.space_before = Pt(7 * scale)
        heading.paragraph_format.space_after = Pt(2)
        _docx_run(heading, "SKILLS", size=10.3 * scale, bold=True)
        _docx_bottom_border(heading)
        for group in document.skill_groups:
            paragraph = doc.add_paragraph()
            paragraph.paragraph_format.space_after = Pt(2)
            _docx_run(paragraph, f"{group.category}: ", size=9.2 * scale, bold=True)
            _docx_run(paragraph, ", ".join(group.skills), size=9.2 * scale)

    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


def page_count(pdf_bytes: bytes) -> int:
    return len(PdfReader(io.BytesIO(pdf_bytes)).pages)


def generate_files(
    document: ResumeDocument,
    page_budget: int,
) -> tuple[bytes, bytes, int, str]:
    """Render PDF + DOCX, compacting once if the PDF exceeds the page budget."""
    pdf = render_pdf(document, compact=False)
    count = page_count(pdf)
    if count <= page_budget:
        return pdf, render_docx(document, compact=False), count, "standard"
    compact_pdf = render_pdf(document, compact=True)
    compact_count = page_count(compact_pdf)
    return (
        compact_pdf,
        render_docx(document, compact=True),
        compact_count,
        "compact",
    )


async def _check_one_link(client: httpx.AsyncClient, url: str) -> LinkCheck:
    check = LinkCheck(url=url)
    try:
        await ensure_public_url(url)
    except JDUrlError as exc:
        check.reachable = False
        check.detail = str(exc)
        return check
    except Exception as exc:  # noqa: BLE001 - a link must never fail the export
        check.reachable = False
        check.detail = f"Could not validate the link ({exc.__class__.__name__})."
        return check
    try:
        response = await client.head(url)
        if response.status_code in {405, 501}:
            async with client.stream("GET", url) as streamed:
                status = streamed.status_code
        else:
            status = response.status_code
    except httpx.HTTPError as exc:
        try:
            async with client.stream("GET", url) as streamed:
                status = streamed.status_code
        except Exception:  # noqa: BLE001 - report, do not abort other links
            check.reachable = False
            check.detail = f"Could not reach the link ({exc.__class__.__name__})."
            return check
    except Exception as exc:  # noqa: BLE001 - report, do not abort other links
        check.reachable = False
        check.detail = f"Could not check the link ({exc.__class__.__name__})."
        return check
    check.status = status
    check.reachable = is_reachable_status(status)
    if not check.reachable:
        check.detail = f"HTTP {status}"
    return check


async def check_links(
    urls: list[str],
    *,
    timeout: float = 5.0,
) -> dict[str, LinkCheck]:
    """Resolve each public URL. Runs concurrently; never raises per link."""
    unique: list[str] = []
    seen: set[str] = set()
    for url in urls:
        key = url.rstrip("/").casefold()
        if key in seen:
            continue
        seen.add(key)
        unique.append(url)
    if not unique:
        return {}
    headers = {
        "User-Agent": (
            "ResumeTailorBot/1.0 (+https://resume-tailor-srm.vercel.app; "
            "resume link check)"
        )
    }
    async with httpx.AsyncClient(
        follow_redirects=True,
        timeout=timeout,
        headers=headers,
    ) as client:
        results = await asyncio.gather(
            *(_check_one_link(client, url) for url in unique),
            return_exceptions=False,
        )
    return {result.url: result for result in results}


def _normalize_search(text: str) -> str:
    return re.sub(r"\s+", " ", text).casefold()


def _missing_in_order(text: str, tokens: list[str]) -> list[str]:
    cursor = 0
    missing: list[str] = []
    for token in tokens:
        needle = _normalize_search(_pdf_text(token))
        if not needle:
            continue
        position = text.find(needle, cursor)
        if position < 0:
            missing.append(token)
        else:
            cursor = position + len(needle)
    return missing


def _extract_pdf_links(reader: PdfReader) -> list[str]:
    urls: list[str] = []
    for page in reader.pages:
        annotations = page.get("/Annots")
        if not annotations:
            continue
        for reference in annotations:
            annotation = reference.get_object()
            if annotation.get("/Subtype") != "/Link":
                continue
            action = annotation.get("/A")
            if not action:
                continue
            uri = action.get("/URI")
            if uri:
                urls.append(str(uri))
    return urls


def _pdf_image_count(reader: PdfReader) -> int:
    count = 0
    for page in reader.pages:
        resources = page.get("/Resources")
        if not resources:
            continue
        xobjects = resources.get("/XObject")
        if not xobjects:
            continue
        for reference in xobjects.values():
            obj = reference.get_object()
            if obj.get("/Subtype") == "/Image":
                count += 1
    return count


def _docx_part_text(part: Any) -> str:
    chunks = [paragraph.text for paragraph in part.paragraphs]
    for table in part.tables:
        for row in table.rows:
            for cell in row.cells:
                chunks.append(cell.text)
    return "\n".join(chunk for chunk in chunks if chunk.strip())


def _check(key: str, label: str, passed: bool, detail: str) -> dict[str, Any]:
    return {"key": key, "label": label, "passed": passed, "detail": detail}


def evaluate_ats(
    *,
    pdf_bytes: bytes,
    docx_bytes: bytes,
    document: ResumeDocument,
    page_budget: int,
    link_checks: dict[str, LinkCheck],
) -> tuple[list[dict[str, Any]], list[LinkCheck], bool]:
    """Run export checks against the generated artifacts, not the source dicts."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = [page.extract_text() or "" for page in reader.pages]
    full_text = "\n".join(pages)
    search_text = _normalize_search(full_text)
    checks: list[dict[str, Any]] = []

    pages_count = len(pages)
    checks.append(
        _check(
            "page_count",
            "Fits the page budget",
            pages_count <= page_budget,
            f"{pages_count} page{'s' if pages_count != 1 else ''} vs "
            f"{page_budget}-page budget.",
        )
    )

    name_pdf = _pdf_text(document.name)
    email_pdf = _pdf_text(document.email)
    selectable = (
        bool(full_text.strip())
        and all(text.strip() for text in pages)
        and name_pdf.casefold() in full_text.casefold()
        and email_pdf.casefold() in full_text.casefold()
    )
    checks.append(
        _check(
            "selectable_text",
            "Text is selectable and complete",
            selectable,
            "Every page has extractable text, including your name and email."
            if selectable
            else "The PDF is missing extractable text, your name, or your email.",
        )
    )

    tokens: list[str] = []
    for section in document.sections:
        tokens.append(section.heading.upper())
        tokens.extend(item.title for item in section.items)
    if document.skill_groups:
        tokens.append("SKILLS")
    missing = _missing_in_order(search_text, tokens)
    checks.append(
        _check(
            "headings_order",
            "Headings and item order survive extraction",
            not missing,
            "All section headings and item titles appear in order."
            if not missing
            else f"Missing or out of order: {', '.join(missing[:5])}.",
        )
    )

    docx = DocxDocument(io.BytesIO(docx_bytes))
    header_footer_text = "\n".join(
        [
            _docx_part_text(section.header)
            for section in docx.sections
        ]
        + [
            _docx_part_text(section.footer)
            for section in docx.sections
        ]
    )
    contact_values = [
        value
        for value in (document.email, document.phone, document.location)
        if value
    ]
    contact_in_header_footer = any(
        _normalize_search(value) in _normalize_search(header_footer_text)
        for value in contact_values
    )
    normalized_pages = [_normalize_search(text) for text in pages]

    def contact_on(page_index: int, value: str) -> bool:
        needle = _normalize_search(_pdf_text(value))
        return bool(needle) and needle in normalized_pages[page_index]

    contact_page_one = bool(normalized_pages) and all(
        contact_on(0, value) for value in contact_values
    )
    contact_on_later_pages = any(
        contact_on(index, value)
        for index in range(1, len(normalized_pages))
        for value in contact_values
    )
    contact_body_only = (
        contact_page_one and not contact_on_later_pages and not contact_in_header_footer
    )
    checks.append(
        _check(
            "contact_body_only",
            "Contact info is in the body, not a header or footer",
            contact_body_only,
            "Contact details appear once on page 1; headers and footers are empty."
            if contact_body_only
            else "Contact details repeat on a later page or appear in a header/footer.",
        )
    )

    inline_shapes = len(docx.inline_shapes)
    text_boxes = "txbxContent" in docx.element.xml
    docx_tables = len(docx.tables)
    docx_drawings = "<w:drawing" in docx.element.xml
    pdf_images = _pdf_image_count(reader)
    structure_passed = (
        docx_tables == 0
        and inline_shapes == 0
        and not text_boxes
        and not docx_drawings
        and pdf_images == 0
        and not header_footer_text.strip()
    )
    checks.append(
        _check(
            "structure",
            "Single column, no tables, boxes or icons",
            structure_passed,
            "No tables, text boxes, images or header/footer content."
            if structure_passed
            else (
                f"Tables {docx_tables}, text boxes {int(text_boxes)}, "
                f"images {inline_shapes + pdf_images}, "
                f"header/footer text {bool(header_footer_text.strip())}."
            ),
        )
    )

    expected = document.all_links()
    pdf_links = _extract_pdf_links(reader)
    pdf_link_keys = {url.rstrip("/").casefold() for url in pdf_links}
    link_results: list[LinkCheck] = []
    for url in expected:
        result = link_checks.get(url) or LinkCheck(url=url)
        result.present = url.rstrip("/").casefold() in pdf_link_keys
        host = urlsplit(url).netloc
        result.visible = (
            bool(host) and host.casefold() in full_text.casefold()
        )
        link_results.append(result)
    present_count = sum(1 for result in link_results if result.present)
    visible_count = sum(1 for result in link_results if result.visible)
    checked = [result for result in link_results if result.reachable is not None]
    reachable_count = sum(1 for result in checked if result.reachable)
    links_passed = (
        not link_results
        or (
            present_count == len(link_results)
            and visible_count == len(link_results)
            and all(result.reachable is True for result in link_results)
        )
    )
    if not link_results:
        link_detail = "No links to check."
    else:
        link_detail = (
            f"{len(link_results)} link{'s' if len(link_results) != 1 else ''}: "
            f"{present_count} present, {visible_count} visible, "
            f"{reachable_count}/{len(checked)} reachable."
        )
        problems = [result for result in link_results if result.reachable is False]
        if problems:
            link_detail += " Failed: " + ", ".join(
                f"{result.url} ({result.detail or 'unreachable'})"
                for result in problems[:3]
            )
        if present_count < len(link_results):
            link_detail += " Some links are missing from the PDF annotations."
        if visible_count < len(link_results):
            link_detail += " Some link hosts are not visible in the extracted text."
    checks.append(
        _check(
            "links",
            "Every link resolves from the exported PDF",
            links_passed,
            link_detail,
        )
    )

    filename_ok = bool(_FILENAME_RE.fullmatch(document.filename_base))
    checks.append(
        _check(
            "filename",
            "Filename follows FirstName-LastName-Resume",
            filename_ok,
            f"{document.filename_base}.pdf / {document.filename_base}.docx.",
        )
    )

    bad_dates = [
        item.dates
        for section in document.sections
        for item in section.items
        if item.dates and not _DATE_RE.fullmatch(item.dates)
    ]
    checks.append(
        _check(
            "dates",
            "One date format (Mon YYYY)",
            not bad_dates,
            "All dates use the same month-year format."
            if not bad_dates
            else f"Unexpected date formats: {', '.join(bad_dates[:3])}.",
        )
    )

    passed = all(check["passed"] for check in checks)
    return checks, link_results, passed
