# Data Model: Tạo Mã QR Truy Cập & Quét CCCD Hiển Thị Tức Thời

**Feature**: `001-cccd-qr-scanner`  
**Date**: 2026-12-06  
**Source**: Derived from [spec.md](spec.md) and [research.md](research.md)

## Entities Overview

```text
[Operator / Screen]
  targetUrl ──► AccessQrConfig ──► Local QR Canvas / PNG (URL only, 0 PII)
                                          │
                       (User scans Access QR with phone camera)
                                          ▼
[User's Phone Browser (#scan)]
  Camera / Fallback Image ──► ScanResult ──(error)──► ScanError (8 Vietnamese error codes)
                                  │
                              (success)
                                  ▼
                           CitizenIdRecord ──► EphemeralDisplayState (single record in RAM)
                                                     │
                             (Clear / New Scan / 180s timeout / pagehide)
                                                     ▼
                                                  EMPTY (0 bytes retained)
```

---

## 1. AccessQrConfig

Cấu hình sinh mã QR đường dẫn mở nhanh trang quét trên điện thoại. Tuyệt đối không chứa PII.

| Field | Type | Required | Constraints & Validation Rules |
| --- | --- | --- | --- |
| `targetUrl` | `string` | Yes | URL hợp lệ chuẩn WHATWG `URL` với protocol `https:` hoặc `http:`; tối đa 512 ký tự; tự động loại bỏ thông tin xác thực nhúng (`username`/`password`) nếu có. |
| `titleVi` | `string` | Yes | Tiêu đề ngắn hiển thị kèm mã QR (mặc định `"Quét mã QR để tra cứu thông tin CCCD"`), độ dài `1..100` ký tự. |
| `isValid` | `boolean` | Yes | `true` khi `targetUrl` vượt qua kiểm tra cú pháp & giao thức cho phép. |
| `isSecureContextUrl` | `boolean` | Yes | `true` nếu protocol là `https:` hoặc hostname là `localhost` / `127.0.0.1` / `[::1]`; `false` nếu dùng `http:` trên host khác (kích hoạt cảnh báo camera di động). |
| `warningVi` | `string \| null` | No | Thông điệp cảnh báo tiếng Việt khi `isSecureContextUrl === false` (hoặc `null` nếu an toàn). |
| `errorVi` | `string \| null` | No | Thông báo lỗi cú pháp tiếng Việt khi `isValid === false`. |

---

## 2. CitizenIdRecord

Thông tin công dân đã tách và xác thực hoàn chỉnh từ mã QR in trên thẻ CCCD Việt Nam.

| Field | Type | Required | Constraints & Validation Rules |
| --- | --- | --- | --- |
| `cccdNumber` | `string` | Yes | Đúng 12 ký tự số (`^\d{12}$`), luôn lưu dạng chuỗi để giữ chữ số `0` đứng đầu. |
| `oldIdNumber` | `string \| null` | No | `null` khi trường thứ 2 rỗng (hiển thị `"Không có"`); nếu có giá trị phải đúng 9 ký tự số (`^\d{9}$`). |
| `fullName` | `string` | Yes | Chuỗi UTF-8 tiếng Việt có dấu, sau `trim()` dài `1..120` ký tự. |
| `dateOfBirthIso` | `string` | Yes | Ngày chuẩn ISO `YYYY-MM-DD`, chuyển từ `DDMMYYYY`, là ngày lịch tồn tại thực (kể cả năm nhuận) và `<=` ngày hiện tại. |
| `dateOfBirthDisplay` | `string` | Yes | Chuỗi hiển thị `DD/MM/YYYY` (ví dụ `15/08/1995`). |
| `gender` | `"Nam" \| "Nữ"` | Yes | Giá trị enum `"Nam"` hoặc `"Nữ"`. |
| `permanentAddress` | `string` | Yes | Chuỗi UTF-8 tiếng Việt có dấu, sau `trim()` dài `1..300` ký tự. |
| `issueDateIso` | `string` | Yes | Ngày chuẩn ISO `YYYY-MM-DD`, chuyển từ `DDMMYYYY`, là ngày lịch tồn tại thực và `issueDateIso >= dateOfBirthIso`. |
| `issueDateDisplay` | `string` | Yes | Chuỗi hiển thị `DD/MM/YYYY` (ví dụ `10/05/2021`). |
| `extraFields` | `string[]` | Yes | Mảng rỗng `[]` với CCCD 7 trường; lưu an toàn các trường từ chỉ số `7` trở đi nếu có trên mẫu thẻ mới. |
| `scannedAtIso` | `string` | Yes | Dấu thời gian ISO-8601 tại thời điểm giải mã thành công. |

### Synthetic Example (Non-PII)

Chuỗi QR giả lập:
`001200000001|012345678|NGUYỄN VĂN MẪU|15081995|Nam|Số 12, Phố Hàng Bài, Quận Hoàn Kiếm, Hà Nội|10052021`

- `cccdNumber`: `"001200000001"` (khi bật ẩn: `"0012****0001"`)
- `oldIdNumber`: `"012345678"` (khi bật ẩn: `"012****78"`)
- `fullName`: `"NGUYỄN VĂN MẪU"`
- `dateOfBirthDisplay`: `"15/08/1995"` (`dateOfBirthIso`: `"1995-08-15"`)
- `gender`: `"Nam"`
- `permanentAddress`: `"Số 12, Phố Hàng Bài, Quận Hoàn Kiếm, Hà Nội"`
- `issueDateDisplay`: `"10/05/2021"` (`issueDateIso`: `"2021-05-10"`)
- `extraFields`: `[]`

---

## 3. ScanError & ScanErrorCode

Lỗi có cấu trúc khi không thể mở camera, tệp ảnh dự phòng không hợp lệ hoặc nội dung QR không đạt chuẩn CCCD. Tuyệt đối không chứa chuỗi QR thô hay PII.

| Field | Type | Required | Constraints & Validation Rules |
| --- | --- | --- | --- |
| `code` | `ScanErrorCode` | Yes | Một trong 8 mã enum bên dưới. |
| `messageVi` | `string` | Yes | Thông báo lỗi tiếng Việt ngắn gọn, rõ ràng cho người dùng di động. |
| `hintVi` | `string` | No | Gợi ý hành động tiếp theo (chuyển sang tải ảnh, mở bằng HTTPS, giữ thẻ đủ sáng). |
| `invalidField` | `string` | No | Tên trường vi phạm khi `code === "INVALID_CCCD_FIELD"`. |

**Allowed `ScanErrorCode` values (8 codes)**:
- `INSECURE_CONTEXT`: Trang không chạy trên HTTPS (hoặc `localhost`) nên trình duyệt di động chặn camera.
- `CAMERA_PERMISSION_DENIED`: Người dùng từ chối quyền truy cập camera.
- `CAMERA_NOT_AVAILABLE`: Thiết bị không có camera hoặc trình duyệt không hỗ trợ.
- `UNSUPPORTED_FILE_TYPE`: Tệp ảnh dự phòng không thuộc `image/png`, `image/jpeg`, `image/webp`.
- `FILE_TOO_LARGE`: Tệp ảnh dự phòng lớn hơn `10 * 1024 * 1024` byte (10 MB).
- `QR_NOT_FOUND`: Không phát hiện được mã QR trong ảnh tải lên.
- `NOT_CCCD_FORMAT`: Có mã QR nhưng không đúng cấu trúc 7 trường phân tách bằng `|` (ví dụ mã QR đường dẫn truy cập, URL, VietQR).
- `INVALID_CCCD_FIELD`: Đủ cấu trúc phân tách nhưng một trường dữ liệu vi phạm quy tắc định dạng hoặc ngày lịch.

---

## 4. ScanResult

Union type kết quả một lần quét từ camera hoặc ảnh dự phòng.

| Field | Type | Required | Constraints & Validation Rules |
| --- | --- | --- | --- |
| `status` | `"success" \| "error"` | Yes | Trạng thái kết quả. |
| `source` | `"camera" \| "upload"` | Yes | Nguồn tạo kết quả quét. |
| `record` | `CitizenIdRecord` | Conditional | Bắt buộc khi `status === "success"`. |
| `error` | `ScanError` | Conditional | Bắt buộc khi `status === "error"`. |
| `durationMs` | `number` | Yes | Thời gian giải mã >= 0 (ms), không chứa PII. |

---

## 5. EphemeralDisplayState

Trạng thái phiên hiển thị tức thời duy nhất một bản ghi trong bộ nhớ RAM.

| Field | Type | Required | Constraints & Validation Rules |
| --- | --- | --- | --- |
| `currentRecord` | `CitizenIdRecord \| null` | Yes | Tối đa 1 bản ghi đang hiển thị; `null` khi ở trạng thái trống/chờ quét. |
| `maskSensitiveIds` | `boolean` | Yes | Mặc định `false` (hiện đầy đủ để người dùng tự đối chiếu) và cho phép bật `true` để che giữa Số CCCD/CMND. |
| `autoClearTimeoutSeconds` | `number` | Yes | Mặc định `180` giây (3 phút), giá trị dương cố định theo cấu hình. |
| `remainingSeconds` | `number` | Yes | Số giây còn lại trước khi tự xóa (`0..autoClearTimeoutSeconds`). |

### State Transitions (`EphemeralDisplayState`)

1. `EMPTY` (`currentRecord = null`) -> (`setRecord(record)`) -> `DISPLAYING` (lưu `currentRecord`, đặt `remainingSeconds = 180`, khởi chạy đếm ngược).
2. `DISPLAYING` -> (`setRecord(newRecord)`) -> `DISPLAYING` (xóa hoàn toàn bản ghi cũ, thay bằng `newRecord`, reset đếm ngược về `180`).
3. `DISPLAYING` -> (`toggleMask()`) -> `DISPLAYING` (đảo `maskSensitiveIds`, gia hạn lại bộ đếm tương tác về `180`).
4. `DISPLAYING` -> (`clear()` do người dùng bấm Xóa/Quét lại, hết 180 giây, hoặc sự kiện `pagehide`) -> `EMPTY` (`currentRecord = null`, dừng bộ đếm, giải phóng tham chiếu).
