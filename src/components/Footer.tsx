import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageCircle,
  ArrowUp,
  Cookie,
  ShieldCheck,
  Award,
  CreditCard,
  Headphones,
  Mail,
  MapPin,
  Plane,
  CheckCircle2,
} from 'lucide-react';
import { EMAIL_CONTACT_LABELS, GENERAL_EMAIL, PHONE_DISPLAY, PHONE_HREF, PHONE_SHORT, TICKETS_EMAIL, TRANSLATIONS, WA_HREF } from '../i18n/translations';
import { LangCode, LegalDocKey, PageView, SearchTab } from '../types';
import { getCookieConsent, isAnalyticsAllowed, saveCookieConsent } from '../utils/analytics';

interface FooterProps {
  lang: LangCode;
  canManage?: boolean;
  onNavigate: (page: PageView) => void;
  onJumpToTab: (tab: SearchTab) => void;
  onOpenLegal?: (doc: LegalDocKey) => void;
}

const FOOTER_LINKS_I18N: Record<
  LangCode,
  {
    corpLinks: [string, string, string, string];
    srvLinks: [string, string, string, string];
    privLinks: [string, string, string, string];
    sslNote: string;
  }
> = {
  TR: {
    corpLinks: ['Hakkımızda', 'Kampanyalar', 'Online Check-In', 'Yardım & SSS'],
    srvLinks: [
      'Yurt İçi & Yurt Dışı Uçak Bileti',
      'Otel Konaklama Hizmetleri',
      'Paket Turlar & Kültür Turları',
      'Bilet İşlemleri & İptal',
    ],
    privLinks: [
      'Kullanım Koşulları',
      'Kişisel Verilerin Korunması (KVKK)',
      'Ticari Elektronik İleti Onayı',
      'Çerez Aydınlatma Metni',
    ],
    sslNote: 'FlyToAspan by Infinitive Travel — 3D Secure 256-Bit SSL Koruma',
  },
  EN: {
    corpLinks: ['About Us', 'Deals & Offers', 'Online Check-In', 'Help & FAQ'],
    srvLinks: [
      'Domestic & International Flights',
      'Hotel Accommodation Services',
      'Package Tours & Holiday Deals',
      'Manage Booking & Cancellations',
    ],
    privLinks: [
      'Terms of Use',
      'Personal Data Protection (GDPR / KVKK)',
      'Commercial Electronic Message Consent',
      'Cookie Policy',
    ],
    sslNote: 'FlyToAspan by Infinitive Travel — 3D Secure 256-Bit SSL Protection',
  },
  RU: {
    corpLinks: ['О компании', 'Акции и скидки', 'Онлайн-регистрация', 'Помощь и FAQ'],
    srvLinks: [
      'Внутренние и международные авиабилеты',
      'Бронирование отелей',
      'Пакетные туры и отдых',
      'Управление билетами и возврат',
    ],
    privLinks: [
      'Условия использования',
      'Защита персональных данных',
      'Согласие на рассылку',
      'Политика файлов Cookie',
    ],
    sslNote: 'FlyToAspan by Infinitive Travel — Защита 3D Secure 256-Bit SSL',
  },
  KK: {
    corpLinks: ['Біз туралы', 'Науқандар', 'Онлайн тіркелу', 'Көмек және Сұрақтар'],
    srvLinks: [
      'Ішкі және халықаралық әуе билеттері',
      'Қонақүй брондау қызметі',
      'Пакеттік турлар мен демалыс',
      'Билет рәсімдері және қайтару',
    ],
    privLinks: [
      'Пайдалану шарттары',
      'Дербес деректерді қорғау',
      'Хабарлама келісімі',
      'Cookie саясаты',
    ],
    sslNote: 'FlyToAspan by Infinitive Travel — 3D Secure 256-Bit SSL қорғанысы',
  },
};

const PREFOOTER_I18N: Record<
  LangCode,
  {
    eyebrow: string;
    title: string;
    vipSupport: string;
    waCta: string;
    pillars: [string, string][];
    companyCountries: [string, string];
    taxNumberLabel: string;
  }
> = {
  TR: {
    eyebrow: 'INFINITIVE TRAVEL · GLOBAL HAVACILIK VE KONAKLAMA AĞI',
    title: "Türkiye, Kazakistan, Avrupa ve Orta Doğu'da Güvenilir Seyahat Deneyimi",
    vipSupport: 'Seyahat desteği',
    waCta: 'WhatsApp Hızlı Destek',
    pillars: [
      ['256-Bit SSL & Güvenli Altyapı', 'Uluslararası güvenlik standartlarında şifreli oturum ve veri koruması'],
      ['Uluslararası Seyahat Standartları', '500+ tarifeli ve charter havayolu ile şeffaf rezervasyon akışı'],
      ['Çoklu Döviz & Şeffaf Fiyat', 'TRY ₺, USD $, EUR €, KZT ₸ ve RUB ₽ ile şeffaf, gizli ücretsiz fiyatlar'],
      ['Bilet işlemleri', 'Rezervasyon koduyla uçuş taleplerini takip etme'],
    ],
    companyCountries: ['Türkiye', 'Kazakistan'],
    taxNumberLabel: 'Vergi No',
  },
  EN: {
    eyebrow: 'INFINITIVE TRAVEL · GLOBAL AVIATION & HOSPITALITY NETWORK',
    title: 'Trusted Travel Experience Across Turkey, Kazakhstan, Europe & Middle East',
    vipSupport: 'Travel support',
    waCta: 'WhatsApp Quick Support',
    pillars: [
      ['256-Bit SSL & Secure Platform', 'Encrypted sessions and personal data protection at international standards'],
      ['Global Travel Standards', 'Transparent booking flow across 500+ scheduled and charter airlines'],
      ['Multi-Currency & Transparent Fares', 'Clear fares in TRY ₺, USD $, EUR €, KZT ₸ and RUB ₽ with no hidden fees'],
      ['Ticket services', 'Track flight requests with your booking code'],
    ],
    companyCountries: ['Türkiye', 'Kazakhstan'],
    taxNumberLabel: 'Tax ID',
  },
  RU: {
    eyebrow: 'INFINITIVE TRAVEL · МЕЖДУНАРОДНАЯ СЕТЬ АВИАЦИИ И ОТЕЛЕЙ',
    title: 'Надёжные путешествия по Турции, Казахстану, Европе и Ближнему Востоку',
    vipSupport: 'Поддержка в поездке',
    waCta: 'Быстрая помощь WhatsApp',
    pillars: [
      ['256-Bit SSL и защита данных', 'Защищённые сессии и сохранность персональных данных по мировым стандартам'],
      ['Международные стандарты туризма', 'Прозрачный подбор более 500 регулярных и чартерных авиакомпаний'],
      ['Мультивалютность и честные цены', 'Прозрачные тарифы в TRY ₺, USD $, EUR €, KZT ₸ и RUB ₽ без скрытых сборов'],
      ['Операции с билетом', 'Отслеживание заявок по коду бронирования'],
    ],
    companyCountries: ['Турция', 'Казахстан'],
    taxNumberLabel: 'Налоговый номер',
  },
  KK: {
    eyebrow: 'INFINITIVE TRAVEL · ХАЛЫҚАРАЛЫҚ ӘУЕ ЖӘНЕ ҚОНАҚҮЙ ЖЕЛІСІ',
    title: 'Түркия, Қазақстан, Еуропа және Таяу Шығыстағы сенімді саяхат қызметі',
    vipSupport: 'Сапар бойынша қолдау',
    waCta: 'WhatsApp жедел қолдау',
    pillars: [
      ['256-Bit SSL және деректер қорғау', 'Халықаралық қауіпсіздік стандарттарына сай шифрланған жүйе'],
      ['Халықаралық саяхат стандарттары', '500+ тұрақты және чартерлік әуе компаниялары бойынша ашық іздеу'],
      ['Көп валюта және ашық баға', 'TRY ₺, USD $, EUR €, KZT ₸ және RUB ₽ бойынша жасырын төлемсіз бағалар'],
      ['Билет операциялары', 'Брондау коды арқылы өтінімдерді бақылау'],
    ],
    companyCountries: ['Түркия', 'Қазақстан'],
    taxNumberLabel: 'Салық нөмірі',
  },
};

const cookiePreferenceKey = 'flytoaspan_cookie_preference_v1';

export const Footer: React.FC<FooterProps> = ({ lang, canManage, onNavigate, onJumpToTab, onOpenLegal }) => {
  const t = TRANSLATIONS[lang].footer;
  const fl = FOOTER_LINKS_I18N[lang];
  const pf = PREFOOTER_I18N[lang];
  const [showTop, setShowTop] = useState(false);
  const [cookieVisible, setCookieVisible] = useState(false);
  const [cookiePreference, setCookiePreference] = useState<'accepted' | 'rejected' | null>(() => getCookieConsent());
  const [analyticsOptIn, setAnalyticsOptIn] = useState<boolean>(() => isAnalyticsAllowed());
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 420);
      if (window.scrollY > 220) setCookieVisible(true);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const cookieOpen = preferencesOpen || (cookieVisible && cookiePreference === null);
  const chooseCookies = (preference: 'accepted' | 'rejected', allowAnalytics = preference === 'accepted') => {
    saveCookieConsent(preference, allowAnalytics);
    setCookiePreference(preference);
    setAnalyticsOptIn(preference === 'accepted' && allowAnalytics);
    setPreferencesOpen(false);
  };

  return (
    <>
      {/* Executive Pre-Footer Trust, Security & Global Hub Band (Replaces Cartoon Skyline) */}
      <div className="exec-prefooter">
        <div className="container">
          <div className="exec-prefooter-card">
            <div className="exec-prefooter-top">
              <div>
                <div className="exec-prefooter-eyebrow">
                  <Plane size={13} />
                  <span>{pf.eyebrow}</span>
                </div>
                <h3 className="exec-prefooter-title">{pf.title}</h3>
              </div>
              <div className="exec-prefooter-ctas">
                <a href={PHONE_HREF} className="exec-prefooter-phone">
                  <Headphones size={16} />
                  <span>{pf.vipSupport} {PHONE_DISPLAY}</span>
                </a>
                <a
                  href={WA_HREF}
                  target="_blank"
                  rel="noreferrer"
                  className="exec-prefooter-wa"
                >
                  <MessageCircle size={16} />
                  <span>{pf.waCta}</span>
                </a>
              </div>
            </div>

            <div className="exec-prefooter-pillars">
              <div className="exec-pillar-item">
                <div className="exec-pillar-icon">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <strong>{pf.pillars[0][0]}</strong>
                  <span>{pf.pillars[0][1]}</span>
                </div>
              </div>

              <div className="exec-pillar-item">
                <div className="exec-pillar-icon gold">
                  <Award size={20} />
                </div>
                <div>
                  <strong>{pf.pillars[1][0]}</strong>
                  <span>{pf.pillars[1][1]}</span>
                </div>
              </div>

              <div className="exec-pillar-item">
                <div className="exec-pillar-icon">
                  <CreditCard size={20} />
                </div>
                <div>
                  <strong>{pf.pillars[2][0]}</strong>
                  <span>{pf.pillars[2][1]}</span>
                </div>
              </div>

              <div className="exec-pillar-item">
                <div className="exec-pillar-icon green">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <strong>{pf.pillars[3][0]}</strong>
                  <span>{pf.pillars[3][1]}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dark Footer (With Subtle Dashed Flight Path Background) */}
      <footer className="uff-footer" style={{ position: 'relative', overflow: 'hidden' }}>
        <svg
          viewBox="0 0 1440 420"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            opacity: 0.45,
          }}
        >
          <path
            d="M 860 390 Q 1120 140 1420 190"
            fill="none"
            stroke="rgba(125, 211, 252, 0.25)"
            strokeWidth="1.5"
            strokeDasharray="4 8"
          />
          <path
            d="M 980 410 Q 1210 240 1440 280"
            fill="none"
            stroke="rgba(245, 205, 94, 0.22)"
            strokeWidth="1.3"
            strokeDasharray="3 8"
          />
        </svg>
        <div className="container">
          <div className="uff-grid">
            <div>
              <img
                src="/images/logo-dark.png"
                alt="FlyToAspan by Infinitive Travel"
                style={{ height: 48, width: 'auto' }}
              />
              <p className="uff-tagline">{t.tagline}</p>
              <div className="uff-support-lbl">{t.supportLbl}</div>
              <a href={PHONE_HREF} className="uff-phone">
                {PHONE_DISPLAY}
              </a>
              {([
                [GENERAL_EMAIL, EMAIL_CONTACT_LABELS[lang].general],
                [TICKETS_EMAIL, EMAIL_CONTACT_LABELS[lang].tickets],
              ] as const).map(([email, label]) => (
                <div key={email} className="uff-contact-line uff-contact-with-icon">
                  <Mail size={15} aria-hidden="true" />
                  <div>
                    <div>{label}</div>
                    <a href={`mailto:${email}`}>{email}</a>
                  </div>
                </div>
              ))}
              <div className="uff-company-details">
                <div className="uff-contact-with-icon">
                  <MapPin size={15} aria-hidden="true" />
                  <div>
                    <strong>{pf.companyCountries[0]} · INFINITIVE TRAVEL EMLAK YATIRIM VE DANIŞMANLIK ŞİRKETİ</strong>
                    <div>Cumhuriyet Mah. Keykubat Bulv. No:221C</div>
                    <div>{pf.taxNumberLabel} · 2620629662</div>
                  </div>
                </div>
                <div className="uff-contact-with-icon">
                  <MapPin size={15} aria-hidden="true" />
                  <div>
                    <strong>{pf.companyCountries[1]} · ИП FAINA TRAVEL</strong>
                    <div>Енбекшиказахский район, Байдибек би, улица Оразбекова, дом 6</div>
                    <div>{pf.taxNumberLabel} · 600611402575</div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h4 className="uff-col-title">{t.corporate}</h4>
              <ul className="uff-links">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('home');
                      setTimeout(
                        () =>
                          document
                            .getElementById('hakkimizda')
                            ?.scrollIntoView({ behavior: 'smooth' }),
                        120
                      );
                    }}
                  >
                    {fl.corpLinks[0]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('campaigns')}>
                    {fl.corpLinks[1]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('checkin')}>
                    {fl.corpLinks[2]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('help')}>
                    {fl.corpLinks[3]}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="uff-col-title">{t.services}</h4>
              <ul className="uff-links">
                <li>
                  <button type="button" onClick={() => onJumpToTab('flight')}>
                    {fl.srvLinks[0]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onJumpToTab('hotel')}>
                    {fl.srvLinks[1]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('tour-results')}>
                    {fl.srvLinks[2]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('booking-ops')}>
                    {fl.srvLinks[3]}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="uff-col-title">{t.privacy}</h4>
              <ul className="uff-links">
                <li>
                  <button
                    type="button"
                    onClick={() => (onOpenLegal ? onOpenLegal('terms') : onNavigate('legal'))}
                  >
                    {fl.privLinks[0]}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => (onOpenLegal ? onOpenLegal('kvkk') : onNavigate('legal'))}
                  >
                    {fl.privLinks[1]}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => (onOpenLegal ? onOpenLegal('commercial') : onNavigate('legal'))}
                  >
                    {fl.privLinks[2]}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => (onOpenLegal ? onOpenLegal('cookies') : onNavigate('legal'))}
                  >
                    {fl.privLinks[3]}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setPreferencesOpen(true)}>{t.cookieTitle}</button>
                </li>
                {canManage && <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    style={{ color: '#F5CD5E', fontWeight: 700 }}
                  >
                    ⚙ Yönetici &amp; Fiyat Paneli
                  </button>
                </li>}
              </ul>
            </div>
          </div>

          <div className="uff-trust-row">
            <div className="uff-badges-group">
              <span className="uff-cert-pill" style={{ color: '#007D89' }}>
                256-Bit SSL
              </span>
              <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.75)' }}>
                {fl.sslNote}
              </span>
            </div>

            <div className="uff-badges-group" style={{ flexWrap: 'wrap' }}>
              {[
                { name: 'VISA', accent: undefined },
                { name: 'Mastercard', accent: undefined },
                { name: 'troy', accent: undefined },
                { name: 'AMEX', accent: undefined },
                { name: 'Maestro', accent: undefined },
                { name: 'Kaspi', accent: '#E52520' },
                { name: 'Halyk Bank', accent: '#007A3D' },
                { name: 'Freedom Bank', accent: '#16A34A' },
                { name: 'Bank CenterCredit', accent: '#0F6B3A' },
              ].map((card) => (
                <span
                  key={card.name}
                  className="uff-pay-pill"
                  style={card.accent ? { color: card.accent, fontWeight: 800 } : undefined}
                >
                  {card.name}
                </span>
              ))}
            </div>
          </div>

          <div className="uff-bottom">
            <div>{t.rights}</div>
            <div className="uff-socials">
              <a
                href={WA_HREF}
                target="_blank"
                rel="noreferrer"
                className="uff-social-btn"
                aria-label="WhatsApp"
                title="WhatsApp 7/24 Destek"
              >
                <MessageCircle size={16} />
              </a>
              <a
                href={PHONE_HREF}
                className="uff-social-btn"
                aria-label="Telefon"
                title={PHONE_DISPLAY}
              >
                <Phone size={16} />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating contact controls */}
      <div className="floating-stack">
        <a href={PHONE_HREF} className="float-item" aria-label="Telefonla Ara">
          <span className="float-label">{PHONE_SHORT}</span>
          <span className="float-circle phone">
            <Phone size={21} />
          </span>
        </a>
        <a
          href={WA_HREF}
          target="_blank"
          rel="noreferrer"
          className="float-item"
          aria-label="WhatsApp 7/24 Destek"
        >
          <span className="float-label">{t.supportBadge}</span>
          <span className="float-circle whatsapp">
            <MessageCircle size={22} />
          </span>
        </a>
        {showTop && (
          <button
            type="button"
            className="float-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Yukarı çık"
          >
            <ArrowUp size={18} />
          </button>
        )}
      </div>

      {/* Cookie Consent Toast */}
      {cookieOpen && (
        <div className="cookie-toast" role="dialog" aria-label={t.cookieTitle}>
          <div className="cookie-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Cookie size={16} color="#F5CD5E" />
            {t.cookieTitle}
          </div>
          <div className="cookie-text">{t.cookieText}</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={analyticsOptIn}
              onChange={(e) => setAnalyticsOptIn(e.target.checked)}
            />
            <span>
              {lang === 'EN'
                ? 'Optional analytics cookies (off unless accepted)'
                : lang === 'RU'
                  ? 'Необязательные аналитические cookie (отключены без согласия)'
                  : lang === 'KK'
                    ? 'Қосымша аналитикалық cookie (келісімсіз өшірулі)'
                    : 'İsteğe bağlı analitik çerezleri (onay verilmedikçe kapalı)'}
            </span>
          </label>
          <div className="cookie-actions" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="cookie-btn-ghost"
              onClick={() => chooseCookies('rejected', false)}
            >
              {t.reject}
            </button>
            <button
              type="button"
              className="cookie-btn-accept"
              onClick={() => chooseCookies('accepted', true)}
            >
              {t.accept}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
