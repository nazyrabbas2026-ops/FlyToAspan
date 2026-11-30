import React from 'react';
import {
  ShieldCheck,
  FileText,
  Lock,
  Cookie,
  RotateCcw,
  MailCheck,
  ArrowLeft,
  Phone,
} from 'lucide-react';
import { LegalDrafts } from './LegalDrafts';
import { PHONE_DISPLAY } from '../i18n/translations';
import { LangCode, LegalDocKey } from '../types';

interface LegalPagesProps {
  lang?: LangCode;
  activeDoc: LegalDocKey;
  onSelectDoc: (doc: LegalDocKey) => void;
  onBackHome: () => void;
}

const LEGAL_UI: Record<
  LangCode,
  {
    back: string;
    eyebrow: string;
    title: string;
    tabs: Record<LegalDocKey, string>;
    contactTitle: string;
    contactSub: string;
    contactNote: string;
  }
> = {
  TR: {
    back: 'Ana Sayfaya Dön',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · YASAL BİLGİLER',
    title: 'Yasal Bilgilendirme, KVKK ve Satış Sözleşmeleri',
    tabs: {
      terms: 'Kullanım Koşulları & Mesafeli Satış',
      kvkk: 'KVKK & Gizlilik Aydınlatma Metni',
      refund: 'İptal, İade ve Değişiklik Koşulları',
      commercial: 'Ticari Elektronik İleti Onayı',
      cookies: 'Çerez (Cookie) Politikası',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Hukuk & Müşteri İlişkileri',
    contactSub: 'Almatı, Kazakistan & İstanbul, Türkiye · info@flytoaspan.com',
    contactNote: 'Resmi şirket ve Kazakistan tescil bilgileri teyit edilecektir.',
  },
  EN: {
    back: 'Back to Homepage',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · LEGAL POLICIES & PRIVACY',
    title: 'Legal Notice, Privacy (KVKK/GDPR) & Terms',
    tabs: {
      terms: 'Terms of Use & Distance Sales',
      kvkk: 'Privacy & Data Protection (KVKK / GDPR)',
      refund: 'Cancellation, Refund & Change Policy',
      commercial: 'Commercial Electronic Message Consent',
      cookies: 'Cookie Policy',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Legal & Customer Relations',
    contactSub: 'Almaty, Kazakhstan & Istanbul, Turkey · info@flytoaspan.com',
    contactNote: 'Official business and registration details remain to be confirmed.',
  },
  RU: {
    back: 'На главную',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · ПРАВОВАЯ ИНФОРМАЦИЯ',
    title: 'Правовая информация, защита данных и условия',
    tabs: {
      terms: 'Условия использования',
      kvkk: 'Защита персональных данных (KVKK / GDPR)',
      refund: 'Отмена, возврат и обмен билетов',
      commercial: 'Согласие на рассылку',
      cookies: 'Политика файлов Cookie',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Юридический отдел и поддержка',
    contactSub: 'Алматы, Казахстан и Стамбул, Турция · info@flytoaspan.com',
    contactNote: 'Официальные регистрационные данные компании обновляются Infinitive Travel.',
  },
  KK: {
    back: 'Басты бетке оралу',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · РЕСМИ ШАРТТАР МЕН ҚҰПИЯЛЫЛЫҚ',
    title: 'Құқықтық ақпарат, деректерді қорғау және шарттар',
    tabs: {
      terms: 'Пайдалану шарттары',
      kvkk: 'Дербес деректерді қорғау (KVKK / GDPR)',
      refund: 'Бас тарту, қайтару және өзгерту',
      commercial: 'Хабарлама келісімі',
      cookies: 'Cookie саясаты',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Құқық және клиенттермен байланыс',
    contactSub: 'Алматы, Қазақстан және Ыстамбұл, Түркия · info@flytoaspan.com',
    contactNote: 'Ресми компания және Қазақстан тіркеу деректері Infinitive Travel арқылы жаңартылады.',
  },
};

export const LegalPages: React.FC<LegalPagesProps> = ({
  lang = 'TR',
  activeDoc,
  onSelectDoc,
  onBackHome,
}) => {
  const lu = LEGAL_UI[lang];
  const tabs: Array<{ key: LegalDocKey; title: string; icon: React.ReactNode }> = [
    { key: 'terms', title: lu.tabs.terms, icon: <FileText size={16} /> },
    { key: 'kvkk', title: lu.tabs.kvkk, icon: <Lock size={16} /> },
    { key: 'refund', title: lu.tabs.refund, icon: <RotateCcw size={16} /> },
    { key: 'commercial', title: lu.tabs.commercial, icon: <MailCheck size={16} /> },
    { key: 'cookies', title: lu.tabs.cookies, icon: <Cookie size={16} /> },
  ];

  return (
    <>
      <div className="inner-hero">
        <div className="container">
          <button type="button" className="inner-back-btn" onClick={onBackHome}>
            <ArrowLeft size={15} />
            {lu.back}
          </button>
          <div className="section-eyebrow on-dark">{lu.eyebrow}</div>
          <h1 className="inner-h1">{lu.title}</h1>
          <div className="route-pills" style={{ marginTop: 14 }}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`dest-toggle-btn ${activeDoc === t.key ? 'active' : ''}`}
                style={{
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: activeDoc === t.key ? undefined : 'rgba(255,255,255,0.08)',
                }}
                onClick={() => onSelectDoc(t.key)}
              >
                {t.icon}
                <span>{t.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="results-workspace">
        <div className="container" style={{ maxWidth: 920 }}>
          <div className="panel-card" style={{ lineHeight: 1.75, fontSize: 14.5 }}>
            <LegalDrafts activeDoc={activeDoc} lang={lang} />

            <div
              style={{
                marginTop: 24,
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--aspan-bg-soft)',
                border: '1px solid var(--aspan-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={22} color="#00A8B5" />
                <div>
                  <strong>{lu.contactTitle}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--aspan-text-muted)' }}>
                    {lu.contactSub}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--aspan-text-muted)', marginTop: 4 }}>
                    {lu.contactNote}
                  </div>
                </div>
              </div>
              <a href="tel:+77079917383" className="btn-gold-nav" style={{ height: 40 }}>
                <Phone size={15} />
                {PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
