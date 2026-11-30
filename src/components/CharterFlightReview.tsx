import { useEffect, useRef } from 'react';
import { ArrowRight, Backpack, Info, Luggage, Plane, X } from 'lucide-react';
import { AIRPORTS, formatDisplayDate, localizeCityName, localizeDurationLabel, type FarePackage, type FlightResult } from '../data/mockData';
import { CHARTER_COPY } from '../i18n/charterCopy';
import type { LangCode } from '../types';
import './CharterFlightReview.css';

const labels = {
  TR: {
    details: 'Uçuş detayları', close: 'Kapat', cabin: 'El bagajı', checked: 'Kayıtlı bagaj', bags: 'Bagaj hakkı',
    documents: 'Pasaportunuzun geçerliliğini ve varsa vize veya transit vize şartlarını seyahatten önce kontrol edin.',
    economy: 'Ekonomi', business: 'Business', stops: (count: number) => count ? `${count} aktarma` : 'Aktarmasız',
    from: 'Başlangıç fiyatı', packages: 'Paketleri gör', next: 'Rezervasyona devam et', preview: 'Örnek uçuş · Satış kapalı',
  },
  EN: {
    details: 'Flight details', close: 'Close', cabin: 'Cabin baggage', checked: 'Checked baggage', bags: 'Baggage allowance',
    documents: 'Check your passport validity and any visa or transit visa requirements before travelling.',
    economy: 'Economy', business: 'Business', stops: (count: number) => count ? `${count} stop(s)` : 'Nonstop',
    from: 'Starting from', packages: 'View fares', next: 'Continue to booking', preview: 'Sample flight · Sales closed',
  },
  RU: {
    details: 'Детали рейса', close: 'Закрыть', cabin: 'Ручная кладь', checked: 'Багаж', bags: 'Нормы багажа',
    documents: 'Перед поездкой проверьте срок действия паспорта, а также требования к визе и транзитной визе.',
    economy: 'Эконом', business: 'Бизнес', stops: (count: number) => count ? `Пересадок: ${count}` : 'Без пересадок',
    from: 'Цена от', packages: 'Посмотреть тарифы', next: 'Продолжить бронирование', preview: 'Пример рейса · Продажи закрыты',
  },
  KK: {
    details: 'Рейс мәліметтері', close: 'Жабу', cabin: 'Қол жүгі', checked: 'Тіркелетін жүк', bags: 'Жүк нормасы',
    documents: 'Сапар алдында паспортыңыздың жарамдылық мерзімін, виза мен транзиттік виза талаптарын тексеріңіз.',
    economy: 'Эконом', business: 'Бизнес', stops: (count: number) => count ? `Ауысып отыру: ${count}` : 'Тікелей рейс',
    from: 'Бастапқы баға', packages: 'Тарифтерді көру', next: 'Брондауды жалғастыру', preview: 'Үлгі рейс · Сатылым жабық',
  },
};

export function CharterFlightReview({ flight, fare, lang, price, passengers, preview = false, onDismiss, onContinue }: {
  flight: FlightResult;
  fare?: FarePackage;
  lang: LangCode;
  price: string;
  passengers: string;
  preview?: boolean;
  onDismiss: () => void;
  onContinue?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ui = labels[lang];
  const copy = CHARTER_COPY[lang];
  const baggageFare = fare ?? flight.packages[0];
  const origin = {
    city: localizeCityName(flight.fromCity, lang), code: flight.fromCode,
    time: flight.departTime, date: flight.departureDate,
  };
  const destination = {
    city: localizeCityName(flight.toCity, lang), code: flight.toCode,
    time: flight.arriveTime, date: flight.arrivalDate,
  };
  const summary = [localizeDurationLabel(flight.durationLabel, flight.durationMinutes, lang), ui.stops(flight.stops)];
  if (baggageFare) summary.push(baggageFare.cabin === 'BUSINESS' ? ui.business : ui.economy);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    closeRef.current?.focus();
    return () => dialog?.close();
  }, []);

  const airportRow = (point: typeof origin) => {
    const airport = AIRPORTS.find(({ code }) => code === point.code)?.airport;
    return (
      <li>
        <span className="fp-marker fp-point" aria-hidden="true"><span className="fp-dot" /></span>
        <div>
          <p className="fp-airport">{point.city} <span>{point.code}</span></p>
          {airport && airport !== point.city && <p className="fp-airport-name">{airport}</p>}
        </div>
        <div className="fp-time">
          <time dateTime={point.time}>{point.time}</time>
          <span>{formatDisplayDate(point.date, lang)}</span>
        </div>
      </li>
    );
  };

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
        <header className="fp-header">
          <div className="fp-heading">
            <div>
              <h2 id="charter-review-title">{ui.details}</h2>
              {preview && <p className="fp-preview-label">{ui.preview}</p>}
            </div>
            <button ref={closeRef} type="button" className="fp-close" aria-label={ui.close} onClick={() => dialogRef.current?.close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <p className="fp-summary">
            <span className="fp-summary-point"><time dateTime={origin.time}>{origin.time}</time><strong>{origin.city}</strong><small>{origin.code}</small></span>
            <ArrowRight aria-hidden="true" />
            <span className="fp-summary-point fp-summary-arrival"><strong>{destination.city}</strong><small>{destination.code}</small><time dateTime={destination.time}>{destination.time}</time></span>
          </p>
        </header>

        <div className="fp-body">
          <aside className="fp-notice">
            <span className="fp-notice-icon"><Info aria-hidden="true" /></span>
            <p>{ui.documents}</p>
          </aside>
          <section className={`fp-frame${baggageFare ? '' : ' fp-frame-no-bags'}`} aria-label={`${origin.city} – ${destination.city}`}>
            <ol className="fp-itinerary">
              {airportRow(origin)}
              <li>
                <span className="fp-marker fp-leg-marker" aria-hidden="true"><span><Plane /></span></span>
                <div className="fp-leg">
                  <strong>{flight.airline}</strong><span className="fp-flight-number">{flight.flightNumber}</span>
                  <p className="fp-carrier-sub">{summary.join(' · ')}</p>
                </div>
              </li>
              {airportRow(destination)}
            </ol>
            {baggageFare && (
              <dl className="fp-bags" aria-label={`${ui.bags} · ${baggageFare.name}`}>
                <div className="fp-bag">
                  <dt><span className="fp-bag-icon"><Luggage aria-hidden="true" /></span><span>{ui.checked}</span></dt>
                  <dd>{baggageFare.checkedBag}</dd>
                </div>
                <div className="fp-bag">
                  <dt><span className="fp-bag-icon"><Backpack aria-hidden="true" /></span><span>{ui.cabin}</span></dt>
                  <dd>{baggageFare.cabinBag}</dd>
                </div>
              </dl>
            )}
          </section>

          <aside className="fp-notice" aria-labelledby="charter-review-notice">
            <span className="fp-notice-icon"><Info aria-hidden="true" /></span>
            <div>
              <h3 id="charter-review-notice">{copy.title}</h3>
              {preview && lang === 'TR' ? <p>{CHARTER_COPY.TR.previewNotice}</p> : copy.rules.map((rule) => <p key={rule}>{rule}</p>)}
            </div>
          </aside>
        </div>

        <footer className="fp-footer">
          <dl><dt>{fare ? passengers : ui.from}</dt><dd>{price}</dd></dl>
          <button type="button" className="fp-button" onClick={() => {
            dialogRef.current?.close();
            onContinue?.();
          }}>
            {onContinue ? (fare ? ui.next : ui.packages) : ui.close}
            {onContinue && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
