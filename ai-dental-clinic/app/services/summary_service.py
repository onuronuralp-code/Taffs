import os
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
MODEL = "gpt-4.1-mini"


def generate_summary(history: list[tuple]) -> dict:
    conversation_text = "\n".join(
        f"{'Hasta' if role == 'user' else 'Zahide'}: {msg.strip()}"
        for role, msg in history
    )

    try:
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured")
        resp = OpenAI(api_key=api_key).chat.completions.create(
            model=MODEL,
            temperature=0.2,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Diş kliniği konuşmasını analiz et. SADECE JSON döndür:\n"
                        '{"ozet":"1-2 cümle Türkçe özet","niyet":"Fiyat Soruyor|Bilgi Soruyor|Randevu|Acil|Belirsiz",'
                        '"islemler":["implant","zirkonyum",...],"risk":"Düşük|Orta|Yüksek",'
                        '"sonraki_adim":"Doktora yönlendir|Randevu öner|Fotoğraf iste|Bekle"}'
                    )
                },
                {"role": "user", "content": f"Konuşma:\n{conversation_text}"},
            ],
        )
        import json
        return json.loads(resp.choices[0].message.content)
    except Exception:
        return {
            "ozet": "Özet oluşturulamadı",
            "niyet": "Belirsiz",
            "islemler": [],
            "risk": "Belirsiz",
            "sonraki_adim": "Manuel inceleme gerekli",
        }
