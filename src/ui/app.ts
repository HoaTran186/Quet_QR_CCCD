import { CameraScannerController } from '../adapters/camera-scanner';
import { scanCccdFromImageFile } from '../adapters/image-decoder';
import { EphemeralDisplayController } from '../core/display-state';
import type { ScanError, ScanResult } from '../core/types';
import { AccessQrView } from './access-qr-view';
import { ResultView } from './result-view';
import { ScanView } from './scan-view';

export type ActiveRoute = 'scan' | 'qr';

function readRouteFromHash(): ActiveRoute {
  return window.location.hash.toLowerCase() === '#qr' ? 'qr' : 'scan';
}

export function mountApp(
  container: HTMLElement,
  options?: {
    onImageFile?: (file: File) => Promise<ScanResult>;
  },
): () => void {
  const camera = new CameraScannerController();
  const display = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
  let currentError: ScanError | null = null;
  let activeRoute: ActiveRoute = readRouteFromHash();

  const header = document.createElement('header');
  header.className = 'app-header';

  const headerInner = document.createElement('div');
  headerInner.className = 'header-inner';

  const brandRow = document.createElement('div');
  brandRow.className = 'brand-row';

  const brandTitle = document.createElement('h1');
  brandTitle.className = 'brand-title';
  brandTitle.textContent = 'Quét Mã QR CCCD';

  const privacyPill = document.createElement('span');
  privacyPill.className = 'privacy-pill';
  const dot = document.createElement('span');
  dot.className = 'privacy-dot';
  dot.setAttribute('aria-hidden', 'true');
  privacyPill.append(dot, document.createTextNode('Cục bộ · Không lưu dữ liệu'));

  brandRow.append(brandTitle, privacyPill);

  const navTabs = document.createElement('nav');
  navTabs.className = 'nav-tabs';
  navTabs.setAttribute('role', 'tablist');
  navTabs.setAttribute('aria-label', 'Chế độ ứng dụng');

  const scanTabBtn = document.createElement('button');
  scanTabBtn.type = 'button';
  scanTabBtn.className = 'nav-tab';
  scanTabBtn.setAttribute('role', 'tab');
  scanTabBtn.textContent = 'Quét CCCD';

  const qrTabBtn = document.createElement('button');
  qrTabBtn.type = 'button';
  qrTabBtn.className = 'nav-tab';
  qrTabBtn.setAttribute('role', 'tab');
  qrTabBtn.textContent = 'Tạo mã QR truy cập';

  navTabs.append(scanTabBtn, qrTabBtn);
  headerInner.append(brandRow, navTabs);
  header.append(headerInner);

  const main = document.createElement('main');
  main.className = 'app-main';

  const handleScanResult = (result: ScanResult) => {
    if (result.status === 'success') {
      currentError = null;
      scanView.emphasizeFallback(false);
      display.setRecord(result.record);
    } else {
      currentError = result.error;
      const blocked =
        result.error.code === 'CAMERA_PERMISSION_DENIED' ||
        result.error.code === 'CAMERA_NOT_AVAILABLE' ||
        result.error.code === 'INSECURE_CONTEXT';
      scanView.emphasizeFallback(blocked);
      resultView.render(display.getState(), currentError);
    }
  };

  const imageDecoder = options?.onImageFile ?? scanCccdFromImageFile;

  const scanView = new ScanView({
    camera,
    onScanResult: handleScanResult,
    onImageFileSelected: (file) => {
      void imageDecoder(file).then(handleScanResult);
    },
  });

  const resultView = new ResultView({
    onRescan: () => {
      currentError = null;
      display.clear();
      void scanView.startCamera();
    },
    onClear: () => {
      currentError = null;
      scanView.stopCamera();
      display.clear();
    },
    onToggleMask: () => {
      display.toggleMask();
    },
    onFallbackUpload: () => {
      scanView.openFilePicker();
    },
  });

  const accessQrView = new AccessQrView();

  const scanContainer = document.createElement('div');
  scanContainer.className = 'action-stack';
  scanContainer.append(scanView.root, resultView.root);

  const syncRoute = (route: ActiveRoute, updateHash: boolean) => {
    activeRoute = route;
    scanTabBtn.setAttribute('aria-selected', route === 'scan' ? 'true' : 'false');
    qrTabBtn.setAttribute('aria-selected', route === 'qr' ? 'true' : 'false');

    if (route === 'qr') {
      scanView.stopCamera();
      main.replaceChildren(accessQrView.root);
    } else {
      accessQrView.setPresentMode(false);
      main.replaceChildren(scanContainer);
    }

    if (updateHash) {
      const targetHash = route === 'qr' ? '#qr' : '#scan';
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
  };

  scanTabBtn.addEventListener('click', () => syncRoute('scan', true));
  qrTabBtn.addEventListener('click', () => syncRoute('qr', true));

  const handleHashChange = () => {
    const nextRoute = readRouteFromHash();
    if (nextRoute !== activeRoute) {
      syncRoute(nextRoute, false);
    }
  };

  const unsubscribeDisplay = display.subscribe((state) => {
    resultView.render(state, currentError);
  });

  const footer = document.createElement('footer');
  footer.className = 'app-footer';
  footer.textContent =
    'Thông tin CCCD chỉ hiển thị tức thời trong bộ nhớ tạm và tự động xóa khi rời trang hoặc sau 3 phút.';

  container.replaceChildren(header, main, footer);
  syncRoute(activeRoute, false);

  const handlePageHide = () => {
    scanView.stopCamera();
    currentError = null;
    display.clear();
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      scanView.stopCamera();
    }
  };

  window.addEventListener('hashchange', handleHashChange);
  window.addEventListener('pagehide', handlePageHide);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    window.removeEventListener('hashchange', handleHashChange);
    window.removeEventListener('pagehide', handlePageHide);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    unsubscribeDisplay();
    accessQrView.setPresentMode(false);
    scanView.stopCamera();
    display.clear();
  };
}
