import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageCircle,
  ArrowUp,
  Cookie,
  Mail,
  MapPin,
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
  },
};

const COMPANY_DETAILS_I18N: Record<
  LangCode,
  {
    companyCountries: [string, string];
    taxNumberLabel: string;
  }
> = {
  TR: {
    companyCountries: ['Türkiye', 'Kazakistan'],
    taxNumberLabel: 'Vergi No',
  },
  EN: {
    companyCountries: ['Türkiye', 'Kazakhstan'],
    taxNumberLabel: 'Tax ID',
  },
  RU: {
    companyCountries: ['Турция', 'Казахстан'],
    taxNumberLabel: 'Налоговый номер',
  },
  KK: {
    companyCountries: ['Түркия', 'Қазақстан'],
    taxNumberLabel: 'Салық нөмірі',
  },
};

const cookiePreferenceKey = 'flytoaspan_cookie_preference_v1';

export const Footer: React.FC<FooterProps> = ({ lang, canManage, onNavigate, onJumpToTab, onOpenLegal }) => {
  const t = TRANSLATIONS[lang].footer;
  const fl = FOOTER_LINKS_I18N[lang];
  const pf = COMPANY_DETAILS_I18N[lang];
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
      <footer className="uff-footer">
        <div className="container">
          <div className="uff-grid">
            <div className="uff-contact-card">
              <div>
                <img
                  src="/images/logo-dark.png"
                  alt="FlyToAspan by Infinitive Travel"
                  style={{ height: 48, width: 'auto' }}
                />
                <div className="uff-support-lbl">{t.supportLbl}</div>
                <a href={PHONE_HREF} className="uff-phone">
                  {PHONE_DISPLAY}
                </a>
              </div>
              <div>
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
              </div>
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
                    style={{ fontWeight: 700 }}
                  >
                    ⚙ Yönetici &amp; Fiyat Paneli
                  </button>
                </li>}
              </ul>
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
