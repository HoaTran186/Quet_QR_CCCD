import type { ScanError, ScanErrorCode } from './types';

interface ErrorTemplate {
  messageVi: string;
  hintVi: string;
}

const FIELD_LABELS_VI: Readonly<Record<string, string>> = {
  cccdNumber: 'Số CCCD (phải gồm đúng 12 chữ số)',
  oldIdNumber: 'Số CMND cũ (để trống hoặc gồm đúng 9 chữ số)',
  fullName: 'Họ và tên',
  dateOfBirth: 'Ngày sinh (định dạng DDMMYYYY hợp lệ)',
  gender: 'Giới tính (Nam hoặc Nữ)',
  permanentAddress: 'Nơi thường trú',
  issueDate: 'Ngày cấp (định dạng DDMMYYYY hợp lệ và không sớm hơn ngày sinh)',
};

export const ERROR_CATALOG: Readonly<Record<ScanErrorCode, ErrorTemplate>> = {
  INSECURE_CONTEXT: {
    messageVi: 'Trình duyệt yêu cầu kết nối bảo mật HTTPS để mở camera.',
    hintVi: 'Hãy truy cập trang qua địa chỉ https:// hoặc chọn ảnh chụp thẻ CCCD từ thiết bị.',
  },
  CAMERA_PERMISSION_DENIED: {
    messageVi: 'Bạn chưa cấp quyền truy cập camera cho trình duyệt.',
    hintVi: 'Hãy bật quyền camera trong cài đặt trình duyệt hoặc chuyển sang chế độ chọn ảnh từ thiết bị.',
  },
  CAMERA_NOT_AVAILABLE: {
    messageVi: 'Thiết bị hiện không có camera khả dụng hoặc trình duyệt không hỗ trợ.',
    hintVi: 'Bạn có thể dùng chế độ chọn ảnh chụp mã QR CCCD từ thiết bị.',
  },
  UNSUPPORTED_FILE_TYPE: {
    messageVi: 'Định dạng tệp tải lên không được hỗ trợ.',
    hintVi: 'Vui lòng chọn tệp ảnh định dạng PNG, JPG/JPEG hoặc WebP.',
  },
  FILE_TOO_LARGE: {
    messageVi: 'Dung lượng ảnh vượt quá giới hạn cho phép (tối đa 10 MB).',
    hintVi: 'Vui lòng chọn ảnh có dung lượng nhỏ hơn hoặc chụp gần vùng mã QR.',
  },
  QR_NOT_FOUND: {
    messageVi: 'Không tìm thấy mã QR trong ảnh đã chọn.',
    hintVi: 'Hãy chụp lại rõ nét, đủ ánh sáng, tránh lóa sáng và đưa mã QR góc trên bên phải thẻ CCCD vào giữa khung.',
  },
  NOT_CCCD_FORMAT: {
    messageVi: 'Mã QR vừa quét không đúng định dạng Căn cước công dân Việt Nam.',
    hintVi: 'Hãy quét đúng mã QR in ở góc trên mặt trước thẻ CCCD (không quét mã QR đường dẫn mở trang hoặc mã thanh toán).',
  },
  INVALID_CCCD_FIELD: {
    messageVi: 'Dữ liệu bên trong mã QR CCCD không hợp lệ hoặc bị sai cấu trúc.',
    hintVi: 'Hãy giữ thẻ ổn định, đủ ánh sáng và thử quét lại mã QR trên thẻ CCCD.',
  },
};

export function createScanError(code: ScanErrorCode, invalidField?: string): ScanError {
  const template = ERROR_CATALOG[code];

  if (code === 'INVALID_CCCD_FIELD' && invalidField) {
    const fieldLabel = FIELD_LABELS_VI[invalidField] ?? invalidField;
    return {
      code,
      messageVi: `Trường thông tin CCCD không hợp lệ: ${fieldLabel}.`,
      hintVi: template.hintVi,
      invalidField,
    };
  }

  return {
    code,
    messageVi: template.messageVi,
    hintVi: template.hintVi,
  };
}
