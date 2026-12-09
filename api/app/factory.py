from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .db import Database
from .rate_limit import client_key, limit_for_path
from .routers import (
    account,
    auth,
    companies,
    github,
    jd,
    prep,
    profile,
    render,
    resume,
    resumes_library,
    targets,
    tailor,
    tracker,
    rewrite,
    uploads,
)

logger = logging.getLogger("resume_tailor.api")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    db = Database(settings.database_url)
    db_writer = (
        Database(settings.database_writer_url)
        if settings.database_writer_url
        else None
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        await db.open()
        if db_writer is not None:
            await db_writer.open()
        logger.info(
            "database pool ready (writer %s)",
            "configured" if db_writer is not None else "not configured",
        )
        try:
            yield
        finally:
            if db_writer is not None:
                await db_writer.close()
            await db.close()

    docs_enabled = settings.environment != "production"
    app = FastAPI(
        title="Resume Tailor API",
        version="0.8.0",
        description="SRMIST placement knowledge base, master resume, company dossiers, eligibility, targets, live JD parsing, the guardrailed rewrite engine, ATS-checked resume rendering and the full Prep tab — Phase 8",
        lifespan=lifespan,
        docs_url="/api/docs" if docs_enabled else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if docs_enabled else None,
    )
    app.state.settings = settings
    app.state.db = db
    app.state.db_writer = db_writer

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        started = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=(), payment=()"
        )
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
        )
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
        response.headers["Cache-Control"] = "no-store"
        logger.info(
            "%s %s %s %.0fms",
            request.method,
            request.url.path,
            response.status_code,
            (time.perf_counter() - started) * 1000,
        )
        return response

    @app.middleware("http")
    async def rate_limit(request: Request, call_next):
        if settings.environment == "test" or request.method == "OPTIONS":
            return await call_next(request)
        selected = limit_for_path(request)
        if selected is not None:
            limiter, _limit = selected
            allowed, retry_after = limiter.check(client_key(request))
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Too many requests. Try again shortly."
                    },
                    headers={
                        "Retry-After": str(retry_after),
                        "Cache-Control": "no-store",
                    },
                )
        return await call_next(request)

    @app.get("/api/health", tags=["health"])
    async def health() -> dict[str, str]:
        try:
            await db.ping()
        except Exception as exc:  # noqa: BLE001 - do not leak connection details
            logger.warning("health check failed: %s", exc)
            raise HTTPException(status_code=503, detail="database unavailable") from exc
        return {"status": "ok", "database": "ok"}

    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(account.router, prefix="/api/account", tags=["account"])
    app.include_router(companies.router, prefix="/api/companies", tags=["companies"])
    app.include_router(github.router, prefix="/api/github", tags=["github"])
    app.include_router(jd.router, prefix="/api/jd", tags=["jd"])
    app.include_router(profile.router, prefix="/api/profile", tags=["profile"])
    app.include_router(resume.router, prefix="/api/resume", tags=["resume"])
    app.include_router(uploads.router, prefix="/api/uploads", tags=["uploads"])
    app.include_router(
        resumes_library.router, prefix="/api/resumes", tags=["saved resumes"]
    )
    app.include_router(targets.router, prefix="/api/targets", tags=["targets"])
    app.include_router(tracker.router, prefix="/api/tracker", tags=["tracker"])
    app.include_router(prep.router, prefix="/api/prep", tags=["prep"])
    app.include_router(tailor.router, prefix="/api/tailor", tags=["tailor"])
    app.include_router(rewrite.router, prefix="/api/rewrite", tags=["rewrite"])
    app.include_router(render.router, prefix="/api/render", tags=["render"])
    return app
