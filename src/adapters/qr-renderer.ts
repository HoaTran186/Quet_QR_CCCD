import QRCode from 'qrcode';
import { logDiagnostic } from '../core/logger';

export const ACCESS_QR_OPTIONS = {
  errorCorrectionLevel: 'Q' as const,
  margin: 4,
  width: 512,
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
};

export type CanvasQrWriter = (
  canvas: HTMLCanvasElement,
  targetUrl: string,
  options: typeof ACCESS_QR_OPTIONS,
) => Promise<void>;

async function defaultCanvasWriter(
  canvas: HTMLCanvasElement,
  targetUrl: string,
  options: typeof ACCESS_QR_OPTIONS,
): Promise<void> {
  await QRCode.toCanvas(canvas, targetUrl, options);
}

/**
 * Renders the Access QR locally onto a Canvas element (zero external network calls).
 */
export async function renderAccessQrToCanvas(
  canvas: HTMLCanvasElement,
  targetUrl: string,
  writer: CanvasQrWriter = defaultCanvasWriter,
): Promise<void> {
  await writer(canvas, targetUrl, ACCESS_QR_OPTIONS);
  logDiagnostic('access_qr_rendered');
}

/**
 * Generates a high-resolution (>= 512x512 px, ECC level Q) PNG data URL locally.
 */
export async function exportAccessQrPngDataUrl(targetUrl: string): Promise<string> {
  const dataUrl = await QRCode.toDataURL(targetUrl, {
    type: 'image/png',
    ...ACCESS_QR_OPTIONS,
  });
  logDiagnostic('access_qr_rendered');
  return dataUrl;
}
