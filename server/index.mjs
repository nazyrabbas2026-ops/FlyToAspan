import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { createApi, normalizeEmail, checkPassword, resolveSignupPreview } from './api.mjs';
import { createAccount, openDatabase } from './store.mjs';
import { requireDistinctProductionKeys } from './crypto.mjs';
import { startDailyXmlShowcaseScheduler } from './xml-showcase.mjs';

const production = process.env.NODE_ENV === 'production';
if (production) {
  const configuredOrigin = process.env.FLYTOASPAN_ORIGIN;
  const origin = configuredOrigin ? new URL(configuredOrigin) : null;
  if (origin?.protocol !== 'https:' || configuredOrigin !== origin.origin) {
    throw new Error('Canlı ortamda FLYTOASPAN_ORIGIN tam HTTPS kökeni olmalıdır.');
  }
  requireDistinctProductionKeys();
}

const signupPreview = resolveSignupPreview();
const buildDirectory = resolve(process.env.FLYTOASPAN_DIST || 'dist');
const db = openDatabase();
const api = createApi({ db, signupPreview });
if (!signupPreview) startDailyXmlShowcaseScheduler(db);

// Optional zero-shell initial Super Admin bootstrap for Docker / Render
if (process.env.FLYTOASPAN_ADMIN_EMAIL && process.env.FLYTOASPAN_ADMIN_PASSWORD) {
  try {
    const email = normalizeEmail(process.env.FLYTOASPAN_ADMIN_EMAIL);
    const password = checkPassword(process.env.FLYTOASPAN_ADMIN_PASSWORD, 12);
    const created = await createAccount(db, {
      email,
      password,
      role: 'admin',
      roleLabel: 'Süper Admin',
      firstName: 'FlyToAspan',
      lastName: 'Yönetici',
      phone: '',
      accountType: 'individual',
    });
    if (created) console.log(`FlyToAspan: Initial Super Admin created (${email})`);
  } catch (err) {
    console.error('Admin bootstrap skipped:', err.message);
  }
}

// Optional personal Developer + Analyst account bootstrap (e.g. Nazyr — read-only analytics/ops/finance, no delete/refund/role-grant)
if (process.env.FLYTOASPAN_DEV_ANALYST_EMAIL && process.env.FLYTOASPAN_DEV_ANALYST_PASSWORD) {
  try {
    const email = normalizeEmail(process.env.FLYTOASPAN_DEV_ANALYST_EMAIL);
    const password = checkPassword(process.env.FLYTOASPAN_DEV_ANALYST_PASSWORD, 12);
    const created = await createAccount(db, {
      email,
      password,
      role: 'member',
      roleLabel: 'Geliştirici + Analist',
      status: 'active',
      permissions: ['bookings.view_all', 'analytics.view', 'finance.view'],
      firstName: process.env.FLYTOASPAN_DEV_ANALYST_NAME || 'Nazyr',
      lastName: 'Geliştirici-Analist',
      phone: '',
      accountType: 'individual',
    });
    if (created) console.log(`FlyToAspan: Developer + Analyst account created (${email})`);
  } catch (err) {
    console.error('Dev/Analyst bootstrap skipped:', err.message);
  }
}

const KNOWN_SPA_PATHS = new Set([
  '/',
  '/ucus-ara',
  '/otel-ara',
  '/turlar',
  '/kampanyalar',
  '/online-check-in',
  '/yardim',
  '/hakkimizda',
  '/hizmetler',
  '/bilet-islemleri',
  '/hesabim',
  '/yonetim',
  '/gelistirici',
  '/yasal/kullanim-kosullari',
  '/yasal/kvkk',
  '/yasal/iptal-ve-iade',
  '/yasal/ticari-iletisim',
  '/yasal/cerezler',
  '/kvkk',
  '/gizlilik',
  '/kullanim-kosullari',
  '/cerez-politikasi',
]);

const pageMetadata = new Map([
  ['/hakkimizda', ['Hakkımızda', 'FlyToAspan ve Infinitive Travel hakkında bilgi alın.']],
  ['/hizmetler', ['Seyahat hizmetleri', 'Uçuş, otel ve paket tur hizmetlerimizi inceleyin.']],
  ['/kampanyalar', ['Kampanyalar', 'FlyToAspan seyahat kampanyalarını inceleyin.']],
  ['/online-check-in', ['Online Check-In', 'Havayolunuzun check-in sayfasını bulun.']],
  ['/yardim', ['Yardım ve Sıkça Sorulan Sorular', 'FlyToAspan destek kanallarına ve seyahatle ilgili sıkça sorulan sorulara ulaşın.']],
  ['/bilet-islemleri', ['Bilet İşlemleri', 'Rezervasyon kodunuzla biletinizi sorgulayın ve işlem seçeneklerini inceleyin.']],
]);
const privateOrSearchRoutes = new Set(['/hesabim', '/yonetim', '/gelistirici', '/ucus-ara', '/otel-ara', '/turlar']);
const metadataOrigin = process.env.FLYTOASPAN_ORIGIN || 'https://flytoaspan.com';

function addPageMetadata(html, path, metadata) {
  const title = metadata[0] + ' | FlyToAspan';
  const description = metadata[1];
  const canonical = new URL(path, metadataOrigin).href;
  return html
    .replace(/<title>[^<]*<\/title>/, '<title>' + title + '</title>')
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/i, (_, start) => start + description)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*/i, (_, start) => start + canonical)
    .replace(/(<meta\s+(?:property="og:title"|name="twitter:title")\s+content=")[^"]*/gi, (_, start) => start + title)
    .replace(/(<meta\s+(?:property="og:description"|name="twitter:description")\s+content=")[^"]*/gi, (_, start) => start + description)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*/i, (_, start) => start + canonical);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

const server = createServer({ requestTimeout: 20_000, headersTimeout: 10_000 }, async (req, res) => {
  try {
    if (await api(req, res)) return;
    const rawPath = new URL(req.url ?? '/', 'http://localhost').pathname;
    const normalizedPath = rawPath.replace(/\/+$/, '') || '/';
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const isAsset = (/^\/(?:assets|images)\/[A-Za-z0-9._-]+$/.test(rawPath) || ['/manifest.json', '/robots.txt', '/sitemap.xml'].includes(rawPath)) && !rawPath.endsWith('/..');
    const isPage = !isAsset && /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/i.test(rawPath)
      && !/^\/(api|assets|images)(\/|$)/i.test(rawPath);
    if (!isAsset && !isPage) {
      res.writeHead(404).end();
      return;
    }
    const route = normalizedPath.toLowerCase();
    const isKnownRoute = isAsset || KNOWN_SPA_PATHS.has(route);
    const file = resolve(buildDirectory, isAsset ? '.' + rawPath : 'index.html');
    const info = await stat(file);
    if (!info.isFile()) {
      res.writeHead(404).end();
      return;
    }
    const headers = {
      'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https://open.er-api.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      'Cache-Control': rawPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (process.env.NODE_ENV === 'production') {
      headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
    }
    if (isPage && (!isKnownRoute || privateOrSearchRoutes.has(route) || (signupPreview && route === '/kampanyalar'))) {
      headers['X-Robots-Tag'] = 'noindex';
    }
    const metadata = isPage && pageMetadata.get(route);
    if (metadata) {
      const html = addPageMetadata(await readFile(file, 'utf8'), route, metadata);
      headers['Content-Length'] = Buffer.byteLength(html);
      res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : html);
      return;
    }
    // Serve index.html with genuine HTTP 404 status for unknown routes so browsers, SEO, and clients see 404 + friendly 404 page
    res.writeHead(isKnownRoute ? 200 : 404, headers);
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    if (!res.headersSent) res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    else res.destroy();
  }
});

const port = Number(process.env.PORT || 4178);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => {
  console.log(`FlyToAspan: http://${host}:${port}`);
});
