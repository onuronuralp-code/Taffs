import json

import pytest

from app.db import create_user, get_session, upsert_session
from app.services.analysis_service import _keyword_fallback
from app.services.decision_engine import decide


def test_decision_engine_owns_operational_state_for_urgent_appointment():
    observation = _keyword_fallback("Çok dişim ağrıyor, acil bakabilir misiniz?")
    decision = decide(observation)
    assert decision.journey_stage == "FOLLOW_UP_REQUIRED"
    assert decision.state_transition_reason == "CLINICAL_URGENCY_DETECTED"
    assert decision.effective_priority_rank == 10
    assert decision.bot_mode == "ACK_ONLY"


def test_canonical_enums_are_validated():
    with pytest.raises(ValueError, match="Invalid journey_stage"):
        upsert_session("invalid-sot", journey_stage="MADE_UP")


def test_only_active_banko_user_can_be_assigned():
    doctor = create_user("Doctor", "DOCTOR")
    banko = create_user("Banko", "BANKO")
    with pytest.raises(ValueError, match="active Banko"):
        upsert_session("assignment", assigned_user_id=doctor["id"])
    upsert_session("assignment", assigned_user_id=banko["id"])
    assert get_session("assignment")["assigned_user_id"] == banko["id"]


def test_config_exposes_canonical_dictionary(client, api_headers):
    response = client.get("/sessions/config", headers=api_headers)
    assert response.status_code == 200
    body = response.json()
    assert "FOLLOW_UP_REQUIRED" in body["journey_stages"]
    assert "APPOINTMENT_REQUEST" in body["current_intents"]
    assert "REQUIRED_MEDIA" in body["missing_information"]


def test_first_banko_reply_claims_ownership_and_later_replies_do_not_change_it(
    client, api_headers
):
    first = create_user("First Banko", "BANKO")
    second = create_user("Second Banko", "BANKO")
    upsert_session("ownership", phone="05000000000")

    response = client.post(
        "/test-sessions/ownership/banko-reply",
        headers={**api_headers, "X-User-Id": str(first["id"])},
        json={"content": "İlk insan yanıtı"},
    )
    assert response.status_code == 200
    assert get_session("ownership")["assigned_user_id"] == first["id"]

    response = client.post(
        "/test-sessions/ownership/banko-reply",
        headers={**api_headers, "X-User-Id": str(second["id"])},
        json={"content": "Sonraki yanıt"},
    )
    assert response.status_code == 200
    assert get_session("ownership")["assigned_user_id"] == first["id"]


def test_follow_up_can_be_filtered_by_owner_or_mention(client, api_headers):
    owner = create_user("Owner Banko", "BANKO")
    mentioned = create_user("Mentioned Banko", "BANKO")
    headers = {**api_headers, "X-User-Id": str(owner["id"])}
    upsert_session(
        "follow-up", journey_stage="FOLLOW_UP_REQUIRED", assigned_user_id=owner["id"]
    )

    response = client.post(
        "/sessions/follow-up/mentions", headers=headers, json={"user_id": mentioned["id"]}
    )
    assert response.status_code == 201
    by_owner = client.get(
        f"/sessions?journey_stage=FOLLOW_UP_REQUIRED&assigned_user_id={owner['id']}",
        headers=api_headers,
    ).json()
    by_mention = client.get(
        f"/sessions?journey_stage=FOLLOW_UP_REQUIRED&mentioned_user_id={mentioned['id']}",
        headers=api_headers,
    ).json()
    assert [item["session_id"] for item in by_owner] == ["follow-up"]
    assert [item["session_id"] for item in by_mention] == ["follow-up"]
    assert get_session("follow-up")["assigned_user_id"] == owner["id"]


def test_banko_conversion_metric_uses_canonical_ownership_and_appointment(client, api_headers):
    banko = create_user("Metric Banko", "BANKO")
    manager = create_user("Metric Manager", "MANAGER")
    upsert_session("converted", assigned_user_id=banko["id"], appointment_status="SCHEDULED")
    upsert_session("not-converted", assigned_user_id=banko["id"])
    response = client.get(
        "/sessions/metrics/banko-conversions",
        headers={**api_headers, "X-User-Id": str(manager["id"])},
    )
    assert response.status_code == 200
    assert response.json()["items"] == [{
        "user_id": banko["id"], "name": "Metric Banko",
        "owned_conversations": 2, "conversions": 1,
    }]
