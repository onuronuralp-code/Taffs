from enum import Enum
from dataclasses import dataclass, field
from typing import List



class SessionState(str, Enum):
    NEW = "new"
    QUEUE = "queue"
    WAITING_FOR_CUSTOMER = "waiting_for_customer"
    WAITING_FOR_DOC_REVIEW = "waiting_for_doc_review"
    READY_FOR_BANKO_REPLY = "ready_for_banko_reply"
    RISKY = "risky"
    BOOKED = "booked"
    CLOSED = "closed"


class JourneyStage(str, Enum):
    INFORMATION_GATHERING = "INFORMATION_GATHERING"
    EVALUATION = "EVALUATION"
    FOLLOW_UP_REQUIRED = "FOLLOW_UP_REQUIRED"
    READY_FOR_APPOINTMENT = "READY_FOR_APPOINTMENT"
    CONVERTED_TO_APPOINTMENT = "CONVERTED_TO_APPOINTMENT"


class VisitorType(str, Enum):
    POTENTIAL_PATIENT = "POTENTIAL_PATIENT"
    EXISTING_PATIENT = "EXISTING_PATIENT"


class TreatmentInterest(str, Enum):
    IMPLANT = "IMPLANT"
    AESTHETIC = "AESTHETIC"
    ORTHODONTICS = "ORTHODONTICS"
    WHITENING = "WHITENING"
    GENERAL = "GENERAL"
    OTHER = "OTHER"
    UNKNOWN = "UNKNOWN"


class CurrentIntent(str, Enum):
    PRICE = "PRICE"
    DURATION = "DURATION"
    DETAIL = "DETAIL"
    SUITABILITY = "SUITABILITY"
    APPOINTMENT_REQUEST = "APPOINTMENT_REQUEST"
    COMPLAINT = "COMPLAINT"
    FOLLOW_UP = "FOLLOW_UP"
    OBJECTION = "OBJECTION"
    CANCEL_APPOINTMENT = "CANCEL_APPOINTMENT"
    RESCHEDULE_APPOINTMENT = "RESCHEDULE_APPOINTMENT"
    CONFIRM_APPOINTMENT = "CONFIRM_APPOINTMENT"
    OTHER = "OTHER"
    UNKNOWN = "UNKNOWN"


class QuestionType(str, Enum):
    PRICE_QUESTION = "PRICE_QUESTION"
    DURATION_QUESTION = "DURATION_QUESTION"
    PROCESS_QUESTION = "PROCESS_QUESTION"


class MissingInformation(str, Enum):
    TREATMENT_INTEREST = "TREATMENT_INTEREST"
    EXPECTATION = "EXPECTATION"
    REQUIRED_MEDIA = "REQUIRED_MEDIA"


class MediaStatus(str, Enum):
    UNKNOWN = "UNKNOWN"
    NOT_REQUIRED = "NOT_REQUIRED"
    REQUIRED_MISSING = "REQUIRED_MISSING"
    RECEIVED = "RECEIVED"


class StateTransitionReason(str, Enum):
    COMPLAINT_REQUIRES_FRONT_OFFICE = "COMPLAINT_REQUIRES_FRONT_OFFICE"
    CLINICAL_URGENCY_DETECTED = "CLINICAL_URGENCY_DETECTED"
    TIME_CONSTRAINT_DETECTED = "TIME_CONSTRAINT_DETECTED"
    DIRECT_APPOINTMENT_REQUEST = "DIRECT_APPOINTMENT_REQUEST"
    MISSING_INFORMATION = "MISSING_INFORMATION"
    DOCTOR_REVIEW_REQUIRED = "DOCTOR_REVIEW_REQUIRED"
    APPOINTMENT_MANUALLY_CONFIRMED = "APPOINTMENT_MANUALLY_CONFIRMED"
    OTHER = "OTHER"


class LossRiskLevel(str, Enum):
    UNKNOWN = "UNKNOWN"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class LossRiskReason(str, Enum):
    SILENCE = "SILENCE"
    PRICE_OBJECTION = "PRICE_OBJECTION"
    COMPETITOR_CONSIDERATION = "COMPETITOR_CONSIDERATION"
    DELAYED_RESPONSE = "DELAYED_RESPONSE"
    TIME_CONSTRAINT = "TIME_CONSTRAINT"


class BotMode(str, Enum):
    AUTO_REPLY = "AUTO_REPLY"
    ACK_ONLY = "ACK_ONLY"
    HUMAN_ONLY = "HUMAN_ONLY"


class ConversationLifecycle(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class AppointmentStatus(str, Enum):
    NONE = "NONE"
    REQUESTED = "REQUESTED"
    SCHEDULED = "SCHEDULED"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class ExpectedAction(str, Enum):
    COLLECT_INFORMATION = "COLLECT_INFORMATION"
    WAIT_FOR_PATIENT = "WAIT_FOR_PATIENT"
    WAIT_FOR_DOCTOR_REVIEW = "WAIT_FOR_DOCTOR_REVIEW"
    WAIT_FOR_FRONT_OFFICE = "WAIT_FOR_FRONT_OFFICE"
    PLAN_APPOINTMENT = "PLAN_APPOINTMENT"
    FOLLOW_UP_REQUIRED = "FOLLOW_UP_REQUIRED"
    NONE = "NONE"


class ConversationFlag(str, Enum):
    URGENT = "URGENT"
    TIME_CONSTRAINED = "TIME_CONSTRAINED"
    CHILD_PATIENT = "CHILD_PATIENT"
    STALLED = "STALLED"


class ClinicalUrgency(str, Enum):
    UNKNOWN = "UNKNOWN"
    ROUTINE = "ROUTINE"
    URGENT = "URGENT"


class Category(str, Enum):
    IMP = "IMP"
    EST = "EST"
    ORT = "ORT"
    WHI = "WHI"
    PAI = "PAI"
    GEN = "GEN"
    OTH = "OTH"
    UNK = "UNK"


class Intent(str, Enum):
    PRICE = "PRICE"
    DURATION = "DURATION"
    DETAIL = "DETAIL"
    SUITABILITY = "SUITABILITY"
    APPOINTMENT = "APPOINTMENT"
    COMPLAINT = "COMPLAINT"
    IMAGE_SENT = "IMAGE_SENT"
    FOLLOWUP = "FOLLOWUP"
    OBJECTION = "OBJECTION"
    OTHER = "OTHER"
    UNKNOWN = "UNKNOWN"


class Flag(str, Enum):
    NEEDS_INFO = "NEEDS_INFO"
    INFO_RECEIVED = "INFO_RECEIVED"
    SPECIALIST_REVIEW_NEEDED = "SPECIALIST_REVIEW_NEEDED"
    URGENT_RISK = "URGENT_RISK"
    CONVERSION_RISK = "CONVERSION_RISK"
    NO_ACTION_DELAY = "NO_ACTION_DELAY"
    READY_TO_BOOK = "READY_TO_BOOK"


class Route(str, Enum):
    FRONT_OFFICE = "FRONT_OFFICE"
    SPECIALIST = "SPECIALIST"
    MANAGER = "MANAGER"
    OPS = "OPS"


@dataclass
class MessageAnalysis:
    cat: str = "UNK"
    it: str = "UNKNOWN"
    fl: List[str] = field(default_factory=list)
    ss: str = "queue"
    rt: str = "FRONT_OFFICE"
    cf: float = 0.5
    rs: str = ""
    journey_stage: str = JourneyStage.INFORMATION_GATHERING.value
    expected_action: str = ExpectedAction.WAIT_FOR_PATIENT.value
    conversation_flags: List[str] = field(default_factory=list)
    clinical_urgency: str = ClinicalUrgency.UNKNOWN.value
    treatment_interests: List[str] = field(default_factory=list)
    current_intent: str = CurrentIntent.UNKNOWN.value
    question_types: List[str] = field(default_factory=list)
    missing_information: List[str] = field(default_factory=list)
    media_status: str = MediaStatus.UNKNOWN.value
    complaint_signal: bool = False
    loss_risk_level: str = LossRiskLevel.UNKNOWN.value
    loss_risk_reasons: List[str] = field(default_factory=list)


# ── Legacy (backward compat) ─────────────────────────────────────────────────

class ConversationStatus(str, Enum):
    NEW = "yeni geldi"
    ANSWERED = "cevaplandı"
    HANDOFF = "bankoya devredildi"
    DOCTOR = "doktor görüşü gerekebilir"
    WAITING = "beklemede"


class Conversation:
    def __init__(self, message):
        self.message = message
        self.treatment = None
        self.question_type = None
        self.channel = "web"
        self.status = ConversationStatus.NEW
