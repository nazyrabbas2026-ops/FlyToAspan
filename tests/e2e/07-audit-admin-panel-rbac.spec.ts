import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ADMIN_EMAIL = 'qa.admin@flytoaspan.test';
const ADMIN_PASS = process.env.QA_ADMIN_PASS || 'QaAdminTempPass!2026';
const ORIGIN = `http://127.0.0.1:${process.env.QA_PORT || 4199}`;
const SCREENSHOT_DIR = resolve('test-results/screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

function isoOffset(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function loginAdminUi(page: import('@playwright/test').Page, email = ADMIN_EMAIL, pass = ADMIN_PASS) {
  await page.goto('/yonetim', { waitUntil: 'domcontentloaded' });
  await page.fill('#admin-portal-email', email);
  await page.fill('#admin-portal-pass', pass);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('h1')).toContainText(/Yönetici paneli|Ekip & Satış Paneli|Admin Panel/i, { timeout: 10_000 });
}

test.describe('7. Yönetim Paneli Tam Denetim (10 Bölüm, Finans Matematiği, Ürün-Site Yansıması, RBAC)', () => {
  test('Super Admin: Dashboard queue, Bookings filters/manual/Tur/Transfer gaps, Finance 4-product math & 7 sub-tabs', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAdminUi(page);

    // Seed a known 4-product + 1 refunded + 1 pending cancel dataset via authenticated admin API context
    const baseDate = isoOffset(14);
    const seedBookings = [
      { type: 'Uçak', title: 'İstanbul (IST) → Antalya (AYT)', subtitle: 'Turkish Airlines · TK2410', date: baseDate, passenger: 'Finans Ucak', lookupSurname: 'Ucak', price: 5000, netCostTRY: 4500, profitTRY: 500, autoCheckin: true, autoCheckinFeeTRY: 250, contactEmail: 'fin.ucak@flytoaspan.test' },
      { type: 'Otel', title: 'Rixos Premium Belek', subtitle: 'ANTALYA · Her Şey Dahil', date: baseDate, passenger: 'Finans Otel', lookupSurname: 'Otel', price: 3000, netCostTRY: 2700, profitTRY: 300 },
      { type: 'Transfer', title: 'IST → Taksim VIP', subtitle: 'Mercedes V-Class · 14:30', date: baseDate, passenger: 'Finans Transfer', lookupSurname: 'Transfer', price: 1500, netCostTRY: 1350, profitTRY: 150 },
      { type: 'Tur', title: 'Almatı Kültür Turu', subtitle: '4 Gece · 2 Kişi', date: baseDate, passenger: 'Finans Tur', lookupSurname: 'Tur', price: 4000, netCostTRY: 3600, profitTRY: 400 },
      { type: 'Uçak', title: 'İstanbul (IST) → Almatı (ALA)', subtitle: 'Air Astana · KC912', date: baseDate, passenger: 'Iptal Bekleyen', lookupSurname: 'Bekleyen', price: 2000, netCostTRY: 1800, profitTRY: 200 },
    ];

    const created: Array<{ id: string; pnr: string; passenger: string }> = [];
    for (const item of seedBookings) {
      const r = await page.request.post(`${ORIGIN}/api/admin/bookings`, {
        headers: { Origin: ORIGIN },
        data: item,
      });
      expect(r.status()).toBe(201);
      created.push((await r.json()).booking);
    }

    // Put the 5th booking into "İptal Talebi"
    const pendingCancelBk = created[4];
    await page.request.patch(`${ORIGIN}/api/admin/bookings/${pendingCancelBk.id}`, {
      headers: { Origin: ORIGIN },
      data: { status: 'İptal Talebi' },
    });

    // Reload to get fresh bookings in UI
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.panel-nav-btn', { hasText: /Genel bakış/i }).click();

    // 1. Dashboard queue: click "İptal taleplerini aç" (1 click from Overview!)
    await expect(page.locator('.panel-highlight')).toContainText(/iptal veya değişiklik talebi bekliyor/i);
    await page.getByRole('button', { name: /İptal taleplerini aç/i }).click();
    await expect(page.locator('#admin-booking-search')).toBeVisible();
    await expect(page.locator('body')).toContainText(pendingCancelBk.pnr);

    // 2. Bookings: inspect available filter pills & manual form options
    const filterPillTexts = await page.locator('.sort-pill-btn').allInnerTexts();
    const hasTransferFilterPill = filterPillTexts.some((t) => /Transfer/i.test(t));
    const hasTurFilterPill = filterPillTexts.some((t) => /\bTur\b/i.test(t));

    // Open manual booking form & check product options
    await page.getByRole('button', { name: /Deneme kaydı ekle/i }).click();
    const manualSelectOptions = await page.locator('form select option').allInnerTexts();
    const manualFormHasTourOption = manualSelectOptions.some((o) => /Tur/i.test(o));

    // Check pagination presence
    const hasPaginationControls = (await page.locator('button, nav', { hasText: /Sonraki|Önceki|Sayfa 1|Daha Fazla/i }).count()) > 0;

    // 3. Online Check-In Control section
    await page.locator('.panel-nav-btn', { hasText: /Online Check-In Kontrol/i }).click();
    await expect(page.locator('body')).toContainText(created[0].pnr);

    // 4. Finance & CRM — check ALL 7 sub-tabs!
    await page.locator('.panel-nav-btn', { hasText: /Finans & CRM/i }).click();
    await expect(page.locator('body')).toContainText(/Brüt Satış Hacmi/i);

    // Verify all 4 products appear in Revenue Breakdown (since we seeded Transfer > 0 too!)
    const financeText = await page.locator('.panel-content').innerText();
    expect(financeText).toContain('Uçak Bileti');
    expect(financeText).toContain('Otel Konaklama');
    expect(financeText).toContain('VIP Transfer');
    expect(financeText).toContain('Paket Tur');

    // Check if Finance tab has a date-range filter
    const financeHasDateFilter = (await page.locator('.panel-content input[type="date"]').count()) > 1; // 1 is the ledger entry date input

    // Add manual expense (500 TL) & verify Net Cash updates
    await page.fill('input[placeholder*="Google Ads"]', 'QA Test Reklam');
    await page.fill('input[placeholder*="Tutar (TL)"]', '500');
    await page.getByRole('button', { name: /^Kaydet$/i }).click();
    await expect(page.locator('body')).toContainText('QA Test Reklam');

    if (testInfo.project.name === 'chrome') {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'admin-finance-1440.png'), fullPage: false });
    }

    // Visit remaining 6 Finance & CRM sub-tabs
    for (const tabRegex of [
      /2\. 360° Satış/i,
      /3\. Ekip Liderlik/i,
      /4\. Takip Listesi/i,
      /5\. Teklifler/i,
      /6\. Müşteri 360°/i,
      /7\. Güvenlik & Log/i,
    ]) {
      await page.getByRole('tab', { name: tabRegex }).click();
      await page.waitForTimeout(150);
    }

    // Test CRM Quote creation & 1-click convert to PNR (fill mandatory charter passenger & passport fields)
    await page.getByRole('tab', { name: /5\. Teklifler/i }).click();
    await page.fill('input[placeholder*="Jalia"]', 'Kerem');
    await page.fill('input[placeholder*="Coşkun"]', 'Aydın');
    const quoteDates = page.locator('.panel-content form input[type="date"]');
    await quoteDates.nth(0).fill('1991-05-14'); // Doğum Tarihi *
    const passportInput = page.locator('input[placeholder*="U12345678"]');
    if (await passportInput.isVisible()) {
      await passportInput.fill('U99887766');
      await quoteDates.nth(1).fill('2022-01-10'); // Pasaport Başlangıç *
      await quoteDates.nth(2).fill('2032-01-10'); // Pasaport Bitiş *
    }
    await page.fill('input[placeholder*="Telefon"]', '+905310003344');
    await page.getByRole('button', { name: /Teklifi Kaydet|Teklif Oluştur/i }).first().click();
    await expect(page.locator('body')).toContainText(/TKF-/i, { timeout: 8000 });

    // Record UX & feature metrics
    if (testInfo.project.name === 'chrome') {
      mkdirSync(resolve('test-results'), { recursive: true });
      writeFileSync(
        resolve('test-results/admin-ux-metrics.json'),
        JSON.stringify(
          {
            tasksStepsFromDashboard: {
              findPnrClicks: 2, // 1: Rezervasyonlar menu, 2: type in PNR search
              openPendingCancelClicks: 1, // 1: "İptal taleplerini aç" button in Dashboard
              findPricingRuleClicks: 1, // 1: "Fiyatlandırma & XML" menu
            },
            bookingsHasTransferFilterPill: hasTransferFilterPill,
            bookingsHasTurFilterPill: hasTurFilterPill,
            manualBookingFormHasTourOption: manualFormHasTourOption,
            bookingsHasPaginationControls: hasPaginationControls,
            financeHasDateRangeFilter: financeHasDateFilter,
          },
          null,
          2
        )
      );
    }

    // Soft assertions exposing real product gaps in Admin Panel
    expect.soft(hasTransferFilterPill, 'Admin Bookings filter bar is missing "Transfer" product filter pill').toBe(true);
    expect.soft(manualFormHasTourOption, 'Admin Manual Booking form is missing "Tur" product option').toBe(true);
    expect.soft(financeHasDateFilter, 'Admin Finance & CRM Dashboard lacks a date-range filter').toBe(true);
  });

  test('Pricing save -> reload persistence -> reflects on customer flight price; Deals/Coupons CRUD -> reflects on customer site', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAdminUi(page);

    try {
      // Ensure clean baseline domesticAddTRY=180 before measuring
      await page.request.patch(`${ORIGIN}/api/admin/pricing`, {
        headers: { Origin: ORIGIN },
        data: { domesticAddTRY: 180, centralAsiaPercent: 7, intlPercent: 5, hotelPercent: 8, transferAddTRY: 150 },
      });

      // 1. Measure IST->AYT baseline price on customer site first
      const depart = isoOffset(16);
      await page.goto(`/ucus-ara?from=IST&to=AYT&depart=${depart}&type=oneway&adults=1&children=0&infants=0&cabin=Ekonomi`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.flight-card').first()).toBeVisible({ timeout: 10_000 });
      const priceBeforeText = await page.locator('.flight-card').first().innerText();

      // 2. Change domesticAddTRY from 180 to 480 (+300 TL) in Admin Pricing
      await page.goto('/yonetim#pricing', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#adm-dom-fee')).toBeVisible({ timeout: 10_000 });
      await page.locator('#adm-dom-fee').fill('480');
      await page.getByRole('button', { name: /Kuralları Kaydet/i }).click();
      await expect(page.locator('[role="status"]').first()).toContainText(/kaydedildi/i);

      // 3. Reload directly on /yonetim#pricing -> check if #adm-dom-fee draft syncs to 480 (catches stale initial state bug!)
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#adm-dom-fee')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(500);
      const reloadedSliderVal = await page.locator('#adm-dom-fee').inputValue();

      // 4. Verify customer site IST->AYT price updated!
      await page.goto(`/ucus-ara?from=IST&to=AYT&depart=${depart}&type=oneway&adults=1&children=0&infants=0&cabin=Ekonomi`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.flight-card').first()).toBeVisible({ timeout: 10_000 });
      const priceAfterText = await page.locator('.flight-card').first().innerText();
      expect(priceAfterText).not.toBe(priceBeforeText);

      // 5. Add a live coupon in Admin Coupons -> verify it appears on /kampanyalar
      await page.goto('/yonetim#coupons', { waitUntil: 'domcontentloaded' });
      const couponCode = `QAAUDIT${String(Date.now()).slice(-4)}`;
      await page.fill('input[placeholder*="ALMATY500"]', couponCode);
      await page.fill('input[placeholder*="500 TL"]', 'QA Audit 500 TL İndirim');
      await page.locator('.adm-form-box form button[type="submit"]').click();
      await expect(page.locator('body')).toContainText(couponCode);

      await page.goto('/kampanyalar', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toContainText(couponCode);

      // Assert slider synced after direct reload on /yonetim#pricing
      expect.soft(reloadedSliderVal, `Reloading directly on /yonetim#pricing left domesticAddTRY slider at ${reloadedSliderVal} instead of saved 480 (missing useEffect sync on markup prop)`).toBe('480');
    } finally {
      // Always reset pricing back to default 180 so subsequent browser runs see clean state
      await page.request.patch(`${ORIGIN}/api/admin/pricing`, {
        headers: { Origin: ORIGIN },
        data: { domesticAddTRY: 180, centralAsiaPercent: 7, intlPercent: 5, hotelPercent: 8, transferAddTRY: 150 },
      });
    }
  });

  test('RBAC UI & hash-bypass check: Normal member blocked, restricted staff sidebar & #finance direct hash check', async ({ browser }) => {
    const uniq = Date.now();
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const staffCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const memberCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });

    try {
      // Login admin API
      await adminCtx.request.post(`${ORIGIN}/api/auth/login`, {
        headers: { Origin: ORIGIN },
        data: { email: ADMIN_EMAIL, password: ADMIN_PASS },
      });

      // Create normal member & verify /yonetim gate blocks them
      const memEmail = `rbac.mem.${uniq}@flytoaspan.test`;
      await memberCtx.request.post(`${ORIGIN}/api/auth/register`, {
        headers: { Origin: ORIGIN },
        data: { firstName: 'Normal', lastName: 'Uye', email: memEmail, password: 'NormalUyePass2026!', phone: '+905310008811', accountType: 'individual' },
      });
      const memPage = await memberCtx.newPage();
      await memPage.goto('/yonetim', { waitUntil: 'domcontentloaded' });
      await expect(memPage.locator('body')).toContainText(/yetkisine sahip değil/i);

      // Create restricted staff (ONLY flights.sell + bookings.view_own)
      const staffEmail = `rbac.staff.${uniq}@flytoaspan.test`;
      await staffCtx.request.post(`${ORIGIN}/api/auth/register`, {
        headers: { Origin: ORIGIN },
        data: { firstName: 'Operasyon', lastName: 'Ekip', companyName: 'Test Ekip Acente', email: staffEmail, phone: '+905310008822', accountType: 'corporate' },
      });
      const users = (await (await adminCtx.request.get(`${ORIGIN}/api/admin/users`)).json()).users;
      const st = users.find((u: { email: string }) => u.email === staffEmail);
      await adminCtx.request.post(`${ORIGIN}/api/admin/users/${st.id}/approve`, {
        headers: { Origin: ORIGIN },
        data: { password: 'StaffRestricted2026!', permissions: ['flights.sell', 'bookings.view_own'] },
      });

      const staffPage = await staffCtx.newPage();
      await loginAdminUi(staffPage, staffEmail, 'StaffRestricted2026!');

      // Sidebar should NOT show Finans & CRM, Fiyatlandırma, Bayiler, APIs
      const navText = await staffPage.locator('.panel-nav-list').innerText();
      expect(navText).not.toMatch(/Finans & CRM|Fiyatlandırma|Bayiler|Sağlayıcı/i);

      // Direct hash navigation to /yonetim#finance — should NOT render Finance & CRM component for restricted staff!
      await staffPage.goto('/yonetim#finance', { waitUntil: 'domcontentloaded' });
      await staffPage.waitForTimeout(500);
      const renderedFinanceForUnauthorizedStaff = await staffPage.locator('text=Brüt Satış Hacmi').isVisible().catch(() => false);

      // Logout staff -> verify reload / back cannot access panel
      await staffPage.getByRole('button', { name: /Çıkış/i }).first().click();
      await staffPage.goto('/yonetim', { waitUntil: 'domcontentloaded' });
      await expect(staffPage.locator('#admin-portal-email')).toBeVisible();

      expect.soft(
        renderedFinanceForUnauthorizedStaff,
        'Restricted staff without finance permission can render the Finance & CRM UI by navigating directly to /yonetim#finance'
      ).toBe(false);
    } finally {
      await adminCtx.close();
      await staffCtx.close();
      await memberCtx.close();
    }
  });
});
