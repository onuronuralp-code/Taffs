import os
import bcrypt
import jwt
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel, EmailStr
from dotenv import load_dotenv

from app.db import create_user, get_user, get_user_by_email

load_dotenv()

router = APIRouter(prefix="/auth", tags=["auth"])

JWT_SECRET = os.getenv("JWT_SECRET", "dental-clinic-secret-key-2026")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 72


# ── Helpers ───────────────────────────────────────────────────────────────────

def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def _create_token(user: dict) -> str:
    payload = {
        "user_id": user["id"],
        "email": user["email"],
        "role": user["role"],
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS),
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def _sanitize_user(user: dict) -> dict:
    """Remove sensitive fields before sending to client."""
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "clinic_name": user.get("clinic_name"),
        "is_active": user.get("is_active"),
        "created_at": user.get("created_at"),
    }


def _decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token süresi dolmuş. Lütfen tekrar giriş yapın.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Geçersiz token.")


# ── Request / Response Models ────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    clinic_name: Optional[str] = None
    role: str = "manager"


class LoginRequest(BaseModel):
    email: str
    password: str


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/register")
def register(body: RegisterRequest):
    """Yeni kullanıcı kaydı oluştur."""
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="İsim boş olamaz.")
    if not body.email.strip():
        raise HTTPException(status_code=400, detail="E-posta boş olamaz.")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Şifre en az 6 karakter olmalıdır.")

    existing = get_user_by_email(body.email.strip().lower())
    if existing:
        raise HTTPException(status_code=409, detail="Bu e-posta adresi zaten kayıtlı.")

    password_hash = _hash_password(body.password)

    allowed_roles = {"banko", "doctor", "specialist", "assistant", "manager"}
    role = body.role.strip().lower()
    if role not in allowed_roles:
        raise HTTPException(status_code=400, detail="Geçersiz rol seçimi.")

    user = create_user(
        name=body.name.strip(),
        email=body.email.strip().lower(),
        role=role,
        password_hash=password_hash,
        clinic_name=body.clinic_name.strip() if body.clinic_name else None,
    )

    token = _create_token(user)

    return {
        "token": token,
        "user": _sanitize_user(user),
    }


@router.post("/login")
def login(body: LoginRequest):
    """E-posta ve şifre ile giriş yap."""
    if not body.email.strip() or not body.password:
        raise HTTPException(status_code=400, detail="E-posta ve şifre zorunludur.")

    user = get_user_by_email(body.email.strip().lower())
    if not user:
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    if not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Bu hesap için şifre belirlenmemiş. Lütfen yöneticinizle iletişime geçin.")

    if not _verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Hesabınız devre dışı bırakılmış.")

    token = _create_token(user)

    return {
        "token": token,
        "user": _sanitize_user(user),
    }


@router.get("/me")
def get_current_user(authorization: str = Header(None)):
    """Token ile giriş yapmış kullanıcının bilgilerini döner."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization header gerekli.")

    token = authorization.replace("Bearer ", "")
    payload = _decode_token(token)

    user = get_user(payload["user_id"])
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    return {"user": _sanitize_user(user)}
