import type { ScanErrorCode, ScanSource } from './types';

export type DiagnosticEventName =
  | 'scan_success'
  | 'scan_error'
  | 'camera_started'
  | 'camera_stopped'
  | 'display_cleared'
  | 'access_qr_rendered'
  | 'access_qr_invalid';

export interface SafeDiagnosticEvent {
  event: DiagnosticEventName;
  source?: ScanSource;
  errorCode?: ScanErrorCode;
  durationMs?: number;
  timestampIso: string;
}

type LogSink = (entry: SafeDiagnosticEvent) => void;

const recentEvents: SafeDiagnosticEvent[] = [];
const MAX_BUFFER = 50;
let customSink: LogSink | null = null;

/**
 * Records strictly anonymized diagnostic telemetry (event name, source, error code, duration).
 * By type design, raw QR strings and citizen PII cannot be passed or stored.
 */
export function logDiagnostic(
  event: DiagnosticEventName,
  details?: {
    source?: ScanSource;
    errorCode?: ScanErrorCode;
    durationMs?: number;
  },
): SafeDiagnosticEvent {
  const entry: SafeDiagnosticEvent = {
    event,
    source: details?.source,
    errorCode: details?.errorCode,
    durationMs:
      typeof details?.durationMs === 'number' && Number.isFinite(details.durationMs)
        ? Math.max(0, Math.round(details.durationMs))
        : undefined,
    timestampIso: new Date().toISOString(),
  };

  recentEvents.push(entry);
  if (recentEvents.length > MAX_BUFFER) {
    recentEvents.shift();
  }

  if (customSink) {
    customSink(entry);
  }

  return entry;
}

export function getDiagnosticEvents(): readonly SafeDiagnosticEvent[] {
  return [...recentEvents];
}

export function clearDiagnosticEvents(): void {
  recentEvents.length = 0;
}

export function setDiagnosticSink(sink: LogSink | null): void {
  customSink = sink;
}
