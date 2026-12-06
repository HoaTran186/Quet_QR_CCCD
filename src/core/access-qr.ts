import { logDiagnostic } from './logger';
import type { AccessQrConfig } from './types';

export const DEFAULT_ACCESS_QR_TITLE_VI = 'Quét mã QR để tra cứu thông tin CCCD';
export const MAX_ACCESS_URL_LENGTH = 512;
export const MAX_ACCESS_TITLE_LENGTH = 100;

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizeTitle(rawTitle?: string): string {
  const trimmed = (rawTitle ?? '').trim();
  if (trimmed.length === 0) {
    return DEFAULT_ACCESS_QR_TITLE_VI;
  }
  return trimmed.slice(0, MAX_ACCESS_TITLE_LENGTH);
}

/**
 * Derives a clean default scanner URL (origin + pathname + '#scan') without query parameters or credentials.
 */
export function getDefaultScannerUrl(currentHref?: string): string {
  const fallback = 'https://example.vn/#scan';
  const source =
    currentHref ?? (typeof window !== 'undefined' ? window.location.href : fallback);

  try {
    const parsed = new URL(source);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    parsed.username = '';
    parsed.password = '';
    parsed.search = '';
    parsed.hash = '#scan';
    return parsed.toString();
  } catch {
    return fallback;
  }
}

/**
 * Validates and builds a strictly non-PII AccessQrConfig from an operator-supplied URL.
 */
export function buildAccessQrConfig(rawUrl: string, titleVi?: string): AccessQrConfig {
  const title = normalizeTitle(titleVi);
  const trimmedUrl = (rawUrl ?? '').trim();

  if (trimmedUrl.length === 0) {
    logDiagnostic('access_qr_invalid');
    return {
      targetUrl: '',
      titleVi: title,
      isValid: false,
      isSecureContextUrl: false,
      warningVi: null,
      errorVi: 'Vui lòng nhập đường dẫn trang web quét CCCD (ví dụ https://tenmien.vn/#scan).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmedUrl);
  } catch {
    logDiagnostic('access_qr_invalid');
    return {
      targetUrl: trimmedUrl,
      titleVi: title,
      isValid: false,
      isSecureContextUrl: false,
      warningVi: null,
      errorVi: 'Đường dẫn không đúng cú pháp URL. Hãy nhập đầy đủ giao thức https://...',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    logDiagnostic('access_qr_invalid');
    return {
      targetUrl: '',
      titleVi: title,
      isValid: false,
      isSecureContextUrl: false,
      warningVi: null,
      errorVi: 'Chỉ hỗ trợ giao thức đường dẫn web https:// hoặc http://.',
    };
  }

  // Strip embedded credentials to prevent leaking secrets into a public Access QR
  parsed.username = '';
  parsed.password = '';
  const sanitizedUrl = parsed.toString();

  if (sanitizedUrl.length > MAX_ACCESS_URL_LENGTH) {
    logDiagnostic('access_qr_invalid');
    return {
      targetUrl: sanitizedUrl,
      titleVi: title,
      isValid: false,
      isSecureContextUrl: false,
      warningVi: null,
      errorVi: `Đường dẫn quá dài (tối đa ${MAX_ACCESS_URL_LENGTH} ký tự) để tạo mã QR rõ nét.`,
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const isSecureContextUrl =
    parsed.protocol === 'https:' || LOCAL_HOSTNAMES.has(hostname);

  const warningVi = isSecureContextUrl
    ? null
    : 'Lưu ý: Đường dẫn hiện dùng HTTP không bảo mật. Trình duyệt trên điện thoại (iOS Safari / Android Chrome) bắt buộc HTTPS mới cho phép bật camera quét CCCD.';

  return {
    targetUrl: sanitizedUrl,
    titleVi: title,
    isValid: true,
    isSecureContextUrl,
    warningVi,
    errorVi: null,
  };
}
