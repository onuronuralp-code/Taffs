import re
import json
from app.models import Conversation, ConversationStatus, SessionState
from app.responses import (
    price_response,
    emergency_response,
    appointment_response,
    general_response,
)
from app.services.openai_service import generate_ai_response, generate_initial_response, extract_name
from app.services.analysis_service import analyze_message
from app.services.decision_engine import decide
from app.db import (
    save_message,
    get_history,
    get_history_by_phone,
    get_or_create_patient,
    link_phone_to_session,
    get_session,
    get_session_message_count,
    upsert_session,
    update_session_state,
)

PHONE_RE = re.compile(r'(\+90|0)?[\s\-]?5\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}')

PHONE_NOT_FOUND = (
    "Ad soyad ve telefon numaranızı anlayamadım. "
    "Lütfen şu şekilde yazabilir misiniz? Örnek: Ahmet Yılmaz, 0530 123 45 67"
)

CANONICAL_TREATMENTS = {
    "implant": "IMPLANT", "zirkonyum": "AESTHETIC", "lamine": "AESTHETIC",
    "beyazlatma": "WHITENING", "ortodonti": "ORTHODONTICS",
    "kanal_tedavisi": "OTHER", "dolgu": "OTHER",
}


def _extract_phone(text: str) -> str | None:
    match = PHONE_RE.search(text)
    if not match:
        return None
    digits = re.sub(r'\D', '', match.group())
    if digits.startswith('90'):
        digits = digits[2:]
    if digits.startswith('0'):
        digits = digits[1:]
    return '0' + digits if len(digits) == 10 else None


def _save_analysis(session_id: str, message: str, history_text: str = ""):
    """Run message analysis and persist results to session."""
    try:
        a = analyze_message(message, history_text)
        current = get_session(session_id) or {}
        categories = json.loads(current.get("category_interests") or "[]")
        treatment_categories = {"IMP", "EST", "ORT", "WHI", "OTH"}
        if a.cat in treatment_categories and a.cat not in categories:
            categories.append(a.cat)
        category = a.cat
        if category in {"UNK", "GEN"} and current.get("category"):
            category = current["category"]
        previous_flags = json.loads(current.get("conversation_flags") or "[]")
        active_flags = list(dict.fromkeys([*previous_flags, *a.conversation_flags]))
        # STALLED is cleared as soon as the patient resumes the conversation.
        active_flags = [flag for flag in active_flags if flag != "STALLED"]
        treatments = [CANONICAL_TREATMENTS.get(x, x) for x in json.loads(current.get("treatment_interests") or "[]")]
        for treatment in a.treatment_interests:
            if treatment not in treatments:
                treatments.append(treatment)
        decision = decide(a, current)
        upsert_session(
            session_id,
            category=category,
            category_interests=json.dumps(categories),
            intent=a.it,
            flags=json.dumps(a.fl, ensure_ascii=False),
            route=a.rt,
            confidence=a.cf,
            route_reason=a.rs,
            suggested_state=a.ss,
            treatment_interests=json.dumps(treatments),
            current_intent=a.current_intent,
            question_types=json.dumps(a.question_types),
            missing_information=json.dumps(a.missing_information),
            media_status=a.media_status,
            complaint_signal=int(a.complaint_signal),
            loss_risk_level=a.loss_risk_level,
            loss_risk_reasons=json.dumps(a.loss_risk_reasons),
            journey_stage=decision.journey_stage,
            state_transition_reason=decision.reason,
            effective_priority_rank=decision.priority_rank,
            bot_mode=decision.bot_mode,
            conversation_flags=json.dumps(active_flags, ensure_ascii=False),
            clinical_urgency=a.clinical_urgency,
            is_unread=1,
        )
    except Exception:
        pass


def extract_question_type(message: str) -> str:
    msg = message.lower()
    if "fiyat" in msg or "ücret" in msg or "ne kadar" in msg:
        return "fiyat"
    if "randevu" in msg:
        return "randevu"
    if "nasıl" in msg or "ne" in msg:
        return "bilgi"
    return "genel"


def extract_treatment(message: str) -> str:
    # Turkish İ lowercases to i̇ (i + combining dot), normalize to plain i
    msg = message.lower().replace("i̇", "i")
    if "implant" in msg or "eksik di" in msg:
        return "implant"
    if "zirkonyum" in msg:
        return "zirkonyum"
    if "lamine" in msg or "lamina" in msg or "kaplama" in msg or "bonding" in msg or "gulüş" in msg or "gülüş" in msg:
        return "lamine"
    if "beyazlat" in msg or "bleach" in msg or "sararma" in msg or "sarard" in msg:
        return "beyazlatma"
    if "kanal" in msg:
        return "kanal_tedavisi"
    if "dolgu" in msg:
        return "dolgu"
    if "tel" in msg or "braket" in msg or "çapraşık" in msg or "ortodonti" in msg:
        return "ortodonti"
    return "genel"


def _format_history(history: list[tuple]) -> str:
    return "\n".join(
        f"{'Hasta' if role == 'user' else 'Zahide'}: {msg.strip()}"
        for role, msg in history
    )


def generate_response(message: str, session_id: str, phone: str = None):
    conv = Conversation(message)
    msg_count = get_session_message_count(session_id)

    # Frontend'ten gelmese bile DB'den telefonu al
    session = get_session(session_id)
    clinic_id = int(session.get("clinic_id", 1)) if session else 1
    if not phone:
        if session:
            phone = session.get("phone") or None

    # ── Adım 1: Yeni oturum → kişiselleştirilmiş karşılama + telefon iste ──
    if msg_count == 0 and not phone:
        save_message(session_id, "user", message, phone=None)
        reply = generate_initial_response(message)
        save_message(session_id, "assistant", reply, phone=None)
        upsert_session(
            session_id,
            state=SessionState.NEW,
            is_unread=1,
            last_patient_message_at=_now(),
            last_clinic_message_at=_now(),
        )
        _save_analysis(session_id, message)
        conv.status = ConversationStatus.WAITING
        return reply, conv, None

    # ── Adım 2: Telefon bekleniyor ─────────────────────────────────────────
    if msg_count >= 2 and not phone:
        detected = _extract_phone(message)

        if not detected:
            save_message(session_id, "user", message, phone=None)
            save_message(session_id, "assistant", PHONE_NOT_FOUND, phone=None)
            upsert_session(session_id, last_patient_message_at=_now())
            _save_analysis(session_id, message)
            conv.status = ConversationStatus.WAITING
            return PHONE_NOT_FOUND, conv, None

        phone = detected
        name = extract_name(message)
        patient = get_or_create_patient(phone, name)
        link_phone_to_session(session_id, phone)
        save_message(session_id, "user", message, phone=phone)
        upsert_session(session_id, phone=phone, last_patient_message_at=_now())

        patient_name = patient.get("name") or ""
        name_greeting = f"{patient_name.split()[0]}, " if patient_name else ""

        if patient["is_returning"]:
            past = get_history_by_phone(phone, limit=50)
            history_text = _format_history(past[:-1])
            greeting = generate_ai_response(
                f"Hastayı ({patient_name or 'hasta'}) selamla, daha önce konuştukları konuları hatırlat ve nasıl yardımcı olabileceğini sor.",
                history_text, clinic_id=clinic_id, session_id=session_id
            )
            save_message(session_id, "assistant", greeting, phone=phone)
            upsert_session(session_id, state=SessionState.QUEUE, last_clinic_message_at=_now())
            conv.status = ConversationStatus.ANSWERED
            return greeting, conv, phone

        # Yeni hasta — ilk mesajına cevap ver
        first_message = get_history(session_id, limit=50)[0][1]
        conv.treatment = extract_treatment(first_message)
        conv.question_type = extract_question_type(first_message)
        interests = [] if conv.treatment == "genel" else [CANONICAL_TREATMENTS.get(conv.treatment, "OTHER")]
        upsert_session(
            session_id,
            treatment_interest=None if conv.treatment == "genel" else conv.treatment,
            treatment_interests=json.dumps(interests),
        )

        history_text = _format_history(get_history(session_id, limit=50))
        _save_analysis(session_id, first_message, history_text)

        if conv.treatment != "genel" or conv.question_type not in ("genel", "bilgi"):
            reply, conv = _answer(first_message, session_id, phone, conv)
        else:
            reply = f"Teşekkürler {name_greeting}size nasıl yardımcı olabilirim? 😊"
            save_message(session_id, "assistant", reply, phone=phone)
            upsert_session(session_id, state=SessionState.WAITING_FOR_CUSTOMER, last_clinic_message_at=_now())
            conv.status = ConversationStatus.ANSWERED

        return reply, conv, phone

    # ── Adım 3: Normal akış ────────────────────────────────────────────────
    detected_treatment = extract_treatment(message)
    previous_treatment = (get_session(session_id) or {}).get("treatment_interest")
    conv.treatment = previous_treatment if detected_treatment == "genel" and previous_treatment else detected_treatment
    conv.question_type = extract_question_type(message)
    save_message(session_id, "user", message, conv.treatment, conv.question_type, phone)
    treatment_interests = [CANONICAL_TREATMENTS.get(x, x) for x in json.loads((get_session(session_id) or {}).get("treatment_interests") or "[]")]
    canonical_treatment = CANONICAL_TREATMENTS.get(detected_treatment)
    if canonical_treatment and canonical_treatment not in treatment_interests:
        treatment_interests.append(canonical_treatment)
    upsert_session(session_id, state=SessionState.QUEUE, treatment_interest=conv.treatment,
                   treatment_interests=json.dumps(treatment_interests), last_patient_message_at=_now())

    history_text = _format_history(get_history(session_id, limit=50)[:-1])
    _save_analysis(session_id, message, history_text)

    reply, conv = _answer(message, session_id, phone, conv)
    return reply, conv, phone


def _answer(message: str, session_id: str, phone: str, conv: Conversation):
    msg = message.lower()

    if any(w in msg for w in ["ağrı", "şişlik", "kanama"]):
        conv.status = ConversationStatus.HANDOFF
        update_session_state(session_id, SessionState.WAITING_FOR_DOC_REVIEW)
        reply = emergency_response()

    elif any(w in msg for w in ["fiyat", "ücret"]) or ("ne kadar" in msg and conv.treatment != "genel"):
        conv.status = ConversationStatus.HANDOFF
        update_session_state(session_id, SessionState.WAITING_FOR_CUSTOMER)
        reply = price_response(conv.treatment) if conv.treatment != "genel" else general_response()

    elif "randevu" in msg:
        conv.status = ConversationStatus.ANSWERED
        update_session_state(session_id, SessionState.WAITING_FOR_CUSTOMER)
        reply = appointment_response()

    else:
        conv.status = ConversationStatus.ANSWERED
        update_session_state(session_id, SessionState.WAITING_FOR_CUSTOMER)
        history = get_history_by_phone(phone, limit=50) if phone else get_history(session_id, limit=50)
        history_text = _format_history(history[:-1])
        clinic_id = int((get_session(session_id) or {}).get("clinic_id", 1))
        reply = generate_ai_response(message, history_text, clinic_id=clinic_id, session_id=session_id)

    save_message(session_id, "assistant", reply, conv.treatment, conv.question_type, phone)
    upsert_session(session_id, last_clinic_message_at=_now())
    return reply, conv


def _now() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()
