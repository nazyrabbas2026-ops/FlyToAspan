# FlyToAspan — Güvenlik, Rezervasyon, Yönetim Paneli ve Yayın Hazırlığı Teslim Raporu

**Tarih:** 28 Kasım 2026  
**Proje:** `C:\Users\ASUS\Desktop\FlyToAspan`  
**Başvuru Denetim Raporu:** `CANLIYA_CIKIS_ONCESI_DENETIM_RAPORU.md`  
**Geri Dönüş Yedeği (Git Dalı):** `backup/pre-hardening-20261128` (`HEAD` `439b19c` — değişiklik öncesi temiz anlık görüntü)  
**Genel Yayın Kararı:** **KOŞULLU HAZIR** *(Yerel uygulama, güvenlik, finans, eşzamanlılık, 4 dil ve yönetim paneli düzeltmeleri tamamlanıp testlerle doğrulandı; canlı satışa açılmadan önce gerçek tedarikçi/POS test erişimi, alan adı + HTTPS + staging sunucu kurulumu, hukuki KVKK/TÜRSAB/ETBİS incelemesi ve fiziksel mobil + Firefox/Safari doğrulaması tamamlanmalıdır.)*

---

## 1. Yönetici Özeti ve Korunan Marka Kimliği

Bu turda 28 Kasım 2026 tarihli ön yayın denetiminde doğrulanan tüm kritik güvenlik, yolcu verisi (PII), yetkilendirme (RBAC), sunucu fiyat doğrulaması, eşzamanlılık/çakışma, B2B cari iadesi, müşteri arayüzü, yönetim paneli, analitik/site sağlığı ve 4 dilli (TR / EN / RU / KK) tutarlılık sorunları giderildi ve test kanıtlarıyla doğrulandı.

**Korunan Mevcut Tasarım ve Akışlar:**
- Mevcut marka logoları (`/images/logo-dark.png`, `/images/logo-light.png`) ve lacivert–altın–turkuaz görsel kimliği korundu.
- Ana sayfadaki animasyonlu uçuş haritası (`src/components/HeroFlightMap.tsx`) ve etkileşim dışı erişilebilirlik davranışı korundu.
- Yönetim panelindeki **Online Check-In Kontrol → resmi havayolu biniş kartı / PDF yükleme ve tam boyutlu iletim** akışı değiştirilmeden korundu.
- Hiçbir testte gerçek yolcu verisi veya canlı dış servis/ödeme/e-posta/SMS çağrısı yapılmadı; tüm testler geçici SQLite ve sahte test hesaplarıyla izole ortamda yürütüldü.

---

## 2. Denetim Bulguları — Durum Tablosu (Öncesi → Sonrası)

| # | Alan | 28 Kasım 2026 Bulgusu | Yeni Durum | Yapılan Değişiklik & Kanıt |
|---|---|---|---|---|
| **B-01** | Güvenlik / PII | Misafir PNR sorgusu ve iptal cevabında hassas yolcu/maliyet alan riski; başka bayinin `/api/bookings/lookup` ile B2C müşteri pasaportu ve acente kâr marjını görmesi (`canAccessPanel` açığı) | **Düzeltildi** | `server/api.mjs`: Açık `publicBookingSummary` beyaz listesi ve kayıt bazlı `canViewFullBooking` kuralı getirildi. `tests/api-audit.mjs` #1 ve #2 **Geçti**. |
| **B-02** | Gizlilik / KVKK | SQLite `bookings.details`, `saved_passengers` ve `crm_quotes` alanlarında TCKN/pasaport düz metin saklanıyordu (KVKK metni AES-256 beyan ediyordu) | **Düzeltildi** | `server/crypto.mjs` + `server/store.mjs`: **AES-256-GCM** (`enc:v1:...`) şifreleme, kod/DB dışı anahtar yönetimi (`FLYTOASPAN_PII_KEY` / `0600` izole anahtar dosyası), eski düz metin kayıtlar için otomatik `migratePlaintextPii()` ve şifreli SQLite yedek/geri yükleme (`server/backup.mjs`). `LegalPages.tsx` beyanı gerçek uygulamayla uyumlu hale getirildi ve hukuki inceleme notu eklendi. `api-audit.mjs` #7 ve #15 **Geçti**. |
| **B-03** | Yetkilendirme (RBAC) | Finans çalışanı ile Geliştirici+Analist (Nazyr) rollerinin ayrılmaması; kısıtlı çalışanın `/yonetim#finance` doğrudan hash ile finans arayüzünü açabilmesi | **Düzeltildi** | `bookings.view_all`, `finance.view`, `finance.manage`, `analytics.view`, `refunds.process` izinleri eklendi. **Süper Admin**, **Finans Çalışanı** ve **Geliştirici + Analist (Nazyr)** rolleri hem sunucuda hem arayüzde ayrıldı; yetkisiz hash yönlendirmesi `dashboard`a düşürülür. `api-audit.mjs` #10, #12 ve E2E `07` **Geçti**. |
| **B-04** | Hesap Güvenliği | Yönetici 2FA (TOTP), parola değiştirme sonrası diğer oturumları kapatma, uzaktan oturum sonlandırma ve hassas veri temizlemeli audit log eksikliği | **Düzeltildi** | RFC 6238 TOTP 2FA (`/api/auth/2fa/setup|enable|disable`), `/api/auth/change-password` (tüm eski oturumları siler), `/api/admin/users/:id/revoke-sessions`, `scrubSensitiveFields` audit filtresi ve panel içi **Hesap Güvenliği** arayüzü eklendi. `api-audit.mjs` #14 **Geçti**. |
| **B-05** | Sunucu Fiyat Doğrulaması | İstemcinin gönderdiği `price: 1` TL kabul ediliyor, aktif havayolu fiyat kuralları müşteri fiyatını etkilemiyor ve fiyat değişimi çakışma kontrolü bulunmuyordu | **Düzeltildi** | `server/pricing.mjs` ile 5 kademeli sunucu fiyat motoru kuruldu: **1) Havayolu Özel Kuralı → 2) Operatör XML Kuralı → 3) Genel Komisyon → 4) B2B Bayi İndirimi → 5) Kupon**. `price: 1` TL `400` ile reddedilir; eski teklif tutarı `409 PRICE_CHANGED` + güncel tutar onayı döndürür. `api-audit.mjs` #11 ve #13 **Geçti**. |
| **B-06** | Yönetici Eşzamanlı Çakışma | Gerçek Yönetim Arayüzü `expectedStatus` / `revision` göndermediği için iki yönetici aynı kaydı sessizce ezebiliyordu | **Düzeltildi** | `src/App.tsx` `expectedStatus` + `expectedRevision`, `AdminPanelPage.tsx` fiyat kaydında `revision` gönderir; `409` çakışmasında uyarı + **Listeyi Yenile** butonu çıkar. `api-audit.mjs` #5, #6 ve E2E `09` (gerçek tarayıcı `admin2HttpStatus: 409`, `silentOverwriteInRealUi: false`) **Geçti**. |
| **B-07** | Tekrar Gönderim (Idempotency) | Otel, Transfer ve Tur rezervasyonlarında `idempotencyKey` gönderilmiyordu | **Düzeltildi** | Uçak, Otel, Transfer ve Tur akışlarının tamamı işlem başına kalıcı `idempotencyKey` gönderir; sunucu yeniden başlasa bile SQLite `idempotency_keys` tek kayıt garantiler. E2E `09` ve Stress #2 **Geçti**. |
| **B-08** | B2B Cari İade | B2B rezervasyon `İptal Edildi` / `İade Edildi` olduğunda `used_credit` iade edilmiyordu | **Düzeltildi** | `server/api.mjs` + `org_ledger.ref_key` benzersiz indeksiyle iptal/iade anında cari limit tam 1 kez (atomik ve mükerrersiz) geri yüklenir. `api-audit.mjs` #4 **Geçti**. |
| **B-09** | Geçmiş Tarih & Yaşam Döngüsü | Sunucu geçmiş tarihli rezervasyonu kabul ediyordu; Tur tarih seçicisinde `min` yoktu; ödeme/biletleme/iade durumları ayrı değildi | **Düzeltildi** | Sunucu geçmiş tarihi `400` ile reddeder (`api-audit.mjs` #3 **Geçti**). `TourResultsPage` `min={todayIso}` eklendi. `paymentStatus`, `ticketingStatus`, `refundStatus` alanları ayrıştırıldı. |
| **B-10** | Dürüst Deneme İfadeleri | Deneme e-postası `"E-Bilet Onayı"`, PDF `"Toplam Ödenen Tutar"` + sahte `235-...` belge no kullanıyor, Tur onayında deneme uyarısı yoktu | **Düzeltildi** | `server/mailer.mjs`, `src/utils/eticketPdf.ts`, `TourResultsPage.tsx`, `MemberPanel.tsx` ve `mockData.ts` güncellendi: `DENEME-{pnr}`, sarı deneme uyarısı, `"Örnek Tutar (Tahsilat Yapılmadı)"`, `"Yerel Demo ..."` etiketleri eklendi. `api-audit.mjs` #8 ve E2E `06` **Geçti**. |
| **B-11** | Müşteri Sitesi Hataları | 320px/390px arama kartı sağ taşması, Transfer sekmesi eksikliği, Çoklu Uçuş 2. etap kaybı, Otel/Transfer paylaşılamayan URL, 404 yerine 200 ana sayfa, ön-işaretli KVKK kutusu, modal `Escape`/odak dönüşü eksikliği, 2.500 mil tutarsızlığı, Üye Paneli sahte kurumsal verileri | **Düzeltildi** | Tümü giderildi: 320px `cardRightOverflowPx = 0`, 4 sekme (Transfer geri geldi), Çoklu Uçuş `leg2*` URL + 2. etap seçimi, `/otel-ara` & `/transfer-ara`, gerçek HTTP `404` + 404 ekranı, işaretsiz KVKK kutusu, modal `Escape`+odak dönüşü, yeni üyeye `2.500` mil, `GET /api/organization/me` gerçek B2B verisi. E2E `02`, `06`, `08` **Geçti**. |
| **B-12** | Yönetim Paneli UX & Finans | `Transfer` filtresi, manuel `Tur` seçeneği, sayfalama, Finans tarih aralığı, 4 ürün toplamı/CSV mutabakatı, `pricing` yenilemede slider senkronu ve dürüst sağlayıcı bağlantı testi eksikliği | **Düzeltildi** | Hızlı PNR arama, Transfer filtresi, manuel Tur, 20'li sayfalama, kayıt geçmişi + dahili notlar, Finans tarih aralığı + 4 ürün + Deneme/Tahmini etiketleri + CSV mutabakatı, `markup` senkronu, dürüst HTTP 2xx / 401-403 / 404 sağlayıcı testi ve **Analiz & Site Sağlığı** bölümü eklendi. E2E `07` **Geçti**. |
| **B-13** | 4 Dil (TR / EN / RU / KK) | Müşteri kurumsal kayıt ve Yönetim Paneli RU/EN/KK ekranlarında 60+ çevrilmemiş Türkçe metin ve EN sayı biçimi (`₺1.589`) | **Düzeltildi** | `AuthModals.tsx`, `SubPages.tsx`, `AdminAnalyticsSection.tsx`, `mockData.ts` (`formatPrice` locale uyumlu: EN `₺1,589`) ve `adminI18n.ts` güncellendi. `test-results/i18n-audit-report.json`: Müşteri RU/EN/KK **0 sızıntı**, Yönetim RU/EN/KK **0 sızıntı**, RU mobil taşma **0 px**. E2E `08` **Geçti**. |
| **B-14** | Analiz, Çerez Rızası & İzleme | İsteğe bağlı analitik çerez kontrolü, birinci taraf dönüşüm hunisi ve PostHog/Cloudflare/Sentry (PII'sız) mimarisi yoktu | **Kısmen Düzeltildi** *(Yerel altyapı hazır; harici anahtarlar sahip onayı bekliyor)* | `src/utils/analytics.ts` (yalnızca analitik çerez onayıyla olay gönderir), `Footer.tsx` isteğe bağlı analitik kutusu, `GET /api/admin/analytics` ve `AdminAnalyticsSection.tsx` (1. parti DB üye/giriş, canlı vs demo ayrımı, dönüşüm hunisi, şüpheli trafik sinyalleri, PostHog/Cloudflare/Sentry durum kartları) eklendi. Canlı PostHog/Cloudflare/Sentry kurulumu site sahibinin onayı ve API anahtarlarıyla etkinleştirilir. |
| **B-15** | Canlı Tedarikçi, POS, Hosting & Hukuk | Canlı GDS/XML, 3D Secure POS, şirket alan adı/HTTPS/staging sunucu ve KVKK/TÜRSAB/ETBİS hukuk onayı | **Açık** *(Dış bağımlılık / sahip onayı)* | `PRODUCTION_GUIDE.md` içine alan adı, HTTPS/HSTS, staging, ayrı anahtar yönetimi, şifreli yedekleme/geri yükleme (`server/backup.mjs`) ve Nazyr/Süper Admin kurulum yönergeleri eklendi; canlı erişim ve hukuki onay site sahibi aşamasında tamamlanacak. |

---

## 3. Güvenlik, Rol Mimarisi ve Veri Koruma Özeti

### 3.1 Tanımlanan Roller ve Sınırları
| Rol / Şablon | Sunucu İzinleri | Yapabildikleri | Kapalı Olanlar |
|---|---|---|---|
| **Süper Admin (Site Sahibi)** | `role = 'admin'` | Tüm operasyon, iade, silme, rol/yetki, sağlayıcı API, 2FA, oturum kapatma | — |
| **Geliştirici + Analist (Nazyr)** | `bookings.view_all`, `analytics.view`, `finance.view` (`FLYTOASPAN_DEV_ANALYST_*` veya şablon) | Tüm rezervasyonlar (salt okunur), Finans & CRM (salt okunur), Analiz & Site Sağlığı, üye/bayi listesi, audit/hata logları | İade, rezervasyon silme, rol/yetki verme, finans yazma/silme, sağlayıcı API anahtarları (`403`) |
| **Finans Çalışanı** | `bookings.view_all`, `finance.view`, `finance.manage`, `refunds.process` | Finans defteri, cari tahsilat, iade onayı, 4 ürün raporları & CSV | Rol/yetki değiştirme, silme, sağlayıcı API |
| **Operasyon Uzmanı** | `*.sell`, `bookings.view_org`, `bookings.cancel_request`, `bookings.manage` | Şirket rezervasyonları, durum güncelleme, Online Check-In kuyruğu, dahili not | Finans, Analiz, ekip/rol, API |
| **Bayi Yöneticisi** | `*.sell`, `bookings.view_org`, `bookings.manage`, `inventory.manage`, `team.manage` | Kendi bayisinin ekibi ve rezervasyonları (yetki yükseltme engelli) | Başka bayi/B2C kayıtları, Süper Admin işlemleri |
| **Normal Üye / Misafir** | `[]` | Yalnızca kendi kayıtları veya PNR+soyad ile kısıtlı özet | Tüm `/api/admin/*` (`401`/`403`), diğer kullanıcı kayıtları |

### 3.2 PII Şifreleme & Yedekleme
- `server/crypto.mjs`: `AES-256-GCM` (`enc:v1:<iv>:<tag>:<cipher>`) ile `bookings.details.passengersDetail[].tcOrPassport`, `saved_passengers.tc_or_passport`, `crm_quotes.metadata.tcOrPassport` alanlarını şifreler.
- Anahtar kaynağı: Üretimde `FLYTOASPAN_PII_KEY` (ayrı gizli ortam değişkeni), yedeklerde ayrı `FLYTOASPAN_BACKUP_KEY`; yerel geliştirme ortamında DB klasöründen izole `0600` anahtar dosyası.
- Yedek/geri yükleme komutları:
  - Yedek alma: `node server/backup.mjs create <hedef.ftaenc>` (`VACUUM INTO` + AES-256-GCM + SHA-256)
  - Geri yükleme & bütünlük doğrulama: `node server/backup.mjs restore <yedek.ftaenc> <hedef.sqlite>` (`PRAGMA integrity_check = ok`)

---

## 4. Değiştirilen ve Yeni Eklenen Dosyalar

**Yeni Eklenenler:**
- `server/crypto.mjs` — AES-256-GCM PII şifreleme, maskeleme, audit log temizleme, RFC 6238 TOTP 2FA, şifreli yedek zarfı.
- `server/pricing.mjs` — Sunucu taraflı 5 kademeli fiyat ve kural öncelik motoru.
- `server/backup.mjs` — Şifreli SQLite sıcak yedekleme ve bütünlük doğrulamalı geri yükleme aracı.
- `src/utils/analytics.ts` — Çerez rızasına bağlı birinci taraf huni/olay izleme modülü.
- `src/components/AdminAnalyticsSection.tsx` — Analiz & Site Sağlığı, şüpheli trafik, PostHog/Cloudflare/Sentry durum kartları ve Parola/2FA güvenliği.
- `tests/api-audit.mjs` — 15 alt kontrollü derin güvenlik, fiyat, 2FA, Nazyr RBAC ve şifreli yedekleme/geri yükleme testi.
- `tests/e2e/06-audit-customer-flows.spec.ts`, `07-audit-admin-panel-rbac.spec.ts`, `08-audit-i18n-visual-a11y.spec.ts`, `09-audit-concurrency-ui.spec.ts` — Uçtan uca denetim E2E paketleri.

**Güncellenenler:**
- **Sunucu:** `server/api.mjs`, `server/store.mjs`, `server/index.mjs`, `server/mailer.mjs`
- **İstemci & Arayüz:** `src/types.ts`, `src/data/routes.ts`, `src/data/api.ts`, `src/data/mockData.ts`, `src/utils/eticketPdf.ts`, `src/styles/theme.css`, `src/App.tsx`, `src/components/HeroSearch.tsx`, `src/components/FlightResultsPage.tsx`, `src/components/HotelTransferResults.tsx`, `src/components/TourResultsPage.tsx`, `src/components/AuthModals.tsx`, `src/components/Footer.tsx`, `src/components/MemberPanel.tsx`, `src/components/LegalPages.tsx`, `src/components/SubPages.tsx`, `src/components/AdminFinanceCrmSection.tsx`, `src/components/AdminPanelPage.tsx`, `src/i18n/adminI18n.ts`
- **Testler & Dokümantasyon:** `tests/e2e/02-navigation-forms-a11y-cookies.spec.ts`, `tests/e2e/03-search-booking-edge-cases.spec.ts`, `tests/e2e/04-concurrency-multiuser.spec.ts`, `PRODUCTION_GUIDE.md`

---

## 5. Test Komutları, Sonuçlar ve Stres Ölçümleri

### 5.1 Çalıştırılan Doğrulama Paketleri

| Paket | Komut | Sonuç | Notlar |
|---|---|---|---|
| **Üretim Derlemesi** | `npm.cmd run build` | **Geçti** (2,65 sn) | `tsc` 0 hata, Vite `dist/` temiz üretildi |
| **Temel API & Güvenlik** | `npm.cmd run test:api` | **11 / 11 Geçti** (9,36 sn) | CSRF, HttpOnly, 15-izin RBAC matrisi, cari limit |
| **Derin Güvenlik/Fiyat/2FA/Yedek** | `node --test tests/api-audit.mjs` | **16 / 16 (15/15 alt kontrol) Geçti** (6,28 sn) | Guest PII, cross-tenant, geçmiş tarih, B2B cari iade, optimistic lock, AES-256, demo mail, 2.500 mil, Finans RBAC, 1 TL fiyat engeli, Nazyr RBAC, aktif havayolu kuralı + `409 PRICE_CHANGED`, TOTP 2FA + oturum iptali, şifreli yedek/geri yükleme |
| **Playwright E2E (`01`–`06`, `09`)** | `node node_modules/@playwright/test/cli.js test --reporter=list` | **50 / 50 Geçti** (Chrome + Edge) | Tüm müşteri, 320–1440px, harita, çerez, çoklu uçuş, 404, çakışma (`409`), idempotency, yeniden başlatma kalıcılığı geçti |
| **Playwright E2E (`07` Admin/RBAC)** | `node node_modules/@playwright/test/cli.js test tests/e2e/07-audit-admin-panel-rbac.spec.ts` | **6 / 6 Geçti** (Chrome + Edge) | Transfer filtresi, manuel Tur, Finans tarih/4 ürün, pricing reload senkronu, `#finance` hash koruması |
| **Playwright E2E (`08` 4 Dil/Görsel)** | `node node_modules/@playwright/test/cli.js test tests/e2e/08-audit-i18n-visual-a11y.spec.ts` | **4 / 4 Geçti** (Chrome + Edge) | 320px/390px 0 taşma, Escape+odak, %200 zoom, TR/EN/RU/KK 0 UI çeviri sızıntısı |
| **Yük & Eşzamanlılık Stres** | `npm.cmd run test:stress` | **4 / 4 Geçti** (11,70 sn) | 20→1.000 kullanıcı, restart idempotency, 10 eşzamanlı yönetici |

### 5.2 Stres Testi Ayrıntıları (`test-results/stress-report.json`)

| Dalga (Eşzamanlı Kullanıcı) | Başarılı (`201`) | `429` / `5xx` / Kilit | Benzersiz PNR / Eksik DB | p50 | p95 | Max |
|---:|---:|---:|---:|---:|---:|---:|
| 20 | 20 / 20 | 0 / 0 / 0 | 20 / 0 | 73 ms | 108 ms | 112 ms |
| 100 | 100 / 100 | 0 / 0 / 0 | 100 / 0 | 230 ms | 407 ms | 425 ms |
| 250 | 250 / 250 | 0 / 0 / 0 | 250 / 0 | 536 ms | 969 ms | 1.018 ms |
| 500 | 500 / 500 | 0 / 0 / 0 | 500 / 0 | 995 ms | 2.085 ms | 2.226 ms |
| **1.000** | **1.000 / 1.000** | **0 / 0 / 0** | **1.000 / 0** | **2.953 ms** | **5.244 ms** | **5.482 ms** |

- **Yeniden Başlatma Sonrası Tekilleştirme:** Aynı `idempotencyKey` ile gecikmeli ve restart sonrası tekrarlarda tek PNR (`FTSBDC34`) ve DB'de tek satır (`duplicateCreatedOnRestart: false`).
- **10 Eşzamanlı Yönetici:** Farklı kayıtlarda `10/10` (`200`), aynı kayıtta `1 × 200` + `9 × 409` (`silentOverwriteObserved: false`), eşzamanlı fiyat & kupon kaydında `1 × 200` + `9 × 409`.
- *Not: Bu ölçümler yerel SQLite + yerel deneme akışı için geçerlidir; canlı GDS/XML tedarikçi ve banka POS gecikmeleri yerine geçmez.*

### 5.3 Doğrulanamayan Kapsam (Açıkça Ayrılmıştır)
- **Tarayıcı Motorları:** Tüm E2E testleri Windows üzerinde **Chrome** ve **Microsoft Edge** ile doğrulandı; **Firefox**, **Safari/WebKit** ve **fiziksel iOS/Android cihazlar** bu ortamda çalıştırılmadı.
- **Canlı Dış Servisler:** Amadeus/Buranus/SAMO-Tour/Hotelbeds canlı uçuş-otel-tur sorguları, iyzico/PayTR 3D Secure tahsilat/iade, Resend canlı e-posta teslimi ve PostHog/Cloudflare/Sentry canlı anahtarları (test erişimi ve site sahibi onayı gerektirir).

---

## 6. Görsel Doğrulama Kanıtları (Hassas Veri İçermez)

Son derleme sonrası Chrome ile üretilip görsel olarak kontrol edilen ekran görüntüleri (`test-results/screenshots/`):
- `home-320-header-tabs.png` — 320px mobilde çakışmasız üst bar, 2×2 4 sekme (Transfer dahil) ve taşmasız arama kartı.
- `home-mobile-390-ru.png` — 390px Rusça mobil ana sayfa, 0 px yatay taşma ve küçültülmüş destek butonları.
- `checkout-desktop-1440.png` — Gidiş-dönüş özet, işaretsiz KVKK onay kutusu, dürüst deneme metni ve isteğe bağlı analitik çerez seçimi.
- `admin-finance-1440.png` — Tarih aralığı filtresi, `Deneme Verisi` / `Tahmini Maliyet` rozetleri ve 4 ürünlü ciro dağılımı.
- `admin-bookings-ru-1440.png` — Rusça Yönetim Paneli Rezervasyonlar ekranı (Transfer filtresi, sayfalama, 0 Türkçe sızıntı).
- `admin-analytics-1440.png` — İngilizce **Analytics & Site Health** ekranı (1. parti DB üyeleri, canlı/demo ayrımı, teknik sağlık, şüpheli trafik).

---

## 7. Canlıya Çıkış Öncesi Kalan Açık Maddeler ve Adımlar

1. **Canlı Tedarikçi & Sanal POS Testi (Site Sahibi Erişimi Gerekli):** Anlaşmalı GDS/XML ve 3D Secure POS sandbox kimlikleri girildikten sonra İstanbul–Antalya gidiş-dönüş canlı fiyat, ödeme, biletleme ve banka POS iadesi staging ortamında uçtan uca doğrulanmalıdır.
2. **Alan Adı, HTTPS, Staging ve Otomatik Şifreli Yedekleme:** `PRODUCTION_GUIDE.md` Bölüm 0 uyarınca kalıcı disk, `FLYTOASPAN_PII_KEY` + ayrı `FLYTOASPAN_BACKUP_KEY` secret store tanımları, günlük `node server/backup.mjs create` cron işi ve haftalık geri yükleme testi kurulmalıdır.
3. **Yönetici 2FA & Kişiye Özel Hesaplar:** Süper Admin hesabı `npm run admin:create`, Nazyr hesabı `FLYTOASPAN_DEV_ANALYST_*` (veya panel şablonu) ile açılmalı; canlıda tüm yönetici hesaplarında TOTP 2FA etkinleştirilmelidir.
4. **Hukuki İnceleme:** KVKK Aydınlatma Metni, veri saklama süreleri, Mesafeli Satış Sözleşmesi, İYS, ETBİS ve TÜRSAB A Grubu beyanları canlı satış öncesi hukuk danışmanı tarafından onaylanmalıdır.
5. **Çapraz Cihaz / Tarayıcı Son Kontrolü:** Staging yayını sonrası gerçek iPhone (Safari), Android (Chrome) ve masaüstü Firefox üzerinde arama → rezervasyon → PNR sorgu → yönetim akışında kısa duman testi yapılmalıdır.
6. **İsteğe Bağlı Harici Analitik (Sahip Onayıyla):** Onay verildiğinde `POSTHOG_API_KEY`, `CLOUDFLARE_ZONE_ID` ve `SENTRY_DSN` tanımlanıp PII maskelemesi doğrulanmalıdır.
