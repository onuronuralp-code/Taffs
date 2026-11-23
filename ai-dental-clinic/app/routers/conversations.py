import json
import sqlite3
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.db import get_history, get_history_by_phone, get_session, get_or_create_patient, DB_PATH, clear_all_conversations
from pydantic import BaseModel
from app.services.summary_service import generate_summary

router = APIRouter()


def _get_conn():
    return sqlite3.connect(DB_PATH)


# ── Hasta listesi ────────────────────────────────────────────────────────────

@router.get("/patients")
def list_patients(treatment: Optional[str] = Query(None)):
    conn = _get_conn()

    if treatment:
        rows = conn.execute("""
            SELECT
                p.phone,
                p.first_seen,
                p.last_seen,
                GROUP_CONCAT(DISTINCT c.treatment) AS treatments,
                COUNT(DISTINCT c.session_id) AS session_count
            FROM patients p
            JOIN conversations c ON c.phone = p.phone
            WHERE c.treatment = ? AND c.role = 'user'
            GROUP BY p.phone
            ORDER BY p.last_seen DESC
        """, (treatment,)).fetchall()
    else:
        rows = conn.execute("""
            SELECT
                p.phone,
                p.first_seen,
                p.last_seen,
                GROUP_CONCAT(DISTINCT c.treatment) AS treatments,
                COUNT(DISTINCT c.session_id) AS session_count
            FROM patients p
            LEFT JOIN conversations c ON c.phone = p.phone
            GROUP BY p.phone
            ORDER BY p.last_seen DESC
        """).fetchall()

    conn.close()

    return [
        {
            "phone": row[0],
            "first_seen": row[1],
            "last_seen": row[2],
            "treatments": [t for t in (row[3] or "").split(",") if t and t != "genel"],
            "session_count": row[4],
        }
        for row in rows
    ]


@router.get("/patients/{phone}")
def get_patient(phone: str):
    """Tek hastanın tüm konuşma geçmişi."""
    history = get_history_by_phone(phone, limit=100)
    if not history:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı")
    return {
        "phone": phone,
        "message_count": len(history),
        "messages": [{"role": role, "message": msg.strip()} for role, msg in history]
    }


class UpdatePatientBody(BaseModel):
    name: str

@router.put("/patients/{phone}")
def update_patient(phone: str, body: UpdatePatientBody):
    """Hastanın ismini günceller"""
    patient = get_or_create_patient(phone, body.name)
    return patient


@router.get("/patients/{phone}/summary")
def get_patient_summary(phone: str):
    """Hastanın tüm konuşmalarına ait AI özeti."""
    history = get_history_by_phone(phone, limit=10000)
    if not history:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı")
    return {"phone": phone, **generate_summary(history)}


# ── Konuşma listesi ──────────────────────────────────────────────────────────

@router.get("/conversations")
def list_conversations(phone: Optional[str] = Query(None)):
    conn = _get_conn()

    if phone:
        sessions = conn.execute("""
            SELECT
                c.session_id,
                COUNT(c.id) AS message_count,
                MAX(c.timestamp) AS last_seen,
                GROUP_CONCAT(DISTINCT c.treatment) AS treatments,
                s.state
            FROM conversations c
            LEFT JOIN sessions s ON c.session_id = s.session_id
            WHERE c.phone = ?
            GROUP BY c.session_id
            ORDER BY last_seen DESC
        """, (phone,)).fetchall()
    else:
        sessions = conn.execute("""
            SELECT
                c.session_id,
                COUNT(c.id) AS message_count,
                MAX(c.timestamp) AS last_seen,
                GROUP_CONCAT(DISTINCT c.treatment) AS treatments,
                s.state
            FROM conversations c
            LEFT JOIN sessions s ON c.session_id = s.session_id
            GROUP BY c.session_id
            ORDER BY last_seen DESC
        """).fetchall()

    result = []
    for session_id, msg_count, last_seen, treatments, state in sessions:
        last = conn.execute(
            "SELECT role, message, phone FROM conversations WHERE session_id = ? ORDER BY id DESC LIMIT 1",
            (session_id,)
        ).fetchone()

        result.append({
            "session_id": session_id,
            "state": state,
            "phone": last[2] if last else None,
            "message_count": msg_count,
            "last_seen": last_seen,
            "treatments": [t for t in (treatments or "").split(",") if t and t != "genel"],
            "last_message": {
                "role": last[0],
                "text": last[1].strip()[:120]
            } if last else None
        })

    conn.close()
    return result


@router.get("/conversations/{session_id}")
def get_conversation(session_id: str):
    history = get_history(session_id, limit=100)
    session = get_session(session_id) or {}
    if not history and not session:
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı")

    raw_flags = session.get("flags")
    flags = json.loads(raw_flags) if raw_flags else []

    return {
        "session_id": session_id,
        "current_state": session.get("state"),
        "journey_stage": session.get("journey_stage"),
        "expected_action": session.get("expected_action"),
        "is_unread": bool(session.get("is_unread")),
        "messages": [{"role": role, "message": msg.strip()} for role, msg in history],
        "analysis": {
            "category": session.get("category"),
            "intent": session.get("intent"),
            "flags": flags,
            "suggested_state": session.get("suggested_state"),
            "route": session.get("route"),
            "confidence": session.get("confidence"),
            "reason": session.get("route_reason"),
            "conversation_flags": json.loads(session.get("conversation_flags") or "[]"),
            "clinical_urgency": session.get("clinical_urgency"),
        },
    }


@router.get("/conversations/{session_id}/summary")
def get_conversation_summary(session_id: str):
    history = get_history(session_id, limit=10000)
    if not history:
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı")
    return {"session_id": session_id, **generate_summary(history)}


# ── Dashboard ────────────────────────────────────────────────────────────────

@router.get("/dashboard/stats")
def dashboard_stats():
    conn = _get_conn()

    total_patients = conn.execute("SELECT COUNT(*) FROM patients").fetchone()[0]

    total_sessions = conn.execute(
        "SELECT COUNT(DISTINCT session_id) FROM conversations"
    ).fetchone()[0]

    total_messages = conn.execute(
        "SELECT COUNT(*) FROM conversations WHERE role = 'user'"
    ).fetchone()[0]

    by_treatment = conn.execute("""
        SELECT treatment, COUNT(DISTINCT phone)
        FROM conversations
        WHERE role = 'user' AND treatment != 'genel' AND phone IS NOT NULL
        GROUP BY treatment
        ORDER BY 2 DESC
    """).fetchall()

    by_question_type = conn.execute("""
        SELECT question_type, COUNT(*)
        FROM conversations
        WHERE role = 'user'
        GROUP BY question_type
        ORDER BY 2 DESC
    """).fetchall()

    conn.close()

    return {
        "total_patients": total_patients,
        "total_conversations": total_sessions,
        "total_patient_messages": total_messages,
        "by_treatment": {row[0]: row[1] for row in by_treatment},
        "by_question_type": {row[0]: row[1] for row in by_question_type},
    }


@router.delete("/conversations")
def delete_all_conversations():
    clear_all_conversations()
    return {"success": True, "message": "Tüm konuşmalar ve oturumlar veritabanından silindi."}
