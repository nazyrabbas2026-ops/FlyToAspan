import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ADMIN_EMAIL = 'qa.admin@flytoaspan.test';
const ADMIN_PASS = process.env.QA_ADMIN_PASS || 'QaAdminTempPass!2026';
const SCREENSHOT_DIR = resolve('test-results/screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

function isoOffset(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Helper to find Turkish-looking UI strings when a non-TR language (RU / EN / KK) is active
async function findTurkishLeaks(page: import('@playwright/test').Page, scopeSelector = 'body') {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel) || document.body;
    const leaks: string[] = [];
    const seen = new Set<string>();
    const trCharsRe = /[ğĞşŞıİçÇöÖüÜ]/;
    const trKeywordRe = /\b(Rezervasyon|Yolcu|Kaydet|Vazgeç|Silinsin|Kurumsal|Başvuru|Bilet|Tarih|Tutar|Durum|Hizmet|Onaylandı|İptal|İade|Pasifleştir|Aktifleştir|Düzenle|Kapat|Yükleniyor|Deneme|Fiyat|Kâr|Alış|Satış|Gider|Gelir|Görev|Teklif|Müşteri|Şirket|Bayi|Sağlayıcı|Kupon|Fırsat|Uçuş|Koltuk|Biniş|Kapı|Bagaj|Kabin|Güvenli|Çıkış|Giriş|Kayıt|Parola|Şifre|Yönetici|Ekip|Modül|Yetki)\b/;
    const ignoreRe = /^(FlyToAspan|Infinitive Travel|TRY|USD|EUR|KZT|RUB|TR|EN|RU|KK|IATA|PNR|XML|GDS|PDF|CSV|SSL|3D Secure|WhatsApp|İstanbul|Antalya|İzmir|Almatı|Türkçe|Қазақша|Русский|English|\+90|\+7)/;

    const checkStr = (raw: string, tag: string) => {
      const s = raw.replace(/\s+/g, ' ').trim();
      if (!s || s.length < 3 || s.length > 180) return;
      if (ignoreRe.test(s)) return;
      // Ignore pure Cyrillic (RU/KK) unless mixed with Turkish specific chars or Turkish words
      const hasTurkishOnlyChar = /[ğĞşŞıİ]/.test(s);
      const hasTurkishWord = trKeywordRe.test(s);
      if ((hasTurkishOnlyChar || hasTurkishWord) && !seen.has(s)) {
        // Filter out known city/brand/currency names and test-fixture user-entered data (names/companies/coupons/audit targets)
        if (/^(Türk Lirası|TRY ₺ — Türk Lirası|İstanbul|İzmir|Almatı|Şanlıurfa|Taşkent|Çimkent|Şarm El-Şeyh|Türkiye|Kazakistan|Astana Sky|Infinitive|Air Astana|Turkish Airlines|Pegasus|AJet|SunExpress|SCAT|Özgür Şahin|İrem Çelik|Gökhan Ünal|Elif Yıldız|Yıldız|Kerem Aydın|Test Ekip Acente|Operasyon Ekip|Ekip|QA Audit 500 TL İndirim|TKF-|FT[A-Z0-9]{6}:)/i.test(s)) {
          return;
        }
        seen.add(s);
        leaks.push(`[${tag}] ${s}`);
      }
      // Unused check silence
      void trCharsRe;
    };

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
      if (parent.closest('[data-no-i18n="true"]')) continue;
      const style = window.getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      checkStr(node.textContent || '', tag.toLowerCase());
    }

    root.querySelectorAll('input[placeholder], select option').forEach((el) => {
      if (el.closest('[data-no-i18n="true"]')) return;
      if (el.tagName === 'INPUT') {
        checkStr(el.getAttribute('placeholder') || '', 'placeholder');
      } else if (el.tagName === 'OPTION') {
        checkStr(el.textContent || '', 'option');
      }
    });

    return leaks;
  }, scopeSelector);
}

test.describe('8. Görsel Uyum (320-1440px), Erişilebilirlik, 200% Zoom ve Tam Dil Geçişi (TR->RU->EN->KK)', () => {
  test('320px header logo/lang overlap & search tabs overflow + hero map focusability + modal Escape/focus return + 200% zoom', async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      try { sessionStorage.setItem('flytoaspan_splash_seen', '1'); } catch { /* ignore */ }
    });

    // 1. 320px Header logo vs quick-pill overlap & search tabs clipping
    await page.setViewportSize({ width: 320, height: 667 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    const mobile320Metrics = await page.evaluate(() => {
      const logo = document.querySelector<HTMLElement>('header .brand-logo-btn, header img');
      const quickPill = document.querySelector<HTMLElement>('.mobile-header-actions, .mobile-quick-pill');
      const tabsBar = document.querySelector<HTMLElement>('.u4-tabs-bar');
      const logoRect = logo?.getBoundingClientRect();
      const pillRect = quickPill?.getBoundingClientRect();
      let headerOverlapPx = 0;
      if (logoRect && pillRect && logoRect.width > 0 && pillRect.width > 0) {
        headerOverlapPx = Math.max(0, Math.min(logoRect.right, pillRect.right) - Math.max(logoRect.left, pillRect.left));
      }
      const tabsOverflowPx = tabsBar ? tabsBar.scrollWidth - tabsBar.clientWidth : 0;
      const cardEl = document.querySelector<HTMLElement>('.u4-card');
      const cardRect = cardEl?.getBoundingClientRect();
      const cardRightOverflowPx = cardRect ? Math.max(0, Math.round(cardRect.right - window.innerWidth)) : 0;
      const docOverflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;

      // Hero map focusable elements check
      const mapEl = document.querySelector('.hero-geo-map');
      const mapFocusableCount = mapEl
        ? mapEl.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').length
        : -1;

      return {
        docOverflowX,
        headerOverlapPx: Math.round(headerOverlapPx),
        tabsOverflowPx: Math.round(tabsOverflowPx),
        cardRightOverflowPx,
        mapFocusableCount,
      };
    });

    if (testInfo.project.name === 'chrome') {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'home-320-header-tabs.png'), fullPage: false });
    }

    expect(mobile320Metrics.docOverflowX).toBeLessThanOrEqual(2);
    expect(mobile320Metrics.headerOverlapPx).toBe(0);
    expect(mobile320Metrics.cardRightOverflowPx).toBeLessThanOrEqual(2);
    expect(mobile320Metrics.mapFocusableCount).toBe(0);
    expect.soft(mobile320Metrics.tabsOverflowPx, `320px search tabs overflow by ${mobile320Metrics.tabsOverflowPx}px`).toBeLessThanOrEqual(2);

    // 2. Desktop 1440px: Auth modal Escape key & focus restoration check
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const loginTrigger = page.getByRole('button', { name: /Giriş Yap/i }).first();
    await loginTrigger.focus();
    await loginTrigger.click();
    await expect(page.locator('.modal-card')).toBeVisible();

    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const closedByEscape = await page.locator('.modal-card').isHidden();
    if (!closedByEscape) {
      await page.locator('.modal-card .drawer-close').click();
    }
    await page.waitForTimeout(150);
    const focusReturnedToTrigger = await page.evaluate(() => {
      const el = document.activeElement;
      return Boolean(el && /Giriş Yap/i.test(el.textContent || ''));
    });

    // 3. 200% Zoom simulation (720px CSS viewport width representing 1440px @ 200% zoom)
    await page.setViewportSize({ width: 720, height: 450 });
    await page.goto(`/ucus-ara?from=IST&to=AYT&depart=${isoOffset(15)}&type=oneway&adults=1&children=0&infants=0&cabin=Ekonomi`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    const zoom200Overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    // 4. Tablet landscape 1024x768 screenshot
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    if (testInfo.project.name === 'chrome') {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'home-tablet-landscape-1024.png'), fullPage: false });
    }

    expect.soft(closedByEscape, 'Auth modal does NOT close when pressing Escape key').toBe(true);
    expect.soft(focusReturnedToTrigger, 'Focus does NOT return to trigger button after closing Auth modal').toBe(true);
    expect.soft(zoom200Overflow, `200% zoom (720x450) horizontal overflow: ${zoom200Overflow}px`).toBeLessThanOrEqual(4);
  });

  test('Full 4-language audit: Customer site (TR->RU->EN->KK) + Admin Panel all 10 sections & sub-tabs in RU/EN/KK + RU mobile layout', async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      try { sessionStorage.setItem('flytoaspan_splash_seen', '1'); } catch { /* ignore */ }
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    const leakReport: {
      customerRU: Record<string, string[]>;
      customerEN: Record<string, string[]>;
      customerKK: Record<string, string[]>;
      adminRU: Record<string, string[]>;
      adminEN: Record<string, string[]>;
      adminKK: Record<string, string[]>;
      ruMobileOverflow: Record<string, number>;
      numberFormatInEN: string;
    } = {
      customerRU: {},
      customerEN: {},
      customerKK: {},
      adminRU: {},
      adminEN: {},
      adminKK: {},
      ruMobileOverflow: {},
      numberFormatInEN: '',
    };

    // 1. Check Customer Site in RU, EN, KK (including AuthModals corporate tab!)
    for (const lang of ['RU', 'EN', 'KK'] as const) {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.evaluate((l) => localStorage.setItem('flytoaspan_lang_v1', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(250);

      const targetMap = lang === 'RU' ? leakReport.customerRU : lang === 'EN' ? leakReport.customerEN : leakReport.customerKK;

      targetMap['home'] = await findTurkishLeaks(page);

      if (lang === 'EN') {
        leakReport.numberFormatInEN = (await page.locator('#firsat-radari .deal-price').first().innerText().catch(() => '')).trim();
      }

      // Open Auth Modal -> Register -> Corporate tab
      await page.locator('header .btn-gold-nav').click();
      await page.locator('.modal-card .uf-cabin-btn').nth(1).click();
      await page.waitForTimeout(150);
      targetMap['auth-corporate-register'] = await findTurkishLeaks(page, '.modal-card');
      await page.locator('.modal-card .drawer-close').click();

      // Check Subpages
      for (const [key, path] of [
        ['booking-ops', '/bilet-islemleri'],
        ['checkin', '/online-check-in'],
        ['campaigns', '/kampanyalar'],
        ['help', '/yardim'],
        ['tours', '/turlar'],
      ] as const) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(200);
        targetMap[key] = await findTurkishLeaks(page, 'main');
      }
    }

    // 2. Check Russian Mobile Layout (320px & 390px) for horizontal overflow
    await page.evaluate(() => localStorage.setItem('flytoaspan_lang_v1', 'RU'));
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 844 });
      for (const [key, path] of [
        ['home', '/'],
        ['flights', `/ucus-ara?from=IST&to=AYT&depart=${isoOffset(15)}&type=oneway&adults=1&children=0&infants=0&cabin=Ekonomi`],
        ['booking-ops', '/bilet-islemleri'],
      ] as const) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(350);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        leakReport.ruMobileOverflow[`${key}-${w}px`] = ov;
      }
      if (testInfo.project.name === 'chrome' && w === 390) {
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(250);
        await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'home-mobile-390-ru.png'), fullPage: false });
      }
    }

    // 3. Admin Panel full TR -> RU -> EN -> KK sweep across ALL 10 sections + Finance sub-tabs + Agents sub-tabs!
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/yonetim', { waitUntil: 'domcontentloaded' });
    await page.locator('.adm-lang-btn', { hasText: 'TR' }).click();
    await page.fill('#admin-portal-email', ADMIN_EMAIL);
    await page.fill('#admin-portal-pass', ADMIN_PASS);
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('.panel-nav-list')).toBeVisible({ timeout: 10_000 });

    const sectionIds = ['dashboard', 'bookings', 'checkin', 'finance', 'analytics', 'pricing', 'deals', 'inventory', 'coupons', 'agents', 'apis'] as const;

    for (const lang of ['RU', 'EN', 'KK'] as const) {
      await page.locator('.adm-lang-btn', { hasText: lang }).click();
      await page.waitForTimeout(250);
      const targetMap = lang === 'RU' ? leakReport.adminRU : lang === 'EN' ? leakReport.adminEN : leakReport.adminKK;

      for (let i = 0; i < sectionIds.length; i++) {
        const secId = sectionIds[i];
        await page.locator('.panel-nav-list .panel-nav-btn').nth(i).click();
        await page.waitForTimeout(220);
        const leaks = await findTurkishLeaks(page, '.panel-workspace');
        if (leaks.length > 0) targetMap[secId] = leaks;

        if (lang === 'RU' && secId === 'bookings' && testInfo.project.name === 'chrome') {
          await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'admin-bookings-ru-1440.png'), fullPage: false });
        }
        if (lang === 'EN' && secId === 'analytics' && testInfo.project.name === 'chrome') {
          await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'admin-analytics-1440.png'), fullPage: false });
        }

        if (secId === 'finance') {
          const tabCount = await page.locator('.adm-subtab-bar [role="tab"]').count();
          for (let t = 0; t < tabCount; t++) {
            await page.locator('.adm-subtab-bar [role="tab"]').nth(t).click();
            await page.waitForTimeout(180);
            const subLeaks = await findTurkishLeaks(page, '.panel-content');
            if (subLeaks.length > 0) targetMap[`finance-tab-${t + 1}`] = subLeaks;
          }
        }
        if (secId === 'agents') {
          const tabCount = await page.locator('.adm-subtab-bar [role="tab"]').count();
          for (let t = 0; t < tabCount; t++) {
            await page.locator('.adm-subtab-bar [role="tab"]').nth(t).click();
            await page.waitForTimeout(150);
            const subLeaks = await findTurkishLeaks(page, '.panel-content');
            if (subLeaks.length > 0) targetMap[`agents-tab-${t + 1}`] = subLeaks;
          }
        }
      }
    }

    // Admin RU on mobile 390px screenshot & overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.adm-lang-btn', { hasText: 'RU' }).click();
    await page.waitForTimeout(250);
    const adminRuMobileOv = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    leakReport.ruMobileOverflow['admin-390px'] = adminRuMobileOv;
    if (testInfo.project.name === 'chrome') {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'admin-mobile-390-ru.png'), fullPage: false });
    }

    if (testInfo.project.name === 'chrome') {
      mkdirSync(resolve('test-results'), { recursive: true });
      writeFileSync(resolve('test-results/i18n-audit-report.json'), JSON.stringify(leakReport, null, 2));
    }

    const totalAdminRuLeaks = Object.values(leakReport.adminRU).reduce((s, arr) => s + arr.length, 0);
    const totalCustomerRuLeaks = Object.values(leakReport.customerRU).reduce((s, arr) => s + arr.length, 0);

    expect.soft(totalAdminRuLeaks, `Admin Panel RU mode still has ${totalAdminRuLeaks} untranslated Turkish UI strings across ${Object.keys(leakReport.adminRU).length} screens (see test-results/i18n-audit-report.json)`).toBe(0);
    expect.soft(totalCustomerRuLeaks, `Customer Site RU mode still has ${totalCustomerRuLeaks} untranslated Turkish UI strings (see test-results/i18n-audit-report.json)`).toBe(0);
    expect.soft(adminRuMobileOv, `Admin RU mobile 390px horizontal overflow: ${adminRuMobileOv}px`).toBeLessThanOrEqual(2);
  });
});
