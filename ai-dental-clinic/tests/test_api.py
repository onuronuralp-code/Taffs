from datetime import datetime, timedelta, timezone

from app.db import get_session, upsert_session


def test_unknown_resources_return_404(client, api_headers):
    assert client.get("/patients/unknown", headers=api_headers).status_code == 404
    assert client.get("/conversations/unknown", headers=api_headers).status_code == 404
    assert client.get("/conversations/unknown/summary", headers=api_headers).status_code == 404


def test_first_user_bootstraps_manager_and_later_creation_requires_manager(client, api_headers):
    invalid_bootstrap = client.post(
        "/users", headers=api_headers, json={"name": "Doctor", "role": "doctor"}
    )
    assert invalid_bootstrap.status_code == 400

    first = client.post(
        "/users", headers=api_headers, json={"name": "Admin", "role": "manager"}
    )
    assert first.status_code == 200

    forbidden = client.post(
        "/users", headers=api_headers, json={"name": "Doctor", "role": "doctor"}
    )
    assert forbidden.status_code == 403

    authorized = client.post(
        "/users",
        headers={**api_headers, "X-User-Id": str(first.json()["id"])},
        json={"name": "Doctor", "role": "doctor"},
    )
    assert authorized.status_code == 200


def test_role_restrictions_apply_to_staff_actions(client, manager_headers, api_headers):
    session = client.post("/test-sessions", headers=api_headers).json()
    doctor = client.post(
        "/users",
        headers=manager_headers,
        json={"name": "Doctor", "role": "doctor"},
    ).json()

    assert client.post(
        f"/sessions/{session['session_id']}/doctor-note",
        headers=manager_headers,
        json={"note": "reviewed"},
    ).status_code == 403
    assert client.post(
        f"/sessions/{session['session_id']}/doctor-note",
        headers={**api_headers, "X-User-Id": str(doctor["id"])},
        json={"note": "reviewed"},
    ).status_code == 200


def test_risky_get_is_read_only_and_refresh_is_explicit(client, manager_headers):
    session_id = "overdue-session"
    old = (datetime.now(timezone.utc) - timedelta(hours=25)).isoformat()
    upsert_session(session_id, state="queue", last_patient_message_at=old)

    response = client.get("/sessions/risky", headers=manager_headers)
    assert response.status_code == 200
    assert get_session(session_id)["state"] == "queue"

    response = client.post("/sessions/risky/refresh?hours=24", headers=manager_headers)
    assert response.status_code == 200
    assert get_session(session_id)["state"] == "risky"


def test_docs_are_available_to_authenticated_requests(client, api_headers):
    assert client.get("/docs", headers=api_headers).status_code == 200


def test_api_key_can_export_conversations_as_excel_compatible_csv(
    client, manager_headers, api_headers
):
    from app.db import create_user
    banko = create_user("Export Banko", "BANKO")
    session = client.post("/test-sessions", headers=api_headers).json()
    response = client.post(
        f"/test-sessions/{session['session_id']}/banko-reply",
        headers={**api_headers, "X-User-Id": str(banko["id"])},
        json={"content": "Test yanıtı"},
    )
    assert response.status_code == 200

    response = client.get("/export/conversations.csv", headers=api_headers)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == (
        "attachment; filename=konusmalar.csv"
    )
    assert "Test yanıtı" in response.text
