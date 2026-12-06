import type { CameraScannerController } from '../adapters/camera-scanner';
import type { ScanResult } from '../core/types';

export interface ScanViewCallbacks {
  camera: CameraScannerController;
  onScanResult: (result: ScanResult) => void;
  onImageFileSelected?: (file: File) => void;
}

export class ScanView {
  readonly root: HTMLElement;
  private readonly callbacks: ScanViewCallbacks;
  private readonly stage: HTMLDivElement;
  private readonly videoEl: HTMLVideoElement;
  private readonly cameraToolsBar: HTMLDivElement;
  private readonly zoomWrap: HTMLDivElement;
  private readonly zoomLabel: HTMLSpanElement;
  private readonly zoomSlider: HTMLInputElement;
  private readonly torchBtn: HTMLButtonElement;
  private readonly toggleCameraBtn: HTMLButtonElement;
  private readonly capturePhotoBtn: HTMLButtonElement;
  private readonly fallbackBtn: HTMLButtonElement;
  private readonly fileInput: HTMLInputElement;
  private readonly captureInput: HTMLInputElement;

  constructor(callbacks: ScanViewCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('section');
    this.root.className = 'card';
    this.root.setAttribute('aria-label', 'Quét mã QR CCCD');

    const title = document.createElement('h2');
    title.className = 'section-title';
    title.textContent = 'Quét mã QR trên thẻ CCCD';

    const subtitle = document.createElement('p');
    subtitle.className = 'section-subtitle';
    subtitle.textContent =
      'Giữ thẻ cách camera 12–18 cm, đưa mã QR ở góc trên mặt trước thẻ vào khung. Toàn bộ dữ liệu được giải mã cục bộ ngay trên điện thoại và không lưu lại.';

    this.stage = document.createElement('div');
    this.stage.className = 'camera-stage';
    this.stage.dataset.active = 'false';

    this.videoEl = document.createElement('video');
    this.videoEl.className = 'camera-video';
    this.videoEl.setAttribute('playsinline', 'true');
    this.videoEl.muted = true;
    this.videoEl.autoplay = true;

    const placeholder = document.createElement('div');
    placeholder.className = 'camera-placeholder';
    const placeholderLead = document.createElement('strong');
    placeholderLead.textContent = 'Camera đang tắt';
    const placeholderDesc = document.createElement('span');
    placeholderDesc.textContent =
      'Bấm nút bên dưới để bật camera sau quét trực tiếp hoặc chụp ảnh nét góc mã QR CCCD.';
    placeholder.append(placeholderLead, placeholderDesc);

    const reticleOverlay = document.createElement('div');
    reticleOverlay.className = 'reticle-overlay';
    const reticleBox = document.createElement('div');
    reticleBox.className = 'reticle-box';
    const hint = document.createElement('div');
    hint.className = 'camera-hint';
    hint.textContent = 'Đưa mã QR CCCD vào khung (cách 12–18 cm, tránh lóa sáng)';
    reticleOverlay.append(reticleBox, hint);

    this.stage.append(this.videoEl, placeholder, reticleOverlay);

    // Hardware camera enhancement controls (Zoom + Torch, shown when active & supported)
    this.cameraToolsBar = document.createElement('div');
    this.cameraToolsBar.className = 'camera-tools-bar';
    this.cameraToolsBar.hidden = true;

    this.zoomWrap = document.createElement('div');
    this.zoomWrap.className = 'zoom-control';
    this.zoomWrap.hidden = true;

    this.zoomLabel = document.createElement('span');
    this.zoomLabel.className = 'zoom-label';
    this.zoomLabel.textContent = 'Zoom 1.5x';

    this.zoomSlider = document.createElement('input');
    this.zoomSlider.type = 'range';
    this.zoomSlider.className = 'zoom-slider';
    this.zoomSlider.setAttribute('aria-label', 'Thu phóng camera');
    this.zoomSlider.addEventListener('input', () => {
      const value = Number(this.zoomSlider.value);
      this.zoomLabel.textContent = `Zoom ${value.toFixed(1)}x`;
      void this.callbacks.camera.setZoom(value);
    });
    this.zoomWrap.append(this.zoomLabel, this.zoomSlider);

    this.torchBtn = document.createElement('button');
    this.torchBtn.type = 'button';
    this.torchBtn.className = 'btn btn-secondary btn-compact';
    this.torchBtn.hidden = true;
    this.torchBtn.textContent = 'Bật đèn flash';
    this.torchBtn.addEventListener('click', () => {
      const next = !this.callbacks.camera.getCapabilities().torchEnabled;
      void this.callbacks.camera.setTorch(next).then(() => {
        this.syncCapabilitiesUi();
      });
    });

    this.cameraToolsBar.append(this.zoomWrap, this.torchBtn);

    const actions = document.createElement('div');
    actions.className = 'action-stack';

    this.toggleCameraBtn = document.createElement('button');
    this.toggleCameraBtn.type = 'button';
    this.toggleCameraBtn.className = 'btn btn-primary';
    this.toggleCameraBtn.textContent = 'Bật camera quét CCCD';
    this.toggleCameraBtn.addEventListener('click', () => {
      if (this.callbacks.camera.isActive()) {
        this.stopCamera();
      } else {
        void this.startCamera();
      }
    });

    const handlePickedFile = (input: HTMLInputElement) => {
      const selected = input.files?.[0];
      input.value = '';
      if (selected && this.callbacks.onImageFileSelected) {
        this.stopCamera();
        this.callbacks.onImageFileSelected(selected);
      }
    };

    // Native rear-camera capture input (uses full phone autofocus & macro lens)
    this.captureInput = document.createElement('input');
    this.captureInput.type = 'file';
    this.captureInput.accept = 'image/png,image/jpeg,image/webp';
    this.captureInput.setAttribute('capture', 'environment');
    this.captureInput.className = 'sr-only-input';
    this.captureInput.setAttribute('aria-label', 'Chụp ảnh mã QR CCCD bằng camera điện thoại');
    this.captureInput.addEventListener('change', () => handlePickedFile(this.captureInput));

    // Standard gallery / file picker input
    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'image/png,image/jpeg,image/webp';
    this.fileInput.className = 'sr-only-input';
    this.fileInput.setAttribute('aria-label', 'Chọn ảnh mã QR CCCD từ thiết bị');
    this.fileInput.addEventListener('change', () => handlePickedFile(this.fileInput));

    const secondaryRow = document.createElement('div');
    secondaryRow.className = 'action-row';

    this.capturePhotoBtn = document.createElement('button');
    this.capturePhotoBtn.type = 'button';
    this.capturePhotoBtn.className = 'btn btn-secondary';
    this.capturePhotoBtn.textContent = 'Chụp ảnh nét (Camera)';
    this.capturePhotoBtn.addEventListener('click', () => this.captureInput.click());

    this.fallbackBtn = document.createElement('button');
    this.fallbackBtn.type = 'button';
    this.fallbackBtn.className = 'btn btn-secondary';
    this.fallbackBtn.textContent = 'Chọn ảnh từ thiết bị';
    this.fallbackBtn.addEventListener('click', () => this.openFilePicker());

    secondaryRow.append(this.capturePhotoBtn, this.fallbackBtn);
    actions.append(this.toggleCameraBtn, secondaryRow, this.captureInput, this.fileInput);
    this.root.append(title, subtitle, this.stage, this.cameraToolsBar, actions);
  }

  async startCamera(): Promise<void> {
    this.toggleCameraBtn.disabled = true;
    this.toggleCameraBtn.textContent = 'Đang mở camera...';

    await this.callbacks.camera.start(this.videoEl, (result) => {
      this.syncCameraUi();
      this.callbacks.onScanResult(result);
    });

    this.toggleCameraBtn.disabled = false;
    this.syncCameraUi();
  }

  stopCamera(): void {
    this.callbacks.camera.stop();
    this.syncCameraUi();
  }

  openFilePicker(): void {
    this.fileInput.click();
  }

  emphasizeFallback(emphasize: boolean): void {
    this.fallbackBtn.className = emphasize ? 'btn btn-emphasis' : 'btn btn-secondary';
  }

  private syncCameraUi(): void {
    const active = this.callbacks.camera.isActive();
    this.stage.dataset.active = active ? 'true' : 'false';
    this.toggleCameraBtn.textContent = active ? 'Dừng camera' : 'Bật camera quét CCCD';
    this.syncCapabilitiesUi();
  }

  private syncCapabilitiesUi(): void {
    const active = this.callbacks.camera.isActive();
    const caps = this.callbacks.camera.getCapabilities();
    const hasAnyControl = active && (caps.zoom !== null || caps.torchSupported);
    this.cameraToolsBar.hidden = !hasAnyControl;

    if (active && caps.zoom) {
      this.zoomWrap.hidden = false;
      this.zoomSlider.min = String(caps.zoom.min);
      this.zoomSlider.max = String(caps.zoom.max);
      this.zoomSlider.step = String(caps.zoom.step);
      this.zoomSlider.value = String(caps.zoom.current);
      this.zoomLabel.textContent = `Zoom ${caps.zoom.current.toFixed(1)}x`;
    } else {
      this.zoomWrap.hidden = true;
    }

    if (active && caps.torchSupported) {
      this.torchBtn.hidden = false;
      this.torchBtn.textContent = caps.torchEnabled ? 'Tắt đèn flash' : 'Bật đèn flash';
    } else {
      this.torchBtn.hidden = true;
    }
  }
}
