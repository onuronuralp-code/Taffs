# Canonical API and UI implementation plan

This plan is the delivery contract for AP-103. Domain names and enums come from
the Source of Truth; this document only defines transport, ownership and UI
behavior.

## Field contract

| Fields | Writer | API/UI behavior |
|---|---|---|
| `visitor_type`, `treatment_interests`, `current_intent`, `question_types`, `missing_information`, `media_status`, `complaint_signal`, `clinical_urgency`, `loss_risk_level`, `loss_risk_reasons` | Classification Agent | Read-only in the operational UI; show `UNKNOWN`/empty explicitly. Invalid enums are rejected at persistence boundary. |
| `journey_stage`, `state_transition_reason`, `effective_priority_rank`, `bot_mode` | Decision Engine | Read-only; expose reason alongside stage/rank so decisions are explainable. |
| `appointment_status`, `conversation_lifecycle` | Verified staff/system event | Changed only by the existing appointment/close actions; never inferred by the LLM. |
| `assigned_user_id` | Backend ownership rule | Nullable during bot-led intake. First Banko human reply claims it atomically. No manual edit control in MVP. |
| `doctor_review_required` | Authorized workflow action | Independent from assignment. Doctor notes/review never change `assigned_user_id`. |

## API sequence

1. Load enum/label dictionaries from `GET /sessions/config`; clients must not
   duplicate canonical enum lists.
2. Read canonical values from `GET /sessions` and `GET /sessions/{session_id}`.
3. Build the Banko follow-up view with `journey_stage=FOLLOW_UP_REQUIRED` plus
   either `assigned_user_id=<me>` or `mentioned_user_id=<me>`.
4. Record collaboration visibility with `POST /sessions/{session_id}/mentions`.
   A mention does not mutate ownership.
5. A Banko reply uses the reply endpoint. The backend persists the message and
   conditionally claims a null owner in one transaction.
6. Manager reporting reads `GET /sessions/metrics/banko-conversions`; the metric
   derives from canonical owner and verified appointment state.

## UI rules

- Separate observed AI data, Decision Engine results and verified staff events
  visually; include a source label or section heading.
- Do not render legacy `route`, `suggested_route` or queue fields as ownership.
- Do not provide assign/reassign/unassign controls in the MVP.
- Show unowned conversations as “Banko yanıtı bekliyor”, not as an error.
- Render empty arrays as “Bilgi yok”; render `UNKNOWN` as “Henüz bilinmiyor”.
- Disable unsupported edits instead of sending speculative values.
- For 400/403 responses, keep the prior value and show the server detail. For a
  stale ownership view, refresh the conversation after the reply completes.

## Dependency order

1. AP-98 canonical schema/validation and safe backfill.
2. AP-25 atomic ownership, mention filtering and conversion read model.
3. Frontend canonical read-only sections and user-scoped follow-up list.
4. Contract/integration tests using `/sessions/config` as enum source.
5. Remove legacy presentation only after frontend no longer consumes it; keep
   physical legacy data until migration validation is complete.

Open product decisions (expanded question types, loss-risk redesign,
doctor-review lifecycle and provenance) remain in their dedicated tasks and
must not be invented in this implementation plan.
