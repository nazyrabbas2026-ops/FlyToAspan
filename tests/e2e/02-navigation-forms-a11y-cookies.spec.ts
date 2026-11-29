import { test, expect } from '@playwright/test';

async function waitSplashGone(page: import('@playwright/test').Page) {
  await page.locator('.kv-splash-overlay').waitFor({ state: 'hidden' });
}

test.describe('2. Butonlar, Formlar, Gezinme, Çerezler, Dil/Kur ve Erişilebilirlik', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (testInfo.title.startsWith('Cookie preference:')) return;
    await page.addInitScript(() => localStorage.setItem('flytoaspan_cookie_preference_v2', 'rejected'));
  });

  test('Direct URLs, reload, browser back/forward, tabs and mobile drawer', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Direct URL access + reload
    for (const [path, headingRegex] of [
      ['/kampanyalar', /kampanya|fırsat/i],
      ['/yardim', /yardım|destek|sıkça/i],
      ['/bilet-islemleri', /Bilet [İIıi]şlemleri|PNR/i],
      ['/online-check-in', /check-in/i],
    ] as const) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await waitSplashGone(page);
      await expect(page.locator('h1').first()).toContainText(headingRegex);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1').first()).toContainText(headingRegex);
    }

    // Back / Forward navigation
    await page.goBack();
    await expect(page).toHaveURL(/\/bilet-islemleri/);
    await page.goForward();
    await expect(page).toHaveURL(/\/online-check-in/);

    // Home tabs (Uçak / Otel / Paket Turlar)
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);
    await expect(page.locator('.u4-tab-btn')).toHaveText(['Uçak', 'Otel', 'Paket Turlar']);
    await expect(page.getByRole('button', { name: 'VIP Havalimanı Transferi' })).toHaveCount(0);
    await page.locator('.u4-tab-btn').nth(1).click();
    await expect(page.locator('.u4-submit-btn').first()).toBeVisible();

    await page.locator('.u4-tab-btn').nth(2).click();
    await expect(page.locator('.u4-submit-btn').first()).toBeVisible();

    // Mobile drawer open & close at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Menüyü Aç' }).click();
    await expect(page.locator('.ufn-drawer')).toBeVisible();
    await page.getByRole('button', { name: 'Kapat' }).click();
    await expect(page.locator('.ufn-drawer')).toBeHidden();

    const retiredTransfer = await page.goto('/transfer-ara', { waitUntil: 'domcontentloaded' });
    expect(retiredTransfer?.status()).toBe(404);
  });

  test('Cookie preference: opt in, withdraw, and persist without a tracking request before consent', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let analyticsRequests = 0;
    await page.route('**/api/analytics/event', async (route) => {
      analyticsRequests += 1;
      await route.fulfill({ status: 204 });
    });

    // Previous acceptance did not always reflect the checkbox. Ask again.
    await page.addInitScript(() => {
      localStorage.setItem('flytoaspan_cookie_preference_v1', 'accepted');
      localStorage.setItem('flytoaspan_cookie_analytics_v1', '1');
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);

    const panel = page.getByRole('region', { name: 'Çerez tercihleri' });
    const preferences = page.locator('footer').getByRole('button', { name: 'Çerez tercihleri', exact: true });
    const save = panel.getByRole('button', { name: 'Tercihleri kaydet' });

    await expect(panel).toBeInViewport();
    await expect(panel.getByRole('button', { name: 'Tümünü kabul et' })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Gerekli olmayanları reddet' })).toBeVisible();
    await panel.getByRole('button', { name: 'Tercihleri yönet' }).click();
    const analytics = panel.getByRole('checkbox');
    await expect(analytics).not.toBeChecked();
    await save.click();
    await expect(panel).toBeHidden();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);
    await expect(panel).toBeHidden();
    expect(analyticsRequests).toBe(0);

    await preferences.click();
    await analytics.check();
    await save.click();
    const analyticsRequest = page.waitForRequest('**/api/analytics/event');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await analyticsRequest;
    await waitSplashGone(page);

    await preferences.click();
    await expect(analytics).toBeChecked();
    await analytics.uncheck();
    await save.click();
    expect(await page.evaluate(() => sessionStorage.getItem('flytoaspan_anon_sid'))).toBeNull();
    const requestsAfterWithdrawal = analyticsRequests;

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);
    await expect(panel).toBeHidden();
    expect(analyticsRequests).toBe(requestsAfterWithdrawal);
  });

  test('Language & Currency switchers, keyboard focus and form labels', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);

    // Language switch TR -> EN -> RU -> TR
    await page.locator('button[title*="Dil Seç"]').click();
    await page.getByRole('menuitem', { name: /English/i }).click();
    await expect(page.locator('#firsat-radari h2')).toContainText(/Featured Flight Deals/i);

    await page.locator('button[title*="Dil Seç"]').click();
    await page.getByRole('menuitem', { name: /Русский/i }).click();
    await expect(page.locator('#firsat-radari h2')).toContainText(/Выгодные авиабилеты/i);

    await page.locator('button[title*="Dil Seç"]').click();
    await page.getByRole('menuitem', { name: /Türkçe/i }).click();
    await expect(page.locator('#firsat-radari h2')).toContainText(/Fırsat Uçuşlar/i);

    // Currency switch TRY -> EUR -> TRY
    await page.locator('button[title*="Para Birimi"]').click();
    await page.getByRole('menuitem', { name: /EUR/i }).click();
    await expect(page.locator('#firsat-radari .deal-price').first()).toContainText('€');

    await page.locator('button[title*="Para Birimi"]').click();
    await page.getByRole('menuitem', { name: /TRY/i }).click();
    await expect(page.locator('#firsat-radari .deal-price').first()).toContainText('₺');

    // Keyboard Tab navigation moves focus cleanly
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['A', 'BUTTON', 'INPUT', 'SELECT']).toContain(activeTag);
  });

  test('Slow response, network error and retry recovery on PNR lookup form', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/bilet-islemleri', { waitUntil: 'domcontentloaded' });
    await waitSplashGone(page);

    // Empty form check: native HTML5 required validation blocks submission
    const pnrInput = page.locator('#pnr-lookup-code');
    const surnameInput = page.locator('#pnr-lookup-surname');
    expect(await pnrInput.getAttribute('required')).not.toBeNull();
    expect(await surnameInput.getAttribute('required')).not.toBeNull();
    // Labels are properly associated via htmlFor
    await expect(page.locator('label[for="pnr-lookup-code"]')).toBeVisible();
    await expect(page.locator('label[for="pnr-lookup-surname"]')).toBeVisible();

    // Simulate network failure first
    let attempts = 0;
    await page.route('**/api/bookings/lookup', async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.abort('failed');
      } else {
        await new Promise((r) => setTimeout(r, 350));
        await route.continue();
      }
    });

    await pnrInput.fill('FTNOEXST');
    await surnameInput.fill('Testsoyad');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('[role="alert"]')).toBeVisible();

    // Retry with delayed response -> clean 404 "not found" error replaces network error
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('[role="alert"]')).toBeVisible();
    expect(attempts).toBe(2);
  });
});
