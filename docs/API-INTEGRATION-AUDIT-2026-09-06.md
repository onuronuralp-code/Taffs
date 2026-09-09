# Dental frontend / clinical-ai API uyumluluk incelemesi

Tarih: 6 Eylül 2026. Kaynaklar: `/Users/betimdogan/Dental` ve `/Users/betimdogan/Dental Backend/clinical-ai` yerel çalışma kopyaları.

## Sonuç ve kapsam

Bağlantı mimarisi mevcut: React → `/api` → geliştirmede Vite proxy, üretimde Vercel serverless proxy → Railway FastAPI.
Ancak bütün ürün akışları eksiksiz bağlı değil. HTTP 200, verinin ekranda doğru işlendiği veya doğru iş akışının kullanıldığı anlamına gelmiyor.

- Frontend apiSlice: 40 tanım; 36 HTTP işlemi, 4 yerel mock. Ayrıca Reports sayfasında 1 CSV HTTP çağrısı var.
- Backend OpenAPI: 54 uygulama HTTP işlemi. Aşağıda tamamı listelenmiştir; otomatik dokümantasyon ve statik dosya mount'u bu sayıya dahil değildir.
- Frontend'in 37 HTTP işlemi yerel geçici veritabanında çağrıldı: 36 başarılı (2xx), 1 eksik route (404).
- Backend'in mevcut testleri: 30 passed, 1 bağımlılık deprecation uyarısı.
- AI üretimi/analizi ve özet üretimi özel endpoint denemelerinde stub edildi. Gerçek model çıktısı, gecikmesi ve ücretli AI servis bağlantısı bu testin kapsamında doğrulanmadı.
- Dosya yüklemeleri doğrudan FastAPI'ye denendi. Vercel proxy ayrıca sentetik isteklerle incelendi; doğrudan backend yüklemesinin başarılı olması Vercel üzerinden yüklemenin çalıştığı anlamına gelmez.
- Uygulama kaynakları değiştirilmedi; testler /private/tmp veritabanları ve dosyaları kullandı. Canlı ortamda yazma/silme yapılmadı.

## Öncelikli bulgular

1. **Personel mesajı yanlış akışa gidiyor.** `ChatArea` personel mesajını `POST /chat` ile gönderiyor. Backend `generate_response` bunu `role=user` olarak kaydediyor ve AI hasta akışını çalıştırıyor. Yerel denemede doğrulandı. Mevcut personel yanıtı/konuşmayı üstlenme işlevi `/test-sessions/{id}/banko-reply` altında, frontend buna bağlı değil. Ürün için personel yanıtı endpointi belirlenmeli; hasta demo mesajı ve personel yanıtı ayrılmalı.
   Kaynaklar: [ChatArea](/Users/betimdogan/Dental/src/pages/Conversations/ChatArea.jsx:88), [chat_service](</Users/betimdogan/Dental Backend/clinical-ai/app/services/chat_service.py:230>).

2. **Oturum durum alanı uyuşmuyor.** `/sessions` ve `/sessions/{id}` `current_state` döndürüyor; Dashboard, OpenRecords, DoctorWaiting kodlarında `state` okunuyor. Kapalı/randevuya dönüşmüş kayıtlar açık sayılabilir; sekme filtreleri bozulur. DoctorWaiting ek bayraklarla kısmen çalışabilir. `/sessions/risky` ayrı serializer kullanır ve `state` döndürür; ortak alan normalizasyonu gerekli.
   Kaynaklar: [backend serializer](</Users/betimdogan/Dental Backend/clinical-ai/app/routers/sessions.py:319>), [OpenRecords](/Users/betimdogan/Dental/src/pages/OpenRecords/OpenRecordsPage.jsx:40), [Dashboard](/Users/betimdogan/Dental/src/pages/Dashboard/DashboardPage.jsx:60).

3. **Kayıt formunun rol seçimi kayboluyor.** AuthPage `role` gönderiyor ama `registerUser` destructuring/body bu alanı düşürüyor. Backend varsayılanı `manager`; seçilen doktor/banko rolü yerine manager kaydı oluşur.
   Kaynaklar: [AuthPage](/Users/betimdogan/Dental/src/pages/Auth/AuthPage.jsx:80), [API slice](/Users/betimdogan/Dental/src/store/api/apiSlice.js:374), [RegisterRequest](</Users/betimdogan/Dental Backend/clinical-ai/app/routers/auth.py:67>).

4. **Tek belge silme endpointi yok.** Frontend `DELETE /settings/knowledge/{documentId}` çağırıyor: 404. Backend yalnızca `DELETE /settings/knowledge` ile kliniğin bütün aktif belgelerini pasifleştiriyor. Tek belge butonu toplu silme endpointine doğrudan yönlendirilmemeli; ID bazlı backend işlem eklenmeli.
   Kaynaklar: [API slice](/Users/betimdogan/Dental/src/store/api/apiSlice.js:517), [settings router](</Users/betimdogan/Dental Backend/clinical-ai/app/routers/settings.py:87>).

5. **Vercel proxy dosya ve yanıt türlerini korumuyor.** Buffer/multipart body `JSON.stringify` ile JSON'a dönüşüyor; işlenmemiş stream için de aktarım yok. Sentetik Buffer denemesinde byte'lar korunmadı. Yanıt `response.text()` ile okunuyor; binary resimler bozulabilir, CSV'nin Content-Type/Content-Disposition başlıkları iletilmiyor. Vite geliştirme proxy'si ile üretim proxy'sinin davranışı aynı değil.
   Kaynak: [Vercel API handler](/Users/betimdogan/Dental/api/[...path].js:33).

6. **API anahtarının karakter/encoding uyumsuzluğu var.** Yerel frontend yapılandırmasındaki anahtar Node Fetch Headers tarafından kabul edilmeyen Unicode karakter içeriyor (değer rapora yazılmadı). Vite anahtarı `encodeURIComponent` ile değiştiriyor, backend gelen değeri doğrudan karşılaştırıyor. Vercel ham anahtar gönderiyor. Yerel anahtar aynı şekilde Vercel'e girilirse istek hazırlama hatası oluşur; Vite'ta da backend anahtarıyla birebir aynı encoding gerekir. Üretim environment değerleri okunmadı.
   Kaynaklar: [Vite config](/Users/betimdogan/Dental/vite.config.js:18), [API middleware](</Users/betimdogan/Dental Backend/clinical-ai/app/main.py:55>).

7. **Randevu, doktor ve asistan API'leri mock.** getAppointments/getDoctors/getAssistants boş dizi döndürüyor. addAppointment yalnızca RTK cache'e ekliyor; kalıcı backend kaydı yok. Doktor seçimi modalında isimler sabit. Takip tarihi Kaydet butonu yalnızca modalı kapatıyor.
   Kaynaklar: [API slice](/Users/betimdogan/Dental/src/store/api/apiSlice.js:324), [modallar](/Users/betimdogan/Dental/src/pages/Conversations/ConversationsModals.jsx:118).

8. **Hasta adı ve hasta detay sözleşmesi eksik.** `/patients` isim döndürmüyor; `/patients/{phone}` yalnızca telefon ve mesaj geçmişi döndürüyor. Frontend ad/yaş/e-posta/son ziyaret gibi profil alanları bekliyor; yaş 30 gibi sabit değerler kullanılıyor. Ayrıca PUT ile isim düzenleme, mevcut adı olan hastada eski adı koruyor (`get_or_create_patient`). Frontend geçici Redux ismi bu sorunu gizliyor. PatientList `patientType` okurken adapter `type` yazdığı için tip filtresi de bozuk.
   Kaynaklar: [patient routes](</Users/betimdogan/Dental Backend/clinical-ai/app/routers/conversations.py:18>), [DB isim güncelleme](</Users/betimdogan/Dental Backend/clinical-ai/app/db.py:734>), [PatientList](/Users/betimdogan/Dental/src/pages/PatientList/PatientListPage.jsx:17).

9. **Not ve ek verileri tam eşleşmiyor.** `/conversations/{id}` yanıtında phone, patient_name, notes, analysis.doctor_note, mesaj zamanları ve attachments yok. Frontend notları buradan bekliyor; mesaj saatlerini şimdiki zaman olarak üretiyor. Gerçek `/sessions/{id}/notes` frontend'e bağlı değil. Ayrı internal-notes endpointi çalışıyor ama yazar `author.name` iken UI `author_name` okuyor. Ekler sekmesi sabit boş; yüklenen görseller konuşma detayında dönmüyor. Demo üst çubuk ekleri sadece yerel event olarak gösteriliyor, upload çağrısı yapılmıyor.
   Kaynaklar: [conversation detail](</Users/betimdogan/Dental Backend/clinical-ai/app/routers/conversations.py:154>), [PatientDetailPanel](/Users/betimdogan/Dental/src/pages/Conversations/PatientDetailPanel.jsx:211), [MainLayout](/Users/betimdogan/Dental/src/layouts/MainLayout.jsx:75).

10. **Rapor alanları uyuşmuyor.** Banko metriği backend'de `name`, `owned_conversations`, `conversions`; ReportsPage `user_name`, `total_handled`, `converted_count`, `conversion_rate` bekliyor. Bu yüzden isim/istatistikler eksik veya 0 görünür. Dashboard'ın günlük/haftalık randevuları, yeni hastalar ve tamamlanan tedaviler adapter'da sabit 0.
    Kaynaklar: [metrics DB query](</Users/betimdogan/Dental Backend/clinical-ai/app/db.py:921>), [Reports](/Users/betimdogan/Dental/src/pages/Reports/ReportsPage.jsx:96), [dashboard adapter](/Users/betimdogan/Dental/src/store/api/apiSlice.js:285).

11. **Yetkilendirme tutarlı değil.** Birçok endpoint JWT doğrulamak yerine `X-User-Id` ve proxy API key'e güveniyor. Yerel testte JWT olmadan manager ID header'ı ile GET /users 200 döndü. Vercel proxy bu kullanıcı header'ını istemciden aynen geçiriyor. `/auth/me` var ama frontend oturum doğrulamasında çağırmıyor. Role göre ekran/aksiyon sınırlaması yok; örneğin doktor GET /users çağrısında 403 alıyor. Kimlik doğrulama backend'de tek mekanizmada toplanmalı.
    Kaynaklar: [auth dependencies](</Users/betimdogan/Dental Backend/clinical-ai/app/auth.py:9>), [proxy](/Users/betimdogan/Dental/api/[...path].js:23), [ProtectedRoute](/Users/betimdogan/Dental/src/App.jsx:15).

12. **Personel oluşturmak giriş yapabilen hesap oluşturmuyor.** Settings → POST /users name/email/role alıyor; şifre veya davet akışı yok. Yerel testte buradan oluşturulan personel login isteği 401 döndü. Kullanıcının login yapabilmesi için şifre belirleme/davet iş akışı gerekli.

13. **Cache yenileme ve hata gösterimi eksik.** assignDoctor/notes/convert/close/lost çoğunlukla yalnızca Conversations tag'lerini invalidate ediyor; Sessions/RiskySessions/Dashboard/Metrics güncel kalmayabilir. Modallarda unwrap/hata kontrolü olmadan kapanma ve önceden geçici veri yazma var. Konuşma queryFn'leri API hatalarını boş veri olarak döndürüyor; bağlantı hatası boş kayıt ekranı gibi görünür. Yeni harici mesajları almak için polling/push yok. Logout RTK Query cache'ini sıfırlamıyor.

## Frontend işlemleri: tek tek yerel HTTP sonuçları

Bu tablo **route/payload seviyesinde** sonucu gösterir. Yukarıdaki iş akışı, response mapping, yetki ve proxy sorunları başarılı HTTP sonuçları için de geçerlidir. Auth testlerinde gerçek dışı geçici kullanıcılar; işlemlerde uygun manager header'ları kullanıldı.

| Frontend işlem | Method / Backend path | HTTP |
|---|---|---|
| registerUser | `POST /auth/register` | 200 |
| loginUser | `POST /auth/login` | 200 |
| createUser | `POST /users` | 200 |
| getUsers | `GET /users` | 200 |
| updateUser | `PATCH /users/{user_id}` | 200 |
| sendMessage | `POST /chat` | 200 |
| assignDoctor | `POST /sessions/{session_id}/assign-doctor` | 200 |
| addDoctorNote | `POST /sessions/{session_id}/notes` | 200 |
| getConversations | `GET /conversations` | 200 |
| getConversationById | `GET /conversations/{session_id}` | 200 |
| getConversationSummary | `GET /conversations/{session_id}/summary` | 200 |
| updatePatientName | `PUT /patients/{phone}` | 200 |
| getPatients | `GET /patients` | 200 |
| getPatientById | `GET /patients/{phone}` | 200 |
| getDashboardStats | `GET /dashboard/stats` | 200 |
| getSessions | `GET /sessions` | 200 |
| getSessionById | `GET /sessions/{session_id}` | 200 |
| getRiskySessions | `GET /sessions/risky` | 200 |
| refreshRiskySessions | `POST /sessions/risky/refresh` | 200 |
| getSessionConfig | `GET /sessions/config` | 200 |
| getBankoConversionMetrics | `GET /sessions/metrics/banko-conversions` | 200 |
| mentionUser | `POST /sessions/{session_id}/mentions` | 201 |
| uploadSessionImage | `POST /sessions/{session_id}/images` | 201 |
| createInternalNote | `POST /conversations/{conversation_id}/internal-notes` | 201 |
| getInternalNotes | `GET /conversations/{conversation_id}/internal-notes` | 200 |
| updateInternalNote | `PATCH /conversations/{conversation_id}/internal-notes/{note_id}` | 200 |
| deleteInternalNote | `DELETE /conversations/{conversation_id}/internal-notes/{note_id}` | 204 |
| uploadKnowledgeDocument | `POST /settings/knowledge` | 200 |
| getKnowledgeDocuments | `GET /settings/knowledge` | 200 |
| deleteKnowledgeDocument | `DELETE /settings/knowledge/{documentId}` | 404 |
| getRoleLabels | `GET /clinics/current/settings/role-labels` | 200 |
| updateRoleLabels | `PATCH /clinics/current/settings/role-labels` | 200 |
| markConverted | `POST /sessions/{session_id}/convert` | 200 |
| closeSession | `POST /sessions/{session_id}/close` | 200 |
| markLost | `POST /sessions/{session_id}/lost` | 200 |
| CSV export | `GET /export/conversations.csv` | 200 |
| deleteUser | `DELETE /users/{user_id}` | 200 |

Yerel mock tanımlar: `getAppointments`, `addAppointment`, `getDoctors`, `getAssistants` — HTTP isteği yok.

`getSessionById`, `getSessionConfig`, `mentionUser`, `updateInternalNote`, `updateUser` API katmanında tanımlı ancak JSX ekranlarında kullanılmıyor; test edilmeleri kullanıcı arayüzünde bağlı oldukları anlamına gelmez.

## Backend işlemlerinin tamamı: frontend kapsamı

"Frontend çağrısı yok" eksik backend demek değildir; test paneli, sağlık kontrolü veya henüz bağlanmamış ürün işlevi olabilir. Bu gruptaki endpointler statik route/şema ve kaynak kodu olarak kontrol edildi; hepsi için ayrı başarılı uçtan uca senaryo çalıştırıldığı iddia edilmemektedir.

| Backend işlem | Frontend bağlantısı |
|---|---|
| `GET /patients` | getPatients |
| `GET /patients/{phone}` | getPatientById |
| `PUT /patients/{phone}` | updatePatientName |
| `GET /patients/{phone}/summary` | Frontend çağrısı yok |
| `GET /conversations` | getConversations |
| `GET /conversations/{session_id}` | getConversationById |
| `GET /conversations/{session_id}/summary` | getConversationSummary |
| `GET /dashboard/stats` | getDashboardStats |
| `GET /sessions/risky` | getRiskySessions |
| `POST /sessions/risky/refresh` | refreshRiskySessions |
| `GET /sessions` | getSessions |
| `POST /sessions/{session_id}/mentions` | mentionUser |
| `GET /sessions/metrics/banko-conversions` | getBankoConversionMetrics |
| `GET /sessions/config` | getSessionConfig |
| `GET /sessions/{session_id}` | getSessionById, getRiskySessions, getSessionConfig |
| `GET /sessions/{session_id}/state-history` | Frontend çağrısı yok |
| `POST /sessions/{session_id}/read` | Frontend çağrısı yok |
| `POST /sessions/{session_id}/assign-doctor` | assignDoctor |
| `POST /sessions/{session_id}/doctor-note` | Frontend çağrısı yok |
| `POST /sessions/{session_id}/notes` | addDoctorNote |
| `GET /sessions/{session_id}/notes` | Frontend çağrısı yok |
| `POST /sessions/{session_id}/convert` | markConverted |
| `POST /sessions/{session_id}/close` | closeSession |
| `POST /sessions/{session_id}/lost` | markLost |
| `POST /test-sessions` | Frontend çağrısı yok |
| `GET /test-sessions/{session_id}/messages` | Frontend çağrısı yok |
| `POST /test-sessions/{session_id}/customer-message` | Frontend çağrısı yok |
| `POST /test-sessions/{session_id}/banko-reply` | Frontend çağrısı yok |
| `POST /users` | createUser |
| `GET /users` | getUsers |
| `GET /users/{user_id}` | Frontend çağrısı yok |
| `PATCH /users/{user_id}` | updateUser |
| `DELETE /users/{user_id}` | deleteUser |
| `POST /conversations/{conversation_id}/internal-notes` | createInternalNote |
| `GET /conversations/{conversation_id}/internal-notes` | getInternalNotes |
| `PATCH /conversations/{conversation_id}/internal-notes/{note_id}` | updateInternalNote |
| `DELETE /conversations/{conversation_id}/internal-notes/{note_id}` | deleteInternalNote |
| `GET /clinics/current/settings/role-labels` | getRoleLabels |
| `PATCH /clinics/current/settings/role-labels` | updateRoleLabels |
| `POST /auth/register` | registerUser |
| `POST /auth/login` | loginUser |
| `GET /auth/me` | Frontend çağrısı yok |
| `GET /settings/prompt` | Frontend çağrısı yok |
| `PUT /settings/prompt` | Frontend çağrısı yok |
| `POST /settings/prompt` | Frontend çağrısı yok |
| `GET /settings/knowledge` | getKnowledgeDocuments |
| `POST /settings/knowledge` | uploadKnowledgeDocument |
| `DELETE /settings/knowledge` | Frontend çağrısı yok |
| `POST /sessions/{session_id}/images` | uploadSessionImage |
| `GET /sessions/{session_id}/images/{attachment_id}` | Frontend çağrısı yok |
| `GET /health` | Frontend çağrısı yok |
| `GET /` | Frontend çağrısı yok |
| `GET /export/conversations.csv` | CSV export |
| `POST /chat` | sendMessage |

## Düzeltme sırası

1. Kimlik doğrulama, rol gönderimi ve API key aktarımı.
2. Personel yanıtı/hasta mesajı ayrımı ve `current_state` normalizasyonu.
3. Vercel multipart/binary/CSV aktarımı; ID bazlı belge silme.
4. Hasta/not/ek/metrik response sözleşmeleri, cache invalidation ve hata ekranları.
5. Kalıcı randevu ve takip tarihi akışları; personel giriş/davet akışı.

Veritabanı notu: İncelenen clinical-ai çalışma kopyası `sqlite3` kullanıyor. PostgreSQL geçişi bu repoda mevcut değil; önceki CV metnindeki PostgreSQL ifadesi mevcut kaynak kodunun doğrulaması sayılmamalı.
