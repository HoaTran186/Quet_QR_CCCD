/**
 * Synthetic, strictly non-PII Vietnamese CCCD QR payloads and sample URLs
 * for deterministic automated tests (Constitution Principle IV).
 */

export const SYNTHETIC_CCCD_WITH_OLD_ID =
  '001200000001|012345678|NGUYỄN VĂN MẪU|15081995|Nam|Số 12, Phố Hàng Bài, Quận Hoàn Kiếm, Hà Nội|10052021';

export const SYNTHETIC_CCCD_WITHOUT_OLD_ID =
  '001200000002||TRẦN THỊ MẪU|29022000|Nữ|Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh|15062022';

export const SYNTHETIC_CCCD_WITH_EXTRA_FIELDS =
  '079200000003|098765432|LÊ MINH GIẢ LẬP|01011990|Nam|Tổ 3, Phường Hải Châu I, Quận Hải Châu, Đà Nẵng|20112024|EXTRA_V2|META_OK';

export const SYNTHETIC_NON_CCCD_ACCESS_QR_URL = 'https://cccd-scanner.example.vn/#scan';

export const SYNTHETIC_NON_CCCD_VIETQR =
  '00020101021138570010A00000072701270006970436011300110000000010208QRIBFTTA53037045802VN6304ABCD';

export const SYNTHETIC_INVALID_CCCD_SHORT_NUMBER =
  '00120000001|012345678|NGUYỄN VĂN MẪU|15081995|Nam|Hà Nội|10052021';

export const SYNTHETIC_INVALID_OLD_ID =
  '001200000001|12345|NGUYỄN VĂN MẪU|15081995|Nam|Hà Nội|10052021';

export const SYNTHETIC_INVALID_LEAP_DATE =
  '001200000001||NGUYỄN VĂN MẪU|29022021|Nam|Hà Nội|10052022';

export const SYNTHETIC_INVALID_FUTURE_DOB =
  '001200000001||NGUYỄN VĂN MẪU|01012099|Nam|Hà Nội|02012099';

export const SYNTHETIC_INVALID_ISSUE_BEFORE_DOB =
  '001200000001||NGUYỄN VĂN MẪU|15082000|Nam|Hà Nội|14082000';

export const SYNTHETIC_INVALID_GENDER =
  '001200000001||NGUYỄN VĂN MẪU|15081995|Khác|Hà Nội|10052021';

export const SYNTHETIC_EMPTY_NAME =
  '001200000001||   |15081995|Nam|Hà Nội|10052021';

export const SYNTHETIC_EMPTY_ADDRESS =
  '001200000001||NGUYỄN VĂN MẪU|15081995|Nam|   |10052021';

export const SYNTHETIC_URLS = {
  validHttps: 'https://cccd-demo.example.vn/#scan',
  validLocalhost: 'http://localhost:5173/#scan',
  validLoopback: 'http://127.0.0.1:5173/#scan',
  insecureLanHttp: 'http://192.168.1.50:5173/#scan',
  withCredentials: 'https://user:secret@cccd-demo.example.vn/#scan',
  invalidSyntax: 'not-a-valid-url',
  forbiddenJavascript: 'javascript:alert(1)',
  forbiddenData: 'data:text/html,<h1>x</h1>',
} as const;
