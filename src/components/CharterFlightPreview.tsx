import { useState } from 'react';
import { formatPrice, type FarePackage, type FlightResult } from '../data/mockData';
import type { CurrencyCode, LangCode } from '../types';
import { CharterFlightReview } from './CharterFlightReview';

const labels = {
  TR: ['Charter uçuş ön izlemesi', 'Örnek uçuş detaylarını gör', '1 yolcu toplamı', '1 parça'],
  EN: ['Charter flight preview', 'View sample flight details', 'Total for 1 passenger', '1 piece'],
  RU: ['Предпросмотр чартерного рейса', 'Показать пример рейса', 'Итого за 1 пассажира', '1 место'],
  KK: ['Чартерлік рейсті алдын ала қарау', 'Үлгі рейстің мәліметтерін көру', '1 жолаушының жалпы сомасы', '1 дана'],
} as const;

const sample: FlightResult = {
  id: 'charter-preview', airline: 'Air Astana', airlineCode: 'KC', airlineColor: '#007d89', flightNumber: 'KC915',
  fromCode: 'ALA', fromCity: 'Almatı', toCode: 'AYT', toCity: 'Antalya',
  departTime: '08:35', arriveTime: '12:40', departureDate: '2026-12-04', arrivalDate: '2026-12-04',
  departMinutes: 515, arriveMinutes: 760, durationMinutes: 365, durationLabel: '',
  stops: 0, isCharter: true, seatsLeft: 0, basePrice: 9128, packages: [],
};

export default function CharterFlightPreview({ lang, currency }: { lang: LangCode; currency: CurrencyCode }) {
  const [open, setOpen] = useState(true);
  const [title, action, passenger, cabinBag] = labels[lang];
  const fare: FarePackage = {
    id: sample.id, name: 'Economy', cabin: 'ECONOMY', cabinBag,
    checkedBag: lang === 'RU' || lang === 'KK' ? '1 × 23 кг' : '1 × 23 kg',
    refundable: false, refundText: '', changeable: false, changeText: '', meal: '', seat: '', priceDelta: 0,
  };

  return (
    <section className="inner-hero">
      <div className="container">
        <h1 className="inner-h1">{title}</h1>
        <button type="button" className="btn-gold-nav" onClick={() => setOpen(true)}>{action}</button>
      </div>
      {open && (
        <CharterFlightReview
          flight={sample}
          fare={fare}
          lang={lang}
          price={formatPrice(sample.basePrice, currency)}
          passengers={passenger}
          preview
          onDismiss={() => setOpen(false)}
        />
      )}
    </section>
  );
}
