export const CHARTER_NOTICE_VERSION = 'charter-v1';

const charterTypes = new Set(['charter', 'charterflight', 'nonscheduled', 'tarifesiz', 'charterucus', 'чартер', 'чартерный', 'чартерныйрейс', 'чартерлік', 'чартерлікрейс'].map(token));
const scheduledTypes = new Set(['scheduled', 'scheduledflight', 'regular', 'regularflight', 'tarifeli', 'tarifeliucus', 'регулярный', 'регулярныйрейс', 'тұрақты', 'тұрақтырейс'].map(token));

function token(value) {
  return typeof value === 'string'
    ? value.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '')
    : '';
}

export function explicitFlightType({ flightType, serviceType, isCharter }) {
  for (const value of [flightType, serviceType]) {
    const normalized = token(value);
    if (charterTypes.has(normalized)) return 'charter';
    if (scheduledTypes.has(normalized)) return 'scheduled';
  }

  if (isCharter === true || isCharter === 1 || ['true', '1', 'yes'].includes(token(isCharter))) return 'charter';
  if (isCharter === false || isCharter === 0 || ['false', '0', 'no'].includes(token(isCharter))) return 'scheduled';
  return undefined;
}

// Historical records can describe a charter in text. A carrier or operator name alone is not a flight type.
export function declaresCharter({ airline, providerSource, subtitle }) {
  return /\b(?:charter|tarifesiz)\b|чартер|чартерлік/iu.test([airline, providerSource, subtitle].filter(Boolean).join(' '));
}

// The existing manual catalog is a charter inventory; explicit types override the legacy default.
export function catalogFlightType(flight) {
  return explicitFlightType(flight) ?? 'charter';
}
