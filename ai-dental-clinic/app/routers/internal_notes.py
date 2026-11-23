from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from app.auth import require_active_user
from app.services.internal_note_service import create_note, delete_note, edit_note, get_notes


router = APIRouter(
    prefix="/conversations/{conversation_id}/internal-notes",
    tags=["internal-notes"],
)


class NoteBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: str = Field(min_length=1, max_length=5000)


@router.post("", status_code=201)
def create(conversation_id: str, body: NoteBody, actor=Depends(require_active_user)):
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="Not boş olamaz")
    return create_note(conversation_id, actor, body.content)


@router.get("")
def list_all(conversation_id: str, actor=Depends(require_active_user)):
    return get_notes(conversation_id, actor)


@router.patch("/{note_id}")
def update(
    conversation_id: str,
    note_id: str,
    body: NoteBody,
    actor=Depends(require_active_user),
):
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="Not boş olamaz")
    return edit_note(conversation_id, note_id, actor, body.content)


@router.delete("/{note_id}", status_code=204)
def delete(conversation_id: str, note_id: str, actor=Depends(require_active_user)):
    delete_note(conversation_id, note_id, actor)
    return Response(status_code=204)
