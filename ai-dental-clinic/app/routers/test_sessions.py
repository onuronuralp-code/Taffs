import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from app.auth import require_roles
from app.limiter import limiter

from app.db import (
    generate_test_customer_number,
    get_messages_by_session,
    get_or_create_patient,
    get_session,
    link_phone_to_session,
    save_message,
    save_banko_reply_and_claim,
    upsert_session,
)
from app.models import SessionState
from app.services.chat_service import generate_response
from app.services.internal_note_service import create_note, get_notes
from app.auth import require_active_user

router = APIRouter(prefix="/test-sessions", tags=["test-sessions"])


@router.post("")
def create_test_session():
    """Create a new test session with an auto-generated customer number."""
    session_id = str(uuid.uuid4())
    customer_number = generate_test_customer_number()
    get_or_create_patient(customer_number, name="Test Müşterisi")
    upsert_session(
        session_id,
        phone=customer_number,
        state=SessionState.QUEUE,
        channel="test",
    )
    link_phone_to_session(session_id, customer_number)
    return {
        "session_id": session_id,
        "customer_number": customer_number,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/{session_id}/messages")
def get_messages(session_id: str, since_id: Optional[int] = None):
    """
    Return all messages for a session.
    Use since_id for polling (returns only messages with id > since_id).
    sender_type: CUSTOMER | AI | BANKO
    """
    messages = get_messages_by_session(session_id, since_id=since_id)
    return {"session_id": session_id, "messages": messages}


class CustomerMessageBody(BaseModel):
    content: str


@router.post("/{session_id}/customer-message")
@limiter.limit("20/minute")
async def add_customer_message(request: Request, session_id: str, body: CustomerMessageBody):
    """Add a customer message. Triggers AI analysis and Zahide response."""
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="Mesaj boş olamaz")
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Test oturumu bulunamadı")

    phone = session.get("phone")
    try:
        reply, _conv, _ = await run_in_threadpool(
            generate_response, body.content, session_id, phone
        )
    except RuntimeError as exc:
        if "OPENAI_API_KEY" in str(exc):
            raise HTTPException(status_code=503, detail="AI servisi yapılandırılmamış") from exc
        raise

    sess = get_session(session_id) or {}
    raw_flags = sess.get("flags")
    flags = json.loads(raw_flags) if raw_flags else []

    return {
        "reply": reply,
        "session": {
            "current_state": sess.get("state"),
            "suggested_state": sess.get("suggested_state"),
            "category": sess.get("category"),
            "intent": sess.get("intent"),
            "flags": flags,
            "route": sess.get("route"),
            "confidence": sess.get("confidence"),
            "reason": sess.get("route_reason"),
            "treatment_interests": json.loads(sess.get("treatment_interests") or "[]"),
        },
    }


class BankoReplyBody(BaseModel):
    content: str
    user_id: Optional[int] = None


@router.post("/{session_id}/banko-reply")
def add_banko_reply(
    session_id: str,
    body: BankoReplyBody,
    user=Depends(require_roles("banko", "manager")),
):
    """Add a manual banko (front-desk) reply. Does NOT trigger AI analysis."""
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="Cevap boş olamaz")
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Test oturumu bulunamadı")

    if not user or user.get("role", "").upper() != "BANKO":
        raise HTTPException(status_code=403, detail="Conversation ownership yanıtı yalnızca Banko tarafından verilebilir")
    save_banko_reply_and_claim(session_id, body.content, int(user["id"]))

    messages = get_messages_by_session(session_id)
    return {"ok": True, "message": messages[-1] if messages else None}
