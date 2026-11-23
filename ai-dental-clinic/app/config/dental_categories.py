CATEGORIES = {
    "IMP": {"label": "İmplant / Eksik Diş", "examples": ["implant", "eksik diş", "vida diş"]},
    "EST": {"label": "Estetik Diş İşlemleri", "examples": ["gülüş tasarımı", "zirkonyum", "lamina", "bonding"]},
    "ORT": {"label": "Ortodonti", "examples": ["tel tedavisi", "şeffaf plak", "çapraşıklık"]},
    "WHI": {"label": "Beyazlatma", "examples": ["bleaching", "diş beyazlatma"]},
    "PAI": {"label": "Ağrı / Acil Şikayet", "examples": ["ağrı", "şişlik", "kanama", "apse"]},
    "GEN": {"label": "Genel Muayene / Belirsiz Talep", "examples": ["kontrol", "bilgi almak istiyorum", "ne yaptırmalıyım"]},
    "OTH": {"label": "Diğer", "examples": []},
    "UNK": {"label": "Belirsiz", "examples": []},
}

CATEGORY_CODES = list(CATEGORIES.keys())

INTENTS = {
    "PRICE": "Fiyat soruyor",
    "DURATION": "Süre / seans soruyor",
    "DETAIL": "İşlem detayı soruyor",
    "SUITABILITY": "Uygunluk / ne yaptırmalıyım soruyor",
    "APPOINTMENT": "Randevu almak istiyor",
    "COMPLAINT": "Şikayet bildiriyor",
    "IMAGE_SENT": "Fotoğraf / röntgen / ek bilgi gönderdi",
    "FOLLOWUP": "Önceki konuşmaya cevap verdi",
    "OBJECTION": "Pahalı, düşüneyim vb. ilerlememe sinyali verdi",
    "OTHER": "Diğer",
    "UNKNOWN": "Anlaşılamadı",
}

FLAGS = {
    "NEEDS_INFO": "Eksik bilgi var",
    "INFO_RECEIVED": "Ek bilgi / fotoğraf / röntgen geldi",
    "SPECIALIST_REVIEW_NEEDED": "Doktor / uzman görüşü gerekiyor",
    "URGENT_RISK": "Acil veya riskli durum var",
    "CONVERSION_RISK": "Hasta kaybedilme riski taşıyor",
    "NO_ACTION_DELAY": "Uzun süredir aksiyon alınmadı",
    "READY_TO_BOOK": "Randevuya yakın",
}

ROUTES = {
    "FRONT_OFFICE": "Banko",
    "SPECIALIST": "Doktor",
    "MANAGER": "Yönetici",
    "OPS": "Operasyon",
}
