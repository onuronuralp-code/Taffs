import base64

from app.db import get_session


PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def test_upload_image_adds_attachment_to_message_history(client, api_headers):
    session = client.post("/test-sessions", headers=api_headers).json()
    session_id = session["session_id"]

    response = client.post(
        f"/sessions/{session_id}/images",
        headers=api_headers,
        files={"file": ("röntgen.png", PNG_1X1, "image/png")},
        data={"caption": "Tedavi öncesi röntgen"},
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["message"]["content"] == "Tedavi öncesi röntgen"
    assert payload["attachment"]["filename"] == "röntgen.png"
    assert payload["attachment"]["content_type"] == "image/png"

    history = client.get(
        f"/test-sessions/{session_id}/messages", headers=api_headers
    ).json()["messages"]
    assert history[-1]["attachments"] == [payload["attachment"]]
    assert get_session(session_id)["intent"] == "IMAGE_SENT"

    image = client.get(payload["attachment"]["url"], headers=api_headers)
    assert image.status_code == 200
    assert image.content == PNG_1X1
    assert image.headers["content-type"] == "image/png"


def test_upload_image_rejects_non_image_content(client, api_headers):
    session_id = client.post("/test-sessions", headers=api_headers).json()["session_id"]

    response = client.post(
        f"/sessions/{session_id}/images",
        headers=api_headers,
        files={"file": ("fake.png", b"not an image", "image/png")},
    )

    assert response.status_code == 400


def test_upload_image_requires_existing_session(client, api_headers):
    response = client.post(
        "/sessions/missing/images",
        headers=api_headers,
        files={"file": ("image.png", PNG_1X1, "image/png")},
    )

    assert response.status_code == 404
