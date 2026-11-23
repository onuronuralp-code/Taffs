import json

from app.db import get_session, refresh_risky_sessions, save_message, upsert_session
from app.services.analysis_service import _keyword_fallback


def test_urgent_appointment_request_does_not_force_doctor_review():
    analysis = _keyword_fallback("Çok dişim ağrıyor, acil bakabilir misiniz?")

    assert analysis.cat == "PAI"
    assert analysis.it == "APPOINTMENT"
    assert analysis.conversation_flags == ["URGENT"]
    assert analysis.clinical_urgency == "URGENT"
    assert analysis.current_intent == "APPOINTMENT_REQUEST"
    assert analysis.complaint_signal is True
    assert analysis.rt == "FRONT_OFFICE"
    assert "SPECIALIST_REVIEW_NEEDED" not in analysis.fl


def test_journey_changes_are_current_and_auditable(client, api_headers):
    upsert_session(
        "journey-1",
        journey_stage="INFORMATION_GATHERING",
        expected_action="WAIT_FOR_PATIENT",
        conversation_flags=json.dumps([]),
        route_reason="İlk bilgi bekleniyor",
    )
    upsert_session(
        "journey-1",
        journey_stage="READY_FOR_APPOINTMENT",
        expected_action="PLAN_APPOINTMENT",
        conversation_flags=json.dumps(["URGENT"]),
        route_reason="Acil randevu talebi",
    )

    detail = client.get("/sessions/journey-1", headers=api_headers)
    assert detail.status_code == 200
    assert detail.json()["journey_stage"] == "READY_FOR_APPOINTMENT"
    assert detail.json()["expected_action"] == "PLAN_APPOINTMENT"
    assert detail.json()["conversation_flags"] == ["URGENT"]

    history = client.get("/sessions/journey-1/state-history", headers=api_headers)
    assert history.status_code == 200
    assert [item["journey_stage"] for item in history.json()] == [
        "INFORMATION_GATHERING", "READY_FOR_APPOINTMENT"
    ]


def test_customer_message_sets_unread_and_banko_can_mark_it_read(
    client, manager_headers
):
    upsert_session("unread-1")
    save_message("unread-1", "user", "Merhaba")
    assert get_session("unread-1")["is_unread"] == 1

    response = client.post("/sessions/unread-1/read", headers=manager_headers)
    assert response.status_code == 200
    assert response.json()["is_unread"] == 0


def test_silence_sets_follow_up_without_changing_journey_stage():
    upsert_session(
        "stalled-1",
        state="waiting_for_customer",
        journey_stage="EVALUATION",
        expected_action="WAIT_FOR_PATIENT",
        conversation_flags="[]",
        last_patient_message_at="2020-01-01T00:00:00+00:00",
    )

    refresh_risky_sessions(hours=24)
    session = get_session("stalled-1")
    assert session["journey_stage"] == "EVALUATION"
    assert session["expected_action"] == "FOLLOW_UP_REQUIRED"
    assert json.loads(session["conversation_flags"]) == ["STALLED"]
