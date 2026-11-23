from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import require_roles
from app.db import get_clinic_role_labels, update_clinic_role_labels
from app.routers.users import VALID_ROLES


router = APIRouter(prefix="/clinics/current/settings", tags=["clinic-settings"])


class RoleLabelsBody(BaseModel):
    role_labels: dict[str, str]


@router.get("/role-labels")
def get_role_labels(user=Depends(require_roles("banko", "doctor", "doctor_assistant", "manager", "ops"))):
    clinic_id = int(user["clinic_id"]) if user else 1
    return {"role_labels": get_clinic_role_labels(clinic_id)}


@router.patch("/role-labels")
def update_role_labels(body: RoleLabelsBody, user=Depends(require_roles("manager"))):
    invalid = {key for key in body.role_labels if key.upper() not in VALID_ROLES}
    if invalid:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=f"Geçersiz rol kodları: {', '.join(sorted(invalid))}")
    labels = {
        key.upper(): value.strip()
        for key, value in body.role_labels.items()
        if value.strip()
    }
    clinic_id = int(user["clinic_id"]) if user else 1
    return {"role_labels": update_clinic_role_labels(clinic_id, labels)}
