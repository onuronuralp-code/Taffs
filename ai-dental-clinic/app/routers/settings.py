import io
import logging
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from pydantic import BaseModel
from pypdf import PdfReader
from docx import Document
from app.auth import require_roles
from app.db import (deactivate_knowledge_documents, list_knowledge_documents,
                    save_knowledge_document)

router = APIRouter(prefix="/settings", tags=["settings"])

logger = logging.getLogger(__name__)
MAX_DOCUMENT_BYTES = 10 * 1024 * 1024


class PromptBody(BaseModel):
    prompt: str


def _identity(user: dict | None) -> tuple[int, int | None]:
    return (int(user["clinic_id"]), int(user["id"])) if user else (1, None)


def _extract_text(filename: str, data: bytes) -> str:
    lower = filename.lower()
    if lower.endswith(".txt"):
        return data.decode("utf-8")
    if lower.endswith(".pdf"):
        return "\n".join(filter(None, (page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)))
    if lower.endswith(".docx"):
        return "\n".join(paragraph.text for paragraph in Document(io.BytesIO(data)).paragraphs)
    raise ValueError("Desteklenmeyen dosya formatı. Lütfen TXT, PDF veya DOCX yükleyin.")


@router.get("/prompt")
def get_prompt(user=Depends(require_roles("manager", "ops"))):
    return {"prompt": "", "version": 1, "editable": False, "managed_by": "platform"}


@router.post("/prompt")
@router.put("/prompt")
def update_prompt(body: PromptBody, user=Depends(require_roles("manager", "ops"))):
    raise HTTPException(status_code=410, detail="Klinik system promptu kaldırıldı; platform promptu merkezi yönetilir")


@router.get("/knowledge")
def list_knowledge(user=Depends(require_roles("manager", "ops"))):
    clinic_id, _ = _identity(user)
    return {"documents": list_knowledge_documents(clinic_id)}


@router.post("/knowledge")
async def upload_knowledge(
    file: UploadFile = File(...),
    document_kind: str | None = Form(None),
    user=Depends(require_roles("manager", "ops")),
):
    clinic_id, user_id = _identity(user)
    filename = file.filename or "document"
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Dosya boş olamaz")
    if len(data) > MAX_DOCUMENT_BYTES:
        raise HTTPException(status_code=413, detail="Dosya boyutu 10 MB sınırını aşıyor")
    try:
        content = _extract_text(filename, data).strip()
        if not content:
            raise ValueError("Dosyadan kullanılabilir metin çıkarılamadı")
    except Exception as exc:
        logger.exception("Knowledge processing failed: clinic=%s file=%s", clinic_id, filename)
        save_knowledge_document(clinic_id, filename, file.content_type or "application/octet-stream",
                                data, None, "error", user_id, str(exc))
        raise HTTPException(status_code=422, detail=f"Dosya işlenemedi: {exc}") from exc

    document = save_knowledge_document(
        clinic_id, filename, file.content_type or "application/octet-stream",
        data, content, "active", user_id, document_kind=document_kind,
    )
    public_keys = (
        "id", "filename", "content_type", "size_bytes", "checksum", "status",
        "document_kind", "created_at",
    )
    return {"ok": True, "document": {key: document[key] for key in public_keys}}


@router.delete("/knowledge")
def clear_knowledge(user=Depends(require_roles("manager", "ops"))):
    clinic_id, _ = _identity(user)
    return {"ok": True, "deactivated": deactivate_knowledge_documents(clinic_id)}
