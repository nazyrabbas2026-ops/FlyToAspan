import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSearch } from './components/HeroSearch';
import { HomeSections } from './components/HomeSections';
import { Footer } from './components/Footer';
import { CompanyPages } from './components/CompanyPages';
import { FlightResultsPage } from './components/FlightResultsPage';
import { HotelResultsPage } from './components/HotelTransferResults';
import {
  BookingOpsPage,
  CampaignsPage,
  HelpPage,
  OnlineCheckInPage,
} from './components/SubPages';
import { AuthModals } from './components/AuthModals';
import { AdminLoginGate } from './components/AdminLoginGate';
import { PanelMfaForm } from './components/PanelMfaForm';
import { canOpenDeveloperWorkspace } from './data/developerAccess';
import { DEFAULT_MARKUP, FlightDeal, refreshLiveExchangeRates } from './data/mockData';
import { addCalendarDays, toCalendarDate } from './data/calendarDates';
import { api, apiMessage, type AdminCatalog, type BookingDraft } from './data/api';
import {
  flightSearchHref,
  hotelSearchHref,
  hrefForPage,
  parseFlightSearch,
  parseHotelSearch,
  readSiteRoute,
} from './data/routes';
import { trackAnalyticsEvent } from './utils/analytics';
import { COMPANY_COPY } from './i18n/companyCopy';
import { TRANSLATIONS } from './i18n/translations';

const CharterFlightPreview = lazy(() => import('./components/CharterFlightPreview'));
const MemberPanel = lazy(() =>
  import('./components/MemberPanel').then((m) => ({ default: m.MemberPanel }))
);
const AdminPanelPage = lazy(() =>
  import('./components/AdminPanelPage').then((m) => ({ default: m.AdminPanelPage }))
);
const DeveloperWorkspace = lazy(() => import('./components/DeveloperWorkspace'));
const LegalPages = lazy(() =>
  import('./components/LegalPages').then((m) => ({ default: m.LegalPages }))
);
const TourResultsPage = lazy(() =>
  import('./components/TourResultsPage').then((m) => ({ default: m.TourResultsPage }))
);
import {
  AdminMarkupConfig,
  BookingRecord,
  CurrencyCode,
  FlightSearchQuery,
  HotelSearchQuery,
  LangCode,
  LegalDocKey,
  PageView,
  SearchTab,
  UserProfile,
} from './types';

export const App: React.FC = () => {
  const isAdminSubdomain =
    typeof window !== 'undefined' && /^(panel|admin)\./i.test(window.location.hostname);
  const [page, updatePage] = useState<PageView>(() =>
    isAdminSubdomain && readSiteRoute(window.location.pathname).page !== 'developer'
      ? 'admin'
      : readSiteRoute(window.location.pathname).page
  );
  const [lang, setLangState] = useState<LangCode>(() => {
    try {
      const saved = localStorage.getItem('flytoaspan_lang_v1');
      if (saved === 'TR' || saved === 'EN' || saved === 'RU' || saved === 'KK') return saved;
    } catch { /* ignore */ }
    return 'TR';
  });
  const setLang = (next: LangCode) => {
    setLangState(next);
    try { localStorage.setItem('flytoaspan_lang_v1', next); } catch { /* ignore */ }
  };
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem('flytoaspan_currency_v1');
      if (saved === 'TRY' || saved === 'USD' || saved === 'EUR' || saved === 'KZT' || saved === 'RUB') return saved;
    } catch { /* ignore */ }
    return 'TRY';
  });
  const setCurrency = (next: CurrencyCode) => {
    setCurrencyState(next);
    try { localStorage.setItem('flytoaspan_currency_v1', next); } catch { /* ignore */ }
  };
  const [, setFxVersion] = useState(0);
  const [legalDoc, updateLegalDoc] = useState(() => readSiteRoute(window.location.pathname).legalDoc);
  const [markup, setMarkup] = useState<AdminMarkupConfig>(DEFAULT_MARKUP);
  const [publicCatalog, setPublicCatalog] = useState<Partial<AdminCatalog>>({});
  const [resetToken, setResetToken] = useState(() => window.location.hash.match(/^#parola-sifirla=([a-f0-9]{64})$/)?.[1]);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'reset' | null>(resetToken ? 'reset' : null);
  useEffect(() => {
    const openRecovery = () => {
      const token = window.location.hash.match(/^#parola-sifirla=([a-f0-9]{64})$/)?.[1];
      if (!token) return;
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setResetToken(token);
      setAuthMode('reset');
      setShowOpening(false);
    };
    openRecovery();
    window.addEventListener('hashchange', openRecovery);
    return () => window.removeEventListener('hashchange', openRecovery);
  }, []);
  const [activeTab, setActiveTab] = useState<SearchTab>('flight');
  const [initialDate] = useState(() => toCalendarDate(new Date()));
  const isStandaloneAdmin = page === 'admin' || page === 'developer' || isAdminSubdomain;
  const openingProgress = useRef<HTMLSpanElement>(null);
  const openingTrack = useRef<HTMLSpanElement>(null);
  const [showOpening, setShowOpening] = useState(() => {
    if (resetToken || isStandaloneAdmin || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      return sessionStorage.getItem('flytoaspan_splash_seen') !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    refreshLiveExchangeRates().then(() => setFxVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    if (page === 'admin') {
      void import('./components/AdminPanelPage');
    }
  }, [page]);

  useLayoutEffect(() => {
    if (!showOpening) return;
    try {
      sessionStorage.setItem('flytoaspan_splash_seen', '1');
    } catch { /* storage unavailable */ }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dismiss = () => setShowOpening(false);
    const timeout = window.setTimeout(dismiss, 3250);
    const progressDuration = 2500;
    const startedAt = performance.now();
    const progressLabel = openingProgress.current;
    const trackAnimation = openingTrack.current?.getAnimations?.()[0];
    let lastPercentage = 0;

    const progressTimer = window.setInterval(() => {
      const trackTime = trackAnimation?.currentTime;
      const elapsed = Math.max(typeof trackTime === 'number' ? trackTime : 0, performance.now() - startedAt);
      const percentage = Math.min(100, Math.max(lastPercentage, Math.floor((elapsed / progressDuration) * 100)));
      if (progressLabel && percentage !== lastPercentage) {
        progressLabel.textContent = `${percentage}%`;
        lastPercentage = percentage;
      }
      if (percentage === 100) window.clearInterval(progressTimer);
    }, 32);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) dismiss();
    };
    motionPreference.addEventListener?.('change', onMotionChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      motionPreference.removeEventListener?.('change', onMotionChange);
      window.clearTimeout(timeout);
      window.clearInterval(progressTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [showOpening]);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [signupPreview, setSignupPreview] = useState<boolean | null>(null);
  const catalogVisible = signupPreview === false;
  const charterPreview = signupPreview === true && page === 'flight-results' &&
    new URLSearchParams(window.location.search).get('charter-preview') === '1';
  const catalogPage = page === 'flight-results' || page === 'hotel-results' ||
    page === 'tour-results' || page === 'campaigns';
  const previewText = {
    TR: 'Uçuş, otel ve tur satışları henüz açılmadı. Şimdiden hesap oluşturabilirsin.',
    EN: 'Flights, hotels and tours are not on sale yet. You can create an account now.',
    RU: 'Продажи авиабилетов, отелей и туров ещё не открыты. Уже можно создать аккаунт.',
    KK: 'Ұшу билеттері, қонақүйлер мен турлар әлі сатылымға шыққан жоқ. Қазір тіркеле аласыз.',
  }[lang];
  const [notice, setNotice] = useState('');
  const [bookingView, setBookingView] = useState<{ key: string; records: BookingRecord[] } | null>(null);
  const needsPanelMfa = Boolean(user?.panelMfaRequired);
  const canManage = !needsPanelMfa && (user?.role === 'admin' || Boolean(user?.permissions?.length));
  const canOpenDeveloper = !needsPanelMfa && canOpenDeveloperWorkspace(user);
  const bookingKey = user && (page === 'panel' || (page === 'admin' && canManage)) ? user.id + ':' + page : '';
  const bookings = bookingView && bookingView.key === bookingKey ? bookingView.records : [];

  useEffect(() => {
    const controller = new AbortController();
    api.session(controller.signal)
      .then(({ user, signupPreview }) => {
        setUser(user);
        setSignupPreview(signupPreview);
      })
      .catch((error) => { if (!controller.signal.aborted) setNotice(apiMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setSessionLoading(false); });
    api.pricing(controller.signal)
      .then(({ markup }) => setMarkup(markup ?? DEFAULT_MARKUP))
      .catch((error) => { if (!controller.signal.aborted) setNotice(apiMessage(error)); });
    api.publicCatalog(controller.signal)
      .then(({ catalog }) => { if (!controller.signal.aborted) setPublicCatalog(catalog ?? {}); })
      .catch(() => { /* fallback to defaults */ });
    return () => controller.abort();
  }, []);

  const refreshPublicCatalog = () => {
    api.publicCatalog()
      .then(({ catalog }) => setPublicCatalog(catalog ?? {}))
      .catch(() => { /* ignore */ });
  };

  const refreshAdminData = async () => {
    try {
      const [bkRes, prRes] = await Promise.all([
        bookingKey ? api.bookings(page === 'admin') : Promise.resolve(null),
        api.pricing(),
      ]);
      if (bkRes && bookingKey) {
        setBookingView({ key: bookingKey, records: bkRes.bookings });
      }
      if (prRes?.markup) setMarkup(prRes.markup);
      refreshPublicCatalog();
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!bookingKey) return;
    const controller = new AbortController();
    api.bookings(page === 'admin', controller.signal)
      .then(({ bookings }) => {
        if (!controller.signal.aborted) setBookingView({ key: bookingKey, records: bookings });
      })
      .catch((error) => { if (!controller.signal.aborted) setNotice(apiMessage(error)); });
    return () => controller.abort();
  }, [bookingKey, page]);

  useEffect(() => {
    document.documentElement.lang = lang === 'KK' ? 'kk' : lang.toLowerCase();
    const titles: Record<LangCode, string> = {
      TR: 'FlyToAspan — Uçak Bileti, Otel ve Paket Turlar',
      EN: 'FlyToAspan — Flights, Hotels & Tour Packages',
      RU: 'FlyToAspan — Авиабилеты, Отели, Трансферы и Туры',
      KK: 'FlyToAspan — Әуе билеттері, Қонақүйлер, Трансфер және Турлар',
    };
    const company = COMPANY_COPY[lang];
    const nav = TRANSLATIONS[lang].nav;
    const pageTitles: Partial<Record<PageView, string>> = {
      about: company.about.title,
      services: company.services.title,
      campaigns: nav.campaigns,
      checkin: nav.checkin,
      help: company.help.title,
      'booking-ops': company.booking.title,
      panel: nav.myPanel,
    };
    const title = pageTitles[page];
    document.title = title ? title + ' | FlyToAspan' : titles[lang];
  }, [lang, page]);

  useEffect(() => {
    const followHistory = () => {
      const route = readSiteRoute(window.location.pathname);
      updatePage(route.page);
      updateLegalDoc(route.legalDoc);
      setNotice('');
    };
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, []);

  const setPage = (next: PageView, doc: LegalDocKey = legalDoc) => {
    const path = hrefForPage(next, doc);
    if (window.location.pathname !== path) window.history.pushState(null, '', path);
    if (next === 'legal') updateLegalDoc(doc);
    setNotice('');
    updatePage(next);
  };

  const signOut = async () => {
    try {
      await api.logout();
      setUser(null);
      setBookingView(null);
      setPage('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setNotice(apiMessage(error));
    }
  };

  const [flightQuery, setFlightQuery] = useState<FlightSearchQuery>(() =>
    parseFlightSearch(window.location.search, {
      tripType: 'oneway',
      fromCode: 'IST',
      toCode: 'AYT',
      departDate: addCalendarDays(initialDate, 15),
      returnDate: addCalendarDays(initialDate, 22),
      adults: 1,
      children: 0,
      infants: 0,
      cabin: 'Ekonomi',
    })
  );

  const [hotelQuery, setHotelQuery] = useState<HotelSearchQuery>(() =>
    parseHotelSearch(window.location.search, {
      destination: 'Bodrum',
      checkIn: addCalendarDays(initialDate, 5),
      checkOut: addCalendarDays(initialDate, 7),
      adults: 2,
      children: 0,
    })
  );

  useEffect(() => {
    trackAnalyticsEvent('page_view', { page: window.location.pathname });
  }, [page]);

  const openFlightSearch = (q: FlightSearchQuery) => {
    setFlightQuery(q);
    const targetHref = flightSearchHref(q);
    if (window.location.pathname + window.location.search !== targetHref) {
      window.history.pushState(null, '', targetHref);
    }
    trackAnalyticsEvent('search', { page: '/ucus-ara', productType: 'Uçak' });
    setNotice('');
    updatePage('flight-results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openHotelSearch = (q: HotelSearchQuery) => {
    setHotelQuery(q);
    const targetHref = hotelSearchHref(q);
    if (window.location.pathname + window.location.search !== targetHref) {
      window.history.pushState(null, '', targetHref);
    }
    trackAnalyticsEvent('search', { page: '/otel-ara', productType: 'Otel' });
    setNotice('');
    updatePage('hotel-results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDeal = (deal: FlightDeal) => {
    openFlightSearch({
      ...flightQuery,
      fromCode: deal.fromCode,
      toCode: deal.toCode,
      departDate: deal.isoDate,
      tripType: 'oneway',
    });
  };

  const handleSelectDestinationCode = (code: string) => {
    setActiveTab('flight');
    setFlightQuery((prev) => ({ ...prev, toCode: code }));
    setPage('home');
    setTimeout(() => {
      document.getElementById('search-hero')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleJumpToTab = (tab: SearchTab) => {
    setActiveTab(tab);
    setPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const changeRecords = (update: (records: BookingRecord[]) => BookingRecord[]) =>
    setBookingView((view) => view?.key === bookingKey ? { ...view, records: update(view.records) } : view);

  const handleAddBooking = async (draft: BookingDraft, admin = false) => {
    try {
      const { booking } = await api.createBooking(draft, admin);
      if (admin) changeRecords((records) => [booking, ...records]);
      else trackAnalyticsEvent('booking_complete', { productType: booking.type });
      return booking;
    } catch (error) {
      if (!admin) trackAnalyticsEvent('checkout_error', { productType: draft.type });
      throw error;
    }
  };

  const handleCancelBooking = async (id: string) => {
    const { booking } = await api.cancel(id);
    changeRecords((records) => records.map((record) => record.id === id ? booking : record));
  };

  const handleUpdateBookingStatus = async (id: string, status: BookingRecord['status']) => {
    const existing = bookings.find((r) => r.id === id);
    const { booking } = await api.setStatus(id, status, existing?.status, existing?.revision);
    changeRecords((records) => records.map((record) => record.id === id ? booking : record));
  };

  const handleUpdateBookingCheckin = async (
    id: string,
    payload: Parameters<typeof api.updateBookingCheckin>[1]
  ) => {
    const result = await api.updateBookingCheckin(id, payload);
    changeRecords((records) => records.map((record) => record.id === id ? result.booking : record));
    return result;
  };

  const handleDeleteBooking = async (id: string) => {
    await api.deleteBooking(id);
    changeRecords((records) => records.filter((record) => record.id !== id));
  };

  const openingSkipLabel = {
    TR: 'Açılışı geç',
    EN: 'Skip intro',
    RU: 'Пропустить вступление',
    KK: 'Ашылуды өткізіп жіберу',
  }[lang];

  return (
    <div className="app-shell">
      {showOpening && (
        <button
          id="fta-preloader"
          type="button"
          className="kv-splash-overlay"
          onClick={() => setShowOpening(false)}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setShowOpening(false);
          }}
        >
          <span className="kv-splash-aurora" aria-hidden="true" />
          <span className="kv-splash-route" aria-hidden="true">
            <span className="kv-splash-route-start" />
            <span className="kv-splash-route-light" />
          </span>
          <span className="kv-splash-brand" aria-hidden="true">
            <img
              className="kv-splash-logo"
              src="/images/logo-dark.png"
              width={719}
              height={181}
              alt=""
              fetchPriority="high"
            />
            <span className="kv-splash-progress">
              <span ref={openingProgress} className="kv-splash-count">0%</span>
              <span className="kv-splash-track"><span ref={openingTrack} /></span>
            </span>
          </span>
          <span className="kv-splash-skip">{openingSkipLabel}</span>
        </button>
      )}

      {!isStandaloneAdmin && (
        <Navbar
          currentPage={page}
          onNavigate={setPage}
          onOpenAuth={setAuthMode}
          lang={lang}
          onSelectLang={setLang}
          currency={currency}
          onSelectCurrency={setCurrency}
          user={user}
          onLogout={signOut}
        />
      )}

      <main>
        {notice && <p className="site-action-notice" role="alert">{notice}</p>}
        {(page === 'admin' || page === 'developer') && user && needsPanelMfa && (
          <section className="results-workspace">
            <div className="container" style={{ maxWidth: 560 }}>
              <div className="panel-card">
                <h1>Panel için iki aşamalı doğrulama</h1>
                {user.totpEnabled
                  ? <p>Devam etmek için doğrulama kodunuzla yeniden giriş yapın.</p>
                  : <PanelMfaForm active={false} onComplete={setUser} />}
                <button type="button" className="uf-quick-pill" onClick={() => void signOut()}>Çıkış yap</button>
              </div>
            </div>
          </section>
        )}
        {!needsPanelMfa && ((page === 'admin' && !canManage) || (page === 'developer' && !canOpenDeveloper)) && (
          <AdminLoginGate
            developerWorkspace={page === 'developer'}
            lang={lang}
            onSelectLang={setLang}
            sessionLoading={sessionLoading}
            currentUser={user}
            isDedicatedSubdomain={isAdminSubdomain}
            onLoginSuccess={(u) => {
              setBookingView(null);
              setUser(u);
              setPage(page === 'developer' ? 'developer' : 'admin');
            }}
            onLogout={signOut}
            onBackToSite={() => {
              setPage('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
        {page === 'panel' && !user && (
          <section className="inner-hero">
            <div className="container">
              <h1 className="inner-h1">
                {lang === 'EN' ? 'My Account' : lang === 'RU' ? 'Личный кабинет' : lang === 'KK' ? 'Жеке кабинет' : 'Hesabım'}
              </h1>
              {sessionLoading ? (
                <p role="status">
                  {lang === 'EN' ? 'Checking session…' : lang === 'RU' ? 'Проверка сессии…' : lang === 'KK' ? 'Сессия тексерілуде…' : 'Oturum kontrol ediliyor…'}
                </p>
              ) : (
                <>
                  <p>
                    {lang === 'EN' ? 'Sign in to view your bookings.' : lang === 'RU' ? 'Войдите, чтобы увидеть свои бронирования.' : lang === 'KK' ? 'Брондауларыңызды көру үшін кіріңіз.' : 'Rezervasyonlarınızı görmek için giriş yapın.'}
                  </p>
                  <button type="button" className="btn-gold-nav" onClick={() => setAuthMode('login')}>
                    {lang === 'EN' ? 'Sign In' : lang === 'RU' ? 'Войти' : lang === 'KK' ? 'Кіру' : 'Giriş Yap'}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
        {charterPreview && !showOpening && (
          <Suspense fallback={null}>
            <CharterFlightPreview lang={lang} currency={currency} />
          </Suspense>
        )}
        {catalogPage && signupPreview === true && !charterPreview && (
          <section className="inner-hero">
            <div className="container">
              <h1 className="inner-h1">FlyToAspan</h1>
              <p>{previewText}</p>
              {!user && (
                <button type="button" className="btn-gold-nav" onClick={() => setAuthMode('register')}>
                  {{ TR: 'Hesap oluştur', EN: 'Create an account', RU: 'Создать аккаунт', KK: 'Тіркелу' }[lang]}
                </button>
              )}
            </div>
          </section>
        )}
        {page === 'home' && (
          <>
            <HeroSearch
              lang={lang}
              catalogReady={catalogVisible}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              flightQuery={flightQuery}
              onFlightQueryChange={setFlightQuery}
              onSearchFlight={openFlightSearch}
              onSearchHotel={openHotelSearch}
              onSearchTour={() => {
                setPage('tour-results');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            <HomeSections
              lang={lang}
              currency={currency}
              markup={markup}
              liveCatalog={publicCatalog}
              catalogReady={catalogVisible}
              onSelectDeal={handleSelectDeal}
              onSelectHotelCity={(city) => openHotelSearch({ ...hotelQuery, destination: city })}
              onSelectDestinationCode={handleSelectDestinationCode}
              onNavigate={(p) => {
                setPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={(mode) => {
                if (user) {
                  setPage('panel');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  setAuthMode(mode);
                }
              }}
            />
          </>
        )}

        {page === 'not-found' && (
          <section className="inner-hero" style={{ minHeight: '62vh', display: 'flex', alignItems: 'center' }}>
            <div className="container" style={{ maxWidth: 620, textAlign: 'center' }}>
              <div style={{ fontSize: 64, fontWeight: 900, color: '#F2C85C', lineHeight: 1 }}>404</div>
              <h1 className="inner-h1" style={{ marginTop: 10 }}>
                {lang === 'EN'
                  ? 'Page Not Found'
                  : lang === 'RU'
                    ? 'Страница не найдена'
                    : lang === 'KK'
                      ? 'Бет табылмады'
                      : 'Aradığınız Sayfa Bulunamadı'}
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.8)', marginBottom: 22 }}>
                {lang === 'EN'
                  ? 'The address you opened does not exist or may have been moved.'
                  : lang === 'RU'
                    ? 'Запрошенный адрес не существует или был перемещён.'
                    : lang === 'KK'
                      ? 'Сұралған мекенжай табылмады немесе көшірілген болуы мүмкін.'
                      : 'Açtığınız adres mevcut değil veya taşınmış olabilir.'}
              </p>
              <button
                type="button"
                className="btn-gold-nav"
                onClick={() => {
                  setPage('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {lang === 'EN' ? 'Return to Homepage' : lang === 'RU' ? 'На главную' : lang === 'KK' ? 'Басты бетке оралу' : 'Ana Sayfaya Dön'}
              </button>
            </div>
          </section>
        )}

        {catalogVisible && page === 'flight-results' && (
          <FlightResultsPage
            lang={lang}
            currency={currency}
            markup={markup}
            isLoggedIn={Boolean(user)}
            manualFlights={publicCatalog.flights}
            operatorRules={publicCatalog.operators}
            liveRules={publicCatalog.rules}
            liveCoupons={publicCatalog.coupons}
            query={flightQuery}
            onChangeQuery={(next) => {
              setFlightQuery(next);
              window.history.replaceState(null, '', flightSearchHref(next));
            }}
            onBackHome={() => {
              setPage('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddBooking={handleAddBooking}
          />
        )}

        {catalogVisible && page === 'hotel-results' && (
          <HotelResultsPage
            lang={lang}
            currency={currency}
            markup={markup}
            liveHotels={publicCatalog.hotels}
            liveCoupons={publicCatalog.coupons}
            query={hotelQuery}
            onAddBooking={handleAddBooking}
            onBackHome={() => {
              setActiveTab('hotel');
              setPage('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {catalogVisible && page === 'campaigns' && (
          <CampaignsPage
            lang={lang}
            liveCoupons={publicCatalog.coupons}
            onUseCampaign={handleJumpToTab}
          />
        )}
        {(page === 'about' || page === 'services') && (
          <CompanyPages page={page} lang={lang} preview={!catalogVisible} onSearch={handleJumpToTab} />
        )}
        {page === 'checkin' && <OnlineCheckInPage lang={lang} preview={!catalogVisible} />}
        {page === 'help' && <HelpPage lang={lang} preview={!catalogVisible} />}
        {page === 'booking-ops' && <BookingOpsPage lang={lang} currency={currency} />}

        <Suspense fallback={<div style={{ padding: '140px 20px', textAlign: 'center', fontWeight: 700, color: 'var(--aspan-text-muted)' }}>FlyToAspan…</div>}>
          {catalogVisible && page === 'tour-results' && (
            <TourResultsPage
              lang={lang}
              currency={currency}
              liveTours={publicCatalog.tours}
              onAddBooking={handleAddBooking}
              onBackHome={() => {
                setActiveTab('tour');
                setPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {page === 'developer' && user && canOpenDeveloper && (
            <DeveloperWorkspace user={user} onLogout={signOut} onAccountChanged={setUser} />
          )}
          {page === 'admin' && canManage && (
            <AdminPanelPage
              lang={lang}
              onSelectLang={setLang}
              currency={currency}
              currentUser={user}
              onAccountChanged={setUser}
              markup={markup}
              onUpdateMarkup={async (next) => setMarkup((await api.updatePricing(next)).markup)}
              bookings={bookings}
              onAddBooking={(draft) => handleAddBooking(draft, true)}
              onLogout={signOut}
              onUpdateBookingStatus={handleUpdateBookingStatus}
              onUpdateBookingCheckin={handleUpdateBookingCheckin}
              onDeleteBooking={handleDeleteBooking}
              onBookingCreated={(bk) =>
                setBookingView((prev) => ({
                  key: bookingKey,
                  records: [bk, ...(prev?.records ?? []).filter((b) => b.id !== bk.id)],
                }))
              }
              onCatalogUpdated={refreshPublicCatalog}
              onRefreshData={refreshAdminData}
              onBackHome={() => {
                refreshPublicCatalog();
                setPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {page === 'legal' && (
            <LegalPages
              lang={lang}
              activeDoc={legalDoc}
              preview={!catalogVisible}
              onSelectDoc={(doc) => setPage('legal', doc)}
              onBackHome={() => {
                setPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {page === 'panel' && user && (
            <MemberPanel
              lang={lang}
              user={user}
              bookings={bookings}
              onCancelBooking={handleCancelBooking}
              onLogout={signOut}
              onGoSearch={() => {
                setPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </Suspense>
      </main>

      {!isStandaloneAdmin && (
        <Footer
          lang={lang}
          page={page}
          catalogReady={catalogVisible}
          canManage={canManage}
          onNavigate={(p) => {
            setPage(p);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenLegal={(doc) => {
            setPage('legal', doc);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      <AuthModals
        key={authMode ?? 'closed'}
        lang={lang}
        mode={authMode}
        resetToken={resetToken}
        onClose={() => { setResetToken(undefined); setAuthMode(null); }}
        onSwitchMode={(mode) => { setResetToken(undefined); setAuthMode(mode); }}
        onAuthSuccess={(u) => {
          setBookingView(null);
          setUser(u);
          const hasPanelAccess = u.role === 'admin' || Boolean(u.permissions && u.permissions.length > 0);
          setPage(page === 'admin' || hasPanelAccess ? 'admin' : 'panel');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};

export default App;
