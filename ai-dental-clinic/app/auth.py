import os
from typing import Callable

from fastapi import Header, HTTPException

from app.db import get_user, list_users


def require_active_user(x_user_id: int | None = Header(default=None, alias="X-User-Id")):
    """Resolve the authenticated staff identity for author-attributed operations."""
    if x_user_id is None:
        raise HTTPException(status_code=403, detail="X-User-Id başlığı gerekli")
    user = get_user(x_user_id)
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=403, detail="Geçersiz veya pasif kullanıcı")
    return user


def require_roles(*allowed_roles: str, allow_bootstrap: bool = False) -> Callable:
    """Require an active operator with one of the given roles in protected deployments.

    Local development remains frictionless when API_KEY is unset. When API_KEY is
    configured, the already-authenticated request must also identify an operator
    through X-User-Id. The first user may be created without that header so a new
    installation can bootstrap its initial manager account.
    """
    allowed = {role.lower() for role in allowed_roles}

    def dependency(x_user_id: int | None = Header(default=None, alias="X-User-Id")):
        if not os.getenv("API_KEY"):
            return None

        if allow_bootstrap and not list_users():
            return None

        if x_user_id is None:
            raise HTTPException(status_code=403, detail="X-User-Id başlığı gerekli")

        user = require_active_user(x_user_id)
        if user.get("role", "").lower() not in allowed:
            raise HTTPException(status_code=403, detail="Bu işlem için yetkiniz yok")
        return user

    return dependency
