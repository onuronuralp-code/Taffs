import json
import os
from openai import OpenAI
from dotenv import load_dotenv
from app.models import (
    MessageAnalysis, ConversationFlag, ClinicalUrgency, CurrentIntent,
    LossRiskLevel, LossRiskReason, MediaStatus, MissingInformation,
    QuestionType, TreatmentInterest,
)
from app.config.dental_categories import CATEGORY_CODES, INTENTS, FLAGS

load_dotenv()
MODEL = "gpt-4.1-mini"

CONVERSATION_FLAGS = {flag.value for flag in ConversationFlag}
CLINICAL_URGENCIES = {urgency.value for urgency in ClinicalUrgency}
TREATMENT_INTERESTS = {x.value for x in TreatmentInterest}
CURRENT_INTENTS = {x.value for x in CurrentIntent}
QUESTION_TYPES = {x.value for x in QuestionType}
MISSING_INFORMATION = {x.value for x in MissingInformation}
MEDIA_STATUSES = {x.value for x in MediaStatus}
LOSS_RISK_LEVELS = {x.value for x in LossRiskLevel}
LOSS_RISK_REASONS = {x.value for x in LossRiskReason}


def _client() -> OpenAI:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured")
    return OpenAI(api_key=api_key)

_SYSTEM = f"""Diş kliniği hasta mesajını analiz et. SADECE JSON döndür, başka hiçbir şey yazma.

"cat" = mesajın KONUSU (aşağıdaki listeden biri):
  IMP = İmplant / Eksik diş (implant, eksik diş, vida diş, dişim düştü)
  EST = Estetik (zirkonyum, lamine/lamina, bonding, gülüş tasarımı, porselen)
  ORT = Ortodonti (diş teli, braket, şeffaf plak, invisalign, çapraşık diş)
  WHI = Beyazlatma (beyazlatma, bleaching, sararmış/sarardı, diş rengi)
  PAI = Ağrı / Acil şikayet (ağrı, şişlik, kanama, apse, kırık diş)
  GEN = Genel / Belirsiz (kontrol, muayene, genel bilgi, ne yaptırayım, randevu)
  OTH = Diğer tanımlı ama yukarısına girmeyen
  UNK = Mesajdan konu çıkarılamıyor

"it" = hastanın AMACI (aşağıdaki listeden biri):
  {', '.join(INTENTS.keys())}

UYARI: "cat" alanına SADECE yukarıdaki cat kodlarını yaz (IMP/EST/ORT/WHI/PAI/GEN/OTH/UNK).
       SUITABILITY, PRICE vb. intent kodlarını cat alanına YAZMA.

Geçerli legacy fl değerleri: {', '.join(FLAGS.keys())}
Geçerli rt değerleri: FRONT_OFFICE, SPECIALIST, MANAGER, OPS
Geçerli ss değerleri: new, queue, waiting_for_customer, waiting_for_doc_review, ready_for_banko_reply, risky, booked, closed

Canonical gözlem alanları (operasyonel state üretme):
- treatment_interests: {', '.join(sorted(TREATMENT_INTERESTS))}
- current_intent: {', '.join(sorted(CURRENT_INTENTS))}
- question_types: {', '.join(sorted(QUESTION_TYPES))}
- missing_information: {', '.join(sorted(MISSING_INFORMATION))}
- media_status: {', '.join(sorted(MEDIA_STATUSES))}
- conversation_flags: {', '.join(sorted(CONVERSATION_FLAGS))}
- clinical_urgency: {', '.join(sorted(CLINICAL_URGENCIES))}
- complaint_signal: true/false
- loss_risk_level: {', '.join(sorted(LOSS_RISK_LEVELS))}
- loss_risk_reasons: {', '.join(sorted(LOSS_RISK_REASONS))}

Kurallar:
- Ağrı/acil mesajı → conversation_flags: [URGENT], clinical_urgency: URGENT.
  Aciliyet tek başına doktor görüşünü zorunlu kılmaz. Hasta acil bakılmayı/randevuyu
  istiyorsa current_intent: APPOINTMENT_REQUEST. Acil şikayette complaint_signal=true.
- it=SUITABILITY (uygunluk sorusu) → fl: [SPECIALIST_REVIEW_NEEDED], rt: SPECIALIST, ss: waiting_for_doc_review
- Fiyat/randevu/genel → rt: FRONT_OFFICE, ss: queue
- Belirsiz mesaj → cat: UNK, it: UNKNOWN, cf: 0.4 veya altı
- Config dışı cat kodu UYDURMA
- Tedavi önerisi YAPMA, teşhis KOYMA
- ÖNEMLİ: rs (özet) alanı SADECE hastanın söylediklerini, şikayetlerini ve taleplerini içermelidir. Kliniğin, doktorun veya botun verdiği cevapları özete ASLA dahil etme.

JSON formatı:
{{
  "cat": "IMP",
  "it": "PRICE",
  "fl": ["NEEDS_INFO"],
  "ss": "queue",
  "rt": "FRONT_OFFICE",
  "cf": 0.9,
  "rs": "Sadece hastanın taleplerinin kısa Türkçe özeti"
  ,"treatment_interests": ["IMPLANT"]
  ,"current_intent": "PRICE"
  ,"question_types": ["PRICE_QUESTION"]
  ,"missing_information": []
  ,"media_status": "UNKNOWN"
  ,"conversation_flags": []
  ,"clinical_urgency": "ROUTINE"
  ,"complaint_signal": false
  ,"loss_risk_level": "UNKNOWN"
  ,"loss_risk_reasons": []
}}"""


def analyze_message(message: str, history_text: str = "") -> MessageAnalysis:
    user_content = message
    if history_text:
        user_content = f"Konuşma geçmişi:\n{history_text}\n\nSon hasta mesajı: {message}"

    try:
        resp = _client().chat.completions.create(
            model=MODEL,
            temperature=0.1,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM},
                {"role": "user", "content": user_content},
            ],
        )
        data = json.loads(resp.choices[0].message.content)
        analysis = MessageAnalysis(
            cat=data.get("cat", "UNK"),
            it=data.get("it", "UNKNOWN"),
            fl=data.get("fl", []),
            ss=data.get("ss", "queue"),
            rt=data.get("rt", "FRONT_OFFICE"),
            cf=float(data.get("cf", 0.5)),
            rs=data.get("rs", ""),
            treatment_interests=data.get("treatment_interests", []),
            current_intent=data.get("current_intent", "UNKNOWN"),
            question_types=data.get("question_types", []),
            missing_information=data.get("missing_information", []),
            media_status=data.get("media_status", "UNKNOWN"),
            conversation_flags=data.get("conversation_flags", []),
            clinical_urgency=data.get("clinical_urgency", "UNKNOWN"),
            complaint_signal=bool(data.get("complaint_signal", False)),
            loss_risk_level=data.get("loss_risk_level", "UNKNOWN"),
            loss_risk_reasons=data.get("loss_risk_reasons", []),
        )
        return _normalize(analysis)
    except Exception:
        return _keyword_fallback(message)


def _normalize(analysis: MessageAnalysis) -> MessageAnalysis:
    analysis.treatment_interests = [x for x in dict.fromkeys(analysis.treatment_interests) if x in TREATMENT_INTERESTS]
    if analysis.current_intent not in CURRENT_INTENTS:
        analysis.current_intent = "UNKNOWN"
    analysis.question_types = [x for x in dict.fromkeys(analysis.question_types) if x in QUESTION_TYPES]
    analysis.missing_information = [x for x in dict.fromkeys(analysis.missing_information) if x in MISSING_INFORMATION]
    if analysis.media_status not in MEDIA_STATUSES:
        analysis.media_status = "UNKNOWN"
    analysis.conversation_flags = list(dict.fromkeys(
        flag for flag in analysis.conversation_flags if flag in CONVERSATION_FLAGS
    ))
    if analysis.clinical_urgency not in CLINICAL_URGENCIES:
        analysis.clinical_urgency = "UNKNOWN"
    if analysis.clinical_urgency == "URGENT" and "URGENT" not in analysis.conversation_flags:
        analysis.conversation_flags.append("URGENT")
    if analysis.loss_risk_level not in LOSS_RISK_LEVELS:
        analysis.loss_risk_level = "UNKNOWN"
    analysis.loss_risk_reasons = [x for x in dict.fromkeys(analysis.loss_risk_reasons) if x in LOSS_RISK_REASONS]
    return analysis


def _keyword_fallback(message: str) -> MessageAnalysis:
    msg = message.lower()
    a = MessageAnalysis()
    if any(kw in msg for kw in ["ağrı", "şişlik", "kanama", "apse", "acil"]):
        a.cat, a.it = "PAI", "COMPLAINT"
        a.current_intent = "COMPLAINT"
        a.complaint_signal = True
        a.conversation_flags = ["URGENT"]
        a.clinical_urgency = "URGENT"
        if any(kw in msg for kw in ["randevu", "bakabilir", "gelebilir", "müsait"]):
            a.it = "APPOINTMENT"
            a.current_intent = "APPOINTMENT_REQUEST"
            a.ss, a.rt = "queue", "FRONT_OFFICE"
        else:
            a.journey_stage = "INFORMATION_GATHERING"
            a.expected_action = "WAIT_FOR_PATIENT"
    elif any(kw in msg for kw in ["implant", "eksik diş", "vida"]):
        a.cat, a.it = "IMP", "PRICE"
        a.treatment_interests = ["IMPLANT"]
        a.current_intent = "PRICE"
        a.question_types = ["PRICE_QUESTION"]
        a.fl = ["NEEDS_INFO"]
    elif any(kw in msg for kw in ["zirkonyum", "lamine", "lamina", "bonding", "gülüş"]):
        a.cat, a.it = "EST", "DETAIL"
        a.treatment_interests = ["AESTHETIC"]
        a.current_intent = "DETAIL"
        a.fl = ["NEEDS_INFO"]
    elif any(kw in msg for kw in ["beyazlat", "bleach", "sarı"]):
        a.cat, a.it = "WHI", "PRICE"
        a.treatment_interests = ["WHITENING"]
        a.current_intent = "PRICE"
        a.question_types = ["PRICE_QUESTION"]
    elif any(kw in msg for kw in ["tel", "braket", "şeffaf plak", "çapraşık"]):
        a.cat, a.it = "ORT", "DETAIL"
        a.treatment_interests = ["ORTHODONTICS"]
        a.current_intent = "DETAIL"
    elif any(kw in msg for kw in ["fiyat", "ücret", "ne kadar"]):
        a.it = "PRICE"
        a.current_intent = "PRICE"
        a.question_types = ["PRICE_QUESTION"]
    elif "randevu" in msg:
        a.it = "APPOINTMENT"
        a.current_intent = "APPOINTMENT_REQUEST"
    if any(kw in msg for kw in ["çocuğum", "çocuğumun", "oğlum", "kızım", "çocuk hasta"]):
        a.conversation_flags.append("CHILD_PATIENT")
    if any(kw in msg for kw in ["bugün", "yarın gidiyorum", "vaktim kısıtlı", "sadece bu hafta"]):
        a.conversation_flags.append("TIME_CONSTRAINED")
        a.loss_risk_reasons.append("TIME_CONSTRAINT")
    return _normalize(a)
