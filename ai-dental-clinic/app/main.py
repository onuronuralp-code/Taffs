import csv
import io
import json
import os
import uuid
from typing import Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.concurrency import run_in_threadpool

from app.db import init_db, get_session, export_conversations
from app.limiter import limiter
from app.services.chat_service import generate_response
from app.routers.conversations import router as conversations_router
from app.routers.sessions import router as sessions_router
from app.routers.test_sessions import router as test_sessions_router
from app.routers.users import router as users_router
from app.routers.internal_notes import router as internal_notes_router
from app.routers.clinics import router as clinics_router
from app.routers.auth import router as auth_router
from app.routers.settings import router as settings_router
from app.routers.images import router as images_router

app = FastAPI(title="Dental AI API")

# ── CORS ─────────────────────────────────────────────────────────────────────
# ALLOWED_ORIGINS env var: comma-separated list of allowed origins.
# Set in Railway: ALLOWED_ORIGINS=https://dental-clinic-frontend-iota.vercel.app
# Unset in local dev → ["*"]
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
_ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Rate limiting ─────────────────────────────────────────────────────────────
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── API Key middleware ────────────────────────────────────────────────────────
_API_KEY = os.getenv("API_KEY")


@app.middleware("http")
async def require_api_key(request: Request, call_next):
    path = request.url.path
    if path == "/" or path.startswith("/static") or path == "/health":
        return await call_next(request)
    if not _API_KEY:
        return await call_next(request)
    key = request.headers.get("X-API-Key")
    if key != _API_KEY:
        return JSONResponse(
            status_code=401,
            content={"detail": "Geçersiz veya eksik API anahtarı (X-API-Key)"}
        )
    return await call_next(request)


# ── Startup ───────────────────────────────────────────────────────────────────

init_db()

app.include_router(conversations_router)
app.include_router(sessions_router)
app.include_router(test_sessions_router)
app.include_router(users_router)
app.include_router(internal_notes_router)
app.include_router(clinics_router)
app.include_router(auth_router)
app.include_router(settings_router)
app.include_router(images_router)
app.mount("/static", StaticFiles(directory="static"), name="static")


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def read_root():
    return FileResponse("static/index.html")


@app.get("/export/conversations.csv")
def export_csv():
    rows = export_conversations()
    if not rows:
        return JSONResponse({"detail": "Veri yok"}, status_code=404)
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=konusmalar.csv"},
    )


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    phone: Optional[str] = None


@app.post("/chat")
@limiter.limit("20/minute")
async def chat(request: Request, req: ChatRequest):
    session_id = req.session_id or str(uuid.uuid4())
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Mesaj boş olamaz")
    try:
        reply, conv, phone = await run_in_threadpool(
            generate_response, req.message, session_id, req.phone
        )
    except RuntimeError as exc:
        if "OPENAI_API_KEY" in str(exc):
            raise HTTPException(status_code=503, detail="AI servisi yapılandırılmamış") from exc
        raise

    session = get_session(session_id) or {}
    raw_flags = session.get("flags")
    flags = json.loads(raw_flags) if raw_flags else []

    return {
        "reply": reply,
        "session_id": session_id,
        "phone": phone,
        "session": {
            "current_state": session.get("state"),
            "suggested_state": session.get("suggested_state"),
            "category": session.get("category"),
            "intent": session.get("intent"),
            "flags": flags,
            "route": session.get("route"),
            "confidence": session.get("confidence"),
            "reason": session.get("route_reason"),
            "treatment_interests": json.loads(session.get("treatment_interests") or "[]"),
        },
        "metadata": {
            "treatment": conv.treatment,
            "question_type": conv.question_type,
            "status": conv.status,
            "channel": conv.channel,
        }
    }
