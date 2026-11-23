from app.db import (
    create_clinic,
    create_user,
    get_internal_note,
    update_user,
    upsert_session,
)


def test_internal_note_is_separate_from_messages_and_uses_role_label(
    client, manager_headers, api_headers
):
    session = client.post("/test-sessions", headers=api_headers).json()
    client.patch(
        "/clinics/current/settings/role-labels",
        headers=manager_headers,
        json={"role_labels": {"MANAGER": "Klinik Sorumlusu"}},
    )

    response = client.post(
        f"/conversations/{session['session_id']}/internal-notes",
        headers=manager_headers,
        json={"content": "Hasta görsellerini iletti."},
    )

    assert response.status_code == 201
    note = response.json()
    assert note["id"].startswith("note_")
    assert note["author"]["role_code"] == "MANAGER"
    assert note["author"]["role_label"] == "Klinik Sorumlusu"
    assert note["author"]["is_active"] is True
    assert client.get(
        f"/test-sessions/{session['session_id']}/messages", headers=api_headers
    ).json()["messages"] == []


def test_inactive_author_is_preserved_in_note_history(client, manager_headers, api_headers):
    session = client.post("/test-sessions", headers=api_headers).json()
    note = client.post(
        f"/conversations/{session['session_id']}/internal-notes",
        headers=manager_headers,
        json={"content": "Kontrol notu"},
    ).json()
    reader = client.post(
        "/users",
        headers=manager_headers,
        json={"name": "Reader", "role": "manager"},
    ).json()
    author_id = int(manager_headers["X-User-Id"])
    update_user(author_id, is_active=0)

    response = client.get(
        f"/conversations/{session['session_id']}/internal-notes",
        headers={**api_headers, "X-User-Id": str(reader["id"])},
    )
    assert response.status_code == 200
    assert response.json()[0]["id"] == note["id"]
    assert response.json()[0]["author"]["is_active"] is False


def test_cross_clinic_internal_note_access_is_hidden(client, manager_headers, api_headers):
    foreign_clinic = create_clinic("Other Clinic")
    foreign_user = create_user("Other Manager", "MANAGER", clinic_id=foreign_clinic["id"])
    upsert_session("foreign-conversation", clinic_id=foreign_clinic["id"], state="queue")

    response = client.get(
        "/conversations/foreign-conversation/internal-notes",
        headers=manager_headers,
    )
    assert response.status_code == 404

    local_session = client.post("/test-sessions", headers=api_headers).json()
    response = client.get(
        f"/conversations/{local_session['session_id']}/internal-notes",
        headers={**api_headers, "X-User-Id": str(foreign_user["id"])},
    )
    assert response.status_code == 404


def test_internal_note_rejects_client_supplied_tenant_or_author(client, manager_headers, api_headers):
    session = client.post("/test-sessions", headers=api_headers).json()
    response = client.post(
        f"/conversations/{session['session_id']}/internal-notes",
        headers=manager_headers,
        json={"content": "Not", "clinic_id": 999, "author_user_id": 999},
    )
    assert response.status_code == 422

def test_internal_note_soft_delete(client, manager_headers, api_headers):
    session = client.post("/test-sessions", headers=api_headers).json()
    note = client.post(
        f"/conversations/{session['session_id']}/internal-notes",
        headers=manager_headers,
        json={"content": "Silinecek not"},
    ).json()

    response = client.delete(
        f"/conversations/{session['session_id']}/internal-notes/{note['id']}",
        headers=manager_headers,
    )
    assert response.status_code == 204
    assert client.get(
        f"/conversations/{session['session_id']}/internal-notes",
        headers=manager_headers,
    ).json() == []
    assert get_internal_note(note["id"], 1, include_deleted=True)["deleted_at"] is not None
