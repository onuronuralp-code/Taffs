from dataclasses import dataclass

from app.models import BotMode, CurrentIntent, JourneyStage, StateTransitionReason


@dataclass(frozen=True)
class Decision:
    journey_stage: str
    state_transition_reason: str
    effective_priority_rank: int
    bot_mode: str


def decide(analysis, current: dict | None = None) -> Decision:
    """Calculate operational state from classifier observations.

    The classifier never owns these fields. The ordering mirrors the approved
    MVP precedence and deliberately leaves Banko assignment untouched.
    """
    current = current or {}
    flags = set(analysis.conversation_flags)

    if analysis.complaint_signal or analysis.clinical_urgency == "URGENT":
        urgent = analysis.clinical_urgency == "URGENT"
        return Decision(
            JourneyStage.FOLLOW_UP_REQUIRED.value,
            (StateTransitionReason.CLINICAL_URGENCY_DETECTED.value if urgent
             else StateTransitionReason.COMPLAINT_REQUIRES_FRONT_OFFICE.value),
            10 if urgent else 60,
            BotMode.ACK_ONLY.value if analysis.complaint_signal else BotMode.HUMAN_ONLY.value,
        )
    if "TIME_CONSTRAINED" in flags:
        return Decision(
            JourneyStage.FOLLOW_UP_REQUIRED.value,
            StateTransitionReason.TIME_CONSTRAINT_DETECTED.value,
            12,
            BotMode.HUMAN_ONLY.value,
        )
    if analysis.current_intent == CurrentIntent.APPOINTMENT_REQUEST.value:
        return Decision(
            JourneyStage.READY_FOR_APPOINTMENT.value,
            StateTransitionReason.DIRECT_APPOINTMENT_REQUEST.value,
            15,
            BotMode.HUMAN_ONLY.value,
        )
    if analysis.missing_information:
        return Decision(
            JourneyStage.INFORMATION_GATHERING.value,
            StateTransitionReason.MISSING_INFORMATION.value,
            90,
            BotMode.AUTO_REPLY.value,
        )
    if bool(current.get("doctor_review_required")):
        return Decision(
            JourneyStage.EVALUATION.value,
            StateTransitionReason.DOCTOR_REVIEW_REQUIRED.value,
            90,
            BotMode.HUMAN_ONLY.value,
        )
    return Decision(
        JourneyStage.FOLLOW_UP_REQUIRED.value,
        StateTransitionReason.OTHER.value,
        60,
        BotMode.HUMAN_ONLY.value,
    )
