# Zahide — Dental Klinik AI Backend

Türk diş klinikleri için OpenAI destekli hasta iletişim ve operasyon takip sistemi.

> IDE değişiklik testi: Bu satır küçük ve güvenli bir örnek düzenlemedir.

**Canlı backend:** `https://web-production-66ba7.up.railway.app`  
**Test paneli:** `https://web-production-66ba7.up.railway.app/?key=<API_KEY>`  
**Frontend (Onur):** `https://dental-clinic-frontend-iota.vercel.app`

---

## Proje Özeti

Hasta WhatsApp veya web kanalından yazar → **Zahide** (AI) yanıt verir ve mesajı otomatik olarak kategorize eder (implant, estetik, acil vb.), niyet belirler, uygun personele yönlendirir. Banko personeli test panelinden konuşmayı takip eder, not ekler, randevuya dönüştürür.

### Teknoloji Yığını

| Katman | Teknoloji |
|--------|-----------|
| Backend API | FastAPI + Python 3.11 |
| Veritabanı | SQLite (WAL modu) |
| AI | OpenAI `gpt-4.1-mini` |
| Deployment | Railway (backend + DB volume) |
| Frontend | Next.js — Vercel (Onur'un reposu) |
| Test Paneli | Statik HTML — FastAPI tarafından serve edilir |

---

## Yerel Kurulum

```bash
# 1. Repoyu klonla
git clone <repo-url>
cd clinic-ai-mvp

# 2. Sanal ortam oluştur
python3 -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate

# 3. Bağımlılıkları yükle
pip install -r requirements.txt

# 4. Ortam değişkenlerini ayarla
cp .env.example .env
# .env dosyasını düzenle (aşağıdaki tabloya bak)

# 5. Uygulamayı başlat
uvicorn app.main:app --reload --port 8000
```

Uygulama: http://localhost:8000  
API Docs (yerel): http://localhost:8000/docs

> **Not:** `API_KEY` ortam değişkeni ayarlanmadığında yetki kontrolü devre dışıdır. Bu mod yalnızca yerel geliştirme için uygundur.

---

## Ortam Değişkenleri

| Değişken | Zorunlu | Açıklama |
|----------|---------|----------|
| `OPENAI_API_KEY` | Evet | OpenAI API anahtarı — Bilgem'den alınır |
| `API_KEY` | Production | Tüm API isteklerinde `X-API-Key` header'ı olarak beklenir |
| `ALLOWED_ORIGINS` | Production | CORS için izin verilen origin'ler (virgülle ayrılmış) |
| `DB_PATH` | Hayır | SQLite dosya yolu; varsayılan `clinic.db` |
| `UPLOAD_DIR` | Hayır | Görsel dizini; varsayılan olarak SQLite dosyasının yanındaki `uploads/` |
| `MAX_IMAGE_UPLOAD_BYTES` | Hayır | Tek görsel boyut sınırı; varsayılan 10 MB |

Railway'deki değerlere Bilgem'den ulaşabilirsin.

---

## İlk Kullanıcı Oluşturma

`API_KEY` ayarlıyken sisteme ilk kez giriş yapabilmek için bir `manager` kullanıcısı gerekir:

```bash
# İlk yöneticiyi oluştur (bootstrap — X-User-Id gerekmez)
curl -X POST https://web-production-66ba7.up.railway.app/users \
  -H 'X-API-Key: <API_KEY>' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Klinik Yöneticisi","role":"manager"}'

# Sonraki tüm yetkili istekler X-User-Id ister
curl https://web-production-66ba7.up.railway.app/users \
  -H 'X-API-Key: <API_KEY>' \
  -H 'X-User-Id: 1'
```

---

## Proje Yapısı

```
app/
├── main.py                     FastAPI giriş noktası, middleware, /chat
├── auth.py                     Rol tabanlı yetki (require_roles, require_active_user)
├── db.py                       SQLite şeması, migration ve tüm sorgular
├── models.py                   SessionState, Category, Intent, Flag, Route enum'ları
├── limiter.py                  slowapi rate limiter
├── rag.py                      Klinik bilgi tabanı yükleyici
├── config/
│   └── dental_categories.py    Kategori / niyet / bayrak / rota sabitleri
├── routers/
│   ├── conversations.py        Hasta listesi, dashboard/stats, konuşma geçmişi
│   ├── sessions.py             Operasyon oturumları, risky, atama, dönüşüm
│   ├── test_sessions.py        Test paneli için sentetik oturum API'si
│   ├── users.py                Kullanıcı (personel) CRUD
│   ├── internal_notes.py       Konuşmaya iç not ekleme/düzenleme/silme
│   └── clinics.py              Klinik rol etiketleri ayarları
└── services/
    ├── chat_service.py         Konuşma orkestrasyonu (ana iş akışı)
    ├── openai_service.py       Zahide yanıtları, isim çıkarımı
    ├── analysis_service.py     Mesaj sınıflandırma (kategori/niyet/rota)
    ├── summary_service.py      Konuşma özetleri
    └── ollama_service.py       Yerel Ollama alternatifi (opsiyonel)

data/
├── knowledge.txt               Klinik bilgi tabanı (Zahide'nin referansı)
├── prices.json                 Tedavi fiyatları
└── examples.txt                Zahide'ye örnek konuşmalar

static/
└── index.html                  Banko test paneli (tarayıcıda açılır)

Procfile                        Railway deploy komutu
requirements.txt                Python bağımlılıkları
.env.example                    Ortam değişkeni şablonu
```

---

## Ana İş Akışı

1. Hasta `/chat` endpointine mesaj gönderir.
2. Ad-soyad ve telefon numarası alınır, hasta kaydı oluşturulur veya bulunur.
3. Mesaj OpenAI ile analiz edilir: **kategori**, **niyet**, **bayraklar**, **rota**, **önerilen durum**.
4. Zahide, klinik bilgisi ve konuşma geçmişine göre Türkçe yanıt üretir.
5. Acil / fiyat / randevu mesajları kontrollü şablonlarla yönlendirilir.
6. `current_state` (banko kararı) ve `suggested_state` (AI önerisi) birbirinden bağımsız tutulur.

### Oturum Durumları

```
new → queue → waiting_for_customer
                    ↓
             waiting_for_doc_review
                    ↓
             ready_for_banko_reply → booked / closed
                                           ↑
                                         risky
```

### Kategoriler

| Kod | Anlam |
|-----|-------|
| IMP | İmplant |
| EST | Estetik |
| ORT | Ortodonti |
| WHI | Beyazlatma |
| PAI | Ağrı / Acil |
| GEN | Genel |
| OTH | Diğer |

---

## API Endpoint'leri

| Method | URL | Yetki | Açıklama |
|--------|-----|-------|----------|
| `POST` | `/chat` | — | Hasta mesajı gönder (rate: 20/dk) |
| `GET` | `/patients` | any | Hasta listesi |
| `GET` | `/conversations/{id}` | any | Oturum + AI analizi |
| `GET` | `/dashboard/stats` | any | Dashboard özeti |
| `GET` | `/sessions` | any | Operasyon oturumları |
| `GET` | `/sessions/risky` | any | Riskli oturumlar |
| `POST` | `/sessions/{id}/images` | any | Oturuma hasta görseli ekle (`multipart/form-data`: `file`, opsiyonel `caption`) |
| `GET` | `/sessions/{id}/images/{image_id}` | any | Görseli getir |
| `POST` | `/sessions/risky/refresh` | manager, ops | Geciken oturumları işaretle |
| `POST` | `/sessions/{id}/assign-doctor` | banko | Doktora yönlendir |
| `POST` | `/sessions/{id}/doctor-note` | doctor | Doktor notu ekle |
| `POST` | `/sessions/{id}/convert` | banko | Randevuya dönüştü |
| `POST` | `/sessions/{id}/close` | banko | Kapat |
| `POST` | `/test-sessions` | any | Test oturumu oluştur |
| `GET` | `/test-sessions/{id}/messages` | any | Mesajları getir (polling: `?since_id=N`) |
| `POST` | `/test-sessions/{id}/customer-message` | any | Test: hasta mesajı |
| `POST` | `/test-sessions/{id}/banko-reply` | any | Test: banko yanıtı |
| `GET` | `/export/conversations.csv` | API key | Test paneli konuşma geçmişi export |
| `POST` | `/users` | manager | Kullanıcı oluştur |
| `GET` | `/users` | manager | Kullanıcı listesi |
| `PATCH` | `/users/{id}` | manager | Güncelle / pasife al |
| `DELETE` | `/users/{id}` | manager | Sil (notu yoksa) |
| `POST` | `/conversations/{id}/internal-notes` | active user | İç not ekle |
| `GET` | `/conversations/{id}/internal-notes` | active user | İç notları listele |
| `PATCH` | `/conversations/{id}/internal-notes/{note_id}` | yazar / manager | Not düzenle |
| `DELETE` | `/conversations/{id}/internal-notes/{note_id}` | yazar / manager | Not sil |
| `GET` | `/clinics/current/settings/role-labels` | any staff | Rol etiketlerini getir |
| `PATCH` | `/clinics/current/settings/role-labels` | manager | Rol etiketlerini güncelle |
| `GET` | `/health` | — | Sağlık kontrolü |

---

## Roller ve Yetkiler

| Rol | Yapabilecekleri |
|-----|----------------|
| `manager` | Tüm yetkiler + kullanıcı yönetimi |
| `banko` | Doktora atama, manuel yanıt, dönüşüm/kapatma |
| `doctor` | Doktor notu + iç not |
| `doctor_assistant` | İç not |
| `ops` | SLA yenileme + iç not |

---

## Test Paneli

Banko personelinin Zahide'yi test etmesi için tarayıcı tabanlı panel:

```
https://web-production-66ba7.up.railway.app/?key=<API_KEY>
```

- Sol panel: Hasta ↔ Zahide ↔ Banko konuşması
- Sağ panel: AI analiz sonucu (kategori, niyet, rota, bayraklar)
- **Excel butonu:** API anahtarıyla tüm konuşmaları `konusmalar.csv` olarak indirir; personel kimliği gerekmez

---

## Güvenlik

- **API Key:** `X-API-Key` header'ı ile tüm endpointler korunur (sağlık ve statik dosyalar hariç)
- **CORS:** `ALLOWED_ORIGINS` env var'ı ile kısıtlanır (production'da yalnızca Vercel origin'i)
- **Rate limiting:** `/chat` ve `/test-sessions/*/customer-message` → 20 istek/dakika
- **Rol kontrolü:** `X-User-Id` header'ı ile personel kimliği doğrulanır
- **`.env` gitignore'da:** Asla commit'leme
- **`clinic.db` gitignore'da:** Hasta verisi repoya girmez
- **`data/` klasörü:** `knowledge.txt` ve `prices.json` hassas değildir ama `examples.txt` gözden geçirilmeli

> Gerçek API anahtarlarını sohbet mesajlarında, log'larda veya paylaşılan linklerde kullanma.

---

## Deployment (Railway)

Railway her `main` push'unda otomatik deploy tetikler.

Railway'de ayarlanması gereken değişkenler:

| Değişken | Değer |
|----------|-------|
| `OPENAI_API_KEY` | OpenAI key |
| `API_KEY` | Klinik API anahtarı |
| `ALLOWED_ORIGINS` | `https://dental-clinic-frontend-iota.vercel.app` |
| `DB_PATH` | `/data/clinic.db` |

SQLite dosyası Railway volume'unda `/data/clinic.db` olarak kalıcı tutulur. Volume silinirse tüm veriler gider — Railway dashboard'dan yedeğini almayı unutma.

---

## Testler

```bash
pip install -r requirements-dev.txt
pytest -q
```

Testler HTTP hata semantiğini, ilk yönetici kurulumunu, rol yetkilerini, doktor aksiyonlarını ve riskli oturum yenilemesini kapsar.

---

## Frontend Bağlantısı (Onur'un Vercel Projesi)

Vercel'de ayarlanması gereken env var'lar:

| Değişken | Değer |
|----------|-------|
| `BACKEND_API_URL` | `https://web-production-66ba7.up.railway.app` |
| `BACKEND_API_KEY` | Railway'deki `API_KEY` değeri |

Her env var değişikliğinden sonra Vercel'de **Redeploy** yapılmalıdır.
