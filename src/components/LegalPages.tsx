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
import { LegalDocuments } from './LegalDocuments';
import { COMPANY_COPY } from '../i18n/companyCopy';
import { GENERAL_EMAIL, PHONE_DISPLAY, PHONE_HREF } from '../i18n/translations';
import { LangCode, LegalDocKey } from '../types';

interface LegalPagesProps {
  lang?: LangCode;
  activeDoc: LegalDocKey;
  preview: boolean;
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
    taxLabel: string;
  }
> = {
  TR: {
    back: 'Ana Sayfaya Dön',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · YASAL BİLGİLER',
    title: 'Yasal Bilgilendirme, KVKK ve Satış Sözleşmeleri',
    tabs: {
      terms: 'Kullanım Koşulları & Mesafeli Satış',
      'flight-sales': 'Uçuş Satış Bilgilendirmesi',
      kvkk: 'KVKK & Gizlilik Aydınlatma Metni',
      refund: 'İptal, İade ve Değişiklik Koşulları',
      commercial: 'Ticari Elektronik İleti Onayı',
      cookies: 'Çerez (Cookie) Politikası',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Hukuk & Müşteri İlişkileri',
    taxLabel: 'Vergi No',
  },
  EN: {
    back: 'Back to Homepage',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · LEGAL POLICIES & PRIVACY',
    title: 'Legal Notice, Privacy (KVKK/GDPR) & Terms',
    tabs: {
      terms: 'Terms of Use & Distance Sales',
      'flight-sales': 'Flight Purchase Information',
      kvkk: 'Privacy & Data Protection (KVKK / GDPR)',
      refund: 'Cancellation, Refund & Change Policy',
      commercial: 'Commercial Electronic Message Consent',
      cookies: 'Cookie Policy',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Legal & Customer Relations',
    taxLabel: 'Tax ID',
  },
  RU: {
    back: 'На главную',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · ПРАВОВАЯ ИНФОРМАЦИЯ',
    title: 'Правовая информация, защита данных и условия',
    tabs: {
      terms: 'Условия использования',
      'flight-sales': 'Информация о покупке билета',
      kvkk: 'Защита персональных данных (KVKK / GDPR)',
      refund: 'Отмена, возврат и обмен билетов',
      commercial: 'Согласие на рассылку',
      cookies: 'Политика файлов Cookie',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Юридический отдел и поддержка',
    taxLabel: 'Налоговый номер',
  },
  KK: {
    back: 'Басты бетке оралу',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · РЕСМИ ШАРТТАР МЕН ҚҰПИЯЛЫЛЫҚ',
    title: 'Құқықтық ақпарат, деректерді қорғау және шарттар',
    tabs: {
      terms: 'Пайдалану шарттары',
      'flight-sales': 'Әуе билетін сатып алу ақпараты',
      kvkk: 'Дербес деректерді қорғау (KVKK / GDPR)',
      refund: 'Бас тарту, қайтару және өзгерту',
      commercial: 'Хабарлама келісімі',
      cookies: 'Cookie саясаты',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Құқық және клиенттермен байланыс',
    taxLabel: 'Салық нөмірі',
  },
};

export const LegalPages: React.FC<LegalPagesProps> = ({
  lang = 'TR',
  activeDoc,
  preview,
  onSelectDoc,
  onBackHome,
}) => {
  const lu = LEGAL_UI[lang];
  const tabs: Array<{ key: LegalDocKey; title: string; icon: React.ReactNode }> = [
    { key: 'terms', title: lu.tabs.terms, icon: <FileText size={16} /> },
    { key: 'flight-sales', title: lu.tabs['flight-sales'], icon: <FileText size={16} /> },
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
            {preview && <p className="service-copy-note" role="note">{COMPANY_COPY[lang].preview}</p>}
            <LegalDocuments activeDoc={activeDoc} />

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
                    <span lang="ru">ИП FAINA TRAVEL</span>
                    {' · '}{lu.taxLabel} · 600611402575
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--aspan-text-muted)', marginTop: 4 }}>
                    <span lang="ru">Енбекшиказахский район, Байдибек би, улица Оразбекова, дом 6</span>
                    <br />
                    <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
                  </div>
                </div>
              </div>
              <a href={PHONE_HREF} className="btn-gold-nav" style={{ height: 40 }}>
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
