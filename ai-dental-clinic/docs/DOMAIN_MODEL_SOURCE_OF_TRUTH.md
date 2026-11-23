# Clinical AI Conversation Domain Model

Status: **v1.0 — Approved**  
Owner: Product + Backend  
Last updated: 2026-08-22

## 1. Purpose

This document is the single source of truth for conversation
classification, journey tracking, operational routing, and risk terminology.
It replaces overlapping definitions across Jira tasks, prompts, UI labels, and
legacy backend fields after product approval.

This document is the approved target-domain source of truth. The production
backend may temporarily differ during migration; those differences are
implementation debt and must not redefine the domain model.

## 2. Design rules

1. Every field answers exactly one business question.
2. Clinical urgency, loss risk, and queue priority are separate concepts.
3. Journey stage describes patient progress, not operational waiting state.
4. Expected action describes the next required action, not journey stage.
5. Doctor review requirement and required treatment specialty are independent.
6. AI recommendations and confirmed system facts are stored separately.
7. Current conversation facts and long-term patient memory are separate.
8. Enum values are stable API codes; Turkish labels belong to presentation
   metadata.
9. The backend schema generates the analysis prompt and `/sessions/config`;
   prompt text must not maintain a second enum list.
10. Unknown is an explicit value where absence has business meaning. It must not
    overwrite a previously confirmed value without new contradictory evidence.

## 2.1 Decision architecture

The processing pipeline is:

`Event -> LLM understanding -> deterministic Decision Engine -> persisted facts -> action`

- The LLM extracts structured observations and recommendations; it is not the
  final authority for lifecycle, assignment, appointment, or safety decisions.
- The Decision Engine validates enums, applies system rules and clinic rules,
  resolves event precedence, and records its reason.
- Explicit events such as `IMAGE_UPLOADED`, `DOCTOR_REVIEW_REQUESTED`, and
  verified appointment events take precedence over inferred intent.
- Clinic configuration may extend routing, SLA, required-input, persona, and
  message-template behavior, but cannot override core safety rules.
- Historical, delayed, or sensitive-message bot gating is an operational rule
  and must not be represented as a journey stage.

## 3. Canonical conversation fields

### 3.1 Current treatment interest

Field: `current_treatment_interest`  
Question: “What treatment/service is the patient discussing now?”

| Code | UI label |
|---|---|
| `IMPLANT` | İmplant / Eksik Diş |
| `AESTHETIC` | Estetik Diş İşlemleri |
| `ORTHODONTICS` | Ortodonti |
| `WHITENING` | Beyazlatma |
| `PAIN_EMERGENCY` | Ağrı / Acil Şikâyet |
| `GENERAL` | Genel Muayene |
| `OTHER` | Diğer |
| `UNKNOWN` | Belirsiz |

Rules:

- This is a single current value on the conversation.
- `UNKNOWN` does not erase a previously confirmed treatment interest.
- A newly and explicitly mentioned treatment replaces the current value.
- Previous interests are recorded in patient memory, not accumulated in this
  field.

Patient-memory field: `treatment_interest_history: list[TreatmentInterest]`.

### 3.2 Current intent

Field: `current_intent`  
Question: “What does the patient want now?”

| Code | UI label |
|---|---|
| `PRICE` | Fiyat soruyor |
| `DURATION` | Süre / seans soruyor |
| `DETAIL` | İşlem detayı soruyor |
| `SUITABILITY` | Uygunluk soruyor |
| `APPOINTMENT_REQUEST` | Randevu istiyor |
| `COMPLAINT` | Şikâyet bildiriyor |
| `MEDIA_SENT` | Görsel / röntgen gönderdi |
| `FOLLOW_UP` | Önceki konuşmaya yanıt verdi |
| `OBJECTION` | İtiraz / ilerlememe sinyali verdi |
| `CANCEL_APPOINTMENT` | Randevu iptali istiyor |
| `RESCHEDULE_APPOINTMENT` | Randevu değişikliği istiyor |
| `CONFIRM_APPOINTMENT` | Randevu teyit ediyor |
| `OTHER` | Diğer |
| `UNKNOWN` | Anlaşılamadı |

Rules:

- Only one primary current intent is stored.
- `question_type` is deprecated. It must not be a second classifier.
- If secondary intents become necessary, introduce an explicit
  `secondary_intents` field after a separate product decision.

### 3.3 Journey stage

Field: `journey_stage`  
Question: “Where is the patient in the conversion journey?”

| Code | UI label | Entry rule |
|---|---|---|
| `INFORMATION_GATHERING` | Bilgi Toplanıyor | Required complaint, expectation, treatment, or media information is incomplete. |
| `EVALUATION` | Değerlendirme | Required information is complete and a clinical/operational evaluation is in progress. |
| `READY_FOR_APPOINTMENT` | Randevuya Hazır | Patient wants to proceed to date/time planning and prerequisites are complete. |
| `CONVERTED_TO_APPOINTMENT` | Randevuya Dönüştü | A real appointment record has been created. |

Rules:

- There is exactly one current journey stage.
- Urgency, silence, queue, open/closed status, and expected action are not
  journey stages.
- `CONVERTED_TO_APPOINTMENT` requires a verified appointment system event; AI
  text classification alone cannot set it.
- `suggested_journey_stage` is retained only if the product requires human
  approval. Otherwise it is removed and deterministic rules update
  `journey_stage` directly.

### 3.4 Expected action

Field: `expected_action`  
Question: “What must happen next, and who is expected to act?”

| Code | UI label | Actor |
|---|---|---|
| `COLLECT_INFORMATION` | Bilgi toplanmalı | Bot / Banko |
| `WAIT_FOR_PATIENT` | Hasta yanıtı veya bilgisi bekleniyor | Hasta |
| `WAIT_FOR_DOCTOR_REVIEW` | Doktor görüşü bekleniyor | Doktor |
| `WAIT_FOR_FRONT_OFFICE` | Banko yanıtı bekleniyor | Banko |
| `PLAN_APPOINTMENT` | Randevu planlanmalı | Banko |
| `FOLLOW_UP_REQUIRED` | Takip gerekli | Banko |
| `NONE` | Aksiyon yok | — |

Only one active expected action is stored. A future multi-item task system must
use a separate `open_actions` entity with owner, status, and due date.

### 3.5 Flags

Field: `flags: set[ConversationFlag]`  
Question: “Which operational attention signals are currently present?”

| Code | UI label | Meaning |
|---|---|---|
| `URGENT` | Acil | Clinical urgency signal is present. |
| `TIME_CONSTRAINED` | Zaman Kısıtlı | Patient explicitly has limited availability/time. |
| `CHILD_PATIENT` | Çocuk Hasta | Request concerns a child patient. |
| `STALLED` | Sessiz/Tıkanmış | Conversation has not progressed within the configured threshold. |

Flags are not journey stages or loss-risk levels. `STALLED` may cause
`expected_action=FOLLOW_UP_REQUIRED`, but these remain separate fields.

### 3.6 Clinical urgency

Field: `clinical_urgency`  
Question: “Is the patient clinically urgent based on available signals?”

| Code | UI label |
|---|---|
| `UNKNOWN` | Bilinmiyor |
| `ROUTINE` | Rutin |
| `URGENT` | Acil |

Rules:

- The UI `URGENT` flag is a projection of `clinical_urgency=URGENT`.
- Clinical urgency affects queue priority.
- Urgency does **not** automatically set `doctor_review_required=true`.
- Doctor review is determined by clinic/treatment rules and may be manually
  overridden by an authorized user.

### 3.7 Loss risk

Fields:

- `loss_risk_level`
- `loss_risk_reasons: set[LossRiskReason]`

Question: “How likely is the patient to disengage from the current process, and
why?”

Levels: `UNKNOWN`, `LOW`, `MEDIUM`, `HIGH`.

Initial reason codes:

- `SILENCE`
- `PRICE_OBJECTION`
- `COMPETITOR_CONSIDERATION`
- `DELAYED_RESPONSE`
- `TIME_CONSTRAINT`

Clinical urgency is never a loss-risk reason. Price inquiry alone does not mean
price sensitivity or loss risk.

### 3.8 Queue priority

Field: `effective_priority_rank: int`  
Question: “In which order should this active conversation appear?”

This is a deterministic system output, not an AI classification.

Initial AP-65 precedence proposal:

1. `10`: clinically urgent
2. `20`: time constrained
3. `30`: WhatsApp
4. `40`: Instagram
5. `90`: default/low priority

The lowest applicable number wins. Whether loss risk affects ranking remains an
open product decision.

### 3.9 Doctor review requirement

Field: `doctor_review_required: bool`  
Question: “Must a doctor evaluate this conversation before the process can
continue?”

Sources, in precedence order:

1. Authorized manual override
2. Clinic-specific treatment rule
3. Clinic default rule

It is not inferred solely from pain or urgency. When true, it may derive:

- `expected_action=WAIT_FOR_DOCTOR_REVIEW`
- `assigned_queue=DOCTOR_POOL`

It remains distinct from `required_specialty`, route, and assignment.

### 3.10 Required specialty

Field: `required_specialty: Specialty | null`  
Question: “Which specialty is appropriate for the discussed treatment?”

This is derived from clinic-specific treatment-to-specialty configuration. It
filters eligible doctors but does not mean doctor review is currently required.

### 3.11 Routing and assignment

Fields:

- `suggested_route`: `FRONT_OFFICE | SPECIALIST | MANAGER | OPS`
- `assigned_queue`: nullable queue identifier
- `assigned_user_id`: nullable user identifier

`suggested_route` is an AI/rule recommendation. Assignment is a confirmed
operational fact. Route must never be used as proof of assignment.

### 3.12 Conversation lifecycle

Field: `conversation_lifecycle`  
Values: `OPEN`, `CLOSED`.

This is independent of journey stage and assigned queue.

### 3.13 Appointment status

Field: `appointment_status`  
Values: `NONE`, `REQUESTED`, `SCHEDULED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`.

Appointment status represents the real appointment record. Journey stage is a
conversion view derived from verified appointment events.

## 4. Canonical analysis output

The classifier returns only observations and recommendations. It must not
directly claim verified operational events.

```json
{
  "current_treatment_interest": "PAIN_EMERGENCY",
  "current_intent": "APPOINTMENT_REQUEST",
  "clinical_urgency": "URGENT",
  "flags": ["URGENT"],
  "suggested_journey_stage": "READY_FOR_APPOINTMENT",
  "suggested_expected_action": "PLAN_APPOINTMENT",
  "suggested_route": "FRONT_OFFICE",
  "confidence": 0.96,
  "reason": "Hasta şiddetli diş ağrısı bildiriyor ve acil randevu istiyor."
}
```

Fields such as `doctor_review_required`, assignment, appointment status, and
effective priority are resolved by backend rules after classification.

## 5. Required example

Message: “Çok dişim ağrıyor, acil bakabilir misiniz?”

Expected result:

| Field | Value |
|---|---|
| `current_treatment_interest` | `PAIN_EMERGENCY` |
| `current_intent` | `APPOINTMENT_REQUEST` |
| `clinical_urgency` | `URGENT` |
| `flags` | `[URGENT]` |
| `expected_action` | `PLAN_APPOINTMENT` |
| `suggested_route` | `FRONT_OFFICE` |
| `doctor_review_required` | `false`, unless clinic rule or manual override says otherwise |
| `required_specialty` | Clinic configuration result or `null` |
| `loss_risk_level` | `UNKNOWN` |
| `effective_priority_rank` | `10` |

## 6. Validation and ownership

Implementation requirements:

- Canonical enums and Pydantic models live in one backend schema module.
- The analysis prompt imports/generates its allowed values from that module.
- `/sessions/config` serializes labels from the same module.
- Database constraints validate persisted enum values.
- UI uses API-provided labels and does not maintain another enum list.
- Contract tests verify prompt output, API output, and persisted values agree.

## 7. Deprecation mapping

| Current/legacy field | Target |
|---|---|
| `category`, `treatment_interest` | `current_treatment_interest` |
| `treatment_interests`, `category_interests` | patient `treatment_interest_history` after migration review |
| `intent`, `question_type` | `current_intent`; remove `question_type` |
| `state` | split into `journey_stage`, lifecycle, queue, and expected action |
| `suggested_state` | `suggested_journey_stage`, only if human approval exists |
| `flags.URGENT_RISK` | `clinical_urgency=URGENT` + UI `URGENT` flag |
| `flags.CONVERSION_RISK` | `loss_risk_level` + reasons |
| `flags.NO_ACTION_DELAY` | `STALLED` flag + `FOLLOW_UP_REQUIRED` action |
| `requires_doctor_review` | `doctor_review_required` |
| `route` | `suggested_route` |
| implicit doctor pool | `assigned_queue` |
| `priority` | `effective_priority_rank` |
| `risk_level` | remove after migration to explicit urgency/loss-risk fields |

## 8. Open decisions requiring product approval

1. Does AI update `journey_stage` directly, or is human approval required?
2. Is a separate `open_actions` task list required in MVP?
3. Can one message have secondary intents, or only one current intent?
4. Is `clinical_urgency` a three-level enum or a boolean?
5. Which treatment-specific rules set `doctor_review_required=true` per clinic?
6. Can `required_specialty` contain multiple specialties?
7. Does loss risk affect `effective_priority_rank`?
8. Are AP-65 priority numbers final and configurable per clinic?
9. What are the exact loss-risk thresholds and time windows?
10. Which appointment system event confirms `CONVERTED_TO_APPOINTMENT`?
11. Should route use role codes, named queues, or both?

## 9. Approval record

| Version | Date | Status | Approved by | Notes |
|---|---|---|---|---|
| 0.1 | 2026-08-19 | Draft | — | Generated from PM decision workbook, PM example, and current backend audit. |
| 1.0 | 2026-08-22 | Approved | Product owner decision in project thread | Accepted as the source of truth; open decisions remain explicitly tracked until separately resolved. |
