import os
import random
import sqlite3
import json
import uuid
import hashlib
from typing import Optional

from app.models import (
    AppointmentStatus, BotMode, ClinicalUrgency, ConversationFlag,
    ConversationLifecycle, CurrentIntent, JourneyStage, LossRiskLevel,
    LossRiskReason, MediaStatus, MissingInformation, QuestionType,
    StateTransitionReason, TreatmentInterest, VisitorType,
)

DB_PATH = os.getenv("DB_PATH", "clinic.db")

DEFAULT_ROLE_LABELS = {
    "DOCTOR": "Diş Hekimi",
    "DOCTOR_ASSISTANT": "Hekim Asistanı",
    "BANKO": "Banko",
    "MANAGER": "Yönetici",
    "OPS": "Operasyon",
}


def _conn():
    c = sqlite3.connect(DB_PATH)
    c.execute("PRAGMA journal_mode=WAL")
    c.execute("PRAGMA foreign_keys=ON")
    c.row_factory = sqlite3.Row
    return c


def init_db():
    c = _conn()
    c.execute("""
        CREATE TABLE IF NOT EXISTS clinics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            role_labels TEXT NOT NULL DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute(
        "INSERT OR IGNORE INTO clinics (id, name, role_labels) VALUES (1, ?, ?)",
        ("Dental Estetik Center", json.dumps(DEFAULT_ROLE_LABELS, ensure_ascii=False)),
    )
    c.execute("""
        CREATE TABLE IF NOT EXISTS patients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            phone TEXT UNIQUE NOT NULL,
            first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            phone TEXT,
            role TEXT NOT NULL,
            message TEXT NOT NULL,
            treatment TEXT,
            question_type TEXT,
            sender_type TEXT,
            clinic_id INTEGER NOT NULL DEFAULT 1,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS message_attachments (
            id TEXT PRIMARY KEY,
            conversation_id INTEGER NOT NULL,
            session_id TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            stored_filename TEXT NOT NULL UNIQUE,
            content_type TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        )
    """)
    c.execute(
        "CREATE INDEX IF NOT EXISTS idx_message_attachments_session "
        "ON message_attachments (session_id, created_at)"
    )

    c.execute("""
        CREATE TABLE IF NOT EXISTS session_mentions (
            session_id TEXT NOT NULL,
            user_id INTEGER NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (session_id, user_id),
            FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            session_id TEXT PRIMARY KEY,
            clinic_id INTEGER NOT NULL DEFAULT 1,
            phone TEXT,
            channel TEXT DEFAULT 'web',
            state TEXT DEFAULT 'new',
            intent TEXT,
            confidence REAL,
            treatment_interest TEXT,
            requires_image INTEGER DEFAULT 0,
            requires_xray INTEGER DEFAULT 0,
            requires_doctor_review INTEGER DEFAULT 0,
            suggested_route TEXT DEFAULT 'BANKO',
            route_reason TEXT,
            risk_level TEXT DEFAULT 'low',
            priority INTEGER DEFAULT 0,
            sla_status TEXT DEFAULT 'ok',
            loss_reason TEXT,
            doctor_note TEXT,
            is_converted INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_patient_message_at DATETIME,
            last_clinic_message_at DATETIME
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS conversation_state_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            journey_stage TEXT NOT NULL,
            expected_action TEXT NOT NULL,
            flags TEXT NOT NULL DEFAULT '[]',
            reason TEXT,
            source TEXT NOT NULL DEFAULT 'AI',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
        )
    """)
    c.execute("CREATE INDEX IF NOT EXISTS idx_state_history_session ON conversation_state_history (session_id, created_at)")
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            clinic_id INTEGER NOT NULL DEFAULT 1,
            name TEXT NOT NULL,
            email TEXT UNIQUE,
            role TEXT NOT NULL,
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            user_id INTEGER,
            content TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS internal_notes (
            id TEXT PRIMARY KEY,
            clinic_id INTEGER NOT NULL,
            conversation_id TEXT NOT NULL,
            author_user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            deleted_at DATETIME,
            FOREIGN KEY (clinic_id) REFERENCES clinics(id),
            FOREIGN KEY (conversation_id) REFERENCES sessions(session_id),
            FOREIGN KEY (author_user_id) REFERENCES users(id) ON DELETE RESTRICT
        )
    """)
    c.execute("CREATE INDEX IF NOT EXISTS idx_internal_notes_conversation ON internal_notes (clinic_id, conversation_id, created_at)")
    c.execute("""
        CREATE TABLE IF NOT EXISTS clinic_prompts (
            clinic_id INTEGER PRIMARY KEY,
            prompt TEXT NOT NULL,
            version INTEGER NOT NULL DEFAULT 1,
            updated_by INTEGER,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (clinic_id) REFERENCES clinics(id),
            FOREIGN KEY (updated_by) REFERENCES users(id)
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS knowledge_documents (
            id TEXT PRIMARY KEY,
            clinic_id INTEGER NOT NULL,
            filename TEXT NOT NULL,
            content_type TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            file_content BLOB NOT NULL,
            extracted_text TEXT,
            checksum TEXT NOT NULL,
            status TEXT NOT NULL,
            document_kind TEXT NOT NULL DEFAULT 'GENERAL',
            error_message TEXT,
            uploaded_by INTEGER,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (clinic_id) REFERENCES clinics(id),
            FOREIGN KEY (uploaded_by) REFERENCES users(id),
            UNIQUE (clinic_id, checksum)
        )
    """)
    c.execute("CREATE INDEX IF NOT EXISTS idx_knowledge_documents_active ON knowledge_documents (clinic_id, status, created_at DESC)")
    c.execute("""
        CREATE TABLE IF NOT EXISTS ai_generation_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            clinic_id INTEGER NOT NULL,
            session_id TEXT,
            prompt_version INTEGER NOT NULL,
            document_ids TEXT NOT NULL DEFAULT '[]',
            model TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Migrations — safe to run on existing DB
    for sql in [
        "ALTER TABLE patients ADD COLUMN name TEXT",
        "ALTER TABLE sessions ADD COLUMN category TEXT",
        "ALTER TABLE sessions ADD COLUMN flags TEXT",
        "ALTER TABLE sessions ADD COLUMN route TEXT",
        "ALTER TABLE sessions ADD COLUMN suggested_state TEXT",
        "ALTER TABLE conversations ADD COLUMN sender_type TEXT",
        "ALTER TABLE conversations ADD COLUMN clinic_id INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE sessions ADD COLUMN clinic_id INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE users ADD COLUMN clinic_id INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE users ADD COLUMN password_hash TEXT",
        "ALTER TABLE users ADD COLUMN clinic_name TEXT",
        "ALTER TABLE sessions ADD COLUMN last_internal_note_at DATETIME",
        "ALTER TABLE sessions ADD COLUMN treatment_interests TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN category_interests TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN journey_stage TEXT NOT NULL DEFAULT 'INFORMATION_GATHERING'",
        "ALTER TABLE sessions ADD COLUMN expected_action TEXT NOT NULL DEFAULT 'WAIT_FOR_PATIENT'",
        "ALTER TABLE sessions ADD COLUMN conversation_flags TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN clinical_urgency TEXT NOT NULL DEFAULT 'UNKNOWN'",
        "ALTER TABLE sessions ADD COLUMN is_unread INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE sessions ADD COLUMN visitor_type TEXT",
        "ALTER TABLE sessions ADD COLUMN current_intent TEXT NOT NULL DEFAULT 'UNKNOWN'",
        "ALTER TABLE sessions ADD COLUMN question_types TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN missing_information TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN media_status TEXT NOT NULL DEFAULT 'UNKNOWN'",
        "ALTER TABLE sessions ADD COLUMN state_transition_reason TEXT NOT NULL DEFAULT 'OTHER'",
        "ALTER TABLE sessions ADD COLUMN complaint_signal INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE sessions ADD COLUMN loss_risk_level TEXT NOT NULL DEFAULT 'UNKNOWN'",
        "ALTER TABLE sessions ADD COLUMN loss_risk_reasons TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE sessions ADD COLUMN doctor_review_required INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE sessions ADD COLUMN effective_priority_rank INTEGER NOT NULL DEFAULT 90",
        "ALTER TABLE sessions ADD COLUMN bot_mode TEXT NOT NULL DEFAULT 'HUMAN_ONLY'",
        "ALTER TABLE sessions ADD COLUMN conversation_lifecycle TEXT NOT NULL DEFAULT 'OPEN'",
        "ALTER TABLE sessions ADD COLUMN appointment_status TEXT NOT NULL DEFAULT 'NONE'",
        "ALTER TABLE sessions ADD COLUMN assigned_user_id INTEGER",
        "ALTER TABLE conversations ADD COLUMN sender_user_id INTEGER",
        "ALTER TABLE knowledge_documents ADD COLUMN document_kind TEXT NOT NULL DEFAULT 'GENERAL'",
    ]:
        try:
            c.execute(sql)
            c.commit()
        except sqlite3.OperationalError as exc:
            # SQLite has no portable ADD COLUMN IF NOT EXISTS. Ignore only the
            # expected idempotency error; surface real migration failures.
            if "duplicate column name" not in str(exc).lower():
                c.close()
                raise

    # Idempotent, conservative backfill. Ambiguous legacy risk/route fields are
    # intentionally not guessed into the canonical model.
    c.execute("""
        UPDATE sessions SET current_intent = CASE intent
            WHEN 'APPOINTMENT' THEN 'APPOINTMENT_REQUEST'
            WHEN 'FOLLOWUP' THEN 'FOLLOW_UP'
            WHEN 'PRICE' THEN 'PRICE'
            WHEN 'DURATION' THEN 'DURATION'
            WHEN 'DETAIL' THEN 'DETAIL'
            WHEN 'SUITABILITY' THEN 'SUITABILITY'
            WHEN 'COMPLAINT' THEN 'COMPLAINT'
            WHEN 'OBJECTION' THEN 'OBJECTION'
            WHEN 'OTHER' THEN 'OTHER'
            ELSE current_intent END
        WHERE current_intent = 'UNKNOWN' AND intent IS NOT NULL
    """)
    c.execute("""
        UPDATE sessions
        SET doctor_review_required = 1
        WHERE requires_doctor_review = 1 AND doctor_review_required = 0
    """)
    c.execute("""
        UPDATE sessions
        SET appointment_status = 'SCHEDULED',
            journey_stage = 'CONVERTED_TO_APPOINTMENT'
        WHERE is_converted = 1
    """)
    c.execute("""
        UPDATE sessions SET conversation_lifecycle = 'CLOSED'
        WHERE state = 'closed'
    """)
    c.execute("""
        UPDATE sessions SET media_status = 'RECEIVED'
        WHERE EXISTS (
            SELECT 1 FROM message_attachments ma
            WHERE ma.session_id = sessions.session_id
        )
    """)
    # Normalize the former free-text/list treatment field where mappings are unambiguous.
    for legacy, canonical in {
        '"implant"': '"IMPLANT"', '"zirkonyum"': '"AESTHETIC"',
        '"lamine"': '"AESTHETIC"', '"beyazlatma"': '"WHITENING"',
        '"ortodonti"': '"ORTHODONTICS"', '"kanal_tedavisi"': '"OTHER"',
        '"dolgu"': '"OTHER"',
    }.items():
        c.execute(
            "UPDATE sessions SET treatment_interests = replace(treatment_interests, ?, ?)",
            (legacy, canonical),
        )

    c.execute("""
        UPDATE knowledge_documents
        SET document_kind = 'PRICE_LIST'
        WHERE document_kind = 'GENERAL'
          AND (
            lower(filename) LIKE '%fiyat%'
            OR lower(filename) LIKE '%price%'
            OR lower(filename) LIKE '%ücret%'
            OR lower(COALESCE(extracted_text, '')) LIKE '%fiyat%'
            OR lower(COALESCE(extracted_text, '')) LIKE '%ücret%'
            OR lower(COALESCE(extracted_text, '')) LIKE '%price list%'
          )
    """)
    c.execute("""
        UPDATE knowledge_documents SET document_kind = 'GENERAL_KNOWLEDGE'
        WHERE document_kind = 'GENERAL'
    """)
    c.execute("""
        UPDATE knowledge_documents
        SET status = 'inactive', updated_at = CURRENT_TIMESTAMP
        WHERE document_kind = 'PRICE_LIST' AND status = 'active'
          AND rowid NOT IN (
            SELECT rowid FROM knowledge_documents latest
            WHERE latest.document_kind = 'PRICE_LIST'
              AND latest.status = 'active'
              AND latest.clinic_id = knowledge_documents.clinic_id
            ORDER BY datetime(latest.created_at) DESC, latest.rowid DESC
            LIMIT 1
          )
    """)
    c.commit()
    c.close()


# ── Clinic AI configuration ─────────────────────────────────────────────────

def get_clinic_prompt(clinic_id: int) -> dict:
    c = _conn()
    row = c.execute(
        "SELECT prompt, version, updated_by, updated_at FROM clinic_prompts WHERE clinic_id = ?",
        (clinic_id,),
    ).fetchone()
    c.close()
    return dict(row) if row else {"prompt": "", "version": 0, "updated_by": None, "updated_at": None}


def upsert_clinic_prompt(clinic_id: int, prompt: str, updated_by: int | None = None) -> dict:
    c = _conn()
    current = c.execute(
        "SELECT prompt FROM clinic_prompts WHERE clinic_id = ?", (clinic_id,)
    ).fetchone()
    if current and current["prompt"] == prompt:
        c.close()
        return get_clinic_prompt(clinic_id)
    c.execute(
        """INSERT INTO clinic_prompts (clinic_id, prompt, version, updated_by)
           VALUES (?, ?, 1, ?)
           ON CONFLICT(clinic_id) DO UPDATE SET
             prompt = excluded.prompt,
             version = clinic_prompts.version + 1,
             updated_by = excluded.updated_by,
             updated_at = CURRENT_TIMESTAMP""",
        (clinic_id, prompt, updated_by),
    )
    c.commit()
    row = c.execute(
        "SELECT prompt, version, updated_by, updated_at FROM clinic_prompts WHERE clinic_id = ?",
        (clinic_id,),
    ).fetchone()
    c.close()
    return dict(row)


KNOWLEDGE_DOCUMENT_KINDS = {
    "PRICE_LIST", "TREATMENT_LIST", "RESPONSE_EXAMPLES", "GENERAL_KNOWLEDGE"
}


def classify_knowledge_document(filename: str, extracted_text: str | None) -> str:
    sample = f"{filename}\n{extracted_text or ''}".lower()
    price_markers = ("fiyat", "ücret", "price list", "pricing", "tarife")
    treatment_markers = ("işlem list", "tedavi list", "treatment list", "hizmet list")
    example_markers = ("örnek cevap", "örnek yanıt", "response example", "cevap örnek")
    if any(marker in sample for marker in price_markers):
        return "PRICE_LIST"
    if any(marker in sample for marker in treatment_markers):
        return "TREATMENT_LIST"
    if any(marker in sample for marker in example_markers):
        return "RESPONSE_EXAMPLES"
    return "GENERAL_KNOWLEDGE"


def save_knowledge_document(clinic_id: int, filename: str, content_type: str,
                            data: bytes, extracted_text: str | None, status: str,
                            uploaded_by: int | None = None,
                            error_message: str | None = None,
                            document_kind: str | None = None) -> dict:
    checksum = hashlib.sha256(data).hexdigest()
    document_kind = document_kind or classify_knowledge_document(filename, extracted_text)
    if document_kind not in KNOWLEDGE_DOCUMENT_KINDS:
        raise ValueError(f"Unsupported knowledge document kind: {document_kind}")
    c = _conn()
    existing = c.execute(
        "SELECT * FROM knowledge_documents WHERE clinic_id = ? AND checksum = ?",
        (clinic_id, checksum),
    ).fetchone()
    if existing:
        if status == "active" and existing["status"] != "active":
            if document_kind != "GENERAL_KNOWLEDGE":
                c.execute(
                    "UPDATE knowledge_documents SET status = 'inactive', updated_at = CURRENT_TIMESTAMP "
                    "WHERE clinic_id = ? AND document_kind = ? AND status = 'active'",
                    (clinic_id, document_kind),
                )
            else:
                c.execute(
                    "UPDATE knowledge_documents SET status = 'inactive', updated_at = CURRENT_TIMESTAMP "
                    "WHERE clinic_id = ? AND filename = ? AND status = 'active'",
                    (clinic_id, filename),
                )
            c.execute(
                """UPDATE knowledge_documents
                   SET status = 'active', document_kind = ?, error_message = NULL,
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = ?""",
                (document_kind, existing["id"]),
            )
            c.commit()
            existing = c.execute(
                "SELECT * FROM knowledge_documents WHERE id = ?", (existing["id"],)
            ).fetchone()
        c.close()
        return dict(existing)
    if status == "active":
        if document_kind != "GENERAL_KNOWLEDGE":
            c.execute(
                "UPDATE knowledge_documents SET status = 'inactive', updated_at = CURRENT_TIMESTAMP "
                "WHERE clinic_id = ? AND document_kind = ? AND status = 'active'",
                (clinic_id, document_kind),
            )
        else:
            c.execute(
                "UPDATE knowledge_documents SET status = 'inactive', updated_at = CURRENT_TIMESTAMP "
                "WHERE clinic_id = ? AND filename = ? AND status = 'active'",
                (clinic_id, filename),
            )
    document_id = str(uuid.uuid4())
    c.execute(
        """INSERT INTO knowledge_documents
           (id, clinic_id, filename, content_type, size_bytes, file_content,
            extracted_text, checksum, status, document_kind, error_message, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (document_id, clinic_id, filename, content_type, len(data), data,
         extracted_text, checksum, status, document_kind, error_message, uploaded_by),
    )
    c.commit()
    row = c.execute("SELECT * FROM knowledge_documents WHERE id = ?", (document_id,)).fetchone()
    c.close()
    return dict(row)


def list_knowledge_documents(clinic_id: int, active_only: bool = True) -> list[dict]:
    c = _conn()
    query = """SELECT id, filename, content_type, size_bytes, checksum, status,
                      document_kind,
                      error_message, uploaded_by, created_at, updated_at
               FROM knowledge_documents WHERE clinic_id = ?"""
    params: list = [clinic_id]
    if active_only:
        query += " AND status = 'active'"
    query += " ORDER BY datetime(created_at) DESC, rowid DESC"
    rows = c.execute(query, params).fetchall()
    c.close()
    return [dict(row) for row in rows]


def get_active_knowledge(clinic_id: int) -> tuple[str, list[str]]:
    c = _conn()
    rows = c.execute(
        """SELECT id, filename, extracted_text, document_kind FROM knowledge_documents
           WHERE clinic_id = ? AND status = 'active' AND extracted_text IS NOT NULL
           ORDER BY datetime(created_at) DESC, rowid DESC""",
        (clinic_id,),
    ).fetchall()
    c.close()
    text = "\n\n".join(
        f"<clinic_document kind=\"{r['document_kind']}\" name=\"{r['filename']}\">\n"
        f"{r['extracted_text']}\n</clinic_document>" for r in rows
    )
    return text, [r["id"] for r in rows]


def deactivate_knowledge_documents(clinic_id: int) -> int:
    c = _conn()
    cursor = c.execute(
        "UPDATE knowledge_documents SET status = 'inactive', updated_at = CURRENT_TIMESTAMP "
        "WHERE clinic_id = ? AND status = 'active'", (clinic_id,)
    )
    c.commit()
    count = cursor.rowcount
    c.close()
    return count


def log_ai_generation(clinic_id: int, session_id: str | None, prompt_version: int,
                      document_ids: list[str], model: str) -> None:
    c = _conn()
    c.execute(
        "INSERT INTO ai_generation_logs (clinic_id, session_id, prompt_version, document_ids, model) VALUES (?, ?, ?, ?, ?)",
        (clinic_id, session_id, prompt_version, json.dumps(document_ids), model),
    )
    c.commit()
    c.close()


# ── Messages ─────────────────────────────────────────────────────────────────

def save_message(session_id: str, role: str, message: str,
                 treatment: str = None, question_type: str = None,
                 phone: str = None, sender_type: str = None) -> int:
    if sender_type is None:
        sender_type = "CUSTOMER" if role == "user" else "AI"
    c = _conn()
    session = c.execute(
        "SELECT clinic_id FROM sessions WHERE session_id = ?", (session_id,)
    ).fetchone()
    clinic_id = session["clinic_id"] if session else 1
    cursor = c.execute(
        """INSERT INTO conversations
           (session_id, phone, role, message, treatment, question_type, sender_type, clinic_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (session_id, phone, role, message, treatment, question_type, sender_type, clinic_id)
    )
    if sender_type == "CUSTOMER":
        c.execute("UPDATE sessions SET is_unread = 1 WHERE session_id = ?", (session_id,))
    c.commit()
    message_id = cursor.lastrowid
    c.close()
    return message_id


def save_banko_reply_and_claim(session_id: str, message: str, user_id: int) -> int:
    """Persist a Banko reply and atomically claim unowned conversation.

    BEGIN IMMEDIATE serializes concurrent first replies. The conditional update
    guarantees that exactly one Banko becomes owner and later replies cannot
    overwrite that owner.
    """
    c = _conn()
    try:
        c.execute("BEGIN IMMEDIATE")
        session = c.execute(
            "SELECT clinic_id, phone FROM sessions WHERE session_id = ?", (session_id,)
        ).fetchone()
        user = c.execute(
            "SELECT clinic_id, role, is_active FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        if not session:
            raise ValueError("Conversation not found")
        if (
            not user or not user["is_active"] or user["clinic_id"] != session["clinic_id"]
            or user["role"].upper() != "BANKO"
        ):
            raise ValueError("Only an active Banko in the same clinic may reply")
        cursor = c.execute(
            """INSERT INTO conversations
               (session_id, phone, role, message, sender_type, sender_user_id, clinic_id)
               VALUES (?, ?, 'assistant', ?, 'BANKO', ?, ?)""",
            (session_id, session["phone"], message, user_id, session["clinic_id"]),
        )
        c.execute(
            """UPDATE sessions SET assigned_user_id = ?, last_clinic_message_at = CURRENT_TIMESTAMP
               WHERE session_id = ? AND assigned_user_id IS NULL""",
            (user_id, session_id),
        )
        c.commit()
        return cursor.lastrowid
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()


def save_message_attachment(
    attachment_id: str,
    conversation_id: int,
    session_id: str,
    original_filename: str,
    stored_filename: str,
    content_type: str,
    size_bytes: int,
) -> dict:
    c = _conn()
    c.execute(
        """INSERT INTO message_attachments
           (id, conversation_id, session_id, original_filename, stored_filename,
            content_type, size_bytes)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            attachment_id,
            conversation_id,
            session_id,
            original_filename,
            stored_filename,
            content_type,
            size_bytes,
        ),
    )
    c.commit()
    row = c.execute(
        "SELECT * FROM message_attachments WHERE id = ?", (attachment_id,)
    ).fetchone()
    c.close()
    return dict(row)


def get_message_attachment(session_id: str, attachment_id: str) -> dict | None:
    c = _conn()
    row = c.execute(
        """SELECT * FROM message_attachments
           WHERE session_id = ? AND id = ?""",
        (session_id, attachment_id),
    ).fetchone()
    c.close()
    return dict(row) if row else None


def get_history(session_id: str, limit: int = 10) -> list[tuple]:
    c = _conn()
    rows = c.execute(
        "SELECT role, message FROM conversations WHERE session_id = ? ORDER BY id DESC LIMIT ?",
        (session_id, limit)
    ).fetchall()
    c.close()
    return list(reversed([(r["role"], r["message"]) for r in rows]))


def get_history_by_phone(phone: str, limit: int = 20) -> list[tuple]:
    c = _conn()
    rows = c.execute(
        "SELECT role, message FROM conversations WHERE phone = ? ORDER BY id DESC LIMIT ?",
        (phone, limit)
    ).fetchall()
    c.close()
    return list(reversed([(r["role"], r["message"]) for r in rows]))


def get_session_message_count(session_id: str) -> int:
    c = _conn()
    count = c.execute(
        "SELECT COUNT(*) FROM conversations WHERE session_id = ?", (session_id,)
    ).fetchone()[0]
    c.close()
    return count


def get_messages_by_session(session_id: str, since_id: Optional[int] = None) -> list[dict]:
    """Return all messages for a session in chronological order with sender_type."""
    c = _conn()
    query = "SELECT id, role, message, sender_type, timestamp FROM conversations WHERE session_id = ?"
    params: list = [session_id]
    if since_id is not None:
        query += " AND id > ?"
        params.append(since_id)
    query += " ORDER BY id ASC"
    rows = c.execute(query, params).fetchall()

    result = []
    for r in rows:
        st = r["sender_type"] or ("CUSTOMER" if r["role"] == "user" else "AI")
        attachment_rows = c.execute(
            """SELECT id, original_filename, content_type, size_bytes
               FROM message_attachments
               WHERE conversation_id = ?
               ORDER BY created_at ASC""",
            (r["id"],),
        ).fetchall()
        result.append({
            "id": r["id"],
            "sender_type": st,
            "content": r["message"],
            "timestamp": r["timestamp"],
            "attachments": [
                {
                    "id": attachment["id"],
                    "filename": attachment["original_filename"],
                    "content_type": attachment["content_type"],
                    "size_bytes": attachment["size_bytes"],
                    "url": f"/sessions/{session_id}/images/{attachment['id']}",
                }
                for attachment in attachment_rows
            ],
        })
    c.close()
    return result


# ── Patients ─────────────────────────────────────────────────────────────────

def generate_test_customer_number() -> str:
    """Generate a unique Turkish-format test customer number (905XXXXXXXXX)."""
    c = _conn()
    for _ in range(20):
        suffix = str(random.randint(300_000_000, 599_999_999))
        number = "905" + suffix
        exists = c.execute("SELECT 1 FROM patients WHERE phone = ?", (number,)).fetchone()
        if not exists:
            c.close()
            return number
    c.close()
    raise RuntimeError("Could not generate unique test customer number")


def get_or_create_patient(phone: str, name: str = None) -> dict:
    c = _conn()
    row = c.execute(
        "SELECT phone, name, first_seen FROM patients WHERE phone = ?", (phone,)
    ).fetchone()

    if row:
        if name and not row["name"]:
            c.execute("UPDATE patients SET name = ?, last_seen = CURRENT_TIMESTAMP WHERE phone = ?", (name, phone))
        else:
            c.execute("UPDATE patients SET last_seen = CURRENT_TIMESTAMP WHERE phone = ?", (phone,))
        c.commit()
        c.close()
        return {"phone": row["phone"], "name": row["name"] or name, "first_seen": row["first_seen"], "is_returning": True}

    c.execute("INSERT INTO patients (phone, name) VALUES (?, ?)", (phone, name))
    c.commit()
    c.close()
    return {"phone": phone, "name": name, "is_returning": False}


def link_phone_to_session(session_id: str, phone: str):
    c = _conn()
    c.execute("UPDATE conversations SET phone = ? WHERE session_id = ?", (phone, session_id))
    c.commit()
    c.close()


# ── Sessions ─────────────────────────────────────────────────────────────────

def upsert_session(session_id: str, **kwargs):
    """Create session if not exists, update provided fields if it does."""
    analysis_source = kwargs.pop("analysis_source", "AI")
    c = _conn()
    existing = c.execute(
        "SELECT * FROM sessions WHERE session_id = ?", (session_id,)
    ).fetchone()

    _validate_canonical_session_values(c, kwargs, existing)

    for key, value in list(kwargs.items()):
        if hasattr(value, "value"):
            kwargs[key] = value.value

    if not existing:
        fields = {"session_id": session_id, **kwargs}
        cols = ", ".join(fields.keys())
        placeholders = ", ".join("?" for _ in fields)
        c.execute(f"INSERT INTO sessions ({cols}) VALUES ({placeholders})", list(fields.values()))
    else:
        if kwargs:
            sets = ", ".join(f"{k} = ?" for k in kwargs)
            c.execute(f"UPDATE sessions SET {sets} WHERE session_id = ?",
                      [*kwargs.values(), session_id])

    tracked = {
        "journey_stage", "state_transition_reason", "conversation_flags",
        "effective_priority_rank", "bot_mode",
    }
    if tracked.intersection(kwargs):
        current = c.execute("SELECT * FROM sessions WHERE session_id = ?", (session_id,)).fetchone()
        changed = not existing or any(
            key in kwargs and existing[key] != current[key] for key in tracked
        )
        if changed:
            c.execute(
                """INSERT INTO conversation_state_history
                   (session_id, journey_stage, expected_action, flags, reason, source)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (session_id, current["journey_stage"], current["expected_action"],
                 current["conversation_flags"], kwargs.get("route_reason"),
                 analysis_source),
            )
    c.commit()
    c.close()


def _validate_canonical_session_values(c, values: dict, existing) -> None:
    enum_fields = {
        "visitor_type": VisitorType,
        "current_intent": CurrentIntent,
        "media_status": MediaStatus,
        "journey_stage": JourneyStage,
        "state_transition_reason": StateTransitionReason,
        "clinical_urgency": ClinicalUrgency,
        "loss_risk_level": LossRiskLevel,
        "bot_mode": BotMode,
        "conversation_lifecycle": ConversationLifecycle,
        "appointment_status": AppointmentStatus,
    }
    for field, enum_type in enum_fields.items():
        if field not in values or values[field] is None:
            continue
        raw = values[field].value if hasattr(values[field], "value") else values[field]
        if raw not in {item.value for item in enum_type}:
            raise ValueError(f"Invalid {field}: {raw}")

    list_fields = {
        "treatment_interests": TreatmentInterest,
        "question_types": QuestionType,
        "missing_information": MissingInformation,
        "conversation_flags": ConversationFlag,
        "loss_risk_reasons": LossRiskReason,
    }
    for field, enum_type in list_fields.items():
        if field not in values:
            continue
        raw = values[field]
        parsed = json.loads(raw) if isinstance(raw, str) else raw
        if not isinstance(parsed, list) or any(
            item not in {member.value for member in enum_type} for item in parsed
        ):
            raise ValueError(f"Invalid {field}: {parsed}")

    assigned_user_id = values.get("assigned_user_id")
    if assigned_user_id is not None:
        user = c.execute(
            "SELECT clinic_id, role, is_active FROM users WHERE id = ?",
            (assigned_user_id,),
        ).fetchone()
        clinic_id = values.get("clinic_id") or (existing["clinic_id"] if existing else 1)
        if (
            not user or not user["is_active"] or user["clinic_id"] != clinic_id
            or user["role"].upper() != "BANKO"
        ):
            raise ValueError("assigned_user_id must reference an active Banko user in the same clinic")


def get_session(session_id: str) -> dict | None:
    c = _conn()
    row = c.execute("SELECT * FROM sessions WHERE session_id = ?", (session_id,)).fetchone()
    c.close()
    return dict(row) if row else None


def update_session_state(session_id: str, state: str):
    upsert_session(session_id, state=state)


def get_conversation_state_history(session_id: str) -> list[dict]:
    c = _conn()
    rows = c.execute(
        "SELECT * FROM conversation_state_history WHERE session_id = ? ORDER BY id",
        (session_id,),
    ).fetchall()
    c.close()
    return [dict(row) for row in rows]


def list_sessions(state: str = None, phone: str = None, journey_stage: str = None,
                  assigned_user_id: int = None, mentioned_user_id: int = None) -> list[dict]:
    c = _conn()
    query = "SELECT * FROM sessions WHERE 1=1"
    params = []
    if state:
        query += " AND state = ?"
        params.append(state)
    if phone:
        query += " AND phone = ?"
        params.append(phone)
    if journey_stage:
        query += " AND journey_stage = ?"
        params.append(journey_stage)
    if assigned_user_id is not None:
        query += " AND assigned_user_id = ?"
        params.append(assigned_user_id)
    if mentioned_user_id is not None:
        query += " AND EXISTS (SELECT 1 FROM session_mentions sm WHERE sm.session_id = sessions.session_id AND sm.user_id = ?)"
        params.append(mentioned_user_id)
    query += " ORDER BY created_at DESC"
    rows = c.execute(query, params).fetchall()
    c.close()
    return [dict(r) for r in rows]


def add_session_mention(session_id: str, user_id: int, clinic_id: int) -> None:
    c = _conn()
    session = c.execute("SELECT clinic_id FROM sessions WHERE session_id = ?", (session_id,)).fetchone()
    user = c.execute("SELECT clinic_id, is_active FROM users WHERE id = ?", (user_id,)).fetchone()
    if not session or not user or not user["is_active"] or session["clinic_id"] != clinic_id or user["clinic_id"] != clinic_id:
        c.close()
        raise ValueError("Mention target must be active and in the same clinic")
    c.execute("INSERT OR IGNORE INTO session_mentions (session_id, user_id) VALUES (?, ?)", (session_id, user_id))
    c.commit()
    c.close()


def banko_conversion_stats(clinic_id: int) -> list[dict]:
    c = _conn()
    rows = c.execute(
        """SELECT u.id AS user_id, u.name,
                  COUNT(s.session_id) AS owned_conversations,
                  SUM(CASE WHEN s.appointment_status IN ('SCHEDULED','CONFIRMED','COMPLETED')
                                OR s.journey_stage = 'CONVERTED_TO_APPOINTMENT' THEN 1 ELSE 0 END) AS conversions
           FROM users u LEFT JOIN sessions s
             ON s.assigned_user_id = u.id AND s.clinic_id = u.clinic_id
           WHERE u.clinic_id = ? AND upper(u.role) = 'BANKO' AND u.is_active = 1
           GROUP BY u.id, u.name ORDER BY conversions DESC, u.name""",
        (clinic_id,),
    ).fetchall()
    c.close()
    return [dict(row) for row in rows]


def refresh_risky_sessions(hours: int = 24) -> list[dict]:
    """Mark and return sessions with no patient activity for `hours` hours."""
    if hours < 1 or hours > 24 * 30:
        raise ValueError("hours must be between 1 and 720")
    c = _conn()
    affected = c.execute("""
        SELECT * FROM sessions
        WHERE datetime(last_patient_message_at) < datetime('now', ?)
          AND state NOT IN ('booked', 'closed', 'risky')
          AND last_patient_message_at IS NOT NULL
    """, (f"-{hours} hours",)).fetchall()
    c.execute("""
        UPDATE sessions
        SET state = 'risky', sla_status = 'overdue', expected_action = 'FOLLOW_UP_REQUIRED'
        WHERE datetime(last_patient_message_at) < datetime('now', ?)
          AND state NOT IN ('booked', 'closed', 'risky')
          AND last_patient_message_at IS NOT NULL
    """, (f"-{hours} hours",))
    for row in affected:
        flags = json.loads(row["conversation_flags"] or "[]")
        if "STALLED" not in flags:
            flags.append("STALLED")
        encoded_flags = json.dumps(flags, ensure_ascii=False)
        c.execute(
            "UPDATE sessions SET conversation_flags = ? WHERE session_id = ?",
            (encoded_flags, row["session_id"]),
        )
        c.execute(
            """INSERT INTO conversation_state_history
               (session_id, journey_stage, expected_action, flags, reason, source)
               VALUES (?, ?, 'FOLLOW_UP_REQUIRED', ?, ?, 'TIMEOUT_RULE')""",
            (row["session_id"], row["journey_stage"], encoded_flags,
             f"Hasta {hours} saattir yanıt vermedi"),
        )
    c.commit()
    rows = c.execute("SELECT * FROM sessions WHERE state = 'risky' ORDER BY last_patient_message_at ASC").fetchall()
    c.close()
    return [dict(r) for r in rows]


def list_risky_sessions() -> list[dict]:
    """Return risky sessions without changing application state."""
    c = _conn()
    rows = c.execute(
        "SELECT * FROM sessions WHERE state = 'risky' ORDER BY last_patient_message_at ASC"
    ).fetchall()
    c.close()
    return [dict(r) for r in rows]


# ── Users ─────────────────────────────────────────────────────────────────────

def create_user(name: str, role: str, email: str = None, clinic_id: int = 1,
                password_hash: str = None, clinic_name: str = None) -> dict:
    c = _conn()
    cur = c.execute(
        "INSERT INTO users (clinic_id, name, email, role, password_hash, clinic_name) VALUES (?, ?, ?, ?, ?, ?)",
        (clinic_id, name, email, role, password_hash, clinic_name)
    )
    c.commit()
    user_id = cur.lastrowid
    row = c.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    c.close()
    return dict(row)


def get_user(user_id: int) -> dict | None:
    c = _conn()
    row = c.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    c.close()
    return dict(row) if row else None


def get_user_by_email(email: str) -> dict | None:
    c = _conn()
    row = c.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    c.close()
    return dict(row) if row else None


def list_users(include_inactive: bool = True) -> list[dict]:
    c = _conn()
    query = "SELECT * FROM users"
    if not include_inactive:
        query += " WHERE is_active = 1"
    query += " ORDER BY created_at DESC"
    rows = c.execute(query).fetchall()
    c.close()
    return [dict(r) for r in rows]


def update_user(user_id: int, **kwargs) -> None:
    if not kwargs:
        return
    c = _conn()
    sets = ", ".join(f"{k} = ?" for k in kwargs)
    c.execute(f"UPDATE users SET {sets} WHERE id = ?", [*kwargs.values(), user_id])
    c.commit()
    c.close()


def delete_user(user_id: int) -> None:
    c = _conn()
    c.execute("DELETE FROM users WHERE id = ?", (user_id,))
    c.commit()
    c.close()


def get_user_note_count(user_id: int) -> int:
    c = _conn()
    count = c.execute(
        "SELECT COUNT(*) FROM internal_notes WHERE author_user_id = ?", (user_id,)
    ).fetchone()[0]
    c.close()
    return count


# ── Legacy session notes ─────────────────────────────────────────────────────

def save_note(session_id: str, content: str, user_id: int | None = None) -> dict:
    """Persist a note attached to a session and return it with author metadata."""
    c = _conn()
    cur = c.execute(
        "INSERT INTO notes (session_id, user_id, content) VALUES (?, ?, ?)",
        (session_id, user_id, content),
    )
    c.commit()
    row = c.execute(
        """
        SELECT n.id, n.session_id, n.content, n.created_at,
               u.name AS user_name, u.role AS user_role
        FROM notes n
        LEFT JOIN users u ON u.id = n.user_id
        WHERE n.id = ?
        """,
        (cur.lastrowid,),
    ).fetchone()
    c.close()
    return dict(row)


def get_notes_by_session(session_id: str) -> list[dict]:
    """Return all legacy notes for a session in chronological order."""
    c = _conn()
    rows = c.execute(
        """
        SELECT n.id, n.session_id, n.content, n.created_at,
               u.name AS user_name, u.role AS user_role
        FROM notes n
        LEFT JOIN users u ON u.id = n.user_id
        WHERE n.session_id = ?
        ORDER BY n.created_at ASC, n.id ASC
        """,
        (session_id,),
    ).fetchall()
    c.close()
    return [dict(row) for row in rows]


# ── Clinics & internal notes ─────────────────────────────────────────────────

def create_clinic(name: str, role_labels: dict | None = None) -> dict:
    labels = {**DEFAULT_ROLE_LABELS, **(role_labels or {})}
    c = _conn()
    cur = c.execute(
        "INSERT INTO clinics (name, role_labels) VALUES (?, ?)",
        (name, json.dumps(labels, ensure_ascii=False)),
    )
    c.commit()
    row = c.execute("SELECT * FROM clinics WHERE id = ?", (cur.lastrowid,)).fetchone()
    c.close()
    return dict(row)


def get_clinic_role_labels(clinic_id: int) -> dict:
    c = _conn()
    row = c.execute("SELECT role_labels FROM clinics WHERE id = ?", (clinic_id,)).fetchone()
    c.close()
    if not row:
        return DEFAULT_ROLE_LABELS.copy()
    try:
        return {**DEFAULT_ROLE_LABELS, **json.loads(row["role_labels"] or "{}")}
    except (TypeError, json.JSONDecodeError):
        return DEFAULT_ROLE_LABELS.copy()


def update_clinic_role_labels(clinic_id: int, role_labels: dict) -> dict:
    labels = {**get_clinic_role_labels(clinic_id), **role_labels}
    c = _conn()
    c.execute(
        "UPDATE clinics SET role_labels = ? WHERE id = ?",
        (json.dumps(labels, ensure_ascii=False), clinic_id),
    )
    c.commit()
    c.close()
    return labels


def get_conversation_clinic_id(conversation_id: str) -> int | None:
    c = _conn()
    row = c.execute(
        "SELECT clinic_id FROM sessions WHERE session_id = ?", (conversation_id,)
    ).fetchone()
    c.close()
    return int(row["clinic_id"]) if row else None


def create_internal_note(
    clinic_id: int, conversation_id: str, author_user_id: int, content: str
) -> dict:
    note_id = f"note_{uuid.uuid4().hex}"
    c = _conn()
    c.execute(
        """INSERT INTO internal_notes
           (id, clinic_id, conversation_id, author_user_id, content)
           VALUES (?, ?, ?, ?, ?)""",
        (note_id, clinic_id, conversation_id, author_user_id, content),
    )
    c.commit()
    row = c.execute("SELECT * FROM internal_notes WHERE id = ?", (note_id,)).fetchone()
    c.close()
    return dict(row)


def get_internal_note(note_id: str, clinic_id: int, include_deleted: bool = False) -> dict | None:
    c = _conn()
    query = "SELECT * FROM internal_notes WHERE id = ? AND clinic_id = ?"
    if not include_deleted:
        query += " AND deleted_at IS NULL"
    row = c.execute(query, (note_id, clinic_id)).fetchone()
    c.close()
    return dict(row) if row else None


def list_internal_notes(conversation_id: str, clinic_id: int) -> list[dict]:
    c = _conn()
    rows = c.execute(
        """SELECT * FROM internal_notes
           WHERE conversation_id = ? AND clinic_id = ? AND deleted_at IS NULL
           ORDER BY created_at ASC""",
        (conversation_id, clinic_id),
    ).fetchall()
    c.close()
    return [dict(row) for row in rows]


def update_internal_note(note_id: str, clinic_id: int, content: str) -> dict | None:
    c = _conn()
    c.execute(
        """UPDATE internal_notes SET content = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND clinic_id = ? AND deleted_at IS NULL""",
        (content, note_id, clinic_id),
    )
    c.commit()
    row = c.execute(
        "SELECT * FROM internal_notes WHERE id = ? AND clinic_id = ? AND deleted_at IS NULL",
        (note_id, clinic_id),
    ).fetchone()
    c.close()
    return dict(row) if row else None


def soft_delete_internal_note(note_id: str, clinic_id: int) -> bool:
    c = _conn()
    cur = c.execute(
        """UPDATE internal_notes
           SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND clinic_id = ? AND deleted_at IS NULL""",
        (note_id, clinic_id),
    )
    c.commit()
    changed = cur.rowcount > 0
    c.close()
    return changed


# ── Export ────────────────────────────────────────────────────────────────────


def export_conversations() -> list[dict]:
    """Return all conversations joined with session metadata for export."""
    c = _conn()
    rows = c.execute("""
        SELECT
            cv.id,
            cv.session_id,
            cv.phone,
            cv.sender_type,
            cv.role,
            cv.message,
            cv.timestamp,
            s.state,
            s.suggested_state,
            s.category,
            s.intent,
            s.route,
            s.confidence,
            s.channel
        FROM conversations cv
        LEFT JOIN sessions s ON s.session_id = cv.session_id
        ORDER BY cv.id ASC
    """).fetchall()
    c.close()
    result = []
    for r in rows:
        st = r["sender_type"] or ("CUSTOMER" if r["role"] == "user" else "AI")
        result.append({
            "id": r["id"],
            "session_id": r["session_id"],
            "customer_number": r["phone"] or "",
            "sender_type": st,
            "message": r["message"],
            "timestamp": r["timestamp"] or "",
            "state": r["state"] or "",
            "suggested_state": r["suggested_state"] or "",
            "category": r["category"] or "",
            "intent": r["intent"] or "",
            "route": r["route"] or "",
            "confidence": r["confidence"] if r["confidence"] is not None else "",
            "channel": r["channel"] or "",
        })
    return result


def clear_all_conversations():
    c = _conn()
    try:
        c.execute("DELETE FROM message_attachments")
        c.execute("DELETE FROM session_mentions")
        c.execute("DELETE FROM conversation_state_history")
        c.execute("DELETE FROM internal_notes")
        c.execute("DELETE FROM notes")
        c.execute("DELETE FROM ai_generation_logs")
        c.execute("DELETE FROM conversations")
        c.execute("DELETE FROM sessions")
        c.execute("DELETE FROM patients")
        c.commit()
        return True
    finally:
        c.close()
