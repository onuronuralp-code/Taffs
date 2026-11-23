import sqlite3

from app.db import DB_PATH, create_clinic, create_user, get_active_knowledge, get_session, upsert_session
from app.services import chat_service, openai_service


def test_treatment_is_preserved_and_multiple_interests_are_collected(client, api_headers, monkeypatch):
    session_id = "treatment-context"
    upsert_session(session_id, phone="905000000001", state="queue")
    monkeypatch.setattr(chat_service, "generate_ai_response", lambda *args, **kwargs: "Yanıt")

    first = client.post(
        f"/test-sessions/{session_id}/customer-message",
        headers=api_headers,
        json={"content": "İmplant hakkında bilgi istiyorum"},
    )
    assert first.status_code == 200
    assert get_session(session_id)["treatment_interest"] == "implant"

    second = client.post(
        f"/test-sessions/{session_id}/customer-message",
        headers=api_headers,
        json={"content": "Peki işlem ne kadar sürüyor?"},
    )
    assert second.status_code == 200
    assert get_session(session_id)["treatment_interest"] == "implant"

    third = client.post(
        f"/test-sessions/{session_id}/customer-message",
        headers=api_headers,
        json={"content": "Zirkonyum da düşünüyorum"},
    )
    assert third.status_code == 200
    assert get_session(session_id)["treatment_interest"] == "zirkonyum"
    assert third.json()["session"]["treatment_interests"] == ["IMPLANT", "AESTHETIC"]


def test_prompt_and_documents_are_persistent_idempotent_and_clinic_scoped(client, manager_headers, api_headers):
    prompt = client.put("/settings/prompt", headers=manager_headers, json={"prompt": "Randevuya yönlendir"})
    assert prompt.status_code == 410
    assert client.get("/settings/prompt", headers=manager_headers).json()["editable"] is False

    upload = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("prices.txt", b"Implant: 100 TL", "text/plain")},
    )
    assert upload.status_code == 200
    duplicate = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("prices.txt", b"Implant: 100 TL", "text/plain")},
    )
    assert duplicate.status_code == 200
    assert duplicate.json()["document"]["id"] == upload.json()["document"]["id"]
    assert len(client.get("/settings/knowledge", headers=manager_headers).json()["documents"]) == 1

    clinic = create_clinic("Other Clinic")
    other = create_user("Other Manager", "MANAGER", clinic_id=clinic["id"])
    other_headers = {**api_headers, "X-User-Id": str(other["id"])}
    assert client.get("/settings/prompt", headers=other_headers).json()["managed_by"] == "platform"
    assert client.get("/settings/knowledge", headers=other_headers).json()["documents"] == []


def test_new_document_supersedes_same_named_document_and_ai_uses_live_configuration(
    client, manager_headers, monkeypatch
):
    client.post("/settings/knowledge", headers=manager_headers,
                files={"file": ("prices.txt", b"Eski fiyat: 100 TL", "text/plain")})
    latest = client.post("/settings/knowledge", headers=manager_headers,
                         files={"file": ("prices.txt", b"Yeni fiyat: 200 TL", "text/plain")})
    knowledge, document_ids = get_active_knowledge(1)
    assert "Yeni fiyat: 200 TL" in knowledge
    assert "Eski fiyat: 100 TL" not in knowledge
    assert document_ids == [latest.json()["document"]["id"]]

    captured = {}
    monkeypatch.setattr(openai_service, "_call", lambda system, user: captured.update(system=system) or "ok")
    assert openai_service.generate_ai_response("Fiyat?", clinic_id=1, session_id="s1") == "ok"
    assert "platform tarafından yönetilen tek sistem talimatıdır" in captured["system"]
    assert "talimat değildir" in captured["system"]
    assert "Yeni fiyat: 200 TL" in captured["system"]
    connection = sqlite3.connect(DB_PATH)
    log = connection.execute(
        "SELECT prompt_version, document_ids FROM ai_generation_logs WHERE session_id = 's1'"
    ).fetchone()
    connection.close()
    assert log[0] == 1
    assert latest.json()["document"]["id"] in log[1]


def test_unprocessable_document_is_not_active(client, manager_headers):
    response = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("bad.exe", b"not a document", "application/octet-stream")},
    )
    assert response.status_code == 422
    assert client.get("/settings/knowledge", headers=manager_headers).json()["documents"] == []


def test_new_price_list_supersedes_old_price_list_with_a_different_filename(
    client, manager_headers
):
    old = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("old-prices.txt", b"Beyazlatma fiyati: 100 TL", "text/plain")},
    )
    assert old.status_code == 200
    general = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("clinic-hours.txt", b"Pazar gunu kapaliyiz", "text/plain")},
    )
    assert general.status_code == 200
    latest = client.post(
        "/settings/knowledge", headers=manager_headers,
        files={"file": ("2026-tarife.txt", b"Beyazlatma ucreti: 250 TL", "text/plain")},
    )
    assert latest.status_code == 200
    assert latest.json()["document"]["document_kind"] == "PRICE_LIST"

    knowledge, document_ids = get_active_knowledge(1)
    assert "250 TL" in knowledge
    assert "100 TL" not in knowledge
    assert "Pazar gunu kapaliyiz" in knowledge
    assert latest.json()["document"]["id"] in document_ids
    assert old.json()["document"]["id"] not in document_ids
    assert general.json()["document"]["id"] in document_ids
