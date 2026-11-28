# FlyToAspan — Canlıya Çıkış Öncesi Uçtan Uca Test ve Ürün Denetimi Raporu

**Denetim Tarihi:** 28 Kasım 2026  
**İncelenen Sürüm:** `main` dalı, commit `439b19c` (çalışma alanı temiz; ürün kaynak dosyalarına dokunulmadı)  
**Test Ortamı:** Windows 11, Node `v26.13.0`, npm `11.20.0`, Playwright `1.65.1`, geçici izole SQLite veritabanları, yerel sunucu (`127.0.0.1:4199` / `4211` / rastgele port), sahte test hesapları (dış servislere gerçek e-posta, SMS, WhatsApp veya canlı tedarikçi çağrısı yapılmamıştır)  
**Tarayıcı ve Cihaz Kapsamı:** Google Chrome ve Microsoft Edge (masaüstü + Playwright viewport/cihaz emülasyonu: `320px`, `390px`, `768px`, `1024px`, `1440px`). Firefox ve WebKit yerel ortamda kurulu olmadığı için ve fiziksel mobil/tablet cihaz bulunmadığı için ilgili kapsam **Doğrulanamadı** olarak işaretlenmiştir.

---

## 1. Yayın Kararı ve Belirleyici 3 Bulgu

### Yayın Kararı: **ÇIKILAMAZ (NO-GO)**

FlyToAspan’ın çekirdek demo rezervasyon akışları, yerel SQLite yazma/eşzamanlılık performansı, 320 px üst menü (header) yerleşimi, gidiş-dönüş uçuş detayları ve yönetim paneli yenileme/dil kalıcılığı önceki denetime kıyasla belirgin biçimde iyileşmiştir. Buna rağmen **canlı müşteri trafiğine ve gerçek satışa çıkış şu an mümkün değildir**; çünkü güvenlik/veri gizliliği (P0), finansal bütünlük (P0/P1), gerçek arayüz eşzamanlılık kilidi (P1) ve yasal/deneme ifade uyumu (P1) alanlarında kritik bloklayıcılar sürmektedir. Ayrıca canlı ödeme POS, GDS/XML tedarikçi bağlantıları ve e-posta/SMS bildirimleri henüz gerçek sağlayıcılarla doğrulanmamıştır.

### Kararı Belirleyen En Kritik 3 Bulgu

1. **[P0 — Güvenlik & Gizlilik] Çok Kiracılı (Cross-Tenant) Yolcu PII ve Kâr Marjı Sızıntısı (`POST /api/bookings/lookup` & `lookup-cancel`):**  
   Misafir (oturumsuz) PNR sorgusu artık hassas alanları başarıyla maskeliyor; **ancak** [api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs#L722-L725) içindeki yetki kontrolü `canAccessPanel(user)` koşulunu içerdiği için, yalnızca kendi satış yetkisine (`flights.sell`) sahip bir alt acente çalışanı, rakip acenteye veya B2C müşteriye ait bir PNR + soyadını sorgulayarak **tüm yolcu pasaport/TCKN numaralarını, e-posta/telefon bilgilerini ve FlyToAspan’ın net alış/kâr marjını (`netCostTRY`, `profitTRY`, `providerSource`)** çekebilmektedir.
2. **[P0 — Finansal Güvenlik & KVKK Uyumu] Sunucu Tarafında Fiyat Doğrulaması Yok (`1 TL` Bilet Kabulü) + KVKK Şifreleme Uyumsuzluğu + Ön Seçili Onay Kutusu:**  
   - `POST /api/bookings` istemciden gelen `price` değerini doğrulamadan kabul etmektedir (`price: 1` TL gönderildiğinde HTTP `201` ile kayıt oluşur).  
   - [LegalPages.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/LegalPages.tsx#L94) kimlik ve pasaport numaralarının **AES-256 ile şifrelendiğini** beyan ederken, SQLite `bookings.details` ve `saved_passengers.tc_or_passport` sütunları veriyi **düz metin (plaintext)** olarak saklamaktadır.  
   - Uçuş ödeme adımında KVKK ve Kullanım Koşulları onay kutusu `defaultChecked` ile **ön seçili** gelmektedir ([FlightResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/FlightResultsPage.tsx#L1903)).
3. **[P1 — Eşzamanlılık, Cari Bütünlüğü & Yanıltıcı E-Bilet İfadeleri] Gerçek Arayüzde Sessiz Üzerine Yazma + B2B İadede Cari Limit İade Edilmemesi + Demo/Gerçek Bilet Çelişkisi:**  
   - Sunucu `expectedStatus` ve `revision` iyimser kilidini desteklese de gerçek yönetim arayüzü ([App.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/App.tsx#L312)) durum değiştirirken `expectedStatus` göndermemektedir; iki yönetici aynı kaydı güncellediğinde ikincisi `409 Conflict` yerine `200 OK` alıp ilk yöneticinin kararını sessizce ezmektedir.  
   - B2B cari limitiyle kesilen bir rezervasyon `İptal Edildi` veya `İade Edildi` yapıldığında `organizations.used_credit` düşülmemektedir (`4.000 TL → 4.000 TL`).  
   - Onay e-postası konusu (`FlyToAspan E-Bilet Onayı`), PDF (`Toplam Ödenen Tutar`, sahte `235-...` e-bilet no, `E-Bilet & Voucher Önizleme`), Tur onay ekranı ve Üye Paneli (`PDF E-Bilet`) deneme kaydını gerçek/ödenmiş bilet gibi sunmaya devam etmektedir.

---

## 2. Kapsam, Önceki Bulguların Doğrulaması ve Test Sonuçları

### 2.1 Test Paketleri Özet Tablosu

| Paket / Komut | Kapsam | Toplam | Geçti | Kaldı | Doğrulanamadı | Notlar |
|---|---|---:|---:|---:|---:|---|
| Üretim Derlemesi (`npm.cmd run build`) | `tsc && vite build` | 1 | 1 | 0 | 0 | 1,75 sn. Uyarı: ana JS paketi `828,53 kB` (`284,98 kB` gzip). |
| Mevcut API Paketi (`npm.cmd run test:api`) | [test-api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/test-api.mjs) | 11 | 11 | 0 | 0 | Sağlık, auth, RBAC, CRUD, cari limit, denetim kaydı geçti. |
| Yeni API Denetim Paketi (`node --test tests/api-audit.mjs`) | [api-audit.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/api-audit.mjs) | 11 | 1 | 10 | 0 | 10 gerçek ürün açığı (P0/P1) doğrulandı ([api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json)). |
| Mevcut E2E Paketi (`01`–`05`, Chrome) | [tests/e2e/01–05](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e) | 17 | 17 | 0 | 0 | Chrome üzerinde 17/17 geçti. |
| Mevcut E2E Paketi (`01`–`05`, Edge) | [tests/e2e/01–05](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e) | 17 | 17 | 0 | 0 | Microsoft Edge üzerinde 17/17 geçti. |
| Yeni Denetim E2E Paketi (`06`–`09`, Chrome) | [06](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/06-audit-customer-flows.spec.ts), [07](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/07-audit-admin-panel-rbac.spec.ts), [08](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/08-audit-i18n-visual-a11y.spec.ts), [09](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/09-audit-concurrency-ui.spec.ts) | 13 | 3 | 10 | 0 | 10 başarısızlık tamamı gerçek ürün hatası/eksik doğrulamasıdır. |
| Yeni Denetim E2E Paketi (`06`–`09`, Edge) | `06`–`09` | 13 | 3 | 10 | 0 | Chrome ile %100 simetrik sonuç (`3 Geçti, 10 Kaldı`). |
| Yerel Stres & Eşzamanlılık (`npm.cmd run test:stress`) | [stress-concurrency.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/stress/stress-concurrency.mjs) | 4 | 4 | 0 | 0 | 20→1.000 eşzamanlı kullanıcı %100 `201`, 0 SQLite kilidi ([stress-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/stress-report.json)). |
| Tarayıcı & Cihaz (Firefox, WebKit, Fiziksel Mobil/Tablet) | Çapraz motor & gerçek donanım | 3 | 0 | 0 | 3 | Firefox/WebKit ve fiziksel cihaz ortamda yok. |
| Canlı Dış Entegrasyonlar (GDS/XML, 3D Secure POS, Canlı SMTP/SMS) | Gerçek tedarikçi & tahsilat | 5 | 0 | 0 | 5 | Canlı kimlik bilgileri/erişim izole testte yok. |

> **Önemli Metodoloji Notu:** Yerel stres testindeki 1.000 eşzamanlı kullanıcı başarısı (`127.0.0.1:4211`, tek Node.js süreci, lokal SQLite WAL, dış XML/POS çağrısı yok) **yalnızca yerel API ve SQLite yazma dayanıklılığını kanıtlar**; canlı tedarikçi API gecikmeleri, ağ katmanı, 3D Secure bankacılık akışı ve çoklu sunucu ortamındaki canlı satış hazırlığı yerine geçmez.

### 2.2 Önceki Codex İncelemesindeki Bulguların Güncel Durumu

| Önceki Denetim Konusu | Güncel Durum | Doğrulama Özeti |
|---|---|---|
| Misafir PNR sorgusunda fazla yolcu verisi dönmesi | **Kaldı (Kısmen Düzeltildi)** | Oturumsuz misafir için alanlar temizlendi (**Geçti**), ancak oturum açmış alt acente kullanıcıları `canAccessPanel` nedeniyle başka müşterilerin PII + kâr marjını görebiliyor (**P0 Kaldı**). |
| Deneme kaydının gerçek E-Bilet gibi sunulması | **Kaldı (Kısmen Düzeltildi)** | Uçuş ödeme ekranı ve PDF ana başlığına "Deneme" eklendi; fakat onay e-postası konusu (`E-Bilet Onayı`), PDF (`Toplam Ödenen Tutar`, `235-...` no), Tur onayı ve Üye Paneli (`PDF E-Bilet`) hâlâ yanıltıcı. |
| Boş sağlayıcı kaynağında sahte tedarikçi adı görünmesi | **Kaldı (Kısmen Düzeltildi)** | Manuel boş kayıt artık `Yerel Deneme / Manuel Kayıt` gösteriyor; ancak demo uçuş/otel/transfer akışları hâlâ `Air Astana / Amadeus GDS XML`, `BookingAgora Hotel XML`, `Buranus VIP Transfer XML` etiketini basıyor. |
| Yönetim panelinde Tur filtresi ve Finans ürün dağılımı | **Kaldı (Kısmen Düzeltildi)** | `Tur` filtresi ve Finans `Paket Tur` satırı eklendi; fakat Rezervasyonlarda `Transfer` filtresi, Manuel Kayıt formunda `Tur` seçeneği ve Finans sekmesinde tarih aralığı filtresi hâlâ eksik. |
| Gidiş-dönüş kaydında dönüş uçuş detaylarının eksikliği | **Geçti (Düzeltildi)** | `legs[]` dizisi hem gidiş hem dönüş uçuş no, saat, tarih ve bagaj bilgilerini checkout, PNR sorgusu, yönetim kartı ve PDF’te eksiksiz gösteriyor. |
| 320 px üst menü logo/dil çakışması ve arama sekmesi taşması | **Kaldı (Kısmen Düzeltildi)** | 320 px üst menü (logo + `TRY·TR` + menü butonu) çakışması **düzeltildi (Geçti)**; ancak **320 px ve 390 px’te arama kartının içindeki sekmeler, yön çubuğu ve form kutuları beyaz kartın sağ kenarından taşıyor** ve sabit telefon/WhatsApp düğmeleri formu örtüyor ([home-320-header-tabs.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-320-header-tabs.png), [home-mobile-390-ru.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-mobile-390-ru.png)). |
| Yönetim panelinde yenileme sonrası aktif bölümün kaybolması | **Geçti (Düzeltildi)** | URL hash (`#bookings`) ve `sessionStorage` ile aktif sekme; `localStorage` ile seçili dil yenilemede korunuyor (`05` Chrome & Edge geçti). |

### 2.3 Kapsam Matrisi — Sayfalar, Roller, Formlar ve Sunucu İşlemleri

| Kategori | Öğe / Yol / Yetki | Durum | Özet Gerekçe |
|---|---|---|---|
| **Müşteri Sayfaları** | Ana Sayfa (`/`) | **Kaldı** | Desktop/tablet sağlam; 320–390 px’te iç arama kartı sağdan taşıyor, sabit WhatsApp/Tel butonları formu örtüyor, Hero sekmelerinde Transfer sekmesi yok. |
| | Uçuş Arama & Ödeme (`/ucus-ara`) | **Kaldı** | Tek yön & gidiş-dönüş (IST↔AYT), filtre, sıralama, 500 hata kurtarma ve 2 bacak aktarımı **Geçti**; **Çoklu Uçuş (`multicity`) bozuk**, KVKK onay kutusu ön seçili (`defaultChecked`), demo PDF yanıltıcı. |
| | Otel & Transfer Sonuçları (`/`) | **Kaldı** | Deneme kaydı oluşturma **Geçti**; ancak paylaşılabilir URL yok (yenilemede ana sayfaya düşüyor), `idempotencyKey` yok, canlı tedarikçi etiketi basılıyor. |
| | Paket Turlar (`/turlar`) | **Kaldı** | Liste/arama çalışıyor; ancak tarih alanında `min=bugün` yok, onay kartında "Deneme/Demo" uyarısı yok, `idempotencyKey` her gönderimde yeniden üretiliyor. |
| | Bilet İşlemleri (`/bilet-islemleri`) | **Geçti** | Doğru/yanlış PNR+soyad, ardışık hatalı sorgu sonrası eski sonucun temizlenmesi, 2 bacak detayı, misafir alan hijyeni, iptal talebi ve WhatsApp ön hazırlık bağlantısı doğrulandı. |
| | Online Check-In (`/online-check-in`) | **Geçti** | Havayolu dış linkleri (`https://...`) ve doğrulama bilgileri doğru hedeflere sahip; dışarıya istek atmadan `href` doğrulandı. |
| | Kampanyalar (`/kampanyalar`) | **Geçti** | Yönetimde eklenen kupon anında yansıyor; kod kopyalama düğmesi çalışıyor. |
| | Yardım (`/yardim`) & Yasal Belgeler (`/kvkk`, `/gizlilik`, `/kullanim-kosullari`, `/cerez-politikasi`) | **Kaldı** | Sayfalar, `tel:`, `mailto:` ve `wa.me` hedefleri doğru; ancak KVKK sayfasındaki "AES-256 şifreleme" beyanı gerçek depolamayla çelişiyor. |
| | Bilinmeyen Adres (`/olmayan-sayfa`) | **Kaldı** | 404 sayfası yerine HTTP 200 ile sessizce Ana Sayfa açılıyor. |
| | Üyelik Modalı & Üye Paneli (`/hesabim`) | **Kaldı** | Kayıt/giriş/kayıtlı yolcu/fiyat alarmı/çıkış koruması **Geçti**; ancak modal `Escape` ile kapanmıyor, odağı geri döndürmüyor, `2.500 Mil` vaadi `0` mil açılıyor, kurumsal başvuru sekmesi RU/EN/KK dillerinde Türkçe kalıyor ve Kurumsal Üye sekmesinde sabit sahte veriler (`₺250.000`, `Emre Demir`) gösteriliyor. |
| **Yönetim Paneli** | 1. Genel Bakış (`#overview`) | **Geçti** | Sayaçlar gerçek kayıtlarla uyumlu; "İptal taleplerini aç" 1 tıkta doğru filtreyle kaydı açıyor. |
| | 2. Rezervasyonlar (`#bookings`) | **Kaldı** | Arama, tarih/durum filtresi, 2 bacak detayı, CSV indirme **Geçti**; `Transfer` filtresi yok, Manuel Kayıt formunda `Tur` yok, sayfalama yok (500 sınırı), arayüz durum güncellemesinde `expectedStatus` yok. |
| | 3. Online Check-In Kontrol (`#checkin`) | **Geçti** | Otomatik check-in bekleyen kayıt doğru sıraya düşüyor ve gelir metriği tutarlı. |
| | 4. Finans & CRM (`#finance` — 7 alt sekme) | **Kaldı** | 4 ürünlü Brüt/Maliyet/Kâr/Gider matematiği, 7 alt sekme ve CRM Teklif (`TKF-`) oluşturma **Geçti**; tarih aralığı filtresi yok, demo/tahmini `%90` maliyet etiketi yok, RU/EN/KK Türkçe sızıntıları var, ayrı Finans Çalışanı rolü yok. |
| | 5. Fiyatlandırma & XML (`#pricing`) | **Kaldı** | Genel marj kaydı, yenileme ve müşteri sitesine fiyat yansıması **Geçti**; ancak havayolu bazlı kurallar (`catalog:rules`) fiyat motorunda hiç okunmuyor, eşzamanlı kayıtta `revision` gönderilmediğinde sessiz ezilme oluşuyor. |
| | 6–8. Fırsat Uçuşlar, Envanter, Kampanya & Kuponlar (`#deals`, `#inventory`, `#coupons`) | **Geçti** | Kupon ekleme ve `/kampanyalar` sayfasına anlık yansıma Chrome & Edge’de doğrulandı. |
| | 9. Bayiler ve Üyeler (`#agents`) | **Kaldı** | Kurumsal onay, yetki atama ve cari limit kesimi çalışıyor; fakat B2B iptal/iadesinde `used_credit` geri iade edilmiyor, `İndirim %` düğmesi yabancı dillerde Türkçe kalıyor. |
| | 10. Sağlayıcı Bağlantıları (`#providers`) | **Kaldı** | Bağlantı testi (`HEAD` < 500) `401/403/404` dönen uç noktalarda bile "Bağlantı Başarılı" diyor; sabit çıkış IP’si (`88.239.142.115`) arayüze gömülü. |
| **Roller & Yetkiler** | Misafir / Bireysel Üye / Kısıtlı Operasyon Ekibi / Finans Çalışanı / Süper Yönetici | **Kaldı** | Normal üye `/yonetim`’e giremiyor ve kısıtlı ekip `#finance` hash’ini açamıyor (**Geçti**); ancak **Finans Çalışanı rolü/izni mevcut değil** ve alt acente `/api/bookings/lookup` üzerinden cross-tenant PII sızdırıyor (**P0 Kaldı**). |
| **Eşzamanlılık & Stres** | 20 → 100 → 250 → 500 → 1.000 Kullanıcı + Yeniden Başlatma | **Kaldı (API Geçti / UI Kaldı)** | API katmanı 1.000 eşzamanlı kullanıcıda %100 `201`, `p50=2068ms`, `p95=3597ms`, restart sonrası tekilleştirme **Geçti**; ancak gerçek UI’da 2 yönetici çakışması sessiz ezilme üretti ve Otel/Transfer/Tur tekrar gönderim koruması eksik. |
| **Dil & Erişilebilirlik** | TR → RU → EN → KK + Klavye + %200 Zoom | **Kaldı** | Harita dekoratif ve klavye odağı almıyor (**Geçti**), %200 zoom yatay taşma yok (**Geçti**); ancak RU/EN/KK yönetim panelinde 27–30 Türkçe sızıntı, kurumsal kayıt sekmesinde 6 Türkçe metin, EN’de `tr-TR` sayı biçimi (`₺1.889`) ve modal `Escape`/odak dönüşü eksik. |

### 2.4 Yerel Kapasite Ölçümü Ayrıntısı (`test-results/stress-report.json`)

Ortam: `127.0.0.1:4211`, Node `v26.13.0`, `win32`, geçici SQLite WAL. Her dalgada `achievedMaxConcurrency === targetUsers`:

| Hedef Eşzamanlı Kullanıcı | Ulaşılan Eşzamanlılık | Başarılı (`201`) | `429` | `5xx` / Zaman Aşımı / SQLite Kilidi | Toplam Süre | `p50` | `p95` | `max` | DB Eksik / Çift Kayıt |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 20 | 20 | 20 | 0 | 0 | 63 ms | 42 ms | 59 ms | 61 ms | 0 / 0 |
| 100 | 100 | 100 | 0 | 0 | 2.335 ms | 2.235 ms | 2.323 ms | 2.332 ms | 0 / 0 |
| 250 | 250 | 250 | 0 | 0 | 626 ms | 295 ms | 575 ms | 620 ms | 0 / 0 |
| 500 | 500 | 500 | 0 | 0 | 1.947 ms | 1.068 ms | 1.842 ms | 1.920 ms | 0 / 0 |
| 1.000 | 1.000 | 1.000 | 0 | 0 | 3.811 ms | 2.068 ms | 3.597 ms | 3.763 ms | 0 / 0 |

*(Not: Stres paketinde `QA_DISABLE_RATE_LIMIT=1` ile ham kapasite ölçülmüştür; canlı ortamda IP/oturum bazlı hız sınırlama aktiftir.)*

### 2.5 Testleri Yeniden Çalıştırma Komutları

Windows PowerShell ortamında (`C:\Users\ASUS\Desktop\FlyToAspan`):

```powershell
# 1. Derleme ve mevcut paketler
npm.cmd run build
npm.cmd run test:api
npm.cmd run test:stress

# 2. Yeni API güvenlik/finans/eşzamanlılık denetim paketi
node --test tests/api-audit.mjs

# 3. Mevcut E2E paketi (01-05, Chrome + Edge)
node node_modules/@playwright/test/cli.js test tests/e2e/01-visual-responsive-map.spec.ts tests/e2e/02-navigation-i18n-currency.spec.ts tests/e2e/03-search-booking-edge-cases.spec.ts tests/e2e/04-concurrency-race-conditions.spec.ts tests/e2e/05-auth-rbac-admin-persistence.spec.ts

# 4. Yeni denetim E2E paketi (06-09, Chrome + Edge)
node node_modules/@playwright/test/cli.js test tests/e2e/06-audit-customer-flows.spec.ts tests/e2e/07-audit-admin-panel-rbac.spec.ts tests/e2e/08-audit-i18n-visual-a11y.spec.ts tests/e2e/09-audit-concurrency-ui.spec.ts
```

---

## 3. Hata Listesi (Önem Sırasına Göre)

### P0 — Kritik (Canlıya Çıkış Bloklayıcıları)

#### HATA-01: Alt Acente / Ekip Hesabıyla Cross-Tenant Yolcu PII ve Kâr Marjı Sızıntısı
- **Önem:** P0 (Kritik — Güvenlik / KVKK)
- **Sayfa / İşlem:** `POST /api/bookings/lookup` ve `POST /api/bookings/lookup-cancel` ([api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs#L722-L725), [L755-L758](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs#L755-L758))
- **Rol / Dil / Cihaz:** Kısıtlı alt acente (`flights.sell`, `bookings.view_own`) / Tümü / API & Web
- **Tekrar Adımları:**
  1. B2C müşteri veya Acente B tarafından bir uçuş rezervasyonu oluştur (pasaport/TCKN, e-posta, telefon ve `netCostTRY`/`profitTRY` içerir).
  2. Acente A’nın kısıtlı çalışanı oturumuyla `POST /api/bookings/lookup` isteğine `{ pnr, surname }` gönder.
- **Beklenen:** Acente A, kendisine ait olmayan kayıtta yalnızca maskelenmiş misafir özetini görmeli veya `403` almalıdır.
- **Gerçekleşen:** `isAuthorized` koşulunda `canAccessPanel(user)` olduğu için Acente A tüm `passengersDetail` (pasaport/TCKN dahil), `contactEmail`, `contactPhone`, `netCostTRY` (`3800`), `profitTRY` (`400`) ve `providerSource` alanlarını tam olarak alıyor.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L31-L44) (`subAgentLookupPiiLeak: FAIL`).
- **Önerilen Düzeltme & Kabul Ölçütü:** `isAuthorized` tanımını yalnızca `isAdmin(user) || hasPermission(user, 'bookings.view_all') || isBookingOwner(user, booking)` şeklinde daralt; `netCostTRY`/`profitTRY` alanlarını yalnızca finans/süper yöneticiye döndür. **Kabul:** `tests/api-audit.mjs` içindeki `subAgentLookupPiiLeak` testi geçmeli.

#### HATA-02: Sunucu Tarafında Fiyat Doğrulaması Yok (İstemci `1 TL` Fiyat Gönderebiliyor)
- **Önem:** P0 (Kritik — Finansal Güvenlik)
- **Sayfa / İşlem:** `POST /api/bookings` ([api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs#L670-L715))
- **Rol / Dil / Cihaz:** Misafir veya Üye / Tümü / API
- **Tekrar Adımları:** `POST /api/bookings` uç noktasına `price: 1` değeriyle uçuş rezervasyon isteği gönder.
- **Beklenen:** Sunucu, seçili uçuş/paket/yolcu sayısına göre fiyatı sunucu tarafında (veya tedarikçi teklif ID’si ile) yeniden hesaplamalı; manipüle edilmiş tutarı reddetmelidir.
- **Gerçekleşen:** HTTP `201` ile `price: 1` TL tutarlı onaylı rezervasyon kaydı oluşturuldu.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L89-L94) (`clientPriceTrustCheck: FAIL`).
- **Önerilen Düzeltme & Kabul Ölçütü:** İstemciden gelen `price` değerini yoksay; `offerId` / tarife anahtarı + yolcu kompozisyonu + aktif marj + kupon kodundan sunucuda fiyat hesapla; canlı ödeme tutarıyla birebir eşle. **Kabul:** İstemci `price: 1` gönderdiğinde sunucu ya gerçek tutarı uygular ya da `400/422` döner.

#### HATA-03: KVKK Aydınlatma Metni ile Gerçek Veri Saklama Çelişkisi (Düz Metin Pasaport/TCKN)
- **Önem:** P0 (Kritik — KVKK / Hukuki Uyum)
- **Sayfa / İşlem:** `/kvkk` ([LegalPages.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/LegalPages.tsx#L94)), SQLite `bookings` ve `saved_passengers` tabloları
- **Rol / Dil / Cihaz:** Müşteri & Üye / Tümü / Sunucu & DB
- **Tekrar Adımları:** Pasaport/TCKN ile rezervasyon ve kayıtlı yolcu oluştur; SQLite dosyasını ham sorguyla incele.
- **Beklenen:** KVKK metninde beyan edildiği üzere kimlik ve pasaport numaraları veritabanında uygulama katmanı AES-256-GCM ile şifreli saklanmalı (veya metin gerçek mimariyi doğru yansıtmalıdır).
- **Gerçekleşen:** Her iki tabloda da pasaport/TCKN değerleri düz metin olarak saklanıyor.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L69-L73) (`bookingsPassportStoredPlaintext: true`, `savedPassengersTcStoredPlaintext: true`).
- **Önerilen Düzeltme & Kabul Ölçütü:** Ortam anahtarıyla (`PII_ENCRYPTION_KEY`) AES-256-GCM şifreleme uygula, log/export çıktılarında maskele (`****1234`). **Kabul:** Ham SQLite satırında pasaport/TCKN düz metin olarak geçmemeli.

#### HATA-04: Uçuş Ödeme Ekranında KVKK ve Kullanım Koşulları Onay Kutusu Ön Seçili (`defaultChecked`)
- **Önem:** P0 (Kritik — KVKK Açık Rıza / Tüketici Hukuku)
- **Sayfa / İşlem:** `/ucus-ara` ödeme adımı ([FlightResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/FlightResultsPage.tsx#L1903))
- **Rol / Dil / Cihaz:** Müşteri / TR, EN, RU, KK / Tüm cihazlar (Chrome & Edge)
- **Tekrar Adımları:** IST → AYT uçuşu seç, ödeme adımına geç, onay kutusunun ilk durumuna bak.
- **Beklenen:** Onay kutusu boş (`unchecked`) başlamalı, kullanıcı açıkça işaretlemeden gönderim yapılamamalıdır.
- **Gerçekleşen:** Sayfa açıldığında kutu işaretli (`☑`) geliyor.
- **Kanıt:** [checkout-desktop-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/checkout-desktop-1440.png), [customer-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/customer-audit-report.json#L3) (`consentCheckboxPreChecked: true`).
- **Önerilen Düzeltme & Kabul Ölçütü:** `defaultChecked` kaldırılıp kontrollü `acceptedTerms` state’i ile başlangıç değeri `false` yapılmalı; işaretlenmeden gönderimde odaklanan hata mesajı gösterilmelidir.

---

### P1 — Yüksek (Satış, Operasyon ve Finans Bütünlüğü)

#### HATA-05: Gerçek Yönetim Paneli Arayüzünde Eşzamanlı Durum Güncellemesi Sessizce Eziliyor
- **Önem:** P1 (Yüksek — Veri Bütünlüğü / Eşzamanlılık)
- **Sayfa / İşlem:** `/yonetim#bookings` ([App.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/App.tsx#L312), [AdminPanelPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/AdminPanelPage.tsx#L2474)) ve `PATCH /api/admin/pricing` (`revision` eksikliği)
- **Rol / Dil / Cihaz:** 2+ eşzamanlı Süper Yönetici / Operasyon Ekibi / Chrome & Edge
- **Tekrar Adımları:** İki ayrı tarayıcı oturumuyla aynı PNR kaydını aç. Yönetici 1 `Yapıldı` (`Tamamlandı`), hemen ardından eski ekranı gören Yönetici 2 `✕ İptal` (`İptal Edildi`) butonuna bassın.
- **Beklenen:** Yönetici 2’nin isteği `expectedStatus` uyuşmazlığıyla `409 Conflict` dönmeli ve arayüz kaydı yenilemesi için uyarmalıdır.
- **Gerçekleşen:** `App.tsx` `expectedStatus` parametresini iletmediği için her iki istek de `200 OK` döndü ve Yönetici 2, Yönetici 1’in `Tamamlandı` kararını sessizce `İptal Edildi` ile ezdi. Benzer biçimde `PATCH /api/admin/pricing` içinde `revision` gönderilmediğinde 5 eşzamanlı istekten 5’i de `200 OK` alıp birbirini ezdi.
- **Kanıt:** [concurrency-ui-audit.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/concurrency-ui-audit.json), [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L57-L68).
- **Önerilen Düzeltme & Kabul Ölçütü:** `onUpdateBookingStatus(id, status, currentStatus)` üzerinden `expectedStatus` gönderimini zorunlu kıl; `PATCH /api/admin/pricing` ve katalog güncellemelerinde `revision` alanını zorunlu (veya varsayılan DB satırında başlatılmış) hale getir; `409` yanıtında kullanıcı dostu çakışma uyarısı + otomatik yenileme sun. **Kabul:** `09-audit-concurrency-ui.spec.ts` test 1 ve `api-audit.mjs` test 5–6 geçmeli.

#### HATA-06: B2B Cari Limiti İptal/İade Sonrasında Geri Açılmıyor
- **Önem:** P1 (Yüksek — Finans / Bayi Cari)
- **Sayfa / İşlem:** `PATCH /api/admin/bookings/:id` ([api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs#L774-L820)), `/yonetim#agents`
- **Rol / Dil / Cihaz:** Süper Yönetici & B2B Bayi / Tümü / Sunucu
- **Tekrar Adımları:** 10.000 TL limitli kurumsal bayi ile 4.000 TL’lik rezervasyon oluştur (`used_credit = 4000`). Ardından kaydı `İade Edildi` veya `İptal Edildi` durumuna çek.
- **Beklenen:** `used_credit` otomatik olarak `0` TL’ye düşmeli ve `credit_ledger` tablosuna ters (alacak/iade) hareket işlenmelidir.
- **Gerçekleşen:** `used_credit` hâlâ `4000` TL’de kalıyor ve cari defterde iade kaydı oluşmuyor (`ledgerCount: 1`).
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L51-L56).
- **Önerilen Düzeltme & Kabul Ölçütü:** B2B bir kayıt ilk kez `İptal Edildi` veya `İade Edildi` durumuna geçtiğinde atomik SQLite transaction içinde `used_credit` düşülmeli ve idempotent bir `credit_ledger` iade satırı yazılmalıdır. **Kabul:** `b2bCariRefundOnCancel` testi geçmeli; iki kez iptal/iade durumunda çift iade oluşmamalıdır.

#### HATA-07: Deneme Kayıtlarının E-Posta, PDF, Tur Onayı ve Üye Panelinde Gerçek/Ödenmiş Bilet Gibi Sunulması
- **Önem:** P1 (Yüksek — Tüketici Yanıltma / Operasyon Riski)
- **Sayfa / İşlem:** [mailer.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/mailer.mjs#L109), [eticketPdf.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/utils/eticketPdf.ts), [TourResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/TourResultsPage.tsx), [MemberPanel.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/MemberPanel.tsx#L591), [AdminFinanceCrmSection.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/AdminFinanceCrmSection.tsx)
- **Rol / Dil / Cihaz:** Müşteri, Üye, Yönetici / Tüm diller / Chrome & Edge
- **Tekrar Adımları:** Uçuş ve Tur için deneme kaydı oluştur; PDF önizlemesini aç, e-posta şablonunu ve Finans KPI kartlarını incele.
- **Beklenen:** Deneme (`demo: true`) kayıtlarında tahsilat yapılmadığı, gerçek IATA e-bileti kesilmediği ve finansal rakamların deneme/tahmini olduğu her yüzeyde açıkça belirtilmelidir.
- **Gerçekleşen:**
  - `sendBookingConfirmationEmail` konu satırı `FlyToAspan E-Bilet Onayı · PNR: ...` ve gövdede deneme uyarısı yok.
  - PDF araç çubuğu `E-Bilet & Voucher Önizleme`, sahte `235-...` belge numarası ve `Toplam Ödenen Tutar (Vergi & Hizmet Bedeli Dahil)` ibaresi içeriyor; ayrıca EN/RU/KK seçiliyken gövde metni Türkçe kalıyor.
  - Tur onay kartı "Deneme/Demo" uyarısı olmadan `Tur Rezervasyonu Onaylandı` + `PDF Tur Voucher İndir` gösteriyor.
  - Üye Paneli butonunda `PDF E-Bilet` yazıyor.
  - Demo uçuş/otel/transfer kayıtları `providerSource` alanına hâlâ `Air Astana / Amadeus GDS XML`, `BookingAgora Hotel XML`, `Buranus VIP Transfer XML` basıyor; Finans sekmesi `%90` tahmini maliyeti "Demo / Tahmini" etiketi olmadan `TOPLAM XML ALIŞ MALİYETİ` olarak sunuyor ([admin-finance-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-finance-1440.png)).
- **Kanıt:** [customer-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/customer-audit-report.json), [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L74-L78), [admin-finance-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-finance-1440.png).
- **Önerilen Düzeltme & Kabul Ölçütü:** `booking.demo === true` iken sahte `235-...` üretme, `Ödenen Tutar` yerine `Örnek Tutar (Tahsilat Yapılmadı)` yaz, e-posta konusuna `[DENEME KAYDI]` ekle, demo tedarikçi kaynağını `Yerel Demo Veri` olarak işaretle ve Finans’ta demo/gerçek kayıt filtresi + tahmini maliyet etiketi göster.

#### HATA-08: Çoklu Uçuş (`Çoklu Uçuş` / `multicity`) Akışı Uçtan Uca Bozuk
- **Önem:** P1 (Yüksek — Temel Ürün İşlevi)
- **Sayfa / İşlem:** Ana Sayfa arama → `/ucus-ara` ([routes.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/data/routes.ts), [FlightResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/FlightResultsPage.tsx))
- **Rol / Dil / Cihaz:** Müşteri / TR, EN, RU, KK / Chrome & Edge
- **Tekrar Adımları:** Ana sayfada `Çoklu Uçuş` seç; 1. bacak IST→AYT, 2. bacak AYT→ALA girip `Uçuş Ara` tıkla.
- **Beklenen:** 2. bacak parametreleri URL’de korunmalı, kullanıcı 1. bacaktan sonra 2. bacağı seçebilmeli ve özet her iki bacağı göstermelidir.
- **Gerçekleşen:** URL’de 2. bacak tamamen düşüyor (`?from=IST&to=AYT&depart=...&type=multicity`), sonuç başlığında yanlışlıkla `Gidiş Dönüş` yazıyor ve 1. bacağı seçince 2. bacak hiç sorulmadan tek bacaklı ödemeye atlıyor.
- **Kanıt:** `06-audit-customer-flows.spec.ts` test 3 (Chrome & Edge).
- **Önerilen Düzeltme & Kabul Ölçütü:** `routes.ts` içinde `leg2From`, `leg2To`, `leg2Date` parametrelerini oku/yaz ve `FlightResultsPage`’de 2. bacak seçim adımını destekle — ya da canlıya çıkışta `Çoklu Uçuş` sekmesini tamamlanana kadar gizle.

#### HATA-09: Geçmiş Tarihli Rezervasyon Sunucu ve Tur Formunda Engellenmiyor
- **Önem:** P1 (Yüksek — Veri Doğrulama)
- **Sayfa / İşlem:** `POST /api/bookings` ve `/turlar` ([TourResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/TourResultsPage.tsx))
- **Rol / Dil / Cihaz:** Müşteri / Tümü / API & Web
- **Tekrar Adımları:** `POST /api/bookings` isteğine dünün tarihini (`2026-11-27`) gönder; `/turlar` sayfasında tarih girişinin `min` niteliğini kontrol et.
- **Beklenen:** Sunucu geçmiş tarihli rezervasyonu `400` ile reddetmeli; Tur tarih girişinde `min={todayIso}` bulunmalıdır.
- **Gerçekleşen:** Sunucu `2026-11-27` için HTTP `201` ile PNR üretti; Tur tarih input’unda `min` niteliği `null`.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L45-L50), `06-audit-customer-flows.spec.ts` test 5.
- **Önerilen Düzeltme & Kabul Ölçütü:** `POST /api/bookings` içinde `date < todayIso` ve varsa `returnDate < date` kontrolü ekleyip `400` dön; Tur formuna `min={todayIso}` ekle.

#### HATA-10: Otel, Transfer ve Tur Rezervasyonlarında Tekrar Gönderim (Idempotency) Koruması Eksik
- **Önem:** P1 (Yüksek — Çift Kayıt Riski)
- **Sayfa / İşlem:** [HotelTransferResults.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/HotelTransferResults.tsx), [TourResultsPage.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/TourResultsPage.tsx#L237)
- **Rol / Dil / Cihaz:** Müşteri / Tümü / Chrome & Edge
- **Tekrar Adımları:** Otel veya Transfer rezervasyon formunu gönder ve `POST /api/bookings` gövdesini incele.
- **Beklenen:** Uçuş akışındaki gibi niyet bazlı sabit `idempotencyKey` gönderilmeli; geciken cevap sonrası yeniden denemede tek PNR dönmelidir.
- **Gerçekleşen:** Otel ve Transfer hiç `idempotencyKey` göndermiyor; Tur formu ise `onSubmit` içinde her tıkta yeni `crypto.randomUUID()` üretiyor.
- **Kanıt:** `09-audit-concurrency-ui.spec.ts` test 2 (Chrome & Edge).
- **Önerilen Düzeltme & Kabul Ölçütü:** Tüm ürün ödeme formlarında form oturumu başına tek bir `idempotencyKey` (`useRef` ile saklanan, yalnızca yeni ürün seçilince sıfırlanan) kullan.

#### HATA-11: Finans Çalışanı Rolü / İzin Ayrımı Yok
- **Önem:** P1 (Yüksek — RBAC / Görevler Ayrılığı)
- **Sayfa / İşlem:** [store.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/store.mjs) `VALID_PERMISSIONS`, `GET /api/admin/finance`
- **Rol / Dil / Cihaz:** Finans Çalışanı / Tümü / API & Panel
- **Tekrar Adımları:** Bir ekip hesabına yalnızca finans yetkisi vermeyi dene.
- **Beklenen:** Süper yönetici yetkisi (bayi silme, API anahtarı değiştirme vb.) vermeden Finans & CRM defterini, CSV dışa aktarımını ve iade/raporları görebilen `finance.view` / `finance.manage` izni bulunmalıdır.
- **Gerçekleşen:** `VALID_PERMISSIONS` içinde finans izni yok; finans API’leri yalnızca tam `role === 'admin'` (Süper Yönetici) ile erişilebiliyor.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L84-L88).
- **Önerilen Düzeltme & Kabul Ölçütü:** `finance.view` ve `finance.manage` izinlerini ekle, `/yonetim#finance` ve `/api/admin/finance` uç noktalarını bu izinlerle koru.

#### HATA-12: Sağlayıcı Bağlantı Testi (`POST /api/admin/providers/test`) Yanlış Pozitif Veriyor + Sabit Çıkış IP’si
- **Önem:** P1 (Yüksek — Operasyon Yanıltması)
- **Sayfa / İşlem:** `/yonetim#providers`, [api.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/api.mjs) `providers/test`
- **Rol / Dil / Cihaz:** Süper Yönetici / Tümü / Sunucu & Panel
- **Tekrar Adımları:** Kimlik doğrulama isteyen veya 404 dönen bir sağlayıcı URL’si için bağlantı testi çalıştır; IP Whitelist kartını incele.
- **Beklenen:** Gerçek kimlik doğrulamalı sağlık kontrolü (`2xx` + geçerli XML/JSON cevabı) beklenmeli; sunucunun gerçek çıkış IP’si yapılandırmadan okunmalıdır.
- **Gerçekleşen:** Kimliksiz `HEAD` isteği `probe.status < 500` kontrolü yaptığı için `401 Unauthorized`, `403 Forbidden` ve `404 Not Found` cevapları bile `Bağlantı Başarılı` sayılıyor; ayrıca arayüzde sabit `88.239.142.115` IP adresi gömülü ([admin-mobile-390-ru.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-mobile-390-ru.png)).
- **Önerilen Düzeltme & Kabul Ölçütü:** `200–299` aralığını ve sağlayıcı kimlik doğrulamasını kontrol et; çıkış IP’sini `OUTBOUND_STATIC_IP` ortam değişkeninden al.

#### HATA-13: Havayolu Bazlı Fiyat Kuralları (`catalog:rules`) Müşteri Fiyatlarına Yansımıyor
- **Önem:** P1 (Yüksek — Fiyatlandırma Tutarsızlığı)
- **Sayfa / İşlem:** `/yonetim#pricing` (Havayolu / Tur Operatörü kural tabloları) vs [mockData.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/data/mockData.ts) `generateFlights`
- **Rol / Dil / Cihaz:** Süper Yönetici & Müşteri / Tümü
- **Tekrar Adımları:** Genel yurtiçi hizmet bedeli (`domesticAddTRY`) müşteri fiyatına anında yansırken (doğrulandı), alt tabloda bir havayolu için özel kural kaydet ve müşteri aramasını kontrol et.
- **Beklenen:** Kaydedilen havayolu/operatör marjı ilgili havayolunun müşteri fiyatını etkilemelidir.
- **Gerçekleşen:** Yalnızca üstteki 5 genel marj alanı (`markup`) fiyat hesaplamasına giriyor; `catalog:rules` ve `catalog:operators` yalnızca SQLite’a kaydedilip fiyat motorunda hiç okunmuyor.
- **Önerilen Düzeltme & Kabul Ölçütü:** Kural motorunu `generateFlights` (ve gelecekteki canlı GDS adaptörüne) bağla; canlı tedarikçiye bağlı kuralları açıkça etiketle.

---

### P2 — Orta (UX, Mobil Düzen, Dil Geçişi ve Erişilebilirlik)

#### HATA-14: 320 px ve 390 px Mobilde Ana Sayfa Arama Kartı İç Öğeleri Sağdan Taşıyor ve Sabit Düğmeler Formu Örtüyor
- **Önem:** P2 (Yüksek Görünürlüklü Görsel / Mobil UX)
- **Sayfa / İşlem:** Ana Sayfa (`/`) arama widget’ı ([HeroSearch.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/HeroSearch.tsx))
- **Rol / Dil / Cihaz:** Müşteri / TR & RU / `320×667` ve `390×844` (Chrome & Edge emülasyonu)
- **Tekrar Adımları:** Ana sayfayı 320 px veya 390 px genişlikte aç.
- **Beklenen:** Ürün sekmeleri, yön seçici ve tüm girdi kutuları beyaz kartın padding sınırları içinde kalmalı; sağ alttaki sabit telefon/WhatsApp butonları form alanlarının üstünü kapatmamalıdır.
- **Gerçekleşen:** `overflow-x: hidden` yüzünden belge yatay kaydırma üretmese de ürün sekmeleri (`Uçak / Otel / Paket Turlar`), yön çubuğu (`Tek Yön / Gidiş Dönüş / Çoklu Uçuş`) ve `NEREDEN`/`NEREYE` kutuları beyaz kart sınırından sağa doğru taşıp ekran kenarında kesiliyor; sağ alttaki sabit telefon/WhatsApp düğmeleri doğrudan `NEREYE` / `ПАССАЖИРЫ И КЛАСС` alanının üstüne biniyor.
- **Kanıt:** [home-320-header-tabs.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-320-header-tabs.png), [home-mobile-390-ru.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-mobile-390-ru.png).
- **Önerilen Düzeltme & Kabul Ölçütü:** `.u4-card`, `.u4-tabs`, `.u4-trip-bar` ve `.u4-field` için `min-width: 0; max-width: 100%; box-sizing: border-box` uygula; 480 px altında sabit FAB butonlarını küçültüp form etkileşiminde sağ alt boşluk/alt çubuk düzenine al. **Kabul:** 320 px ve 390 px ekran görüntülerinde hiçbir alt eleman `.u4-card` sağ kenarını (`cardRect.right`) aşmamalı.

#### HATA-15: Yönetim Paneli ve Müşteri Sitesinde RU / EN / KK Dil Geçişlerinde Türkçe Metin Sızıntıları ve Yerel Sayı Biçimi
- **Önem:** P2 (Orta — Çoklu Dil Kalitesi)
- **Sayfa / İşlem:** Yönetim Paneli (8 ekran), Kurumsal Kayıt Sekmesi, Üye Paneli, `formatPrice`
- **Rol / Dil / Cihaz:** Müşteri & Yönetici / **RU**, **EN**, **KK** / Masaüstü & Mobil
- **Tekrar Adımları:** Dili `TR → RU → EN → KK` olarak değiştir ve tüm müşteri + yönetim sekmelerini gez.
- **Beklenen:** Tüm arayüz metinleri, filtreler, durumlar, bilet bacak etiketleri ve sayı biçimleri seçili dile uygun olmalı.
- **Gerçekleşen:**
  - **Yönetim Paneli (RU’da 27–30 Türkçe öğe, EN ve KK’da benzer):**
    - `Rezervasyonlar`: `🔌 Yerel Tur Envanteri (Deneme)`, `TÜRKİYE · ANTALYA · 5 Gece · 6 Gün`, `8 kg kabin bagajı + 15 kg uçak altı bagaj`, `Gidiş`, `Dönüş`, `(Yetişkin)`, `(Çocuk (2–11 Yaş))`, `ANTALYA · Her Şey Dahil`, `FlyToAspan Yönetici` ([admin-bookings-ru-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-bookings-ru-1440.png)).
    - `Finans & CRM → 3. Ekip Liderlik`: `Onaylı Satış ·`, `İptal/İade (İptal Oranı: %`.
    - `Finans & CRM → 7. Güvenlik & Log`: ham hedef dizesi `FTM2TWT5:Onaylandı->İptal Talebi`.
    - `Bayiler ve Üyeler → 2–3. Sekmeler`: `Ekip`, `İndirim %`.
  - **Müşteri Sitesi (RU / EN / KK):** Kurumsal Kayıt modalında 6 metin Türkçe kalıyor (`1. Başvuru`, `2. Yönetici Onayı`, `3. Şifre & Panel`, `Kurumsal Şirket`, `Satış Temsilcisi`, `Talep Edilen Satış Modülleri`). Ayrıca [MemberPanel.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/MemberPanel.tsx) içindeki sekme/durum metinleri ve `₺` para birimi büyük ölçüde Türkçe sabit kodlanmış.
  - **Sayı Biçimi:** EN dilinde bile `formatPrice` sabit `tr-TR` yerel ayarını kullanıyor (`₺1.889` yerine `₺1,889` beklenir).
- **Kanıt:** [i18n-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/i18n-audit-report.json), [admin-bookings-ru-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-bookings-ru-1440.png).
- **Önerilen Düzeltme & Kabul Ölçütü:** DOM tabanlı sonradan metin değiştirme (`useAdminDomI18n`) yerine bileşen içi sözlük anahtarlarına geç; `legs[].direction`, bagaj/yolcu tipi ve log durumlarını enum kodlarıyla saklayıp seçili dilde çevir; `Intl.NumberFormat` yerelini `lang`’a bağla. **Kabul:** `08-audit-i18n-visual-a11y.spec.ts` RU/EN/KK sızıntı sayısı `0` olmalı.

#### HATA-16: Yönetim Paneli Eksik Filtreler, Sayfalama ve Finans Tarih Aralığı Eksikliği
- **Önem:** P2 (Orta — Operasyon & Raporlama Verimliliği)
- **Sayfa / İşlem:** `/yonetim#bookings` ve `/yonetim#finance`
- **Rol / Dil / Cihaz:** Süper Yönetici / Operasyon / Masaüstü
- **Tekrar Adımları:** Rezervasyonlar filtre çubuğunu, Manuel Kayıt ürün seçimini ve Finans & CRM 1. sekmesini kontrol et.
- **Beklenen:** 4 ürünün tamamı (`Uçak`, `Otel`, `Transfer`, `Tur`) hem filtrede hem manuel kayıtta yer almalı; 500 kaydı aşan listelerde sayfalama bulunmalı; Finans sekmesinde tarih aralığı filtresi olmalı.
- **Gerçekleşen:** Rezervasyonlarda `Transfer` filtresi yok (`Tümü / Uçak / Otel / Tur`), Manuel Kayıt formunda `Tur` yok, sayfalama yok (sabit `limit=500`), Finans’ta tarih aralığı filtresi yok.
- **Kanıt:** [admin-ux-metrics.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/admin-ux-metrics.json), [admin-bookings-ru-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-bookings-ru-1440.png), [admin-finance-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-finance-1440.png).
- **Önerilen Düzeltme & Kabul Ölçütü:** Eksik filtre/seçenekleri ekle, sunucu destekli `page`/`limit` sayfalama ve Finans tarih aralığı filtresi (CSV export dahil) uygula.

#### HATA-17: Bilinmeyen URL’lerde 404 Sayfası Yok; Otel/Transfer Sonuçları Paylaşılabilir URL’ye Sahip Değil
- **Önem:** P2 (Orta — Yönlendirme / SEO / UX)
- **Sayfa / İşlem:** [routes.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/data/routes.ts), `/bu-sayfa-yok`, Otel & Transfer sonuçları
- **Rol / Dil / Cihaz:** Müşteri / Tümü / Chrome & Edge
- **Tekrar Adımları:** `/bu-sayfa-kesinlikle-yok-404` adresini aç; Otel araması yapıp sayfayı yenile (`F5`).
- **Beklenen:** Bilinmeyen yolda anlaşılır "Sayfa bulunamadı (404)" ekranı ve ana sayfaya dönüş düğmesi çıkmalı; Otel/Transfer sonuçları `/otel-ara?...` ve `/transfer-ara?...` paylaşılabilir adresleriyle yenilemede korunmalıdır.
- **Gerçekleşen:** Bilinmeyen adres sessizce Ana Sayfa’yı render ediyor; Otel/Transfer sonuçları `/` adresinde kalıyor ve yenilemede ana sayfaya düşüyor.
- **Kanıt:** `06-audit-customer-flows.spec.ts` test 1 ve test 2 (Chrome & Edge).
- **Önerilen Düzeltme & Kabul Ölçütü:** `not-found` sayfa görünümü + `/otel-ara` ve `/transfer-ara` URL çözümlemesi ekle.

#### HATA-18: Modal Pencerelerde Klavye Erişilebilirliği (`Escape` ile Kapanmama ve Odak Dönüşü Eksikliği)
- **Önem:** P2 (Orta — Erişilebilirlik / WCAG 2.1 AA)
- **Sayfa / İşlem:** [AuthModals.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/AuthModals.tsx) ve Otel/Transfer rezervasyon modalları
- **Rol / Dil / Cihaz:** Klavye kullanıcısı / Tümü / Chrome & Edge
- **Tekrar Adımları:** `Giriş Yap` butonuna odaklanıp modalı aç, `Escape` tuşuna bas.
- **Beklenen:** Modal kapanmalı ve klavye odağı modalı açan `Giriş Yap` düğmesine geri dönmelidir.
- **Gerçekleşen:** `Escape` tuşuna basıldığında modal açık kalmaya devam ediyor.
- **Kanıt:** `08-audit-i18n-visual-a11y.spec.ts` test 1 (Chrome & Edge).
- **Önerilen Düzeltme & Kabul Ölçütü:** Tüm `[role="dialog"]` bileşenlerine `Escape` dinleyicisi, odak tuzağı (focus trap) ve kapanışta tetikleyici öğeye `.focus()` dönüşü ekle.

#### HATA-19: Hoş Geldin Mili Vaadi (`2.500 Mil`) ile Gerçek Bakiye (`0 Mil`) Çelişkisi + Kurumsal Üye Sekmesinde Sabit Sahte Veriler
- **Önem:** P2 (Orta — Müşteri Güveni / Veri Tutarlılığı)
- **Sayfa / İşlem:** [AuthModals.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/AuthModals.tsx), [store.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/server/store.mjs#L286), [MemberPanel.tsx](file:///C:/Users/ASUS/Desktop/FlyToAspan/src/components/MemberPanel.tsx#L236-L264)
- **Rol / Dil / Cihaz:** Yeni Bireysel & Kurumsal Üye / Tümü
- **Tekrar Adımları:** `Üye Ol · 2.500 Mil Kazan` butonuyla hesap aç ve `GET /api/auth/me` yanıtını kontrol et; Kurumsal Üye sekmesine bak.
- **Beklenen:** Vaat edilen 2.500 mil tanımlanmalı (veya vaat kaldırılmalı); Kurumsal Üye sekmesi yalnızca gerçek veritabanı verilerini göstermelidir.
- **Gerçekleşen:** Yeni hesap `miles: 0` ile açılıyor; Kurumsal Üye sekmesinde gerçek olmayan sabit ekip/limit verileri (`₺250.000`, `Emre Demir`, `Aida Nurlanova`) listeleniyor.
- **Kanıt:** [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json#L79-L83).

### P3 — Düşük (İyileştirme)
- **HATA-20:** Ana paket boyutu `828,53 kB` (`dist/assets/index-*.js`); `AdminPanelPage` ve `AdminFinanceCrmSection` tembel yükleme (`React.lazy`) ile ayrıştırılarak müşteri ilk yükleme süresi belirgin azaltılabilir.
- **HATA-21:** Çerez onay bandı, ödeme sayfasında alt paket kartlarının sol alt köşesini kapatmaktadır ([checkout-desktop-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/checkout-desktop-1440.png)); ödeme adımında alt bar yerine ince üst/alt şerit tercih edilmelidir.

---

## 4. Yönetim Paneli Kullanılabilirlik Analizi ve Önerisi

### 4.1 Görev Adım Ölçümleri ve Sürtünme Noktaları

| Temel Operasyon Görevi | Mevcut Adım (`Genel Bakış`tan) | Gözlemlenen Sürtünme / Sorun |
|---|---|---|
| **Bekleyen iptali aç** | **1 tık** (`İptal taleplerini aç`) | İyi tasarlanmış! Ancak birden fazla bekleyen iptalde hangisinin uçuşa en yakın olduğu (SLA aciliyeti) sıralanmıyor. |
| **Bir PNR bul** | **2 adım** (`Rezervasyonlar` → PNR yaz) | 500 kayıt sınırı ve sayfalama yokluğu nedeniyle eski PNR’lar sessizce dışarıda kalabilir; `Transfer` filtresi eksik; kayıt düzenlenip geri dönüldüğünde geniş kart listesinde çok fazla dikey kaydırma gerekiyor. |
| **Bir fiyat kuralını bul** | **1 tık** (`Fiyatlandırma & XML`) | `Fiyatlandırma & XML` ile `Sağlayıcı bağlantıları` isim olarak birbirine karışıyor; ayrıca alt tablodaki havayolu kuralları müşteri fiyatını etkilemediği için yöneticiyi yanıltıyor. |

**Tekrar Eden / Yanlış Yönlendiren Öğeler:**
- Üst barda `Deneme rezervasyonu ekle` düğmesi varken Rezervasyonlar ekranında da ikinci bir `Deneme kaydı ekle` düğmesi bulunuyor.
- `7. Güvenlik & Log` sekmesi `Finans & CRM` içine gömülü; güvenlik ve denetim logları finans değil **Sistem & Güvenlik** altında olmalı.
- `Bayiler ve üyeler` tek başlık altında B2C üyeleri, bekleyen acente başvurularını ve kurumsal cari limitlerini birleştiriyor.
- Rezervasyon kartları tüm yolcu/bagaj/fatura/buton alanlarını liste içinde açık gösterdiği için 10 kayıt bile uzun kaydırma gerektiriyor (tablo + sağ çekmece/detay görünümü çok daha hızlıdır).

### 4.2 Önerilen Menü Sırası (Operasyon Önceliğine Göre)

1. **Genel Bakış (Operasyon Kuyruğu)** — İlk ekran
2. **Rezervasyonlar** — Tüm ürünler (`Uçak`, `Otel`, `Transfer`, `Tur`) + Kayıtlı Görünümler (`İptal Bekleyenler`, `Bugün Uçanlar`, `Ödeme Bekleyenler`)
3. **Online Check-In Kuyruğu** — 24–48 saat içindeki uçuşlar
4. **CRM & Teklifler** — Takip görevleri, teklifler (`TKF-`), müşteri 360°
5. **Finans & Raporlar** — Günlük kasa, gelir/gider, iade defteri, tarih aralıklı CSV (`finance.*` izniyle ayrı rol)
6. **Ürün & Kampanya Yönetimi** — Fırsat uçuşlar, manuel envanter, kuponlar ve kampanyalar
7. **Fiyatlandırma & Marj Kuralları** — Genel marjlar + gerçekten çalışan havayolu/ürün kuralları
8. **Bayiler, Ekip & Üyeler** — B2B cari limitleri, personel rolleri/izinleri, B2C üyeler
9. **Entegrasyonlar & Sistem Logları** — Sağlayıcı API bağlantıları, gerçek sağlık kontrolü, güvenlik/denetim logları

### 4.3 İlk Ekranda (`Genel Bakış`) Ne Olmalı?
İlk ekran yöneticinin 5 saniyede **"şimdi ne yapmalıyım?"** sorusunu yanıtlamalıdır:
1. **Acil İşlem Kuyruğu (Üst Şerit):** `Bekleyen İptal/Değişiklik (SLA sırasıyla)`, `24 Saat İçindeki Check-In’ler`, `Onay Bekleyen Bayi Başvuruları`, `Başarısız/Bekleyen Ödeme veya Biletlemeler`.
2. **Bugünün Özeti (4 KPI Kartı — Gerçek vs Demo ayrımı açıkça etiketli):** Bugünkü Onaylı Satış, Net Kâr (tahmini ise belirtilmiş), İptal/İade Oranı, Aktif Tedarikçi Sağlık Durumu.
3. **Tek Kutulu Hızlı PNR / Yolcu Arama:** İlk ekrandan doğrudan PNR yazıp Enter ile rezervasyon detay çekmecesine inme.

### 4.4 İyileştirilmiş Rezervasyon Bulup İşlem Yapma Akışı
- **Liste Görünümü:** Kompakt tablo satırları (`PNR | Ürün | Rota & Tarih | Yolcu | Kanal/Bayi | Tutar | Durum | Son Güncelleme`), sunucu tarafı sayfalama, 4 ürün filtresi ve tek tık kayıtlı görünüm sekmeleri.
- **Detay Çekmecesi (Slide-Over) + Bağlam Koruma:** Bir PNR’a tıklandığında arama/filtre/sayfa bağlamı kaybolmadan sağdan detay çekmecesi açılır; burada bacaklar, yolcu belgeleri (yetkiye göre maskeli), iade/ceza önizlemesi, tek tık durum/iade akışı ve **Kayıt Zaman Çizelgesi (Timeline)** (kim, ne zaman, hangi eski→yeni durumu değiştirdi + iç ekip notu) bulunur.

---

## 5. Benzer Sitelerle Karşılaştırma ve En Yüksek Etkili 3 Ürün Önerisi

### 5.1 Sektör Karşılaştırması (ENUYGUN, Duffel, Shopify)

| İnceleme Alanı | Referans Standart | FlyToAspan Mevcut Durum | Kapanması Gereken Fark |
|---|---|---|---|
| **Müşteri Bilet & İptal İşlemleri** *(ENUYGUN)* | PNR + soyad ile bilet sorgusu; iptal öncesi **kesinti/ceza + net iade tutarı önizlemesi**, hizmet bedeli şeffaflığı ve iptal öncesi **SMS/e-posta OTP doğrulaması**. | PNR + soyad sorgusu ve misafir alan maskelemesi iyi; iptal talebi panel kuyruğuna düşüyor. Ancak ceza/net iade hesabı ve OTP doğrulaması yok; sadece serbest "İptal Talebi" açılıyor. | İptal öncesi kural/ceza özet kartı + tek kullanımlık doğrulama kodu (OTP) + tahmini iade tutarı eklenmeli. |
| **Rezervasyon Detayı & Belge Modeli** *(Duffel Orders API)* | `slices → segments` çoklu bacak modeli; `conditions.change_before_departure` / `refund_before_departure` kuralları; `documents` (`electronic_ticket` vs EMD ayrımı); `payment_status` (`awaiting_payment`, `paid_at`, `payment_required_by`). | `legs[]` ile gidiş-dönüş 2 bacak iyi taşınıyor; ancak `multicity` kırık, ödeme/biletleme/iade yaşam döngüsü tek `status` metninde birleşmiş (`Ödeme Alındı` ≠ `Biletlendi` ayrımı yok), demo kayda sahte `235-` e-bilet no basılıyor. | `paymentStatus`, `ticketingStatus` ve `refundStatus` alanlarını ayır; bilet kural/ceza nesnesini (`fareRules`) rezervasyon detayına ekle. |
| **Yönetim Filtreleri & İşlem Geçmişi** *(Shopify Admin Orders)* | Birleşik arama + çoklu filtre + **Kayıtlı Görünümler (Saved Views)**; her siparişin altında sistem olayları + dahili ekip notlarını birleştiren **Order Timeline**; mağaza genelinde aktör/alan farkı gösteren **Activity Log**. | Hızlı tarih ve durum filtreleri kullanışlı, genel `audit_logs` tablosu var. Ancak `Transfer` filtresi, sayfalama, kayıtlı görünüm ve **rezervasyon bazlı zaman çizelgesi + iç ekip notu** yok; `audit_logs` Finans içine gizlenmiş. | Kayıt bazlı Timeline (eski→yeni durum + ekip notu), sayfalama ve Kayıtlı Görünüm sekmeleri ekle. |

### 5.2 En Yüksek Etkili 3 Ürün Özelliği Önerisi

1. **Ayrıştırılmış Ödeme / Biletleme / İade Yaşam Döngüsü + İptal Ceza Önizleme & OTP (Müşteri + Yönetim)**
   - **Fayda:** Müşterinin "param çekildi mi, biletim kesildi mi, iptal edersem kaç TL geri alırım?" belirsizliğini ve destek yükünü dramatik biçimde azaltır; gerçek tahsilat ile deneme/rezervasyon durumunun karışmasını önler.
   - **Tahmini Emek:** Orta (2–3 hafta — veri modeli genişletme, müşteri bilet ekranı, panel aksiyonları).
   - **Tedarikçi Bağımlılığı:** Kısmi — yaşam döngüsü durumu, OTP ve manuel kural şablonları bağımsız geliştirilebilir; otomatik ceza tutarı ve anlık iade canlı GDS + 3D Secure POS API’sine bağlıdır.
2. **Rezervasyon Zaman Çizelgesi (Timeline), İyimser Kilitli Çekmece ve Kayıtlı Operasyon Görünümleri (Yönetim)**
   - **Fayda:** Eşzamanlı operasyon ekiplerinde sessiz üzerine yazmayı sıfırlar, PNR geçmişini ve iç ekip notlarını tek ekranda toplar, "bekleyen iptal / bugün uçanlar" işlemlerini hızlandırır.
   - **Tahmini Emek:** Düşük–Orta (1–2 hafta — tamamen mevcut Node + SQLite + React yığını içinde).
   - **Tedarikçi Bağımlılığı:** Yok (hemen uygulanabilir).
3. **Sunucu Taraflı Fiyat Doğrulama + Gerçekten Çalışan Havayolu/Bayi Kural Motoru ve Otomatik B2B Cari Mutabakatı (Satış + Finans)**
   - **Fayda:** P0 fiyat manipülasyon açığını kapatır, yönetimdeki havayolu/bayi marj kurallarını gerçekten işlevsel kılar, iptal/iadede bayi cari limitini hatasız geri açar ve ayrı `Finans Çalışanı` rolüyle denetlenebilir finans akışı sağlar.
   - **Tahmini Emek:** Orta (2 hafta — backend fiyat servisi, transaction’lı cari iade, RBAC finans izinleri).
   - **Tedarikçi Bağımlılığı:** Düşük (yerel fiyat motorunda hemen kurulur; canlı tedarikçi adaptörü eklendiğinde aynı arayüzden beslenir).

---

## 6. Açık İşler (Canlı Tedarikçi & Dış Ortama Bağlı Doğrulanamayan Maddeler)

Aşağıdaki maddeler bu denetimde **Doğrulanamadı** durumundadır ve canlıya geçişten önce gerçek test/sandbox kimlik bilgileriyle ayrıca doğrulanması zorunludur:

1. **Canlı GDS / Charter / Otel / Transfer / Tur XML Entegrasyonları:** Amadeus / Air Astana / Buranus / Kompas SAMO / BookingAgora gerçek uç noktalarıyla arama, gerçek zamanlı müsaitlik (re-price / fare availability), gerçek PNR kesimi, gerçek IATA 13 haneli e-bilet üretimi ve tedarikçi iptal/void yanıtları.
2. **Canlı Ödeme & 3D Secure POS Akışı:** Kart tahsilatı, 3D Secure geri dönüş (callback) imza doğrulaması, ödeme başarı/başarısızlık durumlarının biletlemeyle atomik eşlenmesi (ödeme çekilip bilet kesilemezse otomatik void/ters ibraz), gerçek banka kısmi/tam iadesi.
3. **Gerçek E-Posta (Resend/SMTP) ve SMS/WhatsApp Teslimatı:** SPF/DKIM/DMARC teslim edilebilirliği, Türkçe/Kiril karakter kodlaması, OTP SMS teslim süresi ve hata durumunda yeniden kuyruklama.
4. **Çıkış IP Whitelist & Üretim Altyapısı:** Üretim sunucusunun sabit çıkış IP’sinin tedarikçi whitelist’lerinde tanımlı olması, HTTPS/TLS sertifikası, `TRUST_PROXY`, hız sınırlama (rate limit) ve yedekleme/geri yükleme (SQLite veya PostgreSQL geçiş planı) testleri.
5. **Çapraz Tarayıcı & Fiziksel Cihaz Doğrulaması:** Safari/WebKit (özellikle iOS Safari tarih seçici, sabit butonlar ve PDF penceresi davranışı), Firefox ve gerçek iOS/Android telefonlar üzerinde son görsel doğrulama.

---

## Ekler — Bu Turda Üretilen Testler, Kanıtlar ve Ekran Görüntüleri

- **Yeni Denetim Test Kodları:**
  - [tests/api-audit.mjs](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/api-audit.mjs)
  - [tests/e2e/06-audit-customer-flows.spec.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/06-audit-customer-flows.spec.ts)
  - [tests/e2e/07-audit-admin-panel-rbac.spec.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/07-audit-admin-panel-rbac.spec.ts)
  - [tests/e2e/08-audit-i18n-visual-a11y.spec.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/08-audit-i18n-visual-a11y.spec.ts)
  - [tests/e2e/09-audit-concurrency-ui.spec.ts](file:///C:/Users/ASUS/Desktop/FlyToAspan/tests/e2e/09-audit-concurrency-ui.spec.ts)
- **Yapılandırılmış Ölçüm & Kanıt Dosyaları (Hassas Veri İçermez):**
  - [api-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/api-audit-report.json)
  - [customer-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/customer-audit-report.json)
  - [admin-ux-metrics.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/admin-ux-metrics.json)
  - [i18n-audit-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/i18n-audit-report.json)
  - [concurrency-ui-audit.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/concurrency-ui-audit.json)
  - [stress-report.json](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/stress-report.json)
- **Seçilmiş Ekran Görüntüleri:**
  - [home-320-header-tabs.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-320-header-tabs.png) — 320 px üst menü düzgün; iç arama kartı sağ taşma & FAB örtüşmesi kanıtı
  - [home-mobile-390-ru.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-mobile-390-ru.png) — 390 px Rusça mobil iç arama kartı taşma & FAB örtüşmesi
  - [home-tablet-landscape-1024.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/home-tablet-landscape-1024.png) — 1024 px yatay tablet görünümü
  - [checkout-desktop-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/checkout-desktop-1440.png) — Gidiş+Dönüş 2 bacak detayı + ön seçili KVKK kutusu + çerez bandı örtüşmesi
  - [booking-ops-desktop-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/booking-ops-desktop-1440.png) — Bilet İşlemleri sorgu ekranı
  - [admin-finance-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-finance-1440.png) — Finans & CRM 4 ürünlü matematik doğrulaması
  - [admin-bookings-ru-1440.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-bookings-ru-1440.png) — Yönetim paneli Rusça Türkçe sızıntıları ve eksik Transfer filtresi
  - [admin-mobile-390-ru.png](file:///C:/Users/ASUS/Desktop/FlyToAspan/test-results/screenshots/admin-mobile-390-ru.png) — 390 px Rusça yönetim paneli mobil görünümü ve sabit IP kartı
