import { CHARTER_NOTICE_VERSION } from './flight-type.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApi, resolveSignupPreview } from './api.mjs';
import { runXmlShowcaseSync } from './xml-showcase.mjs';
import { createAccount, openDatabase, recoverPanelMfa } from './store.mjs';
import { computeTotpCode } from './crypto.mjs';
import { trustedProxyIps } from './network.mjs';

function startTestServer(options = {}) {
  const db = openDatabase(':memory:');
  const api = createApi({ db, ...options });
  const server = createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(404).end();
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        db,
        server,
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(() => { db.close(); done(); })),
      });
    });
  });
}

async function call(origin, path, { method = 'GET', body, cookie, originHeader = origin } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET' && originHeader) headers.Origin = originHeader;
  const res = await fetch(`${origin}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie')?.split(';')[0] ?? null;
  const json = await res.json();
  return { status: res.status, json, cookie: setCookie, rawCookieHeader: res.headers.get('set-cookie') ?? '' };
}

test('New members verify email once before password-only login', async (t) => {
  const publicOrigin = 'https://flytoaspan.example';
  let mail;
  const env = await startTestServer({
    publicOrigin,
    requireMemberEmailVerification: true,
    sendSecurityMail: async (message) => { mail = message; return { sent: true }; },
  });
  t.after(() => env.close());
  const credentials = { email: 'verified@example.com', password: 'StrongPassword2026!' };
  const post = (path, body) => call(env.origin, path, { method: 'POST', body, originHeader: publicOrigin });
  const registration = await post('/api/auth/register', {
    ...credentials, firstName: 'Aylin', lastName: 'Karahan', phone: '+905314606175',
  });
  assert.equal(registration.status, 201);
  assert.equal(registration.cookie, null);
  assert.equal(mail.to, credentials.email);
  const link = new URL(mail.html.match(/href="([^"]+)"/)[1]);
  assert.equal(link.origin, publicOrigin);
  const path = link.pathname + link.search;
  assert.equal((await fetch(env.origin + path)).status, 200);
  assert.equal((await post('/api/auth/login', credentials)).status, 403);
  const confirm = () => fetch(env.origin + path, { method: 'POST', headers: { Origin: publicOrigin } });
  assert.equal((await confirm()).status, 200);
  assert.equal((await confirm()).status, 400);
  assert.equal((await post('/api/auth/login', credentials)).status, 200);
});

test('FlyToAspan API & Security Suite', async (t) => {
  const env = await startTestServer();
  t.after(() => env.close());

  await t.test('GET /api/fx returns TRY, USD, EUR, KZT, RUB rates', async () => {
    const res = await call(env.origin, '/api/fx');
    assert.equal(res.status, 200);
    assert.equal(res.json.rates.TRY, 1);
    assert.ok(res.json.rates.USD > 0 && res.json.rates.EUR > 0 && res.json.rates.KZT > 0 && res.json.rates.RUB > 0);
  });

  await t.test('CSRF Origin check rejects cross-origin POST with 403', async () => {
    const res = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: 'XYZ123', surname: 'YILMAZ' },
      originHeader: 'https://evil.example',
    });
    assert.equal(res.status, 403);
  });

  let memberACookie = '';
  let memberBCookie = '';
  let bookingPnr = '';
  let bookingId = '';

  await t.test('Member registration, HttpOnly cookie, booking creation & strict PNR lookup', async () => {
    const regA = await call(env.origin, '/api/auth/register', {
      method: 'POST',
      body: {
        email: 'aylin@example.com',
        password: 'StrongPassword2026!',
        firstName: 'Aylin',
        lastName: 'Karahan',
        phone: '+905314606175',
        accountType: 'individual',
      },
    });
    assert.equal(regA.status, 201);
    assert.match(regA.rawCookieHeader, /HttpOnly/i);
    memberACookie = regA.cookie;

    const bk = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberACookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) ↔ Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410 · Eco Fly',
        date: '2026-12-10',
        returnDate: '2026-12-15',
        passenger: 'Aylin Karahan',
        lookupSurname: 'Karahan',
        price: 3450,
      },
    });
    assert.equal(bk.status, 201);
    bookingPnr = bk.json.booking.pnr;
    bookingId = bk.json.booking.id;
    assert.match(bookingPnr, /^FT[2-9A-HJ-NP-Z]{6}$/);

    // Duplicate click with same idempotencyKey returns exact same PNR (deduplicated)
    const idem1 = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberACookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        date: '2026-12-12',
        passenger: 'Aylin Karahan',
        lookupSurname: 'Karahan',
        price: 1900,
        idempotencyKey: 'idem-key-double-click-001',
      },
    });
    const idem2 = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberACookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        date: '2026-12-12',
        passenger: 'Aylin Karahan',
        lookupSurname: 'Karahan',
        price: 1900,
        idempotencyKey: 'idem-key-double-click-001',
      },
    });
    assert.equal(idem1.status, 201);
    assert.equal(idem2.status, 200);
    assert.equal(idem2.json.deduplicated, true);
    assert.equal(idem2.json.booking.pnr, idem1.json.booking.pnr);

    // Exact match -> 200
    const okLookup = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: bookingPnr, surname: 'KARAHAN' },
    });
    assert.equal(okLookup.status, 200);
    assert.equal(okLookup.json.booking.pnr, bookingPnr);

    // Wrong surname -> 404
    const badSurname = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: bookingPnr, surname: 'YILMAZ' },
    });
    assert.equal(badSurname.status, 404);

    // Fake PNR -> 404
    const fakePnr = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: 'XYZ123', surname: 'KARAHAN' },
    });
    assert.equal(fakePnr.status, 404);
  });

  await t.test('Cross-user isolation: Member B cannot see or cancel Member A booking', async () => {
    const regB = await call(env.origin, '/api/auth/register', {
      method: 'POST',
      body: {
        email: 'mert@example.com',
        password: 'AnotherStrongPass2026!',
        firstName: 'Mert',
        lastName: 'Demir',
        phone: '+905310000000',
        accountType: 'individual',
      },
    });
    assert.equal(regB.status, 201);
    memberBCookie = regB.cookie;

    const listB = await call(env.origin, '/api/bookings', { cookie: memberBCookie });
    assert.equal(listB.status, 200);
    assert.equal(listB.json.bookings.length, 0);

    const cancelOther = await call(env.origin, `/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      cookie: memberBCookie,
    });
    assert.equal(cancelOther.status, 404);
  });

  await t.test('Admin RBAC, pricing update & audit log', async () => {
    // Member forbidden from admin endpoints
    const memberAdminTry = await call(env.origin, '/api/admin/bookings', { cookie: memberACookie });
    assert.equal(memberAdminTry.status, 403);

    // Create real admin in SQLite & login
    await createAccount(env.db, {
      email: 'ops@flytoaspan.com',
      password: 'AdminSuperSecret2026!',
      role: 'admin',
      firstName: 'Ops',
      lastName: 'Admin',
      phone: '',
      accountType: 'individual',
    });
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.cookie;

    const pricingRes = await call(env.origin, '/api/admin/pricing', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { domesticAddTRY: 210, centralAsiaPercent: 8, intlPercent: 6, hotelPercent: 9, transferAddTRY: 180 },
    });
    assert.equal(pricingRes.status, 200);

    const auditRes = await call(env.origin, '/api/admin/audit', { cookie: adminCookie });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.json.logs.some((l) => l.action === 'admin:pricing_update'));

    // Admin manual FX override & reset
    const fxOverride = await call(env.origin, '/api/admin/fx', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { usdTry: 52.5, eurTry: 57.0, tryKzt: 9.25, tryRub: 1.75 },
    });
    assert.equal(fxOverride.status, 200);
    assert.equal(fxOverride.json.manual, true);
    const fxAfter = await call(env.origin, '/api/fx');
    assert.equal(fxAfter.json.manual, true);
    assert.equal(fxAfter.json.rates.KZT, 9.25);

    const fxReset = await call(env.origin, '/api/admin/fx', { method: 'DELETE', cookie: adminCookie });
    assert.equal(fxReset.status, 200);
    assert.equal(fxReset.json.manual, false);

    // Admin real users listing & role promotion
    const usersRes = await call(env.origin, '/api/admin/users', { cookie: adminCookie });
    assert.equal(usersRes.status, 200);
    const aylin = usersRes.json.users.find((u) => u.email === 'aylin@example.com');
    assert.ok(aylin);
    const promoteRes = await call(env.origin, `/api/admin/users/${aylin.id}/role`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { role: 'admin' },
    });
    assert.equal(promoteRes.status, 200);
    assert.equal(promoteRes.json.user.role, 'admin');

    // Admin Hotels & Transfers catalog CRUD
    const trSave = await call(env.origin, '/api/admin/catalog/transfers', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        revision: 0,
        items: [{ id: 'tr-1', city: 'ASTANA', vehicle: 'Mercedes V-Class VIP', route: 'NQZ → Merkez', capacity: '1-4', baggage: '4', price: 1850, active: true }],
      },
    });
    assert.equal(trSave.status, 200);
    assert.equal(trSave.json.entry.items.length, 1);
  });

  await t.test('SaaS B2B: Corporate pending signup, Admin approve+password, tenant isolation & instant session wipe', async () => {
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.cookie;

    // 1. Corporate applicant signs up WITHOUT password -> pending status, no session cookie
    const corpReg = await call(env.origin, '/api/auth/register', {
      method: 'POST',
      body: {
        email: 'satis@astanasky.kz',
        firstName: 'Aida',
        lastName: 'Nurlanova',
        companyName: 'Astana Sky Turizm',
        phone: '+77015554433',
        accountType: 'corporate',
      },
    });
    assert.equal(corpReg.status, 201);
    assert.equal(corpReg.json.pending, true);
    assert.equal(corpReg.json.user, null);

    // 2. Pending user cannot log in -> 403
    const pendingTry = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'satis@astanasky.kz', password: 'AnyPassword12345!' },
    });
    assert.equal(pendingTry.status, 403);

    // 3. Admin sees pending user, approves with password + permissions (auto-creates org)
    const usersList = await call(env.origin, '/api/admin/users', { cookie: adminCookie });
    const aida = usersList.json.users.find((u) => u.email === 'satis@astanasky.kz');
    assert.ok(aida);
    assert.equal(aida.status, 'pending');

    const approveRes = await call(env.origin, `/api/admin/users/${aida.id}/approve`, {
      method: 'POST',
      cookie: adminCookie,
      body: {
        password: 'AidaCorpPassword2026!',
        permissions: ['flights.sell', 'bookings.view_org', 'bookings.manage'],
      },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.user.status, 'active');
    assert.ok(approveRes.json.user.organizationId);
    const orgId = approveRes.json.user.organizationId;

    // 4. Approved corporate staff logs in with Admin-assigned password
    const staffLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'satis@astanasky.kz', password: 'AidaCorpPassword2026!' },
    });
    assert.equal(staffLogin.status, 200);
    const staffCookie = staffLogin.cookie;
    assert.ok(staffCookie);

    // 5. Staff creates a booking and can ONLY see their own org's booking (NOT Member A's booking)
    const staffBk = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: staffCookie,
      body: {
        type: 'Uçak',
        title: 'Almatı (ALA) → İstanbul (IST)',
        subtitle: 'Air Astana · KC911',
        date: '2026-12-20',
        passenger: 'Nurlan Bek',
        passengersDetail: [
          {
            fullName: 'Nurlan Bek',
            documentType: 'pasaport',
            tcOrPassport: 'KZ9988776',
            nationality: 'Kazakistan',
            passportCountry: 'Kazakistan',
            passportIssueDate: '2021-05-14',
            passportExpiryDate: '2031-05-14',
            birthDate: '1991-05-14',
            gender: 'Erkek',
            paxType: 'Yetişkin',
          },
        ],
        contactEmail: 'nurlan@example.kz',
        contactPhone: '+7 701 555 44 33',
        providerSource: 'Kompas Tour (XML)',
        netCostTRY: 6450,
        profitTRY: 750,
        lookupSurname: 'Bek',
        price: 7200,
      },
    });
    assert.equal(staffBk.status, 201);

    const staffList = await call(env.origin, '/api/admin/bookings', { cookie: staffCookie });
    assert.equal(staffList.status, 200);
    assert.equal(staffList.json.bookings.length, 1);
    assert.equal(staffList.json.bookings[0].pnr, staffBk.json.booking.pnr);

    // Staff CANNOT access Super Admin only endpoints (/api/admin/users) -> 403
    const staffForbidden = await call(env.origin, '/api/admin/users', { cookie: staffCookie });
    assert.equal(staffForbidden.status, 403);

    // 6. Suspending the Organization immediately invalidates staff's active session
    const suspendOrg = await call(env.origin, `/api/admin/organizations/${orgId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'suspended' },
    });
    assert.equal(suspendOrg.status, 200);
    assert.equal(suspendOrg.json.organization.status, 'suspended');

    const afterSuspend = await call(env.origin, '/api/admin/bookings', { cookie: staffCookie });
    assert.equal(afterSuspend.status, 401);

    // Suspended org user cannot log back in -> 403
    const reloginBlocked = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'satis@astanasky.kz', password: 'AidaCorpPassword2026!' },
    });
    assert.equal(reloginBlocked.status, 403);
  });

  await t.test('Finance & CRM: Income/Expense ledger, CRM tasks CRUD & seller/org booking JOIN', async () => {
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.cookie;

    // 1. Admin bookings include JOINed sellerName & organizationName
    const allBookings = await call(env.origin, '/api/admin/bookings', { cookie: adminCookie });
    assert.equal(allBookings.status, 200);
    const aidaBooking = allBookings.json.bookings.find((b) => b.passenger === 'Nurlan Bek');
    assert.ok(aidaBooking);
    assert.equal(aidaBooking.sellerName, 'Aida Nurlanova');
    assert.equal(aidaBooking.organizationName, 'Astana Sky Turizm');
    assert.equal(aidaBooking.providerSource, 'Kompas Tour (XML)');
    assert.equal(aidaBooking.netCostTRY, 6450);
    assert.equal(aidaBooking.profitTRY, 750);
    assert.equal(aidaBooking.contactEmail, 'nurlan@example.kz');
    assert.equal(aidaBooking.contactPhone, '+7 701 555 44 33');
    assert.equal(aidaBooking.passengersDetail?.length, 1);
    assert.equal(aidaBooking.passengersDetail?.[0]?.tcOrPassport, 'KZ9988776');

    // 2. Finance income/expense CRUD
    const addExp = await call(env.origin, '/api/admin/finance', {
      method: 'POST',
      cookie: adminCookie,
      body: { type: 'expense', category: 'Reklam & Pazarlama', title: 'Google Ads Kasım', amount: 4500, entryDate: '2026-11-24' },
    });
    assert.equal(addExp.status, 201);
    assert.equal(addExp.json.entry.amount, 4500);

    const listFin = await call(env.origin, '/api/admin/finance', { cookie: adminCookie });
    assert.equal(listFin.status, 200);
    assert.equal(listFin.json.entries.length, 1);

    const delFin = await call(env.origin, `/api/admin/finance/${addExp.json.entry.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delFin.status, 200);

    // 3. CRM tasks CRUD
    const addTask = await call(env.origin, '/api/admin/crm/tasks', {
      method: 'POST',
      cookie: adminCookie,
      body: { title: 'Astana Sky limit görüşmesi', customerName: 'Astana Sky Turizm', pnr: aidaBooking.pnr, dueDate: '2026-11-25', priority: 'high' },
    });
    assert.equal(addTask.status, 201);
    assert.equal(addTask.json.task.status, 'open');

    const doneTask = await call(env.origin, `/api/admin/crm/tasks/${addTask.json.task.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'done' },
    });
    assert.equal(doneTask.status, 200);
    assert.equal(doneTask.json.task.status, 'done');

    const delTask = await call(env.origin, `/api/admin/crm/tasks/${addTask.json.task.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delTask.status, 200);
  });

  await t.test('B2B Cari Limit auto-deduction, 402 block, payment, Saved Passengers, Price Alerts & Tours', async () => {
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    const adminCookie = adminLogin.cookie;

    // 1. Create org with 10.000 TL credit limit & approve corporate agent into it
    const orgRes = await call(env.origin, '/api/admin/organizations', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'B2B Cari Test Acente', type: 'agency', creditLimitTRY: 10000, allowedModules: ['flights', 'tours'] },
    });
    assert.equal(orgRes.status, 201);
    const orgId = orgRes.json.organization.id;

    await call(env.origin, '/api/auth/register', {
      method: 'POST',
      body: { email: 'cari@test.com', firstName: 'Can', lastName: 'Yilmaz', companyName: 'B2B Cari Test Acente', phone: '+905310001122', accountType: 'corporate' },
    });
    const usersList = await call(env.origin, '/api/admin/users', { cookie: adminCookie });
    const can = usersList.json.users.find((u) => u.email === 'cari@test.com');
    await call(env.origin, `/api/admin/users/${can.id}/approve`, {
      method: 'POST',
      cookie: adminCookie,
      body: { password: 'CariAgentPass2026!', organizationId: orgId, permissions: ['flights.sell', 'tours.sell', 'bookings.view_own'] },
    });
    const agentLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'cari@test.com', password: 'CariAgentPass2026!' },
    });
    const agentCookie = agentLogin.cookie;

    // 2. Book 7.000 TL tour -> succeeds & deducts from Cari Limit
    const tourBk = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: agentCookie,
      body: { type: 'Tur', title: 'Kapadokya Balon Turu', subtitle: '2 Gece', date: '2026-12-18', passenger: 'Can Yilmaz', lookupSurname: 'Yilmaz', price: 7000 },
    });
    assert.equal(tourBk.status, 201);

    // 3. Second booking of 5.000 TL exceeds 10.000 TL limit -> 402 Payment Required!
    const overLimit = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: agentCookie,
      body: { type: 'Uçak', title: 'IST → ALA', subtitle: 'KC912', date: '2026-12-20', passenger: 'Can Yilmaz', lookupSurname: 'Yilmaz', price: 5000 },
    });
    assert.equal(overLimit.status, 402);

    // 4. Admin records 4.000 TL payment -> usedCredit drops to 3.000 TL, ledger has 2 rows
    const payRes = await call(env.origin, `/api/admin/organizations/${orgId}/payment`, {
      method: 'POST',
      cookie: adminCookie,
      body: { amount: 4000, description: 'EFT Tahsilat' },
    });
    assert.equal(payRes.status, 201);
    assert.equal(payRes.json.organization.usedCreditTRY, 3000);
    assert.equal(payRes.json.organization.remainingCreditTRY, 7000);

    const ledgerRes = await call(env.origin, `/api/admin/organizations/${orgId}/ledger`, { cookie: adminCookie });
    assert.equal(ledgerRes.status, 200);
    assert.equal(ledgerRes.json.entries.length, 2);

    // 5. Persistent Saved Passengers & Price Alerts
    const paxAdd = await call(env.origin, '/api/passengers', {
      method: 'POST',
      cookie: agentCookie,
      body: { fullName: 'Can Yilmaz', tcOrPassport: '12345678901', birthDate: '1992-05-14' },
    });
    assert.equal(paxAdd.status, 201);
    const paxList = await call(env.origin, '/api/passengers', { cookie: agentCookie });
    assert.equal(paxList.json.passengers.length, 1);

    const alertAdd = await call(env.origin, '/api/alerts', {
      method: 'POST',
      cookie: agentCookie,
      body: { route: 'IST → ALA', target: 5800 },
    });
    assert.equal(alertAdd.status, 201);
    const alertList = await call(env.origin, '/api/alerts', { cookie: agentCookie });
    assert.equal(alertList.json.alerts.length, 1);

    // 6. Health check endpoint
    const health = await call(env.origin, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);

    // 7. CRM Quote creation & 1-click convert to live booking + PNR
    const qCreate = await call(env.origin, '/api/admin/crm/quotes', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        customerName: 'Mehmet Arslan',
        customerPhone: '+905310002233',
        type: 'Uçak',
        title: 'İstanbul (IST) → Almatı (ALA)',
        details: 'Air Astana · 2 Yetişkin',
        travelDate: '2026-12-22',
        price: 13800,
      },
    });
    assert.equal(qCreate.status, 201);
    assert.match(qCreate.json.quote.quoteNo, /^TKF-/);

    const qConv = await call(env.origin, `/api/admin/crm/quotes/${qCreate.json.quote.id}/convert`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(qConv.status, 201);
    assert.equal(qConv.json.quote.status, 'Onaylandı');
    assert.ok(qConv.json.booking.pnr);
    assert.equal(qConv.json.quote.convertedPnr, qConv.json.booking.pnr);

    // 8. Public catalog sync (coupons, operator XML pricing, manual flights) & sub-agent RBAC
    const opSave = await call(env.origin, '/api/admin/catalog/operators', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        revision: 0,
        items: [
          { id: 'op-funsun', operator: 'FUN&SUN', product: 'Uçak Bileti', markupType: 'NET', markupValue: 0, active: true },
          { id: 'op-kompas', operator: 'Kompas Tour', product: 'Uçak Bileti', markupType: 'EUR', markupValue: 10, active: true },
        ],
      },
    });
    assert.equal(opSave.status, 200);

    const mfSave = await call(env.origin, '/api/admin/catalog/flights', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        revision: 0,
        items: [
          {
            id: 'mf-1',
            airline: 'SCAT Airlines',
            airlineCode: 'DV',
            flightNumber: 'DV781',
            fromCode: 'AYT',
            toCode: 'ALA',
            departTime: '23:15',
            arriveTime: '06:40',
            duration: '5s 25d',
            baggage: '20 kg + 8 kg',
            serviceType: 'Чартерный рейс',
            cabinBaggage: '1 parça',
            arrivalDate: '2026-12-05',
            durationMinutes: 325,
            stops: 0,
            priceTRY: 6200,
            quota: 8,
            operator: 'FUN&SUN',
            active: true,
          },
        ],
      },
    });
    assert.equal(mfSave.status, 200);
    const [savedFlight] = mfSave.json.entry.items;
    assert.equal(savedFlight.flightType, 'charter');
    assert.equal(savedFlight.cabinBaggage, '1 parça');
    assert.equal(savedFlight.arrivalDate, '2026-12-05');
    assert.equal(savedFlight.durationMinutes, 325);
    assert.equal(savedFlight.stops, 0);

    const pubCat = await call(env.origin, '/api/catalog');
    assert.equal(pubCat.status, 200);
    assert.equal(pubCat.json.catalog.operators.length, 2);
    assert.equal(pubCat.json.catalog.flights.length, 1);
    assert.equal(pubCat.json.catalog.flights[0].flightNumber, 'DV781');

    // Sub-agent with bookings.cancel_request CAN submit 'İptal Talebi', CANNOT force 'İptal Edildi' or edit FX
    const grantCancelReq = await call(env.origin, `/api/admin/users/${can.id}/permissions`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { permissions: ['flights.sell', 'bookings.view_own', 'bookings.cancel_request'] },
    });
    assert.equal(grantCancelReq.status, 200);

    const subBooking = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: agentCookie,
      body: {
        type: 'Uçak',
        title: 'Antalya (AYT) → Almatı (ALA)',
        subtitle: 'SCAT Airlines · DV781',
        date: '2026-12-28',
        passenger: 'Yusuf Coşkun',
        lookupSurname: 'Coşkun',
        price: 3000,
        departTime: '23:15',
        arriveTime: '06:40',
        flightNumber: 'DV781',
        charterNoticeVersion: CHARTER_NOTICE_VERSION,
        airline: 'SCAT Airlines',
        baggage: '20 kg + 8 kg',
      },
    });
    assert.equal(subBooking.status, 201);
    assert.equal(subBooking.json.booking.departTime, '23:15');
    assert.equal(subBooking.json.booking.arriveTime, '06:40');

    const subCancelReq = await call(env.origin, `/api/admin/bookings/${subBooking.json.booking.id}`, {
      method: 'PATCH',
      cookie: agentCookie,
      body: { status: 'İptal Talebi' },
    });
    assert.equal(subCancelReq.status, 200);
    assert.equal(subCancelReq.json.booking.status, 'İptal Talebi');

    // Regression: Sub-agent creating booking via /api/admin/bookings MUST persist after refresh,
    // appear in both /api/admin/bookings AND /api/bookings (Rezervasyonlarım), and allow İptal Talebi!
    const subPanelBk = await call(env.origin, '/api/admin/bookings', {
      method: 'POST',
      cookie: agentCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Almatı (ALA)',
        subtitle: 'Air Astana · KC918',
        date: '2026-12-29',
        passenger: 'Jalia Coşkun',
        lookupSurname: 'Coşkun',
        price: 1500,
      },
    });
    assert.equal(subPanelBk.status, 201);
    const panelBkId = subPanelBk.json.booking.id;

    const subAdminListAfter = await call(env.origin, '/api/admin/bookings', { cookie: agentCookie });
    assert.ok(subAdminListAfter.json.bookings.some((b) => b.id === panelBkId));

    const subMemberListAfter = await call(env.origin, '/api/bookings', { cookie: agentCookie });
    assert.ok(subMemberListAfter.json.bookings.some((b) => b.id === panelBkId));

    const subPanelCancelReq = await call(env.origin, `/api/admin/bookings/${panelBkId}`, {
      method: 'PATCH',
      cookie: agentCookie,
      body: { status: 'İptal Talebi' },
    });
    assert.equal(subPanelCancelReq.status, 200);
    assert.equal(subPanelCancelReq.json.booking.status, 'İptal Talebi');

    const subForceCancel = await call(env.origin, `/api/admin/bookings/${subBooking.json.booking.id}`, {
      method: 'PATCH',
      cookie: agentCookie,
      body: { status: 'İptal Edildi' },
    });
    assert.equal(subForceCancel.status, 403);

    const subFxTry = await call(env.origin, '/api/admin/fx', {
      method: 'PATCH',
      cookie: agentCookie,
      body: { usdTry: 10, eurTry: 10, tryKzt: 10, tryRub: 10 },
    });
    assert.equal(subFxTry.status, 403);

    // Turkish I/İ/Ş/Ç surname lookup normalization (Check 14 regression guard)
    const trLookupUpper = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: subBooking.json.booking.pnr, surname: 'COSKUN' },
    });
    assert.equal(trLookupUpper.status, 200);
    assert.equal(trLookupUpper.json.booking.pnr, subBooking.json.booking.pnr);
  });

  await t.test('Concurrency Stress & Full Booking->CancelRequest->Cancel->Refund Lifecycle', async () => {
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    const adminCookie = adminLogin.cookie;

    // 1. Two simultaneous requests with the SAME idempotencyKey -> must deduplicate to 1 PNR
    const sharedKey = 'idem-double-click-race-2026';
    const [race1, race2] = await Promise.all([
      call(env.origin, '/api/bookings', {
        method: 'POST',
        body: {
          type: 'Uçak',
          title: 'İstanbul (IST) → Almatı (ALA)',
          subtitle: 'Air Astana · KC918',
          date: '2026-12-20',
          passenger: 'Ali Veli',
          lookupSurname: 'Veli',
          price: 7010,
          idempotencyKey: sharedKey,
        },
      }),
      call(env.origin, '/api/bookings', {
        method: 'POST',
        body: {
          type: 'Uçak',
          title: 'İstanbul (IST) → Almatı (ALA)',
          subtitle: 'Air Astana · KC918',
          date: '2026-12-20',
          passenger: 'Ali Veli',
          lookupSurname: 'Veli',
          price: 7010,
          idempotencyKey: sharedKey,
        },
      }),
    ]);
    assert.ok(race1.status === 201 || race1.status === 200);
    assert.ok(race2.status === 201 || race2.status === 200);
    assert.equal(race1.json.booking.pnr, race2.json.booking.pnr);

    // 2. Two different passengers booking the EXACT same flight at the EXACT same time
    const [paxA, paxB] = await Promise.all([
      call(env.origin, '/api/bookings', {
        method: 'POST',
        body: {
          type: 'Uçak',
          title: 'Antalya (AYT) → Almatı (ALA)',
          subtitle: 'Turkish Airlines · TK3200',
          date: '2026-12-15',
          passenger: 'Murat Şahin',
          lookupSurname: 'Şahin',
          price: 14450,
        },
      }),
      call(env.origin, '/api/bookings', {
        method: 'POST',
        body: {
          type: 'Uçak',
          title: 'Antalya (AYT) → Almatı (ALA)',
          subtitle: 'Turkish Airlines · TK3200',
          date: '2026-12-15',
          passenger: 'Elena Petrova',
          lookupSurname: 'Petrova',
          price: 14450,
        },
      }),
    ]);
    assert.equal(paxA.status, 201);
    assert.equal(paxB.status, 201);
    assert.notEqual(paxA.json.booking.pnr, paxB.json.booking.pnr);

    // 3. Full Lifecycle: Onaylandı -> İptal Talebi -> İptal Edildi -> İade Edildi
    const bId = paxA.json.booking.id;
    const stepReq = await call(env.origin, `/api/admin/bookings/${bId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'İptal Talebi' },
    });
    assert.equal(stepReq.status, 200);
    assert.equal(stepReq.json.booking.status, 'İptal Talebi');

    const stepCancel = await call(env.origin, `/api/admin/bookings/${bId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'İptal Edildi' },
    });
    assert.equal(stepCancel.status, 200);
    assert.equal(stepCancel.json.booking.status, 'İptal Edildi');

    const stepRefund = await call(env.origin, `/api/admin/bookings/${bId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'İade Edildi' },
    });
    assert.equal(stepRefund.status, 200);
    assert.equal(stepRefund.json.booking.status, 'İade Edildi');

    // Turkish surname lookup still works after status transitions (SAHIN -> Şahin)
    const lookupAfter = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: paxA.json.booking.pnr, surname: 'SAHIN' },
    });
    assert.equal(lookupAfter.status, 200);
    assert.equal(lookupAfter.json.booking.status, 'İade Edildi');
    assert.equal(lookupAfter.json.booking.passenger, 'Murat Şahin');
    assert.equal(lookupAfter.json.booking.price, 14450);

    // Public PNR+Surname Cancel Request (works for unregistered guests, B2C & corporate!)
    const guestCancelOk = await call(env.origin, '/api/bookings/lookup-cancel', {
      method: 'POST',
      body: { pnr: paxB.json.booking.pnr, surname: 'PETROVA' },
    });
    assert.equal(guestCancelOk.status, 200);
    assert.equal(guestCancelOk.json.booking.status, 'İptal Talebi');
  });

  await t.test('Exhaustive 15-Permission RBAC Matrix (Every Checkbox Verified ON vs OFF)', async () => {
    const adminLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ops@flytoaspan.com', password: 'AdminSuperSecret2026!' },
    });
    const adminCookie = adminLogin.cookie;

    // Create a dedicated test staff user
    const orgR = await call(env.origin, '/api/admin/organizations', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'RBAC Matrix Acente', type: 'agency', creditLimitTRY: 500000, allowedModules: ['flights', 'hotels', 'transfers', 'tours'] },
    });
    const orgId = orgR.json.organization.id;

    await call(env.origin, '/api/auth/register', {
      method: 'POST',
      body: { email: 'rbac15@test.com', firstName: 'Rbac', lastName: 'Tester', companyName: 'RBAC Matrix Acente', phone: '+905310009988', accountType: 'corporate' },
    });
    const uList = await call(env.origin, '/api/admin/users', { cookie: adminCookie });
    const staff = uList.json.users.find((u) => u.email === 'rbac15@test.com');
    await call(env.origin, `/api/admin/users/${staff.id}/approve`, {
      method: 'POST',
      cookie: adminCookie,
      body: { password: 'RbacMatrixPass2026!', organizationId: orgId, permissions: ['flights.sell'] },
    });
    const staffLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'rbac15@test.com', password: 'RbacMatrixPass2026!' },
    });
    const sCookie = staffLogin.cookie;

    const setPerms = async (perms) => {
      const r = await call(env.origin, `/api/admin/users/${staff.id}/permissions`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { permissions: perms },
      });
      assert.equal(r.status, 200);
    };

    // 1-4: flights.sell, hotels.sell, transfers.sell, tours.sell
    await setPerms(['flights.sell']);
    const sellFlightOk = await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Uçak', title: 'IST → ALA', subtitle: 'KC', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 2000 },
    });
    assert.equal(sellFlightOk.status, 201);
    const sellHotelDeny = await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Otel', title: 'Rixos', subtitle: '2g', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 2000 },
    });
    assert.equal(sellHotelDeny.status, 403);
    const sellTransferDeny = await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Transfer', title: 'IST → Taksim', subtitle: 'VIP', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 1200 },
    });
    assert.equal(sellTransferDeny.status, 403);
    const sellTourDeny = await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Tur', title: 'Kapadokya', subtitle: '2g', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 3000 },
    });
    assert.equal(sellTourDeny.status, 403);

    await setPerms(['flights.sell', 'hotels.sell', 'transfers.sell', 'tours.sell']);
    assert.equal((await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Otel', title: 'Rixos', subtitle: '2g', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 2000 },
    })).status, 201);
    assert.equal((await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Transfer', title: 'IST → Taksim', subtitle: 'VIP', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 1200 },
    })).status, 201);
    assert.equal((await call(env.origin, '/api/admin/bookings', {
      method: 'POST', cookie: sCookie,
      body: { type: 'Tur', title: 'Kapadokya', subtitle: '2g', date: '2026-12-20', passenger: 'Test Pax', lookupSurname: 'Pax', price: 3000 },
    })).status, 201);

    // 5-6: bookings.view_own vs none vs bookings.view_org
    const listWithoutView = await call(env.origin, '/api/admin/bookings', { cookie: sCookie });
    assert.equal(listWithoutView.json.bookings.length, 0);

    await setPerms(['bookings.view_own']);
    const listWithOwn = await call(env.origin, '/api/admin/bookings', { cookie: sCookie });
    assert.ok(listWithOwn.json.bookings.length >= 4);

    // 7-8: bookings.cancel_request vs bookings.manage
    const bkId = sellFlightOk.json.booking.id;
    assert.equal((await call(env.origin, `/api/admin/bookings/${bkId}`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'İptal Talebi' },
    })).status, 403);

    await setPerms(['bookings.view_own', 'bookings.cancel_request']);
    assert.equal((await call(env.origin, `/api/admin/bookings/${bkId}`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'İptal Talebi' },
    })).status, 200);
    assert.equal((await call(env.origin, `/api/admin/bookings/${bkId}`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'İptal Edildi' },
    })).status, 403);

    await setPerms(['bookings.view_own', 'bookings.manage']);
    assert.equal((await call(env.origin, `/api/admin/bookings/${bkId}`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'İptal Edildi' },
    })).status, 200);
    assert.equal((await call(env.origin, `/api/admin/bookings/${bkId}`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'İade Edildi' },
    })).status, 200);

    // 9: flights.manual (separate from inventory.manage!)
    assert.equal((await call(env.origin, '/api/admin/catalog/flights', {
      method: 'PUT', cookie: sCookie, body: { revision: 1, items: [] },
    })).status, 403);
    await setPerms(['flights.manual']);
    const mfRev = (await call(env.origin, '/api/admin/catalog', { cookie: sCookie })).json.catalog.flights?.revision ?? 0;
    assert.equal((await call(env.origin, '/api/admin/catalog/flights', {
      method: 'PUT', cookie: sCookie, body: { revision: mfRev, items: [] },
    })).status, 200);
    // flights.manual alone CANNOT edit hotels!
    assert.equal((await call(env.origin, '/api/admin/catalog/hotels', {
      method: 'PUT', cookie: sCookie, body: { revision: 0, items: [] },
    })).status, 403);

    // 10: inventory.manage (hotels/transfers/tours, CANNOT edit flights!)
    await setPerms(['inventory.manage']);
    const hRev = (await call(env.origin, '/api/admin/catalog', { cookie: sCookie })).json.catalog.hotels?.revision ?? 0;
    assert.equal((await call(env.origin, '/api/admin/catalog/hotels', {
      method: 'PUT', cookie: sCookie, body: { revision: hRev, items: [] },
    })).status, 200);
    assert.equal((await call(env.origin, '/api/admin/catalog/flights', {
      method: 'PUT', cookie: sCookie, body: { revision: mfRev + 1, items: [] },
    })).status, 403);

    // 11: pricing.edit
    assert.equal((await call(env.origin, '/api/admin/pricing', {
      method: 'PATCH', cookie: sCookie, body: { domesticAddTRY: 200, centralAsiaPercent: 7, intlPercent: 5, hotelPercent: 8, transferAddTRY: 150 },
    })).status, 403);
    await setPerms(['pricing.edit']);
    assert.equal((await call(env.origin, '/api/admin/pricing', {
      method: 'PATCH', cookie: sCookie, body: { domesticAddTRY: 200, centralAsiaPercent: 7, intlPercent: 5, hotelPercent: 8, transferAddTRY: 150 },
    })).status, 200);

    // 12: fx.manage
    assert.equal((await call(env.origin, '/api/admin/fx', {
      method: 'PATCH', cookie: sCookie, body: { usdTry: 51, eurTry: 56, tryKzt: 9, tryRub: 1.6 },
    })).status, 403);
    await setPerms(['fx.manage']);
    assert.equal((await call(env.origin, '/api/admin/fx', {
      method: 'PATCH', cookie: sCookie, body: { usdTry: 51, eurTry: 56, tryKzt: 9, tryRub: 1.6 },
    })).status, 200);

    // 13: coupons.manage
    assert.equal((await call(env.origin, '/api/admin/catalog/coupons', {
      method: 'PUT', cookie: sCookie, body: { revision: 0, items: [] },
    })).status, 403);
    await setPerms(['coupons.manage']);
    const cRev = (await call(env.origin, '/api/admin/catalog', { cookie: sCookie })).json.catalog.coupons?.revision ?? 0;
    assert.equal((await call(env.origin, '/api/admin/catalog/coupons', {
      method: 'PUT', cookie: sCookie, body: { revision: cRev, items: [] },
    })).status, 200);

    // 14-15: apis.manage (providers CRUD & server-info) + team.manage
    assert.equal((await call(env.origin, '/api/admin/catalog/providers', {
      method: 'PUT', cookie: sCookie, body: { revision: 0, items: [] },
    })).status, 403);
    await setPerms(['apis.manage']);
    const pSave = await call(env.origin, '/api/admin/catalog/providers', {
      method: 'PUT',
      cookie: sCookie,
      body: {
        revision: 0,
        items: [{
          id: 'prov-test-1',
          name: 'Kompas XML',
          protocol: 'SAMO XML',
          category: 'Tur Operatörü',
          apiUrl: 'https://online.kompastour.com/export/default.php',
          xmlFeedUrl: 'https://online.kompastour.com/export/flights.xml',
          apiKey: 'secret-key-123',
          username: 'infinitive',
          password: 'secret-password',
          agentCode: 'KMP-01',
          docsUrl: 'https://doku.samo.ru',
          whitelistIp: '1.2.3.4',
          mode: 'Test / Sandbox',
          active: true,
        }],
      },
    });
    assert.equal(pSave.status, 200);
    // Security check: providers (with API keys/passwords) MUST NEVER leak on public GET /api/catalog!
    const pubCatCheck = await call(env.origin, '/api/catalog');
    assert.equal(pubCatCheck.status, 200);
    assert.equal('providers' in pubCatCheck.json.catalog, false);
    // SSRF guard: localhost test URL must be rejected with 400
    const ssrfTry = await call(env.origin, '/api/admin/providers/test', {
      method: 'POST', cookie: sCookie, body: { url: 'https://127.0.0.1:8080/secret' },
    });
    assert.equal(ssrfTry.status, 400);

    // team.manage (users & orgs allowed, role promotion to admin still 403!)
    assert.equal((await call(env.origin, '/api/admin/users', { cookie: sCookie })).status, 403);
    await setPerms(['team.manage']);
    assert.equal((await call(env.origin, '/api/admin/users', { cookie: sCookie })).status, 200);
    assert.equal((await call(env.origin, '/api/admin/organizations', { cookie: sCookie })).status, 200);
    // Privilege escalation guard: team.manage CANNOT promote to Super Admin, suspend Super Admin,
    // self-escalate permissions, read API provider secrets, or alter org credit/discount/payments!
    assert.equal((await call(env.origin, `/api/admin/users/${staff.id}/role`, {
      method: 'PATCH', cookie: sCookie, body: { role: 'admin' },
    })).status, 403);
    const adminRow = uList.json.users.find((u) => u.role === 'admin');
    assert.equal((await call(env.origin, `/api/admin/users/${adminRow.id}/status`, {
      method: 'PATCH', cookie: sCookie, body: { status: 'suspended' },
    })).status, 403);
    assert.equal((await call(env.origin, `/api/admin/users/${staff.id}/permissions`, {
      method: 'PATCH', cookie: sCookie, body: { permissions: ['apis.manage', 'fx.manage'] },
    })).status, 403);
    assert.equal((await call(env.origin, `/api/admin/organizations/${orgId}`, {
      method: 'PATCH', cookie: sCookie, body: { creditLimitTRY: 9999999, discountPercent: 25 },
    })).status, 403);
    assert.equal((await call(env.origin, `/api/admin/organizations/${orgId}/payment`, {
      method: 'POST', cookie: sCookie, body: { amount: 5000, description: 'Fake payment' },
    })).status, 403);
    const staffCat = await call(env.origin, '/api/admin/catalog', { cookie: sCookie });
    assert.equal(staffCat.status, 200);
    assert.equal('providers' in staffCat.json.catalog, false);

    // Expired passport date validation guard
    const expiredPassRes = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'Antalya (AYT) → Almatı (ALA)',
        subtitle: 'Air Astana · KC912',
        date: '2026-12-30',
        passenger: 'Test Yolcu',
        lookupSurname: 'Yolcu',
        price: 6500,
        passengersDetail: [{
          fullName: 'Test Yolcu',
          documentType: 'pasaport',
          tcOrPassport: 'U12345678',
          passportIssueDate: '2016-01-01',
          passportExpiryDate: '2026-01-01',
        }],
      },
    });
    assert.equal(expiredPassRes.status, 400);

    // Charter flight detection: MUST reject missing passport / non-Latin name; MUST allow valid Charter passport; Regular flight works normally!
    const charterNoPass = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'Antalya (AYT) → Almatı (ALA)',
        subtitle: 'SCAT Airlines Charter · DV5241',
        airline: 'SCAT Airlines Charter',
        providerSource: 'Kompas / SAMO Charter XML',
        isCharter: true,
        charterNoticeVersion: CHARTER_NOTICE_VERSION,
        date: '2026-12-30',
        passenger: 'Jalia Coskun',
        lookupSurname: 'Coskun',
        price: 6200,
        passengersDetail: [{ fullName: 'Jalia Coskun', documentType: 'kimlik' }],
      },
    });
    assert.equal(charterNoPass.status, 400);

    const charterNonLatin = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'Antalya (AYT) → Almatı (ALA)',
        subtitle: 'SCAT Airlines Charter · DV5241',
        airline: 'SCAT Airlines Charter',
        isCharter: true,
        charterNoticeVersion: CHARTER_NOTICE_VERSION,
        date: '2026-12-30',
        passenger: 'Jalia Coşkun',
        lookupSurname: 'Coşkun',
        price: 6200,
        passengersDetail: [{
          fullName: 'Jalia Coşkun',
          documentType: 'pasaport',
          tcOrPassport: 'U12345678',
          birthDate: '1994-08-21',
          passportIssueDate: '2022-05-01',
          passportExpiryDate: '2032-05-01',
        }],
      },
    });
    assert.equal(charterNonLatin.status, 400);

    const charterValid = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'Antalya (AYT) → Almatı (ALA)',
        subtitle: 'SCAT Airlines Charter · DV5241',
        airline: 'SCAT Airlines Charter',
        providerSource: 'Kompas / SAMO Charter XML',
        isCharter: true,
        charterNoticeVersion: CHARTER_NOTICE_VERSION,
        date: '2026-12-30',
        passenger: 'JALIA COSKUN',
        lookupSurname: 'COSKUN',
        price: 6200,
        passengersDetail: [{
          fullName: 'JALIA COSKUN',
          documentType: 'pasaport',
          tcOrPassport: 'U12345678',
          nationality: 'Kazakistan',
          passportCountry: 'Kazakistan',
          birthDate: '1994-08-21',
          passportIssueDate: '2022-05-01',
          passportExpiryDate: '2032-05-01',
          passportIssuer: 'MVD RK',
        }],
      },
    });
    assert.equal(charterValid.status, 201);
    assert.equal(charterValid.json.booking.charterAcceptance.version, CHARTER_NOTICE_VERSION);
    assert.ok(charterValid.json.booking.charterAcceptance.acceptedAt <= Date.now());

    const regularValid = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        airline: 'Turkish Airlines',
        providerSource: 'BookingAgora / BiletBank B2B XML',
        isCharter: false,
        date: '2026-12-30',
        passenger: 'Ayşe Yılmaz',
        lookupSurname: 'Yılmaz',
        price: 1850,
        passengersDetail: [{ fullName: 'Ayşe Yılmaz', documentType: 'kimlik' }],
      },
    });
    assert.equal(regularValid.status, 201);

    // 16: Automated Daily XML Showcase Sync (5 cheapest hotels 1-per-country & 4 tours from 4 countries)
    const xmlSync = await call(env.origin, '/api/admin/xml-showcase/sync', {
      method: 'POST', cookie: adminCookie, body: {},
    });
    assert.equal(xmlSync.status, 200);
    assert.equal(xmlSync.json.hotels.length, 5);
    assert.equal(xmlSync.json.tours.length, 4);
    assert.equal(new Set(xmlSync.json.hotels.map((h) => h.country)).size, 5);
    assert.equal(new Set(xmlSync.json.tours.map((t) => t.country)).size, 4);
    const xmlStatus = await call(env.origin, '/api/admin/xml-showcase/status', { cookie: adminCookie });
    assert.equal(xmlStatus.status, 200);
    assert.equal(xmlStatus.json.status.intervalHours, 24);
    assert.equal(xmlStatus.json.hotels.length, 5);
    assert.equal(xmlStatus.json.tours.length, 4);

    // 17: Auto Check-In & Seat Assignment (250 TL) + Super Admin Check-In Control endpoint
    const autoBk = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        airline: 'Turkish Airlines',
        flightNumber: 'TK2410',
        departTime: '08:15',
        date: '2026-12-18',
        passenger: 'Mehmet Kaya',
        lookupSurname: 'Kaya',
        price: 2100,
        autoCheckin: true,
        autoCheckinFeeTRY: 250,
      },
    });
    assert.equal(autoBk.status, 201);
    assert.equal(autoBk.json.booking.autoCheckin, true);
    assert.equal(autoBk.json.booking.autoCheckinFeeTRY, 250);
    assert.equal(autoBk.json.booking.checkinStatus, 'pending');

    const checkinUpdate = await call(env.origin, `/api/admin/bookings/${autoBk.json.booking.id}/checkin`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: {
        checkinStatus: 'completed',
        assignedSeat: '14A',
        sendEmail: true,
        recipientEmail: 'mehmet.kaya@example.com',
        lang: 'TR',
        boardingPass: {
          seat: '14A',
          passengerSeats: [{ fullName: 'Mehmet Kaya', seat: '14A', seqNo: '042' }],
          airlinePnr: 'TK99AB',
          terminal: 'T2 Dış Hatlar',
          gate: '204',
          boardingTime: '07:35',
          gateCloseTime: '07:55',
          boardingGroup: 'Grup 2',
          sequenceNo: '042',
          baggageDropNote: 'Bagaj teslim 205 kontuarı.',
        },
      },
    });
    assert.equal(checkinUpdate.status, 200);
    assert.equal(checkinUpdate.json.booking.checkinStatus, 'completed');
    assert.equal(checkinUpdate.json.booking.assignedSeat, '14A');
    assert.equal(checkinUpdate.json.booking.boardingPass.gate, '204');
    assert.equal(checkinUpdate.json.booking.boardingPass.boardingTime, '07:35');
    assert.equal(checkinUpdate.json.booking.boardingPass.sentToEmail, 'mehmet.kaya@example.com');
    assert.equal(checkinUpdate.json.email.requested, true);
    assert.ok(checkinUpdate.json.email.previewHtml.includes('14A'));
    assert.ok(checkinUpdate.json.email.previewHtml.includes('204'));
    assert.ok(checkinUpdate.json.email.previewHtml.includes('07:35'));
    assert.ok(checkinUpdate.json.email.previewHtml.includes('TK99AB'));
    // Real scannable 2D QR image (PNG data URL) & proper IATA 792 BCBP payload
    assert.ok(checkinUpdate.json.email.previewHtml.includes('data:image/png;base64,'), 'Expected real 2D QR PNG in boarding pass email');
    assert.ok(checkinUpdate.json.booking.boardingPass.bcbpString.startsWith('M1KAYA/MEHMET'), 'Expected standard IATA 792 BCBP string');

    // Official airline QR image upload support
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const officialQrUpload = await call(env.origin, `/api/admin/bookings/${autoBk.json.booking.id}/checkin`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: {
        checkinStatus: 'completed',
        assignedSeat: '28C',
        sendEmail: true,
        recipientEmail: 'mehmet.kaya@example.com',
        boardingPass: {
          seat: '28C',
          officialQrDataUrl: tinyPng,
          officialPassDataUrl: tinyPng,
          officialPassFileName: 'Pegasus_QR_28C.png',
          officialPassMime: 'image/png',
        },
      },
    });
    assert.equal(officialQrUpload.status, 200);
    assert.equal(officialQrUpload.json.booking.boardingPass.officialPassFileName, 'Pegasus_QR_28C.png');
    assert.ok(officialQrUpload.json.email.previewHtml.includes('Resmi Havayolu Barkodu'));

    // Validation: sendEmail=true without valid email must fail with 400
    const badEmailCheckin = await call(env.origin, `/api/admin/bookings/${autoBk.json.booking.id}/checkin`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { checkinStatus: 'completed', assignedSeat: '14A', sendEmail: true, recipientEmail: 'invalid-email' },
    });
    assert.equal(badEmailCheckin.status, 400);

    // Non-admin user must be rejected with 403 on /checkin endpoint
    const staffCheckinForbidden = await call(env.origin, `/api/admin/bookings/${autoBk.json.booking.id}/checkin`, {
      method: 'PATCH',
      cookie: sCookie,
      body: { checkinStatus: 'pending' },
    });
    assert.equal(staffCheckinForbidden.status, 403);
  });
});


test('Flight after-sales verifies access, deduplicates requests and records manual outcomes', async (t) => {
  const sent = [];
  const env = await startTestServer({ sendServiceMail: async (message) => {
    sent.push(message);
    return { sent: true };
  } });
  t.after(() => env.close());

  const login = async (email, role, permissions = []) => {
    const password = 'OperationsTest2026!';
    await createAccount(env.db, { email, password, role, permissions, firstName: 'Test', lastName: 'User', accountType: 'individual' });
    return (await call(env.origin, '/api/auth/login', { method: 'POST', body: { email, password } })).cookie;
  };
  const admin = await login('ops@example.test', 'admin');
  const analyst = await login('analyst@example.test', 'member', ['bookings.view_all', 'analytics.view']);
  const stranger = await login('guest@example.test', 'member');
  const booking = { pnr: 'FTTEST12', surname: 'Test' };
  env.db.prepare('INSERT INTO bookings (id, pnr, surname, status, details, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run('a'.repeat(32), booking.pnr, 'test', 'Onaylandı', JSON.stringify({
      type: 'Uçak', demo: false, contactEmail: 'customer@example.test', passenger: 'Private Passenger',
      contactPhone: '+900000000000', boardingPass: { bcbpString: 'PRIVATE-PASS' },
      legs: [{ direction: 'Gidiş' }, { direction: 'Dönüş' }], passengersDetail: [{ tcOrPassport: 'PRIVATE-DOC' }, {}],
    }), Date.now());
  const submit = (path, body, cookie) => call(env.origin, path, { method: 'POST', cookie, body });
  const queue = '/api/admin/booking-service';
  const list = '/api/booking-service/list';
  assert.deepEqual((await submit('/api/bookings/lookup', booking)).json.booking,
    { pnr: booking.pnr, type: 'Uçak', restricted: true });
  assert.equal((await submit('/api/bookings/lookup-cancel', booking)).status, 409);
  assert.equal((await submit(list, booking, stranger)).status, 403);
  assert.equal((await submit('/api/booking-service/access', { ...booking, pnr: 'FTNONE12' })).status, 200);
  assert.equal(sent.length, 0);
  assert.equal((await submit('/api/booking-service/access', booking)).status, 200);
  assert.equal((await submit('/api/booking-service/access', booking)).status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'customer@example.test');

  const code = sent[0].html.match(/<strong>([A-F0-9]{12})<\/strong>/)[1];
  const customer = { ...booking, code };
  const request = { ...customer, kind: 'refund', scope: 'return', passenger: 2 };
  const requests = '/api/booking-service/requests';
  assert.equal((await submit(requests, { ...request, passenger: 3 })).status, 400);
  const [first, duplicate] = await Promise.all([submit(requests, request), submit(requests, request)]);
  assert.equal(first.status, 200);
  assert.equal(first.json.request.id, duplicate.json.request.id);
  assert.equal(first.json.request.scope, 'return');
  assert.equal(first.json.request.passenger, 2);
  assert.equal((await submit(requests, { ...customer, kind: 'change', scope: 'all', requestedDate: '2027-02-30' })).status, 400);

  assert.equal((await call(env.origin, queue, { cookie: stranger })).status, 403);
  assert.equal((await call(env.origin, queue, { cookie: analyst })).json.requests.length, 1);
  const reported = await call(env.origin, '/api/admin/bookings', { cookie: analyst });
  assert.equal(reported.status, 200);
  assert.equal(reported.json.bookings[0].pnr, '••••ST12');
  assert.equal(reported.json.bookings[0].passenger, '—');
  for (const field of ['contactEmail', 'contactPhone', 'passengersDetail', 'boardingPass']) {
    assert.equal(reported.json.bookings[0][field], undefined);
  }
  assert.equal((await call(env.origin, '/api/admin/bookings/' + 'a'.repeat(32) + '/history', { cookie: analyst })).status, 403);
  assert.equal((await call(env.origin, '/api/admin/crm/quotes', { cookie: analyst })).status, 403);
  const members = await call(env.origin, '/api/admin/users', { cookie: analyst });
  assert.equal(members.status, 200);
  assert.ok(members.json.users.every((member) => !member.email.includes('@') && member.phone === ''));
  const loginActivity = await call(env.origin, '/api/admin/analytics?activity=1', { cookie: analyst });
  assert.ok(loginActivity.json.activity.accounts.length > 0);
  assert.ok(loginActivity.json.activity.accounts.every((account) => !account.email.includes('@')));

  const row = (await call(env.origin, queue, { cookie: admin })).json.requests[0];
  const update = (record, body, cookie = admin) =>
    call(env.origin, queue + '/' + record.id, { method: 'PATCH', cookie, body: { revision: record.revision, ...body } });
  assert.equal((await update(row, { status: 'in_review' }, analyst)).status, 403);
  const reviewed = await update(row, { status: 'in_review', feeKurus: 2500, refundKurus: 17500 });
  assert.equal(reviewed.status, 200);
  assert.equal((await update(row, { status: 'in_review' })).status, 409);
  const ready = reviewed.json.request;
  assert.equal((await update(ready, { status: 'completed', refundKurus: 17500, contacted: true })).status, 400);
  const completed = await update(ready, {
    status: 'completed', feeKurus: 2500, refundKurus: 17500, contacted: true, reference: 'POS-REF-1',
  });
  assert.equal(completed.status, 200);
  assert.equal((await call(env.origin, queue + '?closed=1', { cookie: admin })).json.requests.length, 1);
  const customerList = (await submit(list, customer)).json;
  assert.equal(customerList.hasReturn, true);
  assert.equal(customerList.passengerCount, 2);
  assert.equal(customerList.requests[0].refundKurus, 17500);
  assert.equal(customerList.requests[0].status, 'completed');
  assert.equal(customerList.requests[0].reference, undefined);

  for (const kind of ['schedule_change', 'ticketing_issue', 'payment_mismatch']) {
    const incident = await submit(queue, { pnr: booking.pnr, kind }, admin);
    assert.equal(incident.status, 200);
    const current = (await update(incident.json.request, { status: 'in_review' })).json.request;
    assert.equal((await update(current, { status: 'completed', reference: 'SUPPLIER-1' })).status, 400);
    assert.equal((await update(current, { status: 'completed', reference: 'SUPPLIER-1', contacted: true })).status, 200);
  }
  env.db.prepare('UPDATE booking_service_access SET expires_at = 0').run();
  assert.equal((await submit(list, customer)).status, 403);
});


test('Panel accounts enroll and rotate 2FA with fresh credentials; recovery revokes sessions', async (t) => {
  const notices = [];
  const env = await startTestServer({
    requirePanelMfa: true,
    sendSecurityMail: async (notice) => { notices.push(notice); return { sent: true }; },
  });
  t.after(() => env.close());
  const email = 'panel-mfa@example.test';
  const password = 'OperationsVerification2026!';
  const account = await createAccount(env.db, {
    email, password, role: 'admin', firstName: 'Test', lastName: 'Ops',
    phone: '', accountType: 'individual',
  });
  const post = (path, body, cookie) => call(env.origin, path, { method: 'POST', body, cookie });
  const login = (totpCode) => post('/api/auth/login', { email, password, totpCode });
  const queue = (cookie) => call(env.origin, '/api/admin/bookings', { cookie });
  const setup = (cookie, body) => post('/api/auth/2fa/setup', body, cookie);
  const enable = (cookie, code) => post('/api/auth/2fa/enable', { code }, cookie);

  const first = await login();
  const second = await login();
  assert.ok(first.cookie && second.cookie && first.cookie !== second.cookie);
  assert.equal(first.json.user.panelMfaRequired, true);
  const refreshed = await call(env.origin, '/api/session', { cookie: first.cookie });
  assert.equal(refreshed.json.user.panelMfaRequired, true);
  assert.equal((await queue(first.cookie)).status, 403);
  assert.equal((await setup(first.cookie, { password: 'wrong' })).status, 401);
  const enrollment = await setup(first.cookie, { password });
  assert.equal(enrollment.status, 200);
  const enrollmentCode = computeTotpCode(enrollment.json.secret);
  assert.equal((await enable(second.cookie, enrollmentCode)).status, 400);
  const enabled = await enable(first.cookie, enrollmentCode);
  assert.equal(enabled.status, 200);
  assert.equal(enabled.json.user.panelMfaRequired, false);
  assert.equal((await queue(enabled.cookie)).status, 200);
  assert.equal((await queue(second.cookie)).status, 401);
  assert.match(env.db.prepare('SELECT totp_secret FROM users WHERE id = ?').get(account.id).totp_secret, /^enc:v1:/);

  assert.equal((await setup(enabled.cookie, { password })).status, 401);
  assert.equal((await post('/api/auth/2fa/disable', { password }, enabled.cookie)).status, 403);
  const rotation = await setup(enabled.cookie, { password, currentCode: computeTotpCode(enrollment.json.secret) });
  assert.equal(rotation.status, 200);
  assert.equal((await login()).json.requires2fa, true);
  const priorFactor = await login(computeTotpCode(enrollment.json.secret));
  assert.equal(priorFactor.status, 200);
  const rotated = await enable(enabled.cookie, computeTotpCode(rotation.json.secret));
  assert.equal(rotated.status, 200);
  assert.equal((await queue(priorFactor.cookie)).status, 401);
  assert.equal((await queue(rotated.cookie)).status, 200);
  assert.equal((await login(computeTotpCode(rotation.json.secret))).status, 200);
  assert.deepEqual(notices.map(({ to }) => to), [email, email]);

  assert.equal(recoverPanelMfa(env.db, email), true);
  assert.equal((await queue(rotated.cookie)).status, 401);
  const afterRecovery = await login();
  assert.equal(afterRecovery.json.user.panelMfaRequired, true);
  assert.equal((await queue(afterRecovery.cookie)).status, 403);
});

test('Only a configured ingress peer can provide canonical request metadata', () => {
  const network = trustedProxyIps('127.0.0.1,::1');
  const req = (peer, headers, encrypted = false) => ({ socket: { remoteAddress: peer, encrypted }, headers });
  const canonical = { 'x-real-ip': '192.0.2.19', 'x-forwarded-proto': 'https', 'x-forwarded-for': '198.51.100.19' };
  assert.deepEqual(network.resolve(req('192.0.2.18', canonical)), { ip: '192.0.2.18', protocol: 'http' });
  assert.deepEqual(network.resolve(req('::ffff:127.0.0.1', canonical)), { ip: '192.0.2.19', protocol: 'https' });
  assert.deepEqual(network.resolve(req('::1', { 'x-real-ip': '192.0.2.1, 192.0.2.2' })), { ip: '::1', protocol: 'http' });
  assert.deepEqual(trustedProxyIps('').resolve(req('::1', canonical, true)), { ip: '::1', protocol: 'https' });
  assert.throws(() => trustedProxyIps('localhost'), /FLYTOASPAN_TRUSTED_PROXY_IPS/);
});


test('Catalog flight types require a recorded charter approval for the affected leg', async (t) => {
  const env = await startTestServer();
  t.after(() => env.close());
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const out = { id:'scheduled-1', flightNumber:'DV801', fromCode:'ALA', toCode:'AYT', flightDate:date };
  const inbound = { id:'charter-1', flightNumber:'DV802', fromCode:'AYT', toCode:'ALA', flightDate:date };
  env.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('catalog:flights', JSON.stringify({
    revision: 1,
    items: [
      { ...out, airline:'SCAT', flightType:'regular', active:true, priceTRY:6500 },
      { ...inbound, airline:'SCAT', serviceType:'Чартерный рейс', active:true, priceTRY:6500 },
    ],
  }));
  const body = {
    type: 'Uçak', title: 'Almatı (ALA) → Antalya (AYT)', subtitle: 'SCAT · DV801', airline: 'SCAT', date, price: 6500,
    passenger:'Test Yolcu', lookupSurname:'Yolcu',
    passengersDetail:[{
      fullName:'Test Yolcu', documentType:'pasaport', tcOrPassport:'TEST1234',
      birthDate:'1990-01-01', passportIssueDate:'2022-01-01', passportExpiryDate:'2030-01-01',
    }],
  };
  const scheduled = await call(env.origin,'/api/bookings',{ method:'POST', body:{ ...body, legs:[out] } });
  assert.equal(scheduled.status, 201, JSON.stringify(scheduled.json));
  assert.equal(scheduled.json.booking.charterAcceptance,undefined);

  const legs = [out, inbound];
  const mixed = {
    ...body, title: 'Almatı (ALA) ↔ Antalya (AYT)', legs, pricingContext: { legs },
    returnDate: date, isCharter: false, price: 13000,
  };
  for (const version of [undefined, 'charter-old']) {
    const declined = await call(env.origin,'/api/bookings',{ method:'POST', body:{ ...mixed, charterNoticeVersion:version } });
    assert.equal(declined.status,400);
    assert.match(declined.json.error || declined.json.message,/charter uçuş koşullarını/i);
  }

  const confirmed = await call(env.origin,'/api/bookings',{method:'POST',body:{ ...mixed, charterNoticeVersion:CHARTER_NOTICE_VERSION }});
  assert.equal(confirmed.status, 201, JSON.stringify(confirmed.json));
  const row = env.db.prepare('SELECT details FROM bookings WHERE id = ?').get(confirmed.json.booking.id);
  const acceptance = JSON.parse(row.details).charterAcceptance;
  assert.equal(acceptance.version,CHARTER_NOTICE_VERSION);
  assert.ok(Number.isSafeInteger(acceptance.acceptedAt));
});

test('Production rejects opening the demo checkout and preview keeps prepared catalog private', async (t) => {
  assert.equal(resolveSignupPreview({ NODE_ENV: 'production' }), true);
  assert.equal(resolveSignupPreview({ NODE_ENV: 'production', FLYTOASPAN_SIGNUP_PREVIEW: '1' }), true);
  assert.throws(() => resolveSignupPreview({ NODE_ENV: 'production', FLYTOASPAN_SIGNUP_PREVIEW: '0' }), /demo rezervasyon/i);
  assert.equal(resolveSignupPreview({ NODE_ENV: 'test' }), false);

  const env = await startTestServer({ signupPreview: true });
  t.after(() => env.close());
  const record = JSON.stringify({ revision: 5, items: [{ id: 'prepared-hotel' }] });
  env.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('catalog:hotels', record);
  const { json: session } = await call(env.origin, '/api/session');
  assert.equal(session.signupPreview, true);
  assert.deepEqual((await call(env.origin, '/api/catalog')).json.catalog, {});
  assert.equal((await call(env.origin, '/api/bookings', { method: 'POST', body: {} })).status, 403);

  const originalFetch = globalThis.fetch;
  const providerCatalog = [{ name: 'Test XML', active: true, mode: 'Aktif', xmlFeedUrl: 'https://provider.example.test/feed' }];
  env.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('catalog:providers', JSON.stringify({ items: providerCatalog }));
  globalThis.fetch = async () => new Response('<hotel><name>Foreign Hotel</name><city>Antalya</city><price>900</price><currency>USD</currency></hotel>');
  try {
    const rejected = await runXmlShowcaseSync(env.db, { allowDemoFallback: false });
    assert.equal(rejected.applied, false);
    assert.equal(env.db.prepare("SELECT value FROM settings WHERE key = 'catalog:hotels'").get().value, record);
    globalThis.fetch = async () => new Response('<hotel><name>Test Hotel</name><city>Antalya</city><price>1800,50</price><currency>TRY</currency></hotel>');
    const imported = await runXmlShowcaseSync(env.db, { allowDemoFallback: false });
    assert.equal(imported.applied, true);
    assert.equal(imported.status.autoEnabled, false);
    assert.deepEqual(imported.hotels.map(({ name, price }) => [name, price]), [['Test Hotel', 1801]]);
    assert.equal(env.db.prepare("SELECT value FROM settings WHERE key = 'catalog:tours'").get(), undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.deepEqual((await call(env.origin, '/api/catalog')).json.catalog, {});
});

test('Member password reset expires, is single-use and revokes old sessions', async (t) => {
  const publicOrigin = 'https://flytoaspan.example';
  const messages = [];
  const env = await startTestServer({
    publicOrigin,
    passwordRecoveryAvailable: true,
    sendSecurityMail: async (message) => { messages.push(message); return { sent: true }; },
  });
  t.after(() => env.close());
  const email = 'recovery@example.test';
  const password = 'StrongPassword2026!';
  const post = (path, body) => call(env.origin, path, { method: 'POST', body, originHeader: publicOrigin });
  const registration = await post('/api/auth/register', { email, password, firstName: 'Deneme', lastName: 'Yolcu', phone: '+905310000000' });
  assert.equal(registration.status, 201);
  const unknown = await post('/api/auth/password-reset-request', { email: 'missing@example.test' });
  assert.deepEqual(unknown.json, { ok: true });
  assert.equal(messages.length, 0);

  assert.deepEqual((await post('/api/auth/password-reset-request', { email })).json, unknown.json);
  const getToken = () => new URL(messages.at(-1).html.match(/href="([^"]*#parola-sifirla=[^"]+)"/)[1]).hash.split('=')[1];
  const expired = getToken();
  env.db.prepare('UPDATE users SET password_reset_until = 0 WHERE email = ?').run(email);
  assert.equal((await post('/api/auth/password-reset', { token: expired, password })).status, 400);

  await post('/api/auth/password-reset-request', { email });
  const token = getToken();
  const newPassword = 'NewPassword2026!';
  const [first, second] = await Promise.all([
    post('/api/auth/password-reset', { token, password: newPassword }),
    post('/api/auth/password-reset', { token, password: newPassword }),
  ]);
  assert.deepEqual([first.status, second.status].sort(), [200, 400]);
  const previous = await call(env.origin, '/api/session', { cookie: registration.cookie });
  assert.equal(previous.json.user, null);
  assert.equal((await post('/api/auth/login', { email, password })).status, 401);
  assert.equal((await post('/api/auth/login', { email, password: newPassword })).status, 200);
});
