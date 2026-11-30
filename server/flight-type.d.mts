type FlightType = 'charter' | 'scheduled';
interface FlightTypeInput {
  flightType?: string;
  serviceType?: string;
  isCharter?: boolean | string | number;
}
export const CHARTER_NOTICE_VERSION: 'charter-v1';
export function explicitFlightType(flight: FlightTypeInput): FlightType | undefined;
export function declaresCharter(flight: { airline?: string; providerSource?: string; subtitle?: string }): boolean;
export function catalogFlightType(flight: FlightTypeInput): FlightType;
