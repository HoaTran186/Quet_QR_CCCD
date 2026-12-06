# Research & Technical Decisions: Tạo Mã QR Truy Cập & Quét CCCD Trên Điện Thoại

**Feature**: `001-cccd-qr-scanner`  
**Date**: 2026-12-06  
**Status**: Complete (all technical unknowns resolved)

## 1. Luồng Access QR không cần Backend (Static Mobile-First Architecture)

- **Decision**: Sử dụng ứng dụng web tĩnh duy nhất gồm 2 view hash-based (`#scan` mặc định cho người quét CCCD và `#qr` cho màn hình tạo/hiển thị mã QR truy cập). Mã QR truy cập chỉ mã hóa đường dẫn mở thẳng `#scan` (ví dụ `https://example.org/#scan`), không chứa tham số phiên hay dữ liệu cá nhân.
- **Rationale**: Phù hợp chính xác với yêu cầu người dùng (thông tin chỉ hiển thị trên chính màn hình điện thoại của người quét, không lưu database), đạt tuyệt đối Constitution Principle I & V (`0 byte PII` ra mạng, không cần vận hành backend server).
- **Alternatives considered**:
  - *Tạo QR phiên có `sessionId` kết nối WebSocket về PC*: Chỉ cần nếu muốn đẩy thông tin CCCD từ điện thoại lên màn hình máy tính khác; ở luồng hiện tại sẽ gây thừa hạ tầng và phát sinh rủi ro truyền tải PII qua mạng.
  - *Dùng dịch vụ tạo QR trực tuyến (như Google Charts / QR API)*: Bị loại vì phụ thuộc mạng ngoài và vi phạm Principle V (Offline Reliability).

## 2. Yêu cầu HTTPS cho Camera trên Trình duyệt Di động

- **Decision**: Kiểm tra `window.isSecureContext` trước khi khởi động camera (trả mã lỗi `INSECURE_CONTEXT` nếu bị chặn) và đồng thời kiểm tra giao thức URL ngay tại màn hình tạo mã QR truy cập (`access-qr.ts`): chấp nhận `https://` là an toàn, cho phép `http://localhost` / `http://127.0.0.1` cho phát triển cục bộ, và cảnh báo rõ nếu nhập `http://` với địa chỉ IP LAN hoặc tên miền thường.
- **Rationale**: Cả iOS Safari lẫn Android Chrome đều chặn `navigator.mediaDevices.getUserMedia` trên trang `http://` không bảo mật. Cảnh báo sớm ngay khi tạo mã QR giúp người vận hành tránh in hoặc chiếu mã QR không mở được camera trên điện thoại người dùng.
- **Alternatives considered**:
  - *Chỉ báo lỗi chung chung khi camera hỏng*: Bị loại vì người dùng/vận hành sẽ không biết nguyên nhân do thiếu chứng chỉ HTTPS.

## 3. Thư viện Tạo Mã QR Truy Cập & Giải Mã Mã QR CCCD

- **Decision**:
  - **Tạo mã QR truy cập**: Dùng thư viện `qrcode` (client-side, sinh Canvas và Data URL PNG trực tiếp, hỗ trợ Error Correction Level `Q` — khôi phục tới 25% hư hại, quiet zone chuẩn 4 module, kích thước xuất PNG >= 512x512 px để in rõ nét).
  - **Giải mã mã QR CCCD**: Dùng `@zxing/browser` + `@zxing/library` với cấu hình ưu tiên camera sau (`facingMode: { ideal: "environment" }`, độ phân giải ưu tiên HD `1280x720` để đọc tốt mã QR mật độ cao in kích thước nhỏ trên mặt trước thẻ CCCD Việt Nam) và hỗ trợ fallback đọc tệp ảnh tĩnh.
- **Rationale**: Mã QR trên CCCD chứa ~100–200 byte UTF-8 và kích thước vật lý nhỏ (~1.2–1.5 cm), nên cần độ phân giải video đủ nét và bộ giải mã ổn định trên cả Android lẫn iOS Safari (nơi `BarcodeDetector` gốc chưa có sẵn).
- **Alternatives considered**:
  - *`BarcodeDetector` Web API gốc*: Không hỗ trợ mặc định trên Safari iOS và Firefox, gây hỏng luồng chính trên iPhone.
  - *Chỉ dùng `jsQR`*: Dễ gặp khó khăn với mã QR nhỏ, nghiêng hoặc ánh sáng yếu so với ZXing.

## 4. Xác thực Chuỗi QR CCCD Việt Nam & Phân biệt với Access QR

- **Decision**: Phân tách chuỗi thô theo ký tự `|` và xác thực nghiêm ngặt 7 trường chuẩn:
  1. `cccdNumber`: `/^\d{12}$/` (kiểu `string`, bảo toàn số `0` đầu)
  2. `oldIdNumber`: rỗng (`""` -> `null`) hoặc `/^\d{9}$/`
  3. `fullName`: UTF-8 sau `trim()` có độ dài `1..120`
  4. `dateOfBirth`: 8 chữ số `DDMMYYYY`, kiểm tra ngày tồn tại thực trên lịch (kể cả năm nhuận) và `<=` ngày hiện tại
  5. `gender`: enum `"Nam"` hoặc `"Nữ"`
  6. `permanentAddress`: UTF-8 sau `trim()` có độ dài `1..300`
  7. `issueDate`: 8 chữ số `DDMMYYYY`, ngày tồn tại thực trên lịch và `issueDate >= dateOfBirth`
  8. Trường mở rộng từ chỉ số `7` trở đi (nếu có trên mẫu thẻ mới): lưu an toàn vào `extraFields: string[]`.
  Nếu chuỗi chứa ít hơn 7 phần (như URL từ chính Access QR, VietQR hay văn bản thường) -> trả `NOT_CCCD_FORMAT`.
- **Rationale**: Đáp ứng FR-004 và bảo vệ người dùng khỏi tình huống rất hay xảy ra là cầm điện thoại đang mở trang quét rồi chĩa nhầm vào chính mã QR đường dẫn.

## 5. Vòng đời Hiển thị Tức thời & Cơ chế Tự Xóa Bảo vệ Quyền Riêng Tư

- **Decision**: Lưu tối đa 1 `CitizenIdRecord` trong đối tượng bộ nhớ RAM (`EphemeralDisplayState`):
  - Tự động dừng luồng camera (`track.stop()`) ngay khi giải mã thành công 1 thẻ CCCD hợp lệ.
  - Khi quét thẻ mới -> ghi đè xóa hoàn toàn bản ghi cũ trước khi mở lại camera.
  - Bộ đếm ngược mặc định **180 giây (3 phút)** không tương tác -> tự động gọi `clear()` xóa sạch bản ghi và đưa màn hình về trạng thái ban đầu.
  - Đăng ký sự kiện `pagehide` (và tùy chọn dừng camera ngay ở `visibilitychange` khi ẩn tab) để xóa sạch dữ liệu phiên và giải phóng phần cứng camera.
  - Cung cấp hàm che định danh thuần (`maskIdNumber`): giữ 4 chữ số đầu và 4 chữ số cuối cho CCCD (`0012****0001`), giữ 3 đầu + 2 cuối cho CMND (`012****78`).
- **Rationale**: Đáp ứng hoàn hảo yêu cầu A2 ("chỉ hiển thị tức thời theo phiên, tự xóa khi kết thúc phiên hoặc có người mới quét, không lưu database"), FR-006, FR-009 và SC-004.
