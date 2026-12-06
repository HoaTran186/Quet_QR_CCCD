import { logDiagnostic } from './logger';
import type { CitizenIdRecord, EphemeralDisplayState } from './types';

export const DEFAULT_AUTO_CLEAR_SECONDS = 180;

export type DisplayStateListener = (state: Readonly<EphemeralDisplayState>) => void;

export interface EphemeralDisplayOptions {
  autoClearTimeoutSeconds?: number;
}

/**
 * Pure masking helper for 12-digit CCCD ("0012****0001") and 9-digit CMND ("012****78").
 */
export function maskIdNumber(value: string): string {
  if (value.length === 12) {
    return `${value.slice(0, 4)}****${value.slice(8)}`;
  }
  if (value.length === 9) {
    return `${value.slice(0, 3)}****${value.slice(7)}`;
  }
  if (value.length <= 4) {
    return '****';
  }
  return `${value.slice(0, 2)}****${value.slice(-2)}`;
}

/**
 * Volatile single-record RAM controller with automatic inactivity purge.
 * Never touches browser storage or external networks.
 */
export class EphemeralDisplayController {
  private state: EphemeralDisplayState;
  private readonly listeners = new Set<DisplayStateListener>();
  private timerId: ReturnType<typeof setInterval> | null = null;

  constructor(options?: EphemeralDisplayOptions) {
    const timeoutSeconds =
      options?.autoClearTimeoutSeconds && options.autoClearTimeoutSeconds > 0
        ? Math.floor(options.autoClearTimeoutSeconds)
        : DEFAULT_AUTO_CLEAR_SECONDS;

    this.state = {
      currentRecord: null,
      maskSensitiveIds: false,
      autoClearTimeoutSeconds: timeoutSeconds,
      remainingSeconds: 0,
    };
  }

  getState(): Readonly<EphemeralDisplayState> {
    return { ...this.state };
  }

  subscribe(listener: DisplayStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setRecord(record: CitizenIdRecord): Readonly<EphemeralDisplayState> {
    this.stopTimer();
    this.state = {
      currentRecord: { ...record, extraFields: [...record.extraFields] },
      maskSensitiveIds: this.state.maskSensitiveIds,
      autoClearTimeoutSeconds: this.state.autoClearTimeoutSeconds,
      remainingSeconds: this.state.autoClearTimeoutSeconds,
    };
    this.startTimer();
    this.emit();
    return this.getState();
  }

  toggleMask(): Readonly<EphemeralDisplayState> {
    if (!this.state.currentRecord) {
      this.state = {
        ...this.state,
        maskSensitiveIds: !this.state.maskSensitiveIds,
      };
      this.emit();
      return this.getState();
    }

    this.stopTimer();
    this.state = {
      ...this.state,
      maskSensitiveIds: !this.state.maskSensitiveIds,
      remainingSeconds: this.state.autoClearTimeoutSeconds,
    };
    this.startTimer();
    this.emit();
    return this.getState();
  }

  clear(): Readonly<EphemeralDisplayState> {
    const hadRecord = this.state.currentRecord !== null;
    this.stopTimer();
    this.state = {
      currentRecord: null,
      maskSensitiveIds: false,
      autoClearTimeoutSeconds: this.state.autoClearTimeoutSeconds,
      remainingSeconds: 0,
    };
    if (hadRecord) {
      logDiagnostic('display_cleared');
    }
    this.emit();
    return this.getState();
  }

  private startTimer(): void {
    this.timerId = setInterval(() => {
      if (!this.state.currentRecord) {
        this.stopTimer();
        return;
      }

      const nextRemaining = this.state.remainingSeconds - 1;
      if (nextRemaining <= 0) {
        this.clear();
        return;
      }

      this.state = {
        ...this.state,
        remainingSeconds: nextRemaining,
      };
      this.emit();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
