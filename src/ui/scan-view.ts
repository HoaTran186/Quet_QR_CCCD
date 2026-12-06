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
  private readonly toggleCameraBtn: HTMLButtonElement;
  private readonly fallbackBtn: HTMLButtonElement;
  private readonly fileInput: HTMLInputElement;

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
      'Đưa mã QR ở góc trên mặt trước thẻ CCCD vào khung. Toàn bộ dữ liệu được giải mã trực tiếp trên máy của bạn và không lưu lại.';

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
    placeholderDesc.textContent = 'Bấm nút bên dưới để bật camera sau và quét mã QR CCCD.';
    placeholder.append(placeholderLead, placeholderDesc);

    const reticleOverlay = document.createElement('div');
    reticleOverlay.className = 'reticle-overlay';
    const reticleBox = document.createElement('div');
    reticleBox.className = 'reticle-box';
    const hint = document.createElement('div');
    hint.className = 'camera-hint';
    hint.textContent = 'Giữ mã QR CCCD ổn định và đủ sáng trong khung';
    reticleOverlay.append(reticleBox, hint);

    this.stage.append(this.videoEl, placeholder, reticleOverlay);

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

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'image/png,image/jpeg,image/webp';
    this.fileInput.className = 'sr-only-input';
    this.fileInput.setAttribute('aria-label', 'Chọn ảnh mã QR CCCD từ thiết bị');
    this.fileInput.addEventListener('change', () => {
      const selected = this.fileInput.files?.[0];
      this.fileInput.value = '';
      if (selected && this.callbacks.onImageFileSelected) {
        this.stopCamera();
        this.callbacks.onImageFileSelected(selected);
      }
    });

    this.fallbackBtn = document.createElement('button');
    this.fallbackBtn.type = 'button';
    this.fallbackBtn.className = 'btn btn-secondary';
    this.fallbackBtn.textContent = 'Chọn ảnh từ thiết bị (dự phòng)';
    this.fallbackBtn.addEventListener('click', () => this.openFilePicker());

    actions.append(this.toggleCameraBtn, this.fallbackBtn, this.fileInput);
    this.root.append(title, subtitle, this.stage, actions);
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
  }
}
