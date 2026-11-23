from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.auth import require_roles

from app.db import (
    create_user,
    delete_user,
    get_user,
    get_user_note_count,
    list_users,
    update_user,
)

router = APIRouter(prefix="/users", tags=["users"])

VALID_ROLES = {
    "BANKO",
    "DOCTOR",
    "MANAGER",
    "OPS",
    "SPECIALIST",
    "ASSISTANT",
    "DOCTOR_ASSISTANT",
}


class CreateUserBody(BaseModel):
    name: str
    email: Optional[str] = None
    role: str


class UpdateUserBody(BaseModel):
    name: Optional[str] = None
    is_active: Optional[bool] = None
    role: Optional[str] = None


@router.post("")
def create(body: CreateUserBody, _user=Depends(require_roles("manager", allow_bootstrap=True))):
    role_code = body.role.upper()
    if role_code not in VALID_ROLES:
        raise HTTPException(400, f"Geçersiz rol. Geçerliler: {', '.join(sorted(VALID_ROLES))}")
    if not list_users() and role_code != "MANAGER":
        raise HTTPException(400, "İlk kullanıcı manager rolünde olmalıdır")
    clinic_id = int(_user["clinic_id"]) if _user else 1
    return create_user(name=body.name.strip(), email=body.email, role=role_code, clinic_id=clinic_id)


@router.get("")
def list_all(include_inactive: bool = True, _user=Depends(require_roles("manager"))):
    return list_users(include_inactive=include_inactive)


@router.get("/{user_id}")
def get(user_id: int, _user=Depends(require_roles("manager"))):
    user = get_user(user_id)
    if not user:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    return user


@router.patch("/{user_id}")
def update(user_id: int, body: UpdateUserBody, _user=Depends(require_roles("manager"))):
    if body.role is not None:
        raise HTTPException(400, "Kullanıcı rolü oluşturulduktan sonra değiştirilemez")
    user = get_user(user_id)
    if not user:
        raise HTTPException(404, "Kullanıcı bulunamadı")

    updates = {}
    if body.name is not None:
        updates["name"] = body.name.strip()
    if body.is_active is not None:
        updates["is_active"] = 1 if body.is_active else 0

    if updates:
        update_user(user_id, **updates)

    return get_user(user_id)


@router.delete("/{user_id}")
def delete(user_id: int, _user=Depends(require_roles("manager"))):
    user = get_user(user_id)
    if not user:
        raise HTTPException(404, "Kullanıcı bulunamadı")

    note_count = get_user_note_count(user_id)
    if note_count > 0:
        raise HTTPException(
            400,
            f"Bu kullanıcının {note_count} notu var. "
            "Fiziksel silme yerine PATCH ile is_active=false yapın."
        )

    delete_user(user_id)
    return {"ok": True, "deleted_user_id": user_id}
