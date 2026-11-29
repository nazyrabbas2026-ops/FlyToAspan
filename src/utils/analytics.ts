// Consent-gated, privacy-safe first-party analytics helper for FlyToAspan.
// Optional analytics ONLY fire when the user explicitly accepted analytics cookies.
// Never sends passport/TCKN, card data, tokens, passwords, or booking documents.

const COOKIE_PREFERENCE_KEY = 'flytoaspan_cookie_preference_v2';
const LEGACY_PREFERENCE_KEY = 'flytoaspan_cookie_preference_v1';
const LEGACY_ANALYTICS_KEY = 'flytoaspan_cookie_analytics_v1';
const ANALYTICS_SESSION_KEY = 'flytoaspan_anon_sid';

export type CookieConsentState = 'accepted' | 'rejected' | null;

export function getCookieConsent(): CookieConsentState {
  try {
    const saved = localStorage.getItem(COOKIE_PREFERENCE_KEY);
    if (saved === 'accepted' || saved === 'rejected') return saved;

    // The previous panel could enable analytics regardless of the checkbox.
    if (localStorage.getItem(LEGACY_PREFERENCE_KEY) === 'rejected') return 'rejected';
  } catch { /* storage unavailable */ }
  return null;
}

export function isAnalyticsAllowed(): boolean {
  return getCookieConsent() === 'accepted';
}

export function saveCookieConsent(preference: Exclude<CookieConsentState, null>) {
  if (preference === 'rejected') {
    try { sessionStorage.removeItem(ANALYTICS_SESSION_KEY); } catch { /* storage unavailable */ }
  }
  try {
    localStorage.setItem(COOKIE_PREFERENCE_KEY, preference);
    localStorage.removeItem(LEGACY_PREFERENCE_KEY);
    localStorage.removeItem(LEGACY_ANALYTICS_KEY);
  } catch { /* storage unavailable */ }
}

function getAnonSessionId(): string {
  try {
    let id = sessionStorage.getItem(ANALYTICS_SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID().slice(0, 16);
      sessionStorage.setItem(ANALYTICS_SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

export function trackAnalyticsEvent(
  eventType: 'page_view' | 'search' | 'select' | 'passenger_form' | 'checkout_submit' | 'checkout_error' | 'booking_complete' | 'client_error',
  payload: { page?: string; productType?: string; metadata?: Record<string, string | number | boolean> } = {}
): void {
  // Technical client errors can still be reported only if analytics/telemetry allowed; strict opt-in gate!
  if (!isAnalyticsAllowed()) return;
  try {
    const body = JSON.stringify({
      eventType,
      page: payload.page || (typeof window !== 'undefined' ? window.location.pathname : ''),
      productType: payload.productType || '',
      sessionId: getAnonSessionId(),
      metadata: payload.metadata || {},
    });
    void fetch('/api/analytics/event', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => { /* never interrupt UX */ });
  } catch { /* ignore */ }
}
