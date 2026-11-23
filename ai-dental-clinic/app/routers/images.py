import os
import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.db import (
    DB_PATH,
    get_message_attachment,
    get_messages_by_session,
    get_session,
    save_message,
    save_message_attachment,
    upsert_session,
)

router = APIRouter(prefix="/sessions", tags=["images"])

MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_UPLOAD_BYTES", str(10 * 1024 * 1024)))
UPLOAD_DIR = Path(
    os.getenv("UPLOAD_DIR", str(Path(DB_PATH).resolve().parent / "uploads"))
)

IMAGE_SIGNATURES = {
    "image/jpeg": lambda data: data.startswith(b"\xff\xd8\xff"),
    "image/png": lambda data: data.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/gif": lambda data: data.startswith((b"GIF87a", b"GIF89a")),
    "image/webp": lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP",
}
EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


def _validate_image(content_type: str | None, data: bytes) -> str:
    normalized_type = (content_type or "").lower().split(";", 1)[0].strip()
    validator = IMAGE_SIGNATURES.get(normalized_type)
    if not validator:
        raise HTTPException(
            status_code=415,
            detail="Desteklenen görsel türleri: JPEG, PNG, GIF ve WebP",
        )
    if not data or not validator(data):
        raise HTTPException(status_code=400, detail="Dosya içeriği geçerli bir görsel değil")
    return normalized_type


@router.post("/{session_id}/images", status_code=201)
async def upload_customer_image(
    session_id: str,
    file: UploadFile = File(...),
    caption: str = Form(""),
):
    """Attach a customer image to an existing conversation session."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı")

    data = await file.read(MAX_IMAGE_BYTES + 1)
    await file.close()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Görsel en fazla {MAX_IMAGE_BYTES // (1024 * 1024)} MB olabilir",
        )

    content_type = _validate_image(file.content_type, data)
    attachment_id = uuid.uuid4().hex
    stored_filename = f"{attachment_id}{EXTENSIONS[content_type]}"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    destination = UPLOAD_DIR / stored_filename

    try:
        destination.write_bytes(data)
        original_filename = Path(file.filename or stored_filename).name
        message_text = caption.strip() or f"[Görsel] {original_filename}"
        message_id = save_message(
            session_id,
            "user",
            message_text,
            phone=session.get("phone"),
            sender_type="CUSTOMER",
        )
        save_message_attachment(
            attachment_id=attachment_id,
            conversation_id=message_id,
            session_id=session_id,
            original_filename=original_filename,
            stored_filename=stored_filename,
            content_type=content_type,
            size_bytes=len(data),
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise

    upsert_session(
        session_id,
        intent="IMAGE_SENT",
        flags='["INFO_RECEIVED"]',
        requires_image=0,
        media_status="RECEIVED",
    )
    message = get_messages_by_session(session_id)[-1]
    return {"ok": True, "message": message, "attachment": message["attachments"][0]}


@router.get("/{session_id}/images/{attachment_id}")
def download_image(session_id: str, attachment_id: str):
    attachment = get_message_attachment(session_id, attachment_id)
    if not attachment:
        raise HTTPException(status_code=404, detail="Görsel bulunamadı")

    path = UPLOAD_DIR / attachment["stored_filename"]
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Görsel dosyası bulunamadı")
    return FileResponse(
        path,
        media_type=attachment["content_type"],
        filename=attachment["original_filename"],
        content_disposition_type="inline",
    )
