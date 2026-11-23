import os
import sqlite3

import pytest
from fastapi.testclient import TestClient


os.environ.setdefault("DB_PATH", "/tmp/clinic-ai-mvp-test.db")
os.environ.setdefault("API_KEY", "test-api-key")

from app.db import DB_PATH, init_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_database():
    init_db()
    connection = sqlite3.connect(DB_PATH)
    for table in ("ai_generation_logs", "knowledge_documents", "clinic_prompts", "message_attachments", "internal_notes", "notes", "conversation_state_history", "session_mentions", "conversations", "sessions", "patients", "users"):
        connection.execute(f"DELETE FROM {table}")
    connection.commit()
    connection.close()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def api_headers():
    return {"X-API-Key": "test-api-key"}


@pytest.fixture
def manager_headers(client, api_headers):
    response = client.post(
        "/users",
        headers=api_headers,
        json={"name": "Manager", "role": "manager"},
    )
    assert response.status_code == 200
    return {**api_headers, "X-User-Id": str(response.json()["id"])}
