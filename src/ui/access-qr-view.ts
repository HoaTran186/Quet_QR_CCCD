import { exportAccessQrPngDataUrl, renderAccessQrToCanvas } from '../adapters/qr-renderer';
import {
  buildAccessQrConfig,
  DEFAULT_ACCESS_QR_TITLE_VI,
  getDefaultScannerUrl,
} from '../core/access-qr';
import type { AccessQrConfig } from '../core/types';

export class AccessQrView {
  readonly root: HTMLDivElement;
  private readonly urlInput: HTMLInputElement;
  private readonly titleInput: HTMLInputElement;
  private readonly feedbackBox: HTMLDivElement;
  private readonly posterTitle: HTMLHeadingElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly urlCaption: HTMLDivElement;
  private readonly downloadBtn: HTMLButtonElement;
  private readonly presentBtn: HTMLButtonElement;
  private readonly printBtn: HTMLButtonElement;
  private currentConfig: AccessQrConfig;

  constructor(defaultHref?: string) {
    this.root = document.createElement('div');
    this.root.className = 'action-stack';

    const initialUrl = getDefaultScannerUrl(defaultHref);
    this.currentConfig = buildAccessQrConfig(initialUrl, DEFAULT_ACCESS_QR_TITLE_VI);

    // Controls card
    const controlsCard = document.createElement('section');
    controlsCard.className = 'card qr-controls-card';
    controlsCard.setAttribute('aria-label', 'Cấu hình mã QR truy cập');

    const heading = document.createElement('h2');
    heading.className = 'section-title';
    heading.textContent = 'Tạo mã QR mở nhanh trang quét CCCD';

    const desc = document.createElement('p');
    desc.className = 'section-subtitle';
    desc.textContent =
      'Hiển thị hoặc in mã QR này để người dùng quét bằng camera điện thoại, mở trang web và tự quét thẻ CCCD của bản thân ngay trên màn hình điện thoại.';

    const form = document.createElement('form');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.updateFromInputs();
    });

    const urlGroup = document.createElement('div');
    urlGroup.className = 'form-group';
    const urlLabel = document.createElement('label');
    urlLabel.className = 'form-label';
    urlLabel.htmlFor = 'access-qr-url-input';
    urlLabel.textContent = 'Đường dẫn trang quét (khuyến nghị https://)';
    this.urlInput = document.createElement('input');
    this.urlInput.id = 'access-qr-url-input';
    this.urlInput.type = 'url';
    this.urlInput.className = 'form-input';
    this.urlInput.value = this.currentConfig.targetUrl;
    this.urlInput.placeholder = 'https://ten-mien-cua-ban.vn/#scan';
    this.urlInput.required = true;
    urlGroup.append(urlLabel, this.urlInput);

    const titleGroup = document.createElement('div');
    titleGroup.className = 'form-group';
    const titleLabel = document.createElement('label');
    titleLabel.className = 'form-label';
    titleLabel.htmlFor = 'access-qr-title-input';
    titleLabel.textContent = 'Tiêu đề hướng dẫn trên bảng QR';
    this.titleInput = document.createElement('input');
    this.titleInput.id = 'access-qr-title-input';
    this.titleInput.type = 'text';
    this.titleInput.maxLength = 100;
    this.titleInput.className = 'form-input';
    this.titleInput.value = this.currentConfig.titleVi;
    titleGroup.append(titleLabel, this.titleInput);

    const formActions = document.createElement('div');
    formActions.className = 'action-row';

    const updateBtn = document.createElement('button');
    updateBtn.type = 'submit';
    updateBtn.className = 'btn btn-primary';
    updateBtn.textContent = 'Cập nhật mã QR';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-secondary';
    resetBtn.textContent = 'Dùng địa chỉ hiện tại';
    resetBtn.addEventListener('click', () => {
      this.urlInput.value = getDefaultScannerUrl();
      this.titleInput.value = DEFAULT_ACCESS_QR_TITLE_VI;
      void this.updateFromInputs();
    });

    formActions.append(updateBtn, resetBtn);
    form.append(urlGroup, titleGroup, formActions);

    this.feedbackBox = document.createElement('div');
    this.feedbackBox.style.marginTop = '12px';

    controlsCard.append(heading, desc, form, this.feedbackBox);

    // Poster card
    const posterCard = document.createElement('section');
    posterCard.className = 'qr-poster-card';
    posterCard.setAttribute('aria-label', 'Mã QR truy cập trang quét CCCD');

    this.posterTitle = document.createElement('h3');
    this.posterTitle.className = 'qr-poster-title';
    this.posterTitle.textContent = this.currentConfig.titleVi;

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'qr-canvas-wrap';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'qr-canvas';
    this.canvas.setAttribute('aria-label', 'Mã QR đường dẫn mở trang quét CCCD');
    canvasWrap.appendChild(this.canvas);

    this.urlCaption = document.createElement('div');
    this.urlCaption.className = 'qr-url-caption';
    this.urlCaption.textContent = this.currentConfig.targetUrl;

    const steps = document.createElement('ol');
    steps.className = 'qr-steps';
    for (const stepText of [
      'Mở camera điện thoại và quét mã QR phía trên để mở trang web.',
      'Bấm bật camera và đưa mã QR trên mặt trước thẻ CCCD của bạn vào khung.',
      'Xem thông tin trực tiếp trên màn hình điện thoại (tự xóa khi thoát, không lưu trữ).',
    ]) {
      const li = document.createElement('li');
      li.textContent = stepText;
      steps.appendChild(li);
    }

    const posterActions = document.createElement('div');
    posterActions.className = 'action-stack qr-poster-actions';
    posterActions.style.width = '100%';

    const primaryRow = document.createElement('div');
    primaryRow.className = 'action-row';

    this.downloadBtn = document.createElement('button');
    this.downloadBtn.type = 'button';
    this.downloadBtn.className = 'btn btn-primary';
    this.downloadBtn.textContent = 'Tải ảnh QR (PNG)';
    this.downloadBtn.addEventListener('click', () => {
      void this.handleDownloadPng();
    });

    this.presentBtn = document.createElement('button');
    this.presentBtn.type = 'button';
    this.presentBtn.className = 'btn btn-secondary';
    this.presentBtn.textContent = 'Trình chiếu toàn màn hình';
    this.presentBtn.addEventListener('click', () => this.setPresentMode(true));

    primaryRow.append(this.downloadBtn, this.presentBtn);

    this.printBtn = document.createElement('button');
    this.printBtn.type = 'button';
    this.printBtn.className = 'btn btn-secondary';
    this.printBtn.textContent = 'In bảng mã QR';
    this.printBtn.addEventListener('click', () => window.print());

    posterActions.append(primaryRow, this.printBtn);

    const exitBar = document.createElement('div');
    exitBar.className = 'present-exit-bar';
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'btn btn-secondary';
    exitBtn.textContent = 'Thoát chế độ trình chiếu';
    exitBtn.addEventListener('click', () => this.setPresentMode(false));

    const printPresentBtn = document.createElement('button');
    printPresentBtn.type = 'button';
    printPresentBtn.className = 'btn btn-primary';
    printPresentBtn.textContent = 'In mã QR';
    printPresentBtn.addEventListener('click', () => window.print());

    exitBar.append(exitBtn, printPresentBtn);

    posterCard.append(
      this.posterTitle,
      canvasWrap,
      this.urlCaption,
      steps,
      posterActions,
      exitBar,
    );

    this.root.append(controlsCard, posterCard);
    void this.renderConfig(this.currentConfig);
  }

  getConfig(): AccessQrConfig {
    return { ...this.currentConfig };
  }

  setPresentMode(enabled: boolean): void {
    document.body.classList.toggle('qr-present-mode', enabled);
  }

  async updateFromInputs(): Promise<void> {
    const config = buildAccessQrConfig(this.urlInput.value, this.titleInput.value);
    await this.renderConfig(config);
  }

  private async renderConfig(config: AccessQrConfig): Promise<void> {
    this.currentConfig = config;
    this.feedbackBox.replaceChildren();
    this.posterTitle.textContent = config.titleVi;
    this.urlCaption.textContent = config.isValid ? config.targetUrl : 'Chưa có đường dẫn hợp lệ';

    this.downloadBtn.disabled = !config.isValid;
    this.presentBtn.disabled = !config.isValid;
    this.printBtn.disabled = !config.isValid;

    if (!config.isValid && config.errorVi) {
      const err = document.createElement('div');
      err.className = 'alert alert-error';
      err.setAttribute('role', 'alert');
      err.textContent = config.errorVi;
      this.feedbackBox.appendChild(err);
      const ctx = this.canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
      return;
    }

    if (config.warningVi) {
      const warn = document.createElement('div');
      warn.className = 'alert alert-warning';
      warn.setAttribute('role', 'status');
      warn.textContent = config.warningVi;
      this.feedbackBox.appendChild(warn);
    }

    try {
      await renderAccessQrToCanvas(this.canvas, config.targetUrl);
    } catch {
      const err = document.createElement('div');
      err.className = 'alert alert-error';
      err.textContent = 'Không thể vẽ mã QR trên trình duyệt hiện tại.';
      this.feedbackBox.appendChild(err);
    }
  }

  private async handleDownloadPng(): Promise<void> {
    if (!this.currentConfig.isValid) {
      return;
    }
    const dataUrl = await exportAccessQrPngDataUrl(this.currentConfig.targetUrl);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'ma-qr-quet-cccd.png';
    link.click();
  }
}
