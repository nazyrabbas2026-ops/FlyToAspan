import { useEffect, useRef } from 'react';
import { ArrowRight, Briefcase, ChevronDown, Info, Luggage, Plane, X } from 'lucide-react';
import { formatDisplayDate, localizeCityName, localizeDurationLabel, type FarePackage, type FlightResult } from '../data/mockData';
import { CHARTER_COPY } from '../i18n/charterCopy';
import type { LangCode } from '../types';
import './CharterFlightReview.css';

const labels = {
  TR: {
    details: 'Uçuş detayları', close: 'Kapat', cabin: 'Kabin bagajı', checked: 'Kayıtlı bagaj',
    notes: 'Charter koşulları', timing: 'Uçuş saati veya terminal değişebilir.',
    conditions: 'Check-in, iade ve değişiklik koşulları seçilen bilete bağlıdır.',
    from: 'Başlangıç fiyatı', packages: 'Paketleri gör', next: 'Rezervasyona devam et',
    stops: (count: number) => count ? `${count} aktarma` : 'Aktarmasız',
  },
  EN: {
    details: 'Flight details', close: 'Close', cabin: 'Cabin baggage', checked: 'Checked baggage',
    notes: 'Charter terms', timing: 'Flight times or terminals may change.',
    conditions: 'Check-in, refunds and changes depend on your selected fare.',
    from: 'Starting from', packages: 'View fares', next: 'Continue to booking',
    stops: (count: number) => count ? `${count} stop(s)` : 'Nonstop',
  },
  RU: {
    details: 'Детали рейса', close: 'Закрыть', cabin: 'Ручная кладь', checked: 'Багаж',
    notes: 'Условия чартерного рейса', timing: 'Время рейса или терминал могут измениться.',
    conditions: 'Условия регистрации, возврата и обмена зависят от выбранного тарифа.',
    from: 'Цена от', packages: 'Посмотреть тарифы', next: 'Продолжить бронирование',
    stops: (count: number) => count ? `Пересадок: ${count}` : 'Без пересадок',
  },
  KK: {
    details: 'Рейс мәліметтері', close: 'Жабу', cabin: 'Қол жүгі', checked: 'Тіркелетін жүк',
    notes: 'Чартерлік рейс шарттары', timing: 'Рейс уақыты немесе терминал өзгеруі мүмкін.',
    conditions: 'Тіркелу, қайтару және өзгерту шарттары таңдалған тарифке байланысты.',
    from: 'Бастапқы баға', packages: 'Тарифтерді көру', next: 'Брондауды жалғастыру',
    stops: (count: number) => count ? `Ауысып отыру: ${count}` : 'Тікелей рейс',
  },
};

export function CharterFlightReview({ flight, fare, lang, price, passengers, onDismiss, onContinue }: {
  flight: FlightResult;
  fare?: FarePackage;
  lang: LangCode;
  price: string;
  passengers: string;
  onDismiss: () => void;
  onContinue: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ui = labels[lang];
  const copy = CHARTER_COPY[lang];
  const baggageFare = fare ?? flight.packages[0];
  const origin = localizeCityName(flight.fromCity, lang);
  const destination = localizeCityName(flight.toCity, lang);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    closeRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="charter-review"
      aria-labelledby="charter-review-title"
      onClose={(event) => {
        if (!event.currentTarget.open) onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      <div className="charter-review-shell">
        <header className="charter-review-header">
          <div className="charter-review-heading">
            <h2 id="charter-review-title">{ui.details}</h2>
            <button ref={closeRef} type="button" className="charter-review-close" aria-label={ui.close} onClick={() => dialogRef.current?.close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <div className="charter-review-route">
            <span>{origin}</span><ArrowRight size={20} aria-hidden="true" /><span>{destination}</span>
          </div>
          <span className="charter-review-badge">{copy.title}</span>
        </header>

        <div className="charter-review-body">
          <section className="charter-review-itinerary" aria-label={`${origin} – ${destination}`}>
            <div className="charter-review-carrier">
              <Plane size={16} aria-hidden="true" />
              <strong>{flight.airline}</strong>
              <span>{flight.flightNumber}</span>
            </div>
            <dl className="charter-review-timeline">
              {[
                { code: flight.fromCode, city: origin, time: flight.departTime, date: flight.departureDate },
                { code: flight.toCode, city: destination, time: flight.arriveTime, date: flight.arrivalDate },
              ].map((point, index) => (
                <div className="charter-review-point" key={index}>
                  <dt><strong>{point.time}</strong><span>{formatDisplayDate(point.date, lang)}</span></dt>
                  <dd><strong>{point.city} <span>{point.code}</span></strong></dd>
                </div>
              ))}
            </dl>
            <div className="charter-review-duration">
              {localizeDurationLabel(flight.durationLabel, flight.durationMinutes, lang)} · {ui.stops(flight.stops)}
            </div>
          </section>

          {baggageFare && (
            <section className="charter-review-baggage" aria-label={baggageFare.name}>
              <h3>{baggageFare.name}</h3>
              <div>
                <span><Briefcase size={17} aria-hidden="true" />{ui.cabin}</span>
                <strong>{baggageFare.cabinBag}</strong>
              </div>
              <div>
                <span><Luggage size={17} aria-hidden="true" />{ui.checked}</span>
                <strong>{baggageFare.checkedBag}</strong>
              </div>
            </section>
          )}

          <aside className="charter-review-note">
            <Info size={17} aria-hidden="true" />
            <div>
              <p>{ui.timing}</p>
              <p>{ui.conditions}</p>
              <details>
                <summary>{ui.notes}<ChevronDown size={14} aria-hidden="true" /></summary>
                <ul>{copy.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
              </details>
            </div>
          </aside>
        </div>

        <footer className="charter-review-footer">
          <div className="charter-review-price">
            <span>{fare ? passengers : ui.from}</span>
            <strong>{price}</strong>
          </div>
          <button type="button" className="charter-review-next" onClick={() => {
            dialogRef.current?.close();
            onContinue();
          }}>
            {fare ? ui.next : ui.packages}<ArrowRight size={17} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </dialog>
  );
}
