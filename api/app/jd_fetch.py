from __future__ import annotations

import asyncio
import codecs
import ipaddress
import re
import socket
from html.parser import HTMLParser
from typing import Iterable
from urllib.parse import urljoin, urlsplit

import httpx

MAX_BYTES = 2 * 1024 * 1024
MAX_REDIRECTS = 4
ALLOWED_SCHEMES = {"http", "https"}
ALLOWED_PORTS = {None, 80, 443}
ALLOWED_CONTENT_TYPES = {"text/html", "text/plain", "application/xhtml+xml"}


class JDUrlError(ValueError):
    """Raised when a URL cannot be fetched safely or does not contain a JD."""


class _TextExtractor(HTMLParser):
    _BLOCK_TAGS = {
        "address",
        "article",
        "aside",
        "blockquote",
        "br",
        "dd",
        "div",
        "dl",
        "dt",
        "fieldset",
        "figcaption",
        "figure",
        "footer",
        "form",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "header",
        "hr",
        "li",
        "main",
        "nav",
        "ol",
        "p",
        "pre",
        "section",
        "table",
        "tbody",
        "td",
        "tfoot",
        "th",
        "thead",
        "tr",
        "ul",
    }
    _SKIP_TAGS = {"script", "style", "noscript", "svg", "template"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: Iterable[tuple[str, str | None]]) -> None:
        lowered = tag.lower()
        if lowered in self._SKIP_TAGS:
            self._skip_depth += 1
            return
        if lowered in self._BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        lowered = tag.lower()
        if lowered in self._SKIP_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if lowered in self._BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            self.parts.append(data)

    def text(self) -> str:
        raw = "".join(self.parts)
        raw = raw.replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw.splitlines()]
        return "\n".join(line for line in lines if line)


def _validate_url(url: str) -> urlsplit:
    if not isinstance(url, str) or not url.strip():
        raise JDUrlError("Enter a job-posting URL.")
    cleaned = url.strip()
    if len(cleaned) > 2000:
        raise JDUrlError("The URL is too long.")
    parts = urlsplit(cleaned)
    if parts.scheme.lower() not in ALLOWED_SCHEMES:
        raise JDUrlError("Only http and https URLs are supported.")
    if not parts.hostname:
        raise JDUrlError("The URL is missing a hostname.")
    if parts.username or parts.password:
        raise JDUrlError("URLs with embedded credentials are not supported.")
    try:
        port = parts.port
    except ValueError as exc:
        raise JDUrlError("The URL has an invalid port.") from exc
    if port not in ALLOWED_PORTS:
        raise JDUrlError("Only ports 80 and 443 are allowed.")
    return parts


def _is_public_ip(value: str) -> bool:
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        return False
    return address.is_global


async def _assert_public_host(hostname: str) -> None:
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(
            hostname,
            None,
            type=socket.SOCK_STREAM,
        )
    except socket.gaierror as exc:
        raise JDUrlError("The hostname could not be resolved.") from exc
    if not infos:
        raise JDUrlError("The hostname could not be resolved.")
    for info in infos:
        address = info[4][0]
        if not _is_public_ip(address):
            raise JDUrlError(
                "That URL points to a private or reserved address and cannot be fetched."
            )


async def ensure_public_url(url: str) -> str:
    """Validate an http(s) URL and require its host to resolve publicly."""
    parts = _validate_url(url)
    assert parts.hostname is not None
    await _assert_public_host(parts.hostname)
    return url.strip()


def _charset(content_type: str | None) -> str:
    if content_type:
        match = re.search(r"charset=([A-Za-z0-9._-]+)", content_type)
        if match:
            try:
                codecs.lookup(match.group(1))
                return match.group(1)
            except LookupError:
                pass
    return "utf-8"


async def _fetch_once(url: str) -> tuple[str, str | None]:
    parts = _validate_url(url)
    assert parts.hostname is not None
    await _assert_public_host(parts.hostname)

    headers = {
        "User-Agent": (
            "ResumeTailorBot/1.0 (+https://resume-tailor-srm.vercel.app; "
            "job-description reader)"
        ),
        "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
    }
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(12.0, connect=8.0),
        follow_redirects=False,
        headers=headers,
    ) as client:
        async with client.stream("GET", url) as response:
            if response.status_code in {301, 302, 303, 307, 308}:
                return "", response.headers.get("location")
            if response.status_code >= 400:
                raise JDUrlError(
                    f"The job page returned HTTP {response.status_code}."
                )
            content_type = response.headers.get("content-type", "")
            media_type = content_type.split(";", 1)[0].strip().lower()
            if media_type and media_type not in ALLOWED_CONTENT_TYPES:
                raise JDUrlError(
                    "That URL did not return an HTML or text job description."
                )
            content_length = response.headers.get("content-length")
            if content_length and content_length.isdigit():
                if int(content_length) > MAX_BYTES:
                    raise JDUrlError("The job page is too large to parse.")

            chunks: list[bytes] = []
            size = 0
            async for chunk in response.aiter_bytes():
                size += len(chunk)
                if size > MAX_BYTES:
                    raise JDUrlError("The job page is too large to parse.")
                chunks.append(chunk)
            body = b"".join(chunks)
            encoding = _charset(content_type)
            try:
                return body.decode(encoding, errors="replace"), None
            except LookupError:
                return body.decode("utf-8", errors="replace"), None


async def fetch_jd_text(url: str) -> str:
    current = url.strip()
    for _ in range(MAX_REDIRECTS + 1):
        body, location = await _fetch_once(current)
        if location:
            current = urljoin(current, location)
            continue
        text = _TextExtractor()
        text.feed(body)
        extracted = text.text()
        if len(extracted) < 100:
            raise JDUrlError(
                "The page did not contain enough readable text to be a job description."
            )
        return extracted
    raise JDUrlError("The job page redirected too many times.")
