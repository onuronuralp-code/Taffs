import json
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from app.auth import require_roles
from pydantic import BaseModel
from app.db import (
    get_session,
    list_sessions,
    list_risky_sessions,
    refresh_risky_sessions,
    update_session_state,
    upsert_session,
    save_note,
    get_notes_by_session,
    get_user,
    get_conversation_state_history,
    add_session_mention,
    banko_conversion_stats,
)
from app.models import (
    SessionState, Route, JourneyStage, ExpectedAction, ConversationFlag,
    ClinicalUrgency, AppointmentStatus, BotMode, ConversationLifecycle,
    CurrentIntent, LossRiskLevel, LossRiskReason, MediaStatus,
    MissingInformation, QuestionType, StateTransitionReason,
    TreatmentInterest, VisitorType,
)
from app.config.dental_categories import CATEGORIES, INTENTS, FLAGS, ROUTES
from app.routers.auth import _decode_token

router = APIRouter(prefix="/sessions", tags=["sessions"])

LOSS_REASONS = [
    "Fiyat pahalı geldi",
    "Hasta yanıt vermedi",
    "Geç dönüş yapıldı",
    "Doktor görüşü gecikti",
    "Tedaviye uygun değil",
    "Başka klinikle ilerledi",
    "Kararsız kaldı",
    "Bilgi eksik kaldı",
]

VALID_STATES = {s.value for s in SessionState}


# ── List & filter ────────────────────────────────────────────────────────────

@router.get("/risky")
def get_risky_sessions():
    return list_risky_sessions()


@router.post("/risky/refresh")
def refresh_risky(
    hours: int = Query(24, ge=1, le=720),
    _user=Depends(require_roles("manager", "ops")),
):
    return refresh_risky_sessions(hours)


@router.get("")
def get_sessions(
    state: Optional[str] = None,
    phone: Optional[str] = None,
    category: Optional[str] = None,
    route: Optional[str] = None,
    journey_stage: Optional[str] = None,
    assigned_user_id: Optional[int] = None,
    mentioned_user_id: Optional[int] = None,
):
    sessions = list_sessions(state=state, phone=phone, journey_stage=journey_stage,
                             assigned_user_id=assigned_user_id, mentioned_user_id=mentioned_user_id)
    if category:
        sessions = [s for s in sessions if s.get("category") == category.upper()]
    if route:
        sessions = [s for s in sessions if s.get("route") == route.upper()]
    return [_enrich(s) for s in sessions]


class MentionBody(BaseModel):
    user_id: int


@router.post("/{session_id}/mentions", status_code=201)
def mention_user(session_id: str, body: MentionBody, user=Depends(require_roles("banko", "doctor", "manager"))):
    if not user:
        raise HTTPException(status_code=403, detail="Kullanıcı kimliği gerekli")
    try:
        add_session_mention(session_id, body.user_id, int(user["clinic_id"]))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"ok": True, "session_id": session_id, "user_id": body.user_id}


@router.get("/metrics/banko-conversions")
def get_banko_conversion_metrics(user=Depends(require_roles("manager", "ops"))):
    clinic_id = int(user["clinic_id"]) if user else 1
    return {"items": banko_conversion_stats(clinic_id)}


@router.get("/config")
def get_config():
    """Return category, intent, flag, route metadata for UI."""
    return {
        "categories": CATEGORIES,
        "intents": INTENTS,
        "flags": FLAGS,
        "routes": ROUTES,
        "states": {s.value: s.value for s in SessionState},
        "journey_stages": {s.value: s.value for s in JourneyStage},
        "expected_actions": {a.value: a.value for a in ExpectedAction},
        "conversation_flags": {f.value: f.value for f in ConversationFlag},
        "clinical_urgencies": {u.value: u.value for u in ClinicalUrgency},
        "visitor_types": {x.value: x.value for x in VisitorType},
        "treatment_interests": {x.value: x.value for x in TreatmentInterest},
        "current_intents": {x.value: x.value for x in CurrentIntent},
        "question_types": {x.value: x.value for x in QuestionType},
        "missing_information": {x.value: x.value for x in MissingInformation},
        "media_statuses": {x.value: x.value for x in MediaStatus},
        "state_transition_reasons": {x.value: x.value for x in StateTransitionReason},
        "loss_risk_levels": {x.value: x.value for x in LossRiskLevel},
        "loss_risk_reasons": {x.value: x.value for x in LossRiskReason},
        "bot_modes": {x.value: x.value for x in BotMode},
        "conversation_lifecycles": {x.value: x.value for x in ConversationLifecycle},
        "appointment_statuses": {x.value: x.value for x in AppointmentStatus},
    }


@router.get("/{session_id}")
def get_session_detail(session_id: str):
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    return _enrich(session)


@router.get("/{session_id}/state-history")
def get_state_history(session_id: str):
    if not get_session(session_id):
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    history = get_conversation_state_history(session_id)
    for item in history:
        item["flags"] = json.loads(item["flags"] or "[]")
    return history


@router.post("/{session_id}/read")
def mark_read(session_id: str, _user=Depends(require_roles("banko", "manager"))):
    if not get_session(session_id):
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    upsert_session(session_id, is_unread=0)
    return _enrich(get_session(session_id))


# ── Doctor actions ────────────────────────────────────────────────────────────

class AssignDoctorBody(BaseModel):
    doctor_name: Optional[str] = None


@router.post("/{session_id}/assign-doctor")
def assign_doctor(
    session_id: str,
    body: AssignDoctorBody = AssignDoctorBody(),
    _user=Depends(require_roles("banko", "manager")),
):
    """Request a doctor review without assigning the conversation to a doctor."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    kwargs = {
        "state": SessionState.WAITING_FOR_DOC_REVIEW,
        "journey_stage": JourneyStage.EVALUATION,
        "state_transition_reason": StateTransitionReason.DOCTOR_REVIEW_REQUIRED,
        "requires_doctor_review": 1,
        "doctor_review_required": 1,
        "bot_mode": BotMode.HUMAN_ONLY,
        "analysis_source": "MANUAL",
    }
    if body.doctor_name:
        kwargs["route_reason"] = f"Doktor: {body.doctor_name}"
    upsert_session(session_id, **kwargs)
    return _enrich(get_session(session_id))


class NoteBody(BaseModel):
    note: str


@router.post("/{session_id}/doctor-note")
def add_doctor_note(
    session_id: str,
    body: NoteBody,
    _user=Depends(require_roles("doctor")),
):
    """Backward-compatible doctor note action used by the test panel."""
    if not body.note.strip():
        raise HTTPException(status_code=400, detail="Not boş olamaz")
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    upsert_session(
        session_id,
        doctor_note=body.note.strip(),
        state=SessionState.READY_FOR_BANKO_REPLY,
        route=Route.FRONT_OFFICE,
        expected_action=ExpectedAction.WAIT_FOR_FRONT_OFFICE,
        analysis_source="DOCTOR_NOTE",
    )
    return _enrich(get_session(session_id))


@router.post("/{session_id}/notes")
def add_internal_note(session_id: str, body: NoteBody, authorization: str = Header(None)):
    """İç not ekler. Uzman/Asistan eklerse state READY_FOR_BANKO_REPLY olur."""
    if not body.note.strip():
        raise HTTPException(status_code=400, detail="Not boş olamaz")
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization header gerekli.")
        
    token = authorization.replace("Bearer ", "")
    payload = _decode_token(token)
    user_id = payload["user_id"]
    user = get_user(user_id)
    
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

    # Save to notes table
    save_note(session_id, body.note, user_id)
    
    role = user["role"].lower()
    now_str = datetime.utcnow().isoformat()
    
    if role in ["specialist", "assistant", "doctor"]:
        upsert_session(
            session_id,
            state=SessionState.READY_FOR_BANKO_REPLY,
            last_internal_note_at=now_str,
            expected_action=ExpectedAction.WAIT_FOR_FRONT_OFFICE,
            analysis_source="DOCTOR_NOTE",
        )
    else:
        upsert_session(
            session_id,
            last_internal_note_at=now_str
        )
        
    return _enrich(get_session(session_id))


@router.get("/{session_id}/notes")
def get_notes(session_id: str):
    """Oturuma ait iç notları listeler."""
    return get_notes_by_session(session_id)


# ── Outcome actions ───────────────────────────────────────────────────────────

@router.post("/{session_id}/convert")
def mark_converted(session_id: str, _user=Depends(require_roles("banko", "manager"))):
    """Randevu alındı → BOOKED."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    upsert_session(
        session_id, state=SessionState.BOOKED, is_converted=1,
        journey_stage=JourneyStage.CONVERTED_TO_APPOINTMENT,
        state_transition_reason=StateTransitionReason.APPOINTMENT_MANUALLY_CONFIRMED,
        appointment_status=AppointmentStatus.SCHEDULED,
        bot_mode=BotMode.HUMAN_ONLY,
        expected_action=ExpectedAction.NONE,
        analysis_source="APPOINTMENT_EVENT",
    )
    return _enrich(get_session(session_id))


@router.post("/{session_id}/close")
def close_session(session_id: str, _user=Depends(require_roles("banko", "manager"))):
    """Konuşmayı kapat → CLOSED."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    upsert_session(session_id, state=SessionState.CLOSED, conversation_lifecycle=ConversationLifecycle.CLOSED)
    return _enrich(get_session(session_id))


class LostBody(BaseModel):
    reason: str


@router.post("/{session_id}/lost")
def mark_lost(
    session_id: str,
    body: LostBody,
    _user=Depends(require_roles("banko", "manager")),
):
    """Hasta kaybedildi → CLOSED + kayıp nedeni."""
    if not body.reason.strip():
        raise HTTPException(
            status_code=400,
            detail=f"Kayıp nedeni zorunludur. Örnekler: {LOSS_REASONS}"
        )
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")
    upsert_session(session_id, state=SessionState.CLOSED, loss_reason=body.reason,
                   conversation_lifecycle=ConversationLifecycle.CLOSED)
    return _enrich(get_session(session_id))


# ── Helpers ───────────────────────────────────────────────────────────────────

def _enrich(session: dict) -> dict:
    """Parse flags JSON and add human-readable labels.
    Renames 'state' → 'current_state' to make the distinction explicit.
    """
    # current_state vs suggested_state separation
    session["current_state"] = session.pop("state", None)

    raw_flags = session.get("flags")
    if raw_flags:
        try:
            session["flags"] = json.loads(raw_flags)
        except Exception:
            session["flags"] = []
    else:
        session["flags"] = []

    raw_conversation_flags = session.get("conversation_flags")
    try:
        session["conversation_flags"] = json.loads(raw_conversation_flags or "[]")
    except (TypeError, json.JSONDecodeError):
        session["conversation_flags"] = []

    for field in ("treatment_interests", "question_types", "missing_information", "loss_risk_reasons"):
        try:
            session[field] = json.loads(session.get(field) or "[]")
        except (TypeError, json.JSONDecodeError):
            session[field] = []

    cat = session.get("category")
    if cat and cat in CATEGORIES:
        session["category_label"] = CATEGORIES[cat]["label"]

    rt = session.get("route")
    if rt and rt in ROUTES:
        session["route_label"] = ROUTES[rt]

    return session
