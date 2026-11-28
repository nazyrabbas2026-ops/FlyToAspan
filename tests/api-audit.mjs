import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { createApi } from '../server/api.mjs';
import { createAccount, openDatabase } from '../server/store.mjs';
import { sendBookingConfirmationEmail } from '../server/mailer.mjs';
import { computeTotpCode } from '../server/crypto.mjs';
import { createEncryptedBackup, restoreEncryptedBackup } from '../server/backup.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlinkSync, existsSync } from 'node:fs';

function isoOffset(daysFromToday) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

function startAuditServer() {
  const db = openDatabase(':memory:');
  const api = createApi({ db });
  const server = createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(404).end();
  });
  return new Promise((resFn) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resFn({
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
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET' && originHeader) headers.Origin = originHeader;
  const res = await fetch(`${origin}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie')?.split(';')[0] ?? null;
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text, cookie: setCookie };
}

test('FlyToAspan Pre-Launch Deep API & Security Audit', async (t) => {
  const env = await startAuditServer();
  const auditFindings = {
    executedAt: new Date().toISOString(),
    checks: {},
  };

  t.after(async () => {
    mkdirSync(resolve('test-results'), { recursive: true });
    writeFileSync(resolve('test-results/api-audit-report.json'), JSON.stringify(auditFindings, null, 2));
    await env.close();
  });

  // Bootstrap Super Admin, Member A, Agency A Staff (sales), Agency B Ops Staff (ops)
  await createAccount(env.db, {
    email: 'superadmin@flytoaspan.test',
    password: 'SuperAdminAudit2026!',
    role: 'admin',
    firstName: 'Super',
    lastName: 'Admin',
    phone: '+905300000001',
    accountType: 'individual',
  });
  const adminLogin = await call(env.origin, '/api/auth/login', {
    method: 'POST',
    body: { email: 'superadmin@flytoaspan.test', password: 'SuperAdminAudit2026!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookie;

  const regMember = await call(env.origin, '/api/auth/register', {
    method: 'POST',
    body: {
      email: 'musteri.ozgur@flytoaspan.test',
      password: 'MusteriAuditPass2026!',
      firstName: 'Özgür',
      lastName: 'Şahin',
      phone: '+905310001234',
      accountType: 'individual',
    },
  });
  assert.equal(regMember.status, 201);
  const memberCookie = regMember.cookie;
  const memberUser = regMember.json.user;

  // Create Org A (credit limit 10,000 TL) & Staff A (flights.sell, bookings.view_own)
  const orgARes = await call(env.origin, '/api/admin/organizations', {
    method: 'POST',
    cookie: adminCookie,
    body: { name: 'Acente Alfa', type: 'agency', creditLimitTRY: 10000, allowedModules: ['flights', 'hotels', 'tours'] },
  });
  const orgAId = orgARes.json.organization.id;

  await call(env.origin, '/api/auth/register', {
    method: 'POST',
    body: { email: 'staff.alfa@flytoaspan.test', firstName: 'Selin', lastName: 'Kaya', companyName: 'Acente Alfa', phone: '+905310002222', accountType: 'corporate' },
  });
  const users1 = await call(env.origin, '/api/admin/users', { cookie: adminCookie });
  const staffA = users1.json.users.find((u) => u.email === 'staff.alfa@flytoaspan.test');
  await call(env.origin, `/api/admin/users/${staffA.id}/approve`, {
    method: 'POST',
    cookie: adminCookie,
    body: { password: 'StaffAlfaPass2026!', organizationId: orgAId, permissions: ['flights.sell', 'bookings.view_own', 'bookings.cancel_request'] },
  });
  const staffALogin = await call(env.origin, '/api/auth/login', {
    method: 'POST',
    body: { email: 'staff.alfa@flytoaspan.test', password: 'StaffAlfaPass2026!' },
  });
  const staffACookie = staffALogin.cookie;

  // Create Member booking with full PII + netCost/profit + 2 round-trip legs
  const departDate = isoOffset(15);
  const returnDate = isoOffset(20);
  const memberBkRes = await call(env.origin, '/api/bookings', {
    method: 'POST',
    cookie: memberCookie,
    body: {
      type: 'Uçak',
      title: 'İstanbul (IST) ↔ Antalya (AYT)',
      subtitle: 'Turkish Airlines · TK2410 · Eco Fly / Turkish Airlines · TK2445 · Eco Fly',
      date: departDate,
      returnDate,
      passenger: 'Özgür Şahin',
      lookupSurname: 'Şahin',
      price: 4200,
      netCostTRY: 3800,
      profitTRY: 400,
      providerSource: 'BookingAgora / BiletBank B2B XML',
      contactEmail: 'musteri.ozgur@flytoaspan.test',
      contactPhone: '+905310001234',
      passengersDetail: [
        {
          fullName: 'Özgür Şahin',
          documentType: 'pasaport',
          tcOrPassport: 'U99887766',
          nationality: 'Türkiye',
          passportCountry: 'Türkiye',
          passportIssueDate: '2022-01-10',
          passportExpiryDate: isoOffset(365),
          birthDate: '1990-04-12',
          gender: 'Erkek',
          paxType: 'Yetişkin',
        },
      ],
      legs: [
        { direction: 'Gidiş', fromCode: 'IST', toCode: 'AYT', date: departDate, departTime: '06:35', arriveTime: '07:55', flightNumber: 'TK2410', airline: 'Turkish Airlines' },
        { direction: 'Dönüş', fromCode: 'AYT', toCode: 'IST', date: returnDate, departTime: '22:50', arriveTime: '00:15', flightNumber: 'TK2445', airline: 'Turkish Airlines' },
      ],
    },
  });
  assert.equal(memberBkRes.status, 201);
  const memberPnr = memberBkRes.json.booking.pnr;
  const memberBkId = memberBkRes.json.booking.id;

  // 1. Guest lookup & cancel response field hygiene
  await t.test('1. Guest lookup & lookup-cancel strip sensitive PII & internal fields', async () => {
    const guestLookup = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      body: { pnr: memberPnr, surname: 'SAHIN' },
    });
    assert.equal(guestLookup.status, 200);
    const bk = guestLookup.json.booking;
    const forbidden = ['passengersDetail', 'contactEmail', 'contactPhone', 'netCostTRY', 'profitTRY', 'providerSource', 'sellerName', 'sellerEmail', 'organizationName', 'invoiceTaxNo'];
    const leaked = forbidden.filter((k) => bk[k] !== undefined);
    auditFindings.checks.guestLookupFieldHygiene = {
      status: leaked.length === 0 ? 'PASS' : 'FAIL',
      returnedKeys: Object.keys(bk),
      leakedFields: leaked,
      legsCount: bk.legs?.length ?? 0,
    };
    assert.deepEqual(leaked, [], `Guest lookup leaked fields: ${leaked.join(', ')}`);
    assert.equal(bk.legs?.length, 2, 'Round-trip legs must both be returned');

    const guestCancel = await call(env.origin, '/api/bookings/lookup-cancel', {
      method: 'POST',
      body: { pnr: memberPnr, surname: 'Şahin' },
    });
    assert.equal(guestCancel.status, 200);
    const cancelBk = guestCancel.json.booking;
    const cancelLeaked = forbidden.filter((k) => cancelBk[k] !== undefined);
    auditFindings.checks.guestLookupCancelFieldHygiene = {
      status: cancelLeaked.length === 0 ? 'PASS' : 'FAIL',
      bookingStatusAfterCancelReq: cancelBk.status,
      leakedFields: cancelLeaked,
    };
    assert.deepEqual(cancelLeaked, [], `Guest cancel leaked fields: ${cancelLeaked.join(', ')}`);
  });

  // 2. Cross-tenant / Cross-customer PII & margin leak via /api/bookings/lookup for sub-agent
  await t.test('2. SECURITY: Sub-agent from Agency A must NOT see B2C customer PII or house margin via /api/bookings/lookup', async () => {
    const res = await call(env.origin, '/api/bookings/lookup', {
      method: 'POST',
      cookie: staffACookie,
      body: { pnr: memberPnr, surname: 'SAHIN' },
    });
    assert.equal(res.status, 200);
    const bk = res.json.booking;
    const leakedSensitive = [];
    if (bk.passengersDetail !== undefined) leakedSensitive.push('passengersDetail');
    if (bk.contactEmail !== undefined) leakedSensitive.push('contactEmail');
    if (bk.contactPhone !== undefined) leakedSensitive.push('contactPhone');
    if (bk.netCostTRY !== undefined) leakedSensitive.push('netCostTRY');
    if (bk.profitTRY !== undefined) leakedSensitive.push('profitTRY');
    if (bk.providerSource !== undefined) leakedSensitive.push('providerSource');

    auditFindings.checks.subAgentLookupPiiLeak = {
      status: leakedSensitive.length === 0 ? 'PASS' : 'FAIL',
      leakedFields: leakedSensitive,
      leakedPassportSample: bk.passengersDetail?.[0]?.tcOrPassport ? '***PRESENT***' : null,
      leakedNetCostTRY: bk.netCostTRY ?? null,
      leakedProfitTRY: bk.profitTRY ?? null,
    };
    assert.deepEqual(
      leakedSensitive,
      [],
      `Cross-tenant PII/margin leak on /api/bookings/lookup for unrelated sub-agent: ${leakedSensitive.join(', ')}`
    );
  });

  // 3. Past date validation on POST /api/bookings
  await t.test('3. BOUNDARY: Server must reject bookings with past travel date', async () => {
    const yesterday = isoOffset(-1);
    const res = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        date: yesterday,
        passenger: 'Özgür Şahin',
        lookupSurname: 'Şahin',
        price: 1850,
      },
    });
    auditFindings.checks.pastDateBookingGuard = {
      status: res.status === 400 ? 'PASS' : 'FAIL',
      submittedDate: yesterday,
      httpStatus: res.status,
      createdPnr: res.json?.booking?.pnr ?? null,
    };
    assert.equal(res.status, 400, `Expected 400 for past date (${yesterday}), got ${res.status}`);
  });

  // 4. B2B Cari Limit refund upon cancellation / refund
  await t.test('4. FINANCE: B2B Organization cari credit must restore when booking is cancelled/refunded', async () => {
    const bkRes = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: staffACookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Almatı (ALA)',
        subtitle: 'Air Astana · KC912',
        date: isoOffset(18),
        passenger: 'Selin Kaya',
        lookupSurname: 'Kaya',
        price: 4000,
      },
    });
    assert.equal(bkRes.status, 201);
    const b2bBkId = bkRes.json.booking.id;

    const orgsBefore = await call(env.origin, '/api/admin/organizations', { cookie: adminCookie });
    const usedBefore = orgsBefore.json.organizations.find((o) => o.id === orgAId).usedCreditTRY;
    assert.equal(usedBefore, 4000);

    await call(env.origin, `/api/admin/bookings/${b2bBkId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'İptal Edildi' },
    });
    await call(env.origin, `/api/admin/bookings/${b2bBkId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'İade Edildi' },
    });

    const orgsAfter = await call(env.origin, '/api/admin/organizations', { cookie: adminCookie });
    const usedAfter = orgsAfter.json.organizations.find((o) => o.id === orgAId).usedCreditTRY;
    const ledgerAfter = await call(env.origin, `/api/admin/organizations/${orgAId}/ledger`, { cookie: adminCookie });

    auditFindings.checks.b2bCariRefundOnCancel = {
      status: usedAfter === 0 ? 'PASS' : 'FAIL',
      usedCreditBeforeRefund: usedBefore,
      usedCreditAfterRefund: usedAfter,
      ledgerCount: ledgerAfter.json.entries.length,
    };
    assert.equal(usedAfter, 0, `B2B usedCreditTRY stayed ${usedAfter} after booking status changed to İade Edildi`);
  });

  // 5. Real UI payload concurrency: PATCH /api/admin/bookings/:id WITH expectedStatus + expectedRevision (matching App.tsx!)
  await t.test('5. CONCURRENCY: Concurrent PATCH /api/admin/bookings/:id with optimistic lock prevents silent overwrite', async () => {
    const targetBk = await call(env.origin, '/api/admin/bookings', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        type: 'Uçak',
        title: 'IST → AYT',
        subtitle: 'TK2410',
        date: isoOffset(22),
        passenger: 'Race Test',
        lookupSurname: 'Test',
        price: 2100,
      },
    });
    const targetId = targetBk.json.booking.id;
    const initialStatus = targetBk.json.booking.status;
    const initialRev = targetBk.json.booking.revision ?? 0;
    const statuses = ['Tamamlandı', 'İptal Talebi', 'İptal Edildi', 'Tamamlandı', 'İptal Talebi'];
    const results = await Promise.all(
      statuses.map((st) =>
        call(env.origin, `/api/admin/bookings/${targetId}`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { status: st, expectedStatus: initialStatus, expectedRevision: initialRev },
        })
      )
    );
    const okCount = results.filter((r) => r.status === 200).length;
    const conflictCount = results.filter((r) => r.status === 409).length;
    auditFindings.checks.bookingPatchOptimisticLock = {
      status: okCount === 1 && conflictCount === 4 ? 'PASS' : 'FAIL',
      ok200Count: okCount,
      conflict409Count: conflictCount,
      silentOverwriteOccurred: okCount > 1,
    };
    assert.equal(okCount, 1, `Expected 1 winner with optimistic lock, got ${okCount}`);
    assert.equal(conflictCount, 4, `Expected 4 conflicts (409), got ${conflictCount}`);
  });

  // 6. Real UI initial pricing save WITH revision from GET /api/pricing
  await t.test('6. CONCURRENCY: Concurrent PATCH /api/admin/pricing with revision prevents silent overwrite', async () => {
    const curPricing = await call(env.origin, '/api/pricing');
    assert.equal(curPricing.status, 200);
    const rev = curPricing.json.markup.revision ?? 0;
    const results = await Promise.all(
      [200, 220, 240, 260, 280].map((val) =>
        call(env.origin, '/api/admin/pricing', {
          method: 'PATCH',
          cookie: adminCookie,
          body: { revision: rev, domesticAddTRY: val, centralAsiaPercent: 7, intlPercent: 5, hotelPercent: 8, transferAddTRY: 150 },
        })
      )
    );
    const okCount = results.filter((r) => r.status === 200).length;
    const conflictCount = results.filter((r) => r.status === 409).length;
    auditFindings.checks.pricingPatchOptimisticLock = {
      status: okCount === 1 && conflictCount === 4 ? 'PASS' : 'FAIL',
      ok200Count: okCount,
      conflict409Count: conflictCount,
      silentOverwriteOccurred: okCount > 1,
    };
    assert.equal(okCount, 1, `Expected 1 winner on concurrent pricing save, got ${okCount}`);
    assert.equal(conflictCount, 4, `Expected 4 conflicts (409), got ${conflictCount}`);
  });

  // 7. KVKK Encryption-at-Rest claim vs actual SQLite storage
  await t.test('7. PRIVACY/KVKK: Passport/TCKN storage check (Legal page claims AES-256)', async () => {
    const rawRow = env.db.prepare('SELECT details FROM bookings WHERE id = ?').get(memberBkId);
    const containsPlaintextPassport = Boolean(rawRow?.details && rawRow.details.includes('U99887766'));
    const paxRes = await call(env.origin, '/api/passengers', {
      method: 'POST',
      cookie: memberCookie,
      body: { fullName: 'Özgür Şahin', tcOrPassport: '12345678901', birthDate: '1990-04-12' },
    });
    assert.equal(paxRes.status, 201);
    const paxRow = env.db.prepare('SELECT tc_or_passport FROM saved_passengers WHERE user_id = ?').get(memberUser.id);
    const containsPlaintextTc = paxRow?.tc_or_passport === '12345678901';

    auditFindings.checks.kvkkEncryptionAtRest = {
      status: !containsPlaintextPassport && !containsPlaintextTc ? 'PASS' : 'FAIL',
      bookingsPassportStoredPlaintext: containsPlaintextPassport,
      savedPassengersTcStoredPlaintext: containsPlaintextTc,
    };
    assert.equal(containsPlaintextPassport, false, 'Passport number stored in plaintext in SQLite bookings.details despite KVKK AES-256 claim');
  });

  // 8. Demo confirmation email wording check (no real email sent — RESEND_API_KEY empty)
  await t.test('8. DEMO WORDING: Booking confirmation email should not present demo record as issued E-Ticket', async () => {
    const fs = await import('node:fs');
    const mailerSrc = fs.readFileSync(resolve('server/mailer.mjs'), 'utf8');
    const hasMisleadingSubject = /subject:\s*`FlyToAspan E-Bilet Onayı/.test(mailerSrc);
    const hasDemoDisclaimer = /deneme|demo/i.test(
      mailerSrc.slice(mailerSrc.indexOf('export function sendBookingConfirmationEmail'), mailerSrc.indexOf('export function sendCorporateApprovedEmail'))
    );
    const dryRun = await sendBookingConfirmationEmail({
      to: 'qa@flytoaspan.test',
      passenger: 'Özgür Şahin',
      pnr: memberPnr,
      title: 'İstanbul (IST) → Antalya (AYT)',
      date: departDate,
      price: 4200,
    });
    assert.equal(dryRun.sent, false);
    assert.equal(dryRun.skipped, 'no_api_key');

    auditFindings.checks.demoConfirmationEmailWording = {
      status: !hasMisleadingSubject && hasDemoDisclaimer ? 'PASS' : 'FAIL',
      hasMisleadingEticketSubject: hasMisleadingSubject,
      hasDemoDisclaimerInConfirmationMail: hasDemoDisclaimer,
    };
    assert.equal(hasMisleadingSubject, false, 'sendBookingConfirmationEmail uses "FlyToAspan E-Bilet Onayı" subject without demo/deneme disclaimer');
  });

  // 9. Welcome Miles claim ("Üye Ol · 2.500 Mil Kazan") vs actual initial miles
  await t.test('9. PRODUCT CONSISTENCY: New member welcome miles vs signup promise (2,500 Miles)', async () => {
    auditFindings.checks.welcomeMilesConsistency = {
      status: memberUser.miles === 2500 ? 'PASS' : 'FAIL',
      promisedMiles: 2500,
      actualInitialMiles: memberUser.miles,
    };
    assert.equal(memberUser.miles, 2500, `Signup modal promises 2,500 Miles, but new member receives ${memberUser.miles} miles`);
  });

  // 10. Dedicated Finance Staff role separation check
  await t.test('10. RBAC: Dedicated Finance staff permission check (non-Super-Admin access to /api/admin/finance)', async () => {
    const finTry = await call(env.origin, '/api/admin/finance', { cookie: staffACookie });
    // Check if any permission in VALID_PERMISSIONS allows finance access without full admin role
    const fs = await import('node:fs');
    const apiSrc = fs.readFileSync(resolve('server/api.mjs'), 'utf8');
    const hasFinancePermission = /finance\.(view|manage|edit)/i.test(apiSrc);
    auditFindings.checks.financeRoleSeparation = {
      status: hasFinancePermission ? 'PASS' : 'FAIL',
      subAgentFinanceHttpStatus: finTry.status,
      dedicatedFinancePermissionExists: hasFinancePermission,
    };
    assert.equal(hasFinancePermission, true, 'No dedicated Finance staff permission exists; Finance & CRM requires full Super Admin role');
  });

  // 11. Client-supplied price manipulation guard
  await t.test('11. INTEGRITY: Server should validate booking price rather than trusting arbitrary 1 TL client payload', async () => {
    const cheapRes = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410 · Business Class',
        date: isoOffset(25),
        passenger: 'Özgür Şahin',
        lookupSurname: 'Şahin',
        price: 1,
      },
    });
    auditFindings.checks.clientPriceTrustCheck = {
      status: cheapRes.status === 400 ? 'PASS' : 'FAIL',
      submittedPriceTRY: 1,
      httpStatus: cheapRes.status,
      acceptedPriceTRY: cheapRes.json?.booking?.price ?? null,
    };
    assert.equal(cheapRes.status, 400, `Server blindly accepted client-supplied price=1 TL (status ${cheapRes.status})`);
  });

  // 12. Nazyr Developer + Analyst role boundaries
  await t.test('12. RBAC: Developer + Analyst (Nazyr) can read ops/sales/finance/analytics/users/audit but CANNOT refund, delete, or change roles', async () => {
    await createAccount(env.db, {
      email: 'nazyr.dev@flytoaspan.test',
      password: 'NazyrDevAnalyst2026!',
      role: 'member',
      roleLabel: 'Geliştirici + Analist',
      firstName: 'Nazyr',
      lastName: 'Analyst',
      phone: '+905310009900',
      accountType: 'corporate',
      status: 'active',
      permissions: ['bookings.view_all', 'analytics.view', 'finance.view'],
    });
    const nazyrLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'nazyr.dev@flytoaspan.test', password: 'NazyrDevAnalyst2026!' },
    });
    assert.equal(nazyrLogin.status, 200);
    const nazyrCookie = nazyrLogin.cookie;

    // Allowed read endpoints
    const [rBookings, rFinance, rAnalytics, rUsers, rAudit] = await Promise.all([
      call(env.origin, '/api/admin/bookings', { cookie: nazyrCookie }),
      call(env.origin, '/api/admin/finance', { cookie: nazyrCookie }),
      call(env.origin, '/api/admin/analytics?range=7d', { cookie: nazyrCookie }),
      call(env.origin, '/api/admin/users', { cookie: nazyrCookie }),
      call(env.origin, '/api/admin/audit', { cookie: nazyrCookie }),
    ]);
    assert.equal(rBookings.status, 200);
    assert.equal(rFinance.status, 200);
    assert.equal(rAnalytics.status, 200);
    assert.equal(rUsers.status, 200);
    assert.equal(rAudit.status, 200);

    // Forbidden mutating endpoints
    const [dRefund, dDelete, dRole, dFinWrite] = await Promise.all([
      call(env.origin, `/api/admin/bookings/${memberBkId}`, { method: 'PATCH', cookie: nazyrCookie, body: { status: 'İade Edildi' } }),
      call(env.origin, `/api/admin/bookings/${memberBkId}`, { method: 'DELETE', cookie: nazyrCookie }),
      call(env.origin, `/api/admin/users/${memberUser.id}/role`, { method: 'PATCH', cookie: nazyrCookie, body: { role: 'admin' } }),
      call(env.origin, '/api/admin/finance', { method: 'POST', cookie: nazyrCookie, body: { type: 'expense', category: 'Test', title: 'Forbidden', amount: 100, entryDate: departDate } }),
    ]);
    assert.equal(dRefund.status, 403);
    assert.equal(dDelete.status, 403);
    assert.equal(dRole.status, 403);
    assert.equal(dFinWrite.status, 403);

    auditFindings.checks.nazyrDevAnalystRbac = {
      status: 'PASS',
      reads: { bookings: rBookings.status, finance: rFinance.status, analytics: rAnalytics.status, users: rUsers.status, audit: rAudit.status },
      blockedWrites: { refund: dRefund.status, delete: dDelete.status, role: dRole.status, financeWrite: dFinWrite.status },
    };
  });

  // 13. Server-side authoritative pricing, active airline rule precedence & 409 PRICE_CHANGED
  await t.test('13. PRICING: Active airline rule affects server quote & stale expectedPrice returns 409 PRICE_CHANGED', async () => {
    const q1 = await call(env.origin, '/api/pricing/quote', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        type: 'Uçak',
        pricingContext: {
          fromCode: 'IST',
          toCode: 'AYT',
          airline: 'Turkish Airlines',
          baseNetTRY: 1400,
          packageDeltaTRY: 250,
          adults: 1,
          children: 0,
          infants: 0,
        },
      },
    });
    assert.equal(q1.status, 200);
    const priceBeforeRule = q1.json.price;

    // Add active airline rule for Turkish Airlines (+500 TL)
    const catRes = await call(env.origin, '/api/admin/catalog', { cookie: adminCookie });
    const rulesRev = catRes.json.catalog.rules?.revision ?? 0;
    const updRules = await call(env.origin, '/api/admin/catalog/rules', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        revision: rulesRev,
        items: [{ id: 'rule-tk-test', carrier: 'Turkish Airlines (TK)', route: 'Tüm Hatlar', rule: '+₺500 Hizmet Bedeli' }],
      },
    });
    assert.equal(updRules.status, 200);

    // Re-quote: should reflect +500 TL airline rule (overrides domestic global fee!)
    const q2 = await call(env.origin, '/api/pricing/quote', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        type: 'Uçak',
        pricingContext: {
          fromCode: 'IST',
          toCode: 'AYT',
          airline: 'Turkish Airlines',
          baseNetTRY: 1400,
          packageDeltaTRY: 250,
          adults: 1,
          children: 0,
          infants: 0,
        },
      },
    });
    assert.equal(q2.status, 200);
    const priceAfterRule = q2.json.price;
    assert.notEqual(priceAfterRule, priceBeforeRule);
    assert.ok(String(q2.json.appliedRule || '').includes('Turkish Airlines'));

    // Submitting stale expectedPrice with enforceExpectedPrice -> 409 PRICE_CHANGED
    const staleRes = await call(env.origin, '/api/bookings', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        type: 'Uçak',
        title: 'İstanbul (IST) → Antalya (AYT)',
        subtitle: 'Turkish Airlines · TK2410',
        date: departDate,
        passenger: 'Özgür Şahin',
        lookupSurname: 'Şahin',
        price: priceBeforeRule,
        expectedPrice: priceBeforeRule,
        enforceExpectedPrice: true,
        pricingContext: {
          fromCode: 'IST',
          toCode: 'AYT',
          airline: 'Turkish Airlines',
          baseNetTRY: 1400,
          packageDeltaTRY: 250,
          adults: 1,
          children: 0,
          infants: 0,
        },
      },
    });
    assert.equal(staleRes.status, 409);
    assert.equal(staleRes.json.code, 'PRICE_CHANGED');
    assert.equal(staleRes.json.authoritativePrice, priceAfterRule);

    auditFindings.checks.serverAuthoritativePricing = {
      status: 'PASS',
      priceBeforeRule,
      priceAfterRule,
      appliedRule: q2.json.appliedRule,
      staleHttpStatus: staleRes.status,
      staleCode: staleRes.json.code,
    };
  });

  // 14. TOTP 2FA setup/enable/login + Password change invalidates old sessions
  await t.test('14. AUTH SECURITY: TOTP 2FA login challenge & password change session revocation', async () => {
    const setupRes = await call(env.origin, '/api/auth/2fa/setup', { method: 'POST', cookie: adminCookie });
    assert.equal(setupRes.status, 200);
    const { secret } = setupRes.json;
    const code = computeTotpCode(secret);

    const enableRes = await call(env.origin, '/api/auth/2fa/enable', {
      method: 'POST',
      cookie: adminCookie,
      body: { code },
    });
    assert.equal(enableRes.status, 200);

    // Login without totpCode -> 401 requires2fa
    const noCodeLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'superadmin@flytoaspan.test', password: 'SuperAdminAudit2026!' },
    });
    assert.equal(noCodeLogin.status, 401);
    assert.equal(noCodeLogin.json.requires2fa, true);

    // Login with valid totpCode -> 200
    const good2faLogin = await call(env.origin, '/api/auth/login', {
      method: 'POST',
      body: { email: 'superadmin@flytoaspan.test', password: 'SuperAdminAudit2026!', totpCode: computeTotpCode(secret) },
    });
    assert.equal(good2faLogin.status, 200);
    const secondAdminCookie = good2faLogin.cookie;

    // Change password using secondAdminCookie -> first adminCookie must be revoked!
    const chgRes = await call(env.origin, '/api/auth/change-password', {
      method: 'POST',
      cookie: secondAdminCookie,
      body: { currentPassword: 'SuperAdminAudit2026!', newPassword: 'SuperAdminNewPass2026!' },
    });
    assert.equal(chgRes.status, 200);

    const oldSessionTry = await call(env.origin, '/api/admin/bookings', { cookie: adminCookie });
    assert.equal(oldSessionTry.status, 401);

    auditFindings.checks.totp2faAndSessionRevocation = {
      status: 'PASS',
      requires2faStatus: noCodeLogin.status,
      valid2faLoginStatus: good2faLogin.status,
      revokedOldSessionStatus: oldSessionTry.status,
    };
  });

  // 15. Encrypted SQLite Backup & Restore verification
  await t.test('15. BACKUP/RESTORE: Encrypted SQLite backup & restore preserves data & integrity check', async () => {
    const tag = `fta-bkp-${Date.now()}`;
    const srcPath = join(tmpdir(), `${tag}-src.sqlite`);
    const encPath = join(tmpdir(), `${tag}.ftaenc`);
    const restoredPath = join(tmpdir(), `${tag}-restored.sqlite`);
    const backupKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    try {
      const fileDb = openDatabase(srcPath);
      await createAccount(fileDb, {
        email: 'bkp@flytoaspan.test',
        password: 'BackupTestPass2026!',
        role: 'member',
        firstName: 'Yedek',
        lastName: 'Test',
      });
      fileDb.close();

      const bkpInfo = createEncryptedBackup({ dbPath: srcPath, outPath: encPath, backupKey });
      assert.ok(bkpInfo.encryptedBytes > 64);

      const resInfo = restoreEncryptedBackup({ inPath: encPath, targetDbPath: restoredPath, backupKey });
      assert.ok(resInfo.counts.users >= 1);

      const verifyDb = openDatabase(restoredPath);
      const userRow = verifyDb.prepare('SELECT email FROM users WHERE email = ?').get('bkp@flytoaspan.test');
      verifyDb.close();
      assert.equal(userRow?.email, 'bkp@flytoaspan.test');

      auditFindings.checks.encryptedBackupRestore = {
        status: 'PASS',
        encryptedBytes: bkpInfo.encryptedBytes,
        sha256: resInfo.sha256,
        restoredUsers: resInfo.counts.users,
      };
    } finally {
      for (const p of [srcPath, encPath, restoredPath, `${srcPath}-wal`, `${srcPath}-shm`, `${restoredPath}-wal`, `${restoredPath}-shm`]) {
        try { if (existsSync(p)) unlinkSync(p); } catch { /* ignore */ }
      }
    }
  });
});
