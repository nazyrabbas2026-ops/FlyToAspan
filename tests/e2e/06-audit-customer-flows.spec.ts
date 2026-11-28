import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SCREENSHOT_DIR = resolve('test-results/screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

function isoOffset(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function dismissSplash(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem('flytoaspan_splash_seen', '1'); } catch { /* ignore */ }
  });
}

test.describe('6. Müşteri Sitesi A-Z, Çoklu Uçuş, 4 Ürün, PDF/E-Bilet ve Sınır Durum Denetimi', () => {
  test('Direct URLs, legal docs, external links (WhatsApp/tel/mailto/check-in) & unknown 404 route behavior', async ({ page, request }) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. All legal pages direct access + reload
    for (const [slug, expectedRe] of [
      ['kullanim-kosullari', /Kullanım Koşulları/i],
      ['kvkk', /KVKK|Kişisel Verilerin/i],
      ['iptal-ve-iade', /İptal|İade/i],
      ['ticari-iletisim', /Ticari Elektronik/i],
      ['cerezler', /Çerez/i],
    ] as const) {
      await page.goto(`/yasal/${slug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h2').first()).toContainText(expectedRe);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('h2').first()).toContainText(expectedRe);
    }

    // 2. Help page links (tel:, wa.me, mailto:) + FAQ search + accordion
    await page.goto('/yardim', { waitUntil: 'domcontentloaded' });
    const telHref = await page.locator('a[href^="tel:"]').first().getAttribute('href');
    const waHref = await page.locator('a[href*="wa.me"]').first().getAttribute('href');
    const mailHref = await page.locator('a[href^="mailto:"]').first().getAttribute('href');
    expect(telHref).toMatch(/^tel:\+905314606175$/);
    expect(waHref).toMatch(/^https:\/\/wa\.me\/905314606175/);
    expect(mailHref).toBe('mailto:info@flytoaspan.com');

    await page.fill('#help-faq-search', 'iptal');
    const faqCount = await page.locator('.faq-item').count();
    expect(faqCount).toBeGreaterThan(0);

    // 3. Online Check-In page: airline filter, search & external links (target=_blank, valid https URL)
    await page.goto('/online-check-in', { waitUntil: 'domcontentloaded' });
    await page.fill('#checkin-airline-search', 'Turkish');
    const thyLink = page.locator('a.flight-card', { hasText: /Turkish Airlines/i }).first();
    await expect(thyLink).toBeVisible();
    expect(await thyLink.getAttribute('href')).toMatch(/^https:\/\//);
    expect(await thyLink.getAttribute('target')).toBe('_blank');

    // 4. Campaigns page: category filter, copy code, "Hemen Kullan" jump
    await page.goto('/kampanyalar', { waitUntil: 'domcontentloaded' });
    const copyChip = page.locator('.ufc-code-chip').first();
    await expect(copyChip).toBeVisible();
    await copyChip.click();
    await page.locator('button', { hasText: /Hemen Kullan/i }).first().click();
    await expect(page).toHaveURL(/\/$/);

    // 5. Unknown URL check: should return 404 or show Not Found page (NOT silently render home with 200!)
    const unknownResp = await request.get('/bu-sayfa-kesinlikle-yok-404');
    await page.goto('/bu-sayfa-kesinlikle-yok-404', { waitUntil: 'domcontentloaded' });
    const bodyText = await page.locator('body').innerText();
    const showsNotFoundUi = /404|sayfa bulunamadı|not found/i.test(bodyText);
    expect(
      unknownResp.status() === 404 || showsNotFoundUi,
      `Unknown route /bu-sayfa-kesinlikle-yok-404 returned HTTP ${unknownResp.status()} and silently rendered Home without a 404 view`
    ).toBe(true);
  });

  test('Hotel & Transfer results shareable URL / reload behavior check', async ({ page }) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Open Hotel search from home tab
    await page.locator('.u4-tab-btn').nth(1).click();
    await page.locator('.u4-submit-btn').first().click();
    await expect(page.locator('h1').first()).toContainText(/Otelleri/i);
    const hotelUrl = new URL(page.url()).pathname;

    // Reloading on Hotel Results should stay on Hotel Results (not reset to Home!)
    await page.reload({ waitUntil: 'domcontentloaded' });
    const h1AfterReload = await page.locator('h1').first().innerText().catch(() => '');
    expect(
      hotelUrl !== '/' && /Otelleri/i.test(h1AfterReload),
      `Hotel results uses path "${hotelUrl}" (not shareable) and reloading drops back to Home`
    ).toBe(true);
  });

  test('Multi-City flight search flow: leg 2 must be preserved in URL and selectable in results', async ({ page }) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Switch to Multi-City ("Çoklu Uçuş")
    await page.locator('.u4-trip-btn', { hasText: /Çoklu Uçuş/i }).click();
    await expect(page.locator('text=2. Etap Kalkış')).toBeVisible();

    // Submit search
    await page.locator('.u4-submit-btn').first().click();
    await expect(page).toHaveURL(/\/ucus-ara\?.*type=multicity/);

    const url = page.url();
    const headerPills = await page.locator('.route-pills').innerText();
    // Wait for flights to finish loading
    await expect(page.getByRole('button', { name: /Paketler/i }).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: /Paketler/i }).first().click();
    await page.getByRole('button', { name: /Bu paketi seç/i }).first().click();

    // If multicity works, selecting leg 1 should prompt for leg 2 (NOT jump straight to single-leg checkout!)
    const jumpedDirectlyToCheckout = await page.locator('input[name="firstName_0"]').isVisible().catch(() => false);
    const mislabeledAsRoundTrip = /Gidiş Dönüş/i.test(headerPills);

    expect(
      !jumpedDirectlyToCheckout && !mislabeledAsRoundTrip && /leg2/i.test(url),
      `Multi-City bug: URL="${url}", headerPills="${headerPills}", jumpedDirectlyToSingleLegCheckout=${jumpedDirectlyToCheckout}`
    ).toBe(true);
  });

  test('IST->AYT search filters, sorting, overnight flight, Turkish chars, 500 error recovery, KVKK defaultChecked & Demo PDF wording', async ({ page }, testInfo) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const depart = isoOffset(15);
    const ret = isoOffset(20);

    // 1. Check overnight flight display on IST->ALA
    await page.goto(`/ucus-ara?from=IST&to=ALA&depart=${depart}&type=oneway&adults=1&children=0&infants=0&cabin=Ekonomi`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Paketler/i }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('body')).toContainText(/Ertesi gün/i);

    // 2. IST->AYT round-trip with 2 adults + 1 child, filters & sorting
    await page.goto(`/ucus-ara?from=IST&to=AYT&depart=${depart}&ret=${ret}&type=roundtrip&adults=2&children=1&infants=0&cabin=Ekonomi`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Paketler/i }).first()).toBeVisible({ timeout: 10_000 });

    // Test filters: non-stop checkbox + sort by fastest + clear filters
    await page.locator('#stop-0').check();
    await page.getByRole('button', { name: /En hızlı/i }).first().click();
    await page.getByRole('button', { name: /Temizle/i }).first().click();

    // Select outbound flight & package
    await page.getByRole('button', { name: /Paketler/i }).first().click();
    await page.getByRole('button', { name: /Bu paketi seç/i }).first().click();
    await page.waitForTimeout(400);

    // Select return flight & package
    await page.getByRole('button', { name: /Paketler/i }).first().click();
    await page.getByRole('button', { name: /Bu paketi seç/i }).first().click();

    await expect(page.locator('input[name="firstName_0"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('input[name="firstName_1"]')).toBeVisible();
    await expect(page.locator('input[name="firstName_2"]')).toBeVisible();

    if (testInfo.project.name === 'chrome') {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'checkout-desktop-1440.png'), fullPage: false });
    }

    // Check KVKK/Terms consent checkbox — under KVKK/GDPR it must NOT be pre-checked!
    const consentCheckbox = page.locator('form.uf-checkout-grid aside input[type="checkbox"][required]');
    const isPreChecked = await consentCheckbox.isChecked();
    if (!isPreChecked) {
      await consentCheckbox.check();
    }

    // Fill 3 passengers with Turkish characters + contact
    await page.fill('input[name="firstName_0"]', 'Özgür');
    await page.fill('input[name="surname_0"]', 'Şahin');
    await page.fill('input[name="doc_0"]', '11122233344');
    await page.fill('input[name="dob_0"]', '1988-03-14');
    await page.fill('input[name="firstName_1"]', 'İrem');
    await page.fill('input[name="surname_1"]', 'Çelik');
    await page.fill('input[name="doc_1"]', '22233344455');
    await page.fill('input[name="dob_1"]', '1991-09-21');
    await page.fill('input[name="firstName_2"]', 'Gökhan');
    await page.fill('input[name="surname_2"]', 'Ünal');
    await page.fill('input[name="doc_2"]', '33344455566');
    await page.fill('input[name="dob_2"]', '2018-06-05');
    await page.fill('input[name="contactEmail"]', 'ozgur.sahin@flytoaspan.test');
    await page.fill('input[name="contactPhone"]', '+905310004455');

    // Simulate 500 server error first, verify form data persists and retry succeeds!
    let postAttempt = 0;
    await page.route('**/api/bookings', async (route) => {
      if (route.request().method() === 'POST') {
        postAttempt += 1;
        if (postAttempt === 1) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Simüle sunucu hatası (500)' }),
          });
          return;
        }
      }
      await route.continue();
    });

    await page.locator('form.uf-checkout-grid button[type="submit"]').click();
    await expect(page.locator('[role="alert"]')).toContainText(/Simüle sunucu hatası/i);
    // Verify form values survived the 500 error!
    expect(await page.inputValue('input[name="firstName_0"]')).toBe('Özgür');
    expect(await page.inputValue('input[name="surname_0"]')).toBe('Şahin');

    // Retry -> succeeds!
    await page.locator('form.uf-checkout-grid button[type="submit"]').click();
    const pnrEl = page.locator('[role="status"] strong').first();
    await expect(pnrEl).toBeVisible({ timeout: 10_000 });
    const pnr = (await pnrEl.textContent())?.trim() || '';
    expect(pnr).toMatch(/^FT[A-Z0-9]{6}$/);

    // Capture generated PDF HTML by stubbing window.open before clicking PDF button
    await page.evaluate(() => {
      (window as unknown as { __capturedPdfHtml?: string }).__capturedPdfHtml = '';
      window.open = (() => ({
        document: {
          open() {},
          write(html: string) { (window as unknown as { __capturedPdfHtml?: string }).__capturedPdfHtml = html; },
          close() {},
        },
      })) as unknown as typeof window.open;
    });
    await page.getByRole('button', { name: /PDF/i }).first().click();
    const pdfHtml = await page.evaluate(() => (window as unknown as { __capturedPdfHtml?: string }).__capturedPdfHtml || '');

    // Check demo PDF for misleading live-ticket phrases ("E-Bilet / Belge No", "Toplam Ödenen Tutar", fake "235-" ticket no)
    const pdfHasPaidClaim = /Toplam Ödenen Tutar/i.test(pdfHtml);
    const pdfHasFakeEticketNo = /235-[A-Z0-9]{6,}/i.test(pdfHtml);
    const pdfHasEticketToolbar = /E-Bilet &amp; Voucher Önizleme/i.test(pdfHtml);

    // Verify Guest Cancel Request -> Admin Panel sees it -> Admin marks İptal Edildi -> Customer sees İptal Edildi
    await page.goto('/bilet-islemleri', { waitUntil: 'domcontentloaded' });
    await page.fill('#pnr-lookup-code', pnr);
    await page.fill('#pnr-lookup-surname', 'SAHIN');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('[role="status"]')).toContainText(pnr);
    await expect(page.locator('[role="status"]')).toContainText(/Gidiş Uçuşu/i);
    await expect(page.locator('[role="status"]')).toContainText(/Dönüş Uçuşu/i);

    // Check WhatsApp change link target & prepared content without sending
    const waChangeHref = await page.locator('a', { hasText: /Değişiklik Talebi/i }).getAttribute('href');
    expect(waChangeHref).toContain('https://wa.me/905314606175');
    expect(decodeURIComponent(waChangeHref || '')).toContain(pnr);

    // Submit cancellation request
    await page.getByRole('button', { name: /İptal Talebi Oluştur/i }).click();
    await page.getByRole('button', { name: /Evet, Gönder/i }).click();
    await expect(page.locator('[role="status"]')).toContainText(/İptal Talebi/i);

    if (testInfo.project.name === 'chrome') {
      mkdirSync(resolve('test-results'), { recursive: true });
      writeFileSync(
        resolve('test-results/customer-audit-report.json'),
        JSON.stringify(
          {
            pnr,
            consentCheckboxPreChecked: isPreChecked,
            pdfHasPaidClaim,
            pdfHasFakeEticketNo,
            pdfHasEticketToolbar,
            server500RecoveryPassed: postAttempt === 2,
          },
          null,
          2
        )
      );
    }

    // Assert KVKK & Demo PDF hygiene criteria (expected to expose real product defects!)
    expect.soft(isPreChecked, 'KVKK/Terms consent checkbox on flight checkout is pre-checked (defaultChecked)').toBe(false);
    expect.soft(pdfHasPaidClaim, 'Demo booking PDF claims "Toplam Ödenen Tutar" even though no payment was taken').toBe(false);
    expect.soft(pdfHasFakeEticketNo, 'Demo booking PDF fabricates a 235-... IATA E-Ticket number').toBe(false);
    expect.soft(pdfHasEticketToolbar, 'Demo booking PDF toolbar says "E-Bilet & Voucher Önizleme"').toBe(false);
  });

  test('Tour booking demo disclosure & past date validation check', async ({ page }) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/turlar', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Turu Seç/i }).first().click();

    const dateInputMin = await page.locator('form input[type="date"]').getAttribute('min');
    await page.locator('form input[placeholder*="Ad"]').fill('Deniz');
    await page.locator('form input[placeholder*="Soyad"]').fill('Arslan');
    await page.locator('form button[type="submit"]').click();

    const bannerText = await page.locator('.panel-card', { hasText: /PNR:/i }).first().innerText();
    const hasDemoDisclosure = /deneme|demo/i.test(bannerText);

    expect.soft(dateInputMin, 'Tour booking date input missing min=today attribute').not.toBeNull();
    expect.soft(hasDemoDisclosure, `Tour confirmation banner lacks Demo/Deneme wording: "${bannerText.slice(0, 140)}"`).toBe(true);
  });

  test('Member Panel: Saved Passengers, Price Alerts, Bookings & Logout protection', async ({ page }) => {
    await dismissSplash(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    const uniq = Date.now();
    const email = `uye.panel.${uniq}@flytoaspan.test`;

    // Register via UI modal (Navbar button is .btn-gold-nav / "Kayıt Ol")
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.btn-gold-nav').first().click();
    await page.fill('#auth-reg-firstname', 'Elif');
    await page.fill('#auth-reg-lastname', 'Yıldız');
    await page.fill('#auth-reg-phone', '+905310007788');
    await page.fill('#auth-reg-email', email);
    await page.fill('#auth-reg-password', 'ElifStrongPass2026!');
    await page.locator('.modal-card input[type="checkbox"]').check();
    await page.locator('.modal-card button[type="submit"]').click();

    await expect(page).toHaveURL(/\/hesabim/, { timeout: 10_000 });
    await expect(page.locator('h1')).toContainText(/Elif Yıldız/i);

    // Saved Passengers CRUD
    await page.getByRole('button', { name: /Kayıtlı Yolcularım/i }).click();
    await page.fill('input[placeholder*="Ad Soyad"]', 'Elif Yıldız');
    await page.fill('input[placeholder*="Pasaport"]', '12345678901');
    await page.getByRole('button', { name: /Kaydet/i }).click();
    await expect(page.locator('body')).toContainText('12345678901');

    // Price Alerts CRUD
    await page.getByRole('button', { name: /Fiyat Alarmları/i }).click();
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('body')).toContainText(/Astana/i);

    // Logout -> reload /hesabim -> cannot see member data
    await page.getByRole('button', { name: /Güvenli Çıkış Yap/i }).click();
    await page.goto('/hesabim', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/giriş yapın/i);
  });
});
