from __future__ import annotations

import io

import pytest
from docx import Document as DocxDocument
from reportlab.pdfgen import canvas

from app.resume_importer import (
    DOCX_MIME,
    PDF_MIME,
    ResumeImportError,
    extract_resume_text,
    parse_resume_text,
)

SAMPLE_RESUME = """\
Jane Doe
jane.doe@example.com
+91 98765 43210

EDUCATION
B.Tech in Computer Science | SRM Institute of Science and Technology
2021 - 2025

EXPERIENCE
Software Engineering Intern | Acme Corp | May 2024 - Aug 2024
- Built a data pipeline that processed 2M records.
- Automated weekly reporting with Python.

PROJECTS
Campus Navigator | React, Node.js
- Built an indoor navigation app used by 1,200 students.
https://github.com/jane/navigator

SKILLS
Languages: Python, TypeScript, SQL
Tools: Docker, Git

ACHIEVEMENTS
Dean's List 2023
"""


def _docx_bytes(paragraphs: list[str]) -> bytes:
    document = DocxDocument()
    for paragraph in paragraphs:
        document.add_paragraph(paragraph)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def _pdf_bytes(lines: list[str]) -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    y = 800
    for line in lines:
        pdf.drawString(72, y, line)
        y -= 18
    pdf.save()
    return buffer.getvalue()


def test_parser_copies_structured_items_from_headings() -> None:
    parsed = parse_resume_text(SAMPLE_RESUME)
    items = parsed["items"]

    by_kind = {item["kind"]: item for item in items}
    assert set(by_kind) == {
        "education",
        "experience",
        "project",
        "achievement",
    }

    education = by_kind["education"]
    assert education["title"] == "B.Tech in Computer Science"
    assert education["organization"] == "SRM Institute of Science and Technology"
    assert education["dates_text"] == "2021 - 2025"
    assert education["start_date"] == "2021-01-01"
    assert education["end_date"] == "2025-12-01"
    assert education["bullets"] == []

    experience = by_kind["experience"]
    assert experience["title"] == "Software Engineering Intern"
    assert experience["organization"] == "Acme Corp"
    assert experience["dates_text"] == "May 2024 - Aug 2024"
    assert experience["start_date"] == "2024-05-01"
    assert experience["end_date"] == "2024-08-01"
    assert experience["is_current"] is False
    assert experience["bullets"] == [
        "Built a data pipeline that processed 2M records.",
        "Automated weekly reporting with Python.",
    ]

    project = by_kind["project"]
    assert project["title"] == "Campus Navigator"
    assert project["organization"] == "React, Node.js"
    assert project["url"] == "https://github.com/jane/navigator"
    assert project["summary"] is None

    achievement = by_kind["achievement"]
    assert achievement["title"] == "Dean's List 2023"
    assert achievement["bullets"] == []


def test_parser_extracts_skills_without_attaching_them_to_items() -> None:
    parsed = parse_resume_text(SAMPLE_RESUME)
    assert set(parsed["skills"]) == {
        "Python",
        "TypeScript",
        "SQL",
        "Docker",
        "Git",
    }
    for item in parsed["items"]:
        assert "skills" not in item


def test_parser_leaves_ignored_sections_out_and_warns() -> None:
    parsed = parse_resume_text(
        """\
EDUCATION
B.Tech | Example University
2020 - 2024

HOBBIES
Chess, running
"""
    )
    assert len(parsed["items"]) == 1
    assert any("HOBBIES" in warning for warning in parsed["warnings"])


def test_parser_does_not_invent_items_when_no_headings_exist() -> None:
    parsed = parse_resume_text(
        "Jane Doe\njane@example.com\nSome free-form text without headings.\n"
    )
    assert parsed["items"] == []
    assert any("No standard resume sections" in warning for warning in parsed["warnings"])


def test_extract_docx_text() -> None:
    data = _docx_bytes(
        [
            "Jane Doe",
            "EXPERIENCE",
            "Software Engineer | Acme Corp | 2024 - Present",
            "- Built a data pipeline.",
        ]
    )
    mime_type, text = extract_resume_text(
        filename="jane.docx", mime_type=None, data=data
    )
    assert mime_type == DOCX_MIME
    assert "Software Engineer | Acme Corp | 2024 - Present" in text
    parsed = parse_resume_text(text)
    assert parsed["items"][0]["kind"] == "experience"
    assert parsed["items"][0]["is_current"] is True


def test_extract_pdf_text() -> None:
    data = _pdf_bytes(
        [
            "Jane Doe",
            "EXPERIENCE",
            "Software Engineer | Acme Corp | 2024 - Present",
            "Built a data pipeline.",
        ]
    )
    mime_type, text = extract_resume_text(
        filename="jane.pdf", mime_type=None, data=data
    )
    assert mime_type == PDF_MIME
    assert "Software Engineer" in text


def test_rejects_unsupported_file_type() -> None:
    with pytest.raises(ResumeImportError, match="PDF or DOCX"):
        extract_resume_text(
            filename="notes.txt",
            mime_type="text/plain",
            data=b"plain text resume that is long enough to pass length checks.",
        )


def test_rejects_pdf_without_selectable_text() -> None:
    with pytest.raises(ResumeImportError, match="No selectable text"):
        extract_resume_text(
            filename="scan.pdf",
            mime_type=PDF_MIME,
            data=_pdf_bytes([]),
        )


def test_rejects_oversized_upload() -> None:
    with pytest.raises(ResumeImportError, match="4 MB"):
        extract_resume_text(
            filename="resume.pdf",
            mime_type=PDF_MIME,
            data=b"%PDF-" + b"0" * (4 * 1024 * 1024),
        )
