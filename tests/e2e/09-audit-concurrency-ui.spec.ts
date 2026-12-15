import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ADMIN_EMAIL = 'qa.admin@flytoaspan.test';
const ADMIN_PASS = process.env.QA_ADMIN_PASS || 'QaAdminTempPass!2026';
const ORIGIN = `http://127.0.0.1:${process.env.QA_PORT || 4199}`;

function isoOffset(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

test.describe('9. Arayüz Eşzamanlılığı, Tekrar Gönderim ve Yönetici Çakışma Testleri', () => {
  test('Two real Admin browser sessions concurrently update SAME booking status in UI (detect silent overwrite)', async ({ browser }, testInfo) => {
    const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });

    try {
      const p1 = await ctx1.newPage();
      const p2 = await ctx2.newPage();

      // Login both admin sessions in UI
      for (const p of [p1, p2]) {
        await p.goto('/yonetim', { waitUntil: 'domcontentloaded' });
        await p.fill('#admin-portal-email', ADMIN_EMAIL);
        await p.fill('#admin-portal-pass', ADMIN_PASS);
        await p.locator('form button[type="submit"]').click();
        await expect(p.locator('.panel-nav-list')).toBeVisible({ timeout: 10_000 });
      }

      // Seed one target booking via API
      const seedRes = await ctx1.request.post(`${ORIGIN}/api/admin/bookings`, {
        headers: { Origin: ORIGIN },
        data: {
          type: 'Uçak',
          title: 'İstanbul (IST) → Antalya (AYT)',
          subtitle: 'TK2410 · UI Race Test',
          date: isoOffset(19),
          passenger: 'Cakisma TestYolcu',
          lookupSurname: 'TestYolcu',
          price: 2350,
        },
      });
      const bk = (await seedRes.json()).booking;

      // Both admins open Rezervasyonlar and search the exact same PNR
      for (const p of [p1, p2]) {
        await p.goto('/yonetim#bookings', { waitUntil: 'domcontentloaded' });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await expect(p.locator('#admin-booking-search')).toBeVisible({ timeout: 10_000 });
        await p.fill('#admin-booking-search', bk.pnr);
        await expect(p.locator('.panel-admin-record').first()).toContainText(bk.pnr);
      }

      // Admin 1 clicks "Yapıldı" (Tamamlandı), then Admin 2 (stale view!) clicks "✕ İptal" (İptal Edildi)
      const [res1Promise, res2Promise] = [
        p1.waitForResponse((r) => r.url().includes(`/api/admin/bookings/${bk.id}`) && r.request().method() === 'PATCH'),
        p2.waitForResponse((r) => r.url().includes(`/api/admin/bookings/${bk.id}`) && r.request().method() === 'PATCH'),
      ];

      await p1.locator('.panel-admin-record').first().getByRole('button', { name: /Yapıldı/i }).click();
      const res1 = await res1Promise;
      await p2.locator('.panel-admin-record').first().getByRole('button', { name: /✕ İptal|^İptal$/i }).click();
      const res2 = await res2Promise;

      const req1Body = res1.request().postDataJSON();
      const req2Body = res2.request().postDataJSON();

      // Check final status in DB via API
      const listRes = await ctx1.request.get(`${ORIGIN}/api/admin/bookings`);
      const finalBk = (await listRes.json()).bookings.find((x: { id: string }) => x.id === bk.id);

      const metrics = {
        pnr: bk.pnr,
        admin1SentExpectedStatus: Boolean(req1Body?.expectedStatus),
        admin1HttpStatus: res1.status(),
        admin2SentExpectedStatus: Boolean(req2Body?.expectedStatus),
        admin2HttpStatus: res2.status(),
        finalStatusInDb: finalBk?.status,
        silentOverwriteInRealUi: res1.status() === 200 && res2.status() === 200,
      };

      if (testInfo.project.name === 'chrome') {
        mkdirSync(resolve('test-results'), { recursive: true });
        writeFileSync(resolve('test-results/concurrency-ui-audit.json'), JSON.stringify(metrics, null, 2));
      }

      expect(
        res2.status(),
        `Real Admin UI omitted expectedStatus! Admin 2 silently overwrote Admin 1's "Tamamlandı" with "${finalBk?.status}" (HTTP ${res2.status()} instead of 409 Conflict)`
      ).toBe(409);
    } finally {
      await ctx1.close();
      await ctx2.close();
    }
  });

  test('Hotel booking delayed retry creates duplicate booking because HotelResultsPage omits idempotencyKey', async ({ page }) => {
    await page.addInitScript(() => {
      try { sessionStorage.setItem('flytoaspan_splash_seen', '1'); } catch { /* ignore */ }
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.u4-tab-btn').nth(1).click();
    await page.locator('.u4-submit-btn').first().click();
    await expect(page.locator('.flight-card').first()).toBeVisible({ timeout: 10_000 });
    await page.locator('.flight-card button').first().click();

    let capturedBody: Record<string, unknown> | null = null;
    await page.route('**/api/bookings', async (route) => {
      if (route.request().method() === 'POST') {
        capturedBody = route.request().postDataJSON();
      }
      await route.continue();
    });

    await page.fill('input[name="firstName"]', 'Otel');
    await page.fill('input[name="surname"]', 'IdemTest');
    await page.locator('[role="dialog"] button[type="submit"]').click();
    await expect(page.locator('[role="dialog"] [role="status"] strong').first()).toBeVisible({ timeout: 10_000 });

    expect(
      Boolean(capturedBody && typeof capturedBody['idempotencyKey'] === 'string' && String(capturedBody['idempotencyKey']).length >= 8),
      'HotelResultsPage POST /api/bookings does NOT send idempotencyKey (retry after network timeout would create duplicate bookings!)'
    ).toBe(true);
  });
});
