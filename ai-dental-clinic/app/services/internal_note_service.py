from fastapi import HTTPException

from app.db import (
    create_internal_note,
    get_clinic_role_labels,
    get_conversation_clinic_id,
    get_internal_note,
    get_user,
    list_internal_notes,
    soft_delete_internal_note,
    update_internal_note,
)


def _conversation_clinic(conversation_id: str, actor: dict) -> int:
    clinic_id = get_conversation_clinic_id(conversation_id)
    if clinic_id is None:
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı")
    if int(actor["clinic_id"]) != clinic_id:
        # Do not reveal whether another clinic's conversation exists.
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı")
    return clinic_id


def _timestamp(value: str | None) -> str | None:
    if not value:
        return value
    normalized = value.replace(" ", "T")
    if not normalized.endswith(("Z", "+00:00")):
        normalized += "Z"
    return normalized


def _present(note: dict) -> dict:
    author = get_user(note["author_user_id"])
    if not author:
        # The FK prevents physical deletion while notes exist, but retain a
        # defensive response for databases created before FK enforcement.
        raise HTTPException(status_code=500, detail="Not yazarı bulunamadı")
    role_code = author["role"].upper()
    role_labels = get_clinic_role_labels(note["clinic_id"])
    return {
        "id": note["id"],
        "content": note["content"],
        "created_at": _timestamp(note["created_at"]),
        "updated_at": _timestamp(note["updated_at"]),
        "author": {
            "id": author["id"],
            "name": author["name"],
            "role_code": role_code,
            "role_label": role_labels.get(role_code, role_code),
            "is_active": bool(author["is_active"]),
        },
    }


def create_note(conversation_id: str, actor: dict, content: str) -> dict:
    clinic_id = _conversation_clinic(conversation_id, actor)
    note = create_internal_note(clinic_id, conversation_id, actor["id"], content.strip())
    return _present(note)


def get_notes(conversation_id: str, actor: dict) -> list[dict]:
    clinic_id = _conversation_clinic(conversation_id, actor)
    return [_present(note) for note in list_internal_notes(conversation_id, clinic_id)]


def edit_note(conversation_id: str, note_id: str, actor: dict, content: str) -> dict:
    clinic_id = _conversation_clinic(conversation_id, actor)
    existing = get_internal_note(note_id, clinic_id)
    if not existing or existing["conversation_id"] != conversation_id:
        raise HTTPException(status_code=404, detail="İç not bulunamadı")
    if existing["author_user_id"] != actor["id"] and actor["role"].upper() != "MANAGER":
        raise HTTPException(status_code=403, detail="Bu notu düzenleme yetkiniz yok")
    updated = update_internal_note(note_id, clinic_id, content.strip())
    return _present(updated)


def delete_note(conversation_id: str, note_id: str, actor: dict) -> None:
    clinic_id = _conversation_clinic(conversation_id, actor)
    existing = get_internal_note(note_id, clinic_id)
    if not existing or existing["conversation_id"] != conversation_id:
        raise HTTPException(status_code=404, detail="İç not bulunamadı")
    if existing["author_user_id"] != actor["id"] and actor["role"].upper() != "MANAGER":
        raise HTTPException(status_code=403, detail="Bu notu silme yetkiniz yok")
    if not soft_delete_internal_note(note_id, clinic_id):
        raise HTTPException(status_code=404, detail="İç not bulunamadı")
