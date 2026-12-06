export interface AccessQrConfig {
  targetUrl: string;
  titleVi: string;
  isValid: boolean;
  isSecureContextUrl: boolean;
  warningVi: string | null;
  errorVi: string | null;
}

export type CitizenGender = 'Nam' | 'Nữ';

export interface CitizenIdRecord {
  cccdNumber: string;
  oldIdNumber: string | null;
  fullName: string;
  dateOfBirthIso: string;
  dateOfBirthDisplay: string;
  gender: CitizenGender;
  permanentAddress: string;
  issueDateIso: string;
  issueDateDisplay: string;
  extraFields: string[];
  scannedAtIso: string;
}

export type ScanErrorCode =
  | 'INSECURE_CONTEXT'
  | 'CAMERA_PERMISSION_DENIED'
  | 'CAMERA_NOT_AVAILABLE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'QR_NOT_FOUND'
  | 'NOT_CCCD_FORMAT'
  | 'INVALID_CCCD_FIELD';

export interface ScanError {
  code: ScanErrorCode;
  messageVi: string;
  hintVi?: string;
  invalidField?: string;
}

export type ParseOutcome =
  | { ok: true; record: CitizenIdRecord }
  | { ok: false; error: ScanError };

export type ScanSource = 'camera' | 'upload';

export type ScanResult =
  | {
      status: 'success';
      source: ScanSource;
      record: CitizenIdRecord;
      durationMs: number;
    }
  | {
      status: 'error';
      source: ScanSource;
      error: ScanError;
      durationMs: number;
    };

export interface EphemeralDisplayState {
  currentRecord: CitizenIdRecord | null;
  maskSensitiveIds: boolean;
  autoClearTimeoutSeconds: number;
  remainingSeconds: number;
}
