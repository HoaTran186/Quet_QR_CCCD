# Feature Specification: Tạo Mã QR Truy Cập & Quét CCCD Hiển Thị Tức Thời Trên Điện Thoại

**Feature Branch**: `001-cccd-qr-scanner`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Tạo mã QR đường dẫn để người dùng dùng camera điện thoại mở nhanh trang web quét, sau đó dùng camera điện thoại quét mã QR trên thẻ CCCD của bản thân và hiển thị ngay thông tin cá nhân lên màn hình điện thoại theo phiên tức thời (tự xóa khi kết thúc phiên hoặc quét thẻ mới, không lưu cơ sở dữ liệu)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Quét CCCD bằng camera điện thoại và hiển thị thông tin tức thời (Priority: P1)

Người dùng mở trang quét trên điện thoại của bản thân, bật camera sau, đưa mặt trước thẻ CCCD vào khung định vị. Ngay khi nhận diện được mã QR CCCD hợp lệ, hệ thống tự động giải mã trực tiếp trên điện thoại, tắt camera và hiển thị đầy đủ 7 trường thông tin công dân rõ ràng, đúng tiếng Việt có dấu ngay trên màn hình điện thoại. Khi người dùng bấm xóa, bấm quét lại, quét thẻ khác hoặc rời khỏi trang, dữ liệu trước đó biến mất hoàn toàn và không được lưu trữ ở bất kỳ đâu.

**Why this priority**: Đây là giá trị cốt lõi mà người dùng cuối trực tiếp trải nghiệm khi quét thẻ CCCD của chính mình trên điện thoại, đồng thời tạo thành bản MVP hoàn chỉnh có thể kiểm thử độc lập ngay khi truy cập trực tiếp vào trang web.

**Independent Test**: Có thể kiểm thử độc lập bằng cách mở trực tiếp trang quét trên điện thoại (hoặc thiết bị có camera), cấp quyền camera, đưa mã QR CCCD giả lập hợp lệ và mã QR không phải CCCD vào khung quét; xác minh hệ thống hiển thị đủ 7 trường tiếng Việt giữ nguyên chữ số `0` đầu, ngắt camera sau khi quét, xóa sạch thông tin khi bấm "Quét lại / Xóa" và báo lỗi tiếng Việt rõ ràng khi quét mã sai.

**Acceptance Scenarios**:

1. **Given** người dùng đang ở màn hình quét trên điện thoại và đã cấp quyền camera, **When** người dùng đưa mã QR CCCD chuẩn 7 trường (có số CMND cũ) vào khung hướng dẫn, **Then** hệ thống tự động nhận diện, ngắt camera và hiển thị rõ ràng 7 trường: Số CCCD (12 chữ số giữ nguyên số `0` đầu), Số CMND cũ (9 chữ số), Họ và tên tiếng Việt có dấu, Ngày sinh (`DD/MM/YYYY`), Giới tính (`Nam`/`Nữ`), Nơi thường trú và Ngày cấp (`DD/MM/YYYY`).
2. **Given** người dùng quét thẻ CCCD không có số CMND cũ (trường thứ 2 rỗng), **When** hệ thống giải mã xong, **Then** bản ghi vẫn được chấp nhận hợp lệ và mục Số CMND cũ hiển thị rõ trạng thái `"Không có"`.
3. **Given** màn hình đang hiển thị thông tin của một thẻ CCCD, **When** người dùng chọn "Quét thẻ mới" và quét một thẻ CCCD khác, **Then** thông tin thẻ cũ bị xóa và thay thế hoàn toàn bằng thông tin thẻ mới (không giữ danh sách lịch sử).
4. **Given** màn hình đang hiển thị thông tin CCCD, **When** người dùng chọn "Xóa thông tin" hoặc đóng/rời khỏi trang web, **Then** toàn bộ thông tin cá nhân trên màn hình và trong bộ nhớ tạm bị xóa sạch tức thì; khi mở lại trang sẽ ở trạng thái trống ban đầu.
5. **Given** người dùng quét phải mã QR không phải CCCD (ví dụ mã QR đường dẫn mở trang, liên kết web hoặc mã thanh toán), **When** hệ thống đọc nội dung mã QR, **Then** hệ thống từ chối hiển thị như thẻ CCCD và hiện thông báo tiếng Việt hướng dẫn quét đúng mã QR ở góc trên mặt trước thẻ CCCD.

---

### User Story 2 - Tạo, hiển thị và tải mã QR đường dẫn mở nhanh trang quét (Priority: P2)

Người quản trị, nhân viên hướng dẫn hoặc chính người dùng mở mục "Tạo mã QR truy cập" (trên máy tính, màn hình hiển thị hoặc điện thoại). Hệ thống tự động tạo mã QR dẫn thẳng đến đường dẫn trang quét hiện tại (hoặc cho phép nhập đường dẫn triển khai công khai mong muốn) để người dùng dùng camera điện thoại quét mở trang web ngay mà không cần gõ địa chỉ thủ công. Người vận hành có thể mở toàn màn hình để đặt cho khách quét hoặc tải ảnh mã QR về để in ấn.

**Why this priority**: Hoàn thiện đúng hành trình đầu vào mà dự án yêu cầu ("tạo mã QR để người dùng quét mở trang và tự quét CCCD"), nhưng hoàn toàn độc lập với bộ giải mã CCCD ở US1 nên có thể phát triển và kiểm thử tách biệt.

**Independent Test**: Có thể kiểm thử độc lập bằng cách mở màn hình tạo mã QR truy cập, kiểm tra mã QR sinh ra mặc định cho đường dẫn hợp lệ, thử nhập một đường dẫn không dùng HTTPS để xác minh cảnh báo bảo mật camera di động, sau đó tải tệp ảnh PNG mã QR và dùng camera điện thoại quét thử để xác nhận mở đúng trang quét.

**Acceptance Scenarios**:

1. **Given** người vận hành truy cập màn hình "Tạo mã QR truy cập", **When** trang khởi tạo với đường dẫn trang quét mặc định, **Then** hệ thống hiển thị ngay một mã QR sắc nét có độ tương phản cao, kèm chú thích hướng dẫn người dùng quét bằng camera điện thoại để tự tra cứu thông tin CCCD.
2. **Given** người vận hành nhập một đường dẫn trang web mới có định dạng hợp lệ bắt đầu bằng `https://`, **When** người vận hành xác nhận cập nhật, **Then** mã QR được sinh lại ngay lập tức trỏ chính xác đến đường dẫn mới và không đính kèm bất kỳ dữ liệu cá nhân nào.
3. **Given** người vận hành nhập đường dẫn sai cú pháp hoặc sử dụng giao thức không bảo mật (`http://` không phải máy cục bộ), **When** hệ thống kiểm tra đường dẫn, **Then** hệ thống từ chối đường dẫn sai cú pháp hoặc hiển thị cảnh báo rõ ràng rằng trình duyệt điện thoại yêu cầu HTTPS để bật camera quét CCCD.
4. **Given** mã QR truy cập hợp lệ đang hiển thị, **When** người vận hành chọn "Tải ảnh mã QR" hoặc "Chế độ trình chiếu / In", **Then** hệ thống xuất tệp ảnh PNG độ phân giải rõ nét hoặc chuyển sang giao diện gọn sạch dễ quét từ xa.

---

### User Story 3 - Dự phòng quét từ ảnh chụp & bảo vệ quyền riêng tư khi hiển thị (Priority: P3)

Khi người dùng từ chối quyền camera, dùng thiết bị không hỗ trợ camera, hoặc camera điện thoại khó lấy nét mã QR in nhỏ trên thẻ CCCD, họ có thể chọn chế độ tải/chụp một ảnh mã QR CCCD từ thiết bị để xem thông tin tức thời tương tự US1. Đồng thời, trong lúc thông tin đang hiển thị trên màn hình điện thoại nơi công cộng, người dùng có thể ẩn/hiện một phần Số CCCD và hệ thống tự động xóa sạch màn hình nếu không có tương tác sau một khoảng thời gian ngắn.

**Why this priority**: Đảm bảo mọi người dùng vẫn hoàn thành được việc xem thông tin CCCD kể cả khi gặp trở ngại phần cứng/quyền camera, đồng thời nâng cao mức độ an toàn riêng tư khi xem thông tin cá nhân trên màn hình.

**Independent Test**: Có thể kiểm thử độc lập bằng cách: (1) từ chối quyền camera và dùng nút tải ảnh QR CCCD giả lập để xem 7 trường thông tin; (2) bật/tắt chế độ ẩn Số CCCD trên thẻ kết quả; (3) để màn hình chờ hết thời gian tự xóa và xác nhận thông tin biến mất hoàn toàn.

**Acceptance Scenarios**:

1. **Given** người dùng từ chối quyền camera hoặc thiết bị không có camera, **When** hệ thống thông báo không thể mở camera, **Then** hệ thống hiển thị nút chuyển nhanh sang chế độ "Chọn ảnh từ thiết bị" để người dùng tải ảnh chụp mã QR CCCD (PNG, JPG/JPEG, WebP <= 10 MB) và xem kết quả tức thời.
2. **Given** người dùng tải tệp không phải ảnh, ảnh vượt quá 10 MB hoặc ảnh mờ không có mã QR, **When** hệ thống xử lý tệp, **Then** hệ thống thông báo lỗi tiếng Việt tương ứng và không lưu tệp ảnh.
3. **Given** thông tin CCCD đang hiển thị trên màn hình điện thoại, **When** người dùng bật tùy chọn ẩn thông tin nhạy cảm, **Then** Số CCCD và Số CMND cũ được che bớt các chữ số giữa (ví dụ `0012****0001`) và có thể bấm để hiện đầy đủ khi cần đối chiếu.
4. **Given** thông tin CCCD đang hiển thị trên màn hình và người dùng không có thao tác mới, **When** hết thời gian chờ phiên (mặc định 3 phút), **Then** hệ thống tự động xóa sạch toàn bộ dữ liệu đang hiển thị và đưa màn hình về trạng thái sẵn sàng quét mới.

---

### Edge Cases

- Người dùng mở màn hình quét rồi vô tình chĩa camera vào chính mã QR đường dẫn truy cập (từ US2), mã QR thanh toán ngân hàng hoặc liên kết web -> hệ thống nhận biết không phải định dạng CCCD và báo lỗi rõ ràng thay vì hiển thị dữ liệu sai.
- Thẻ CCCD không có số CMND cũ (trường thứ 2 rỗng) -> vẫn chấp nhận và hiển thị `"Không có"`.
- Số CCCD bắt đầu bằng chữ số `0` (ví dụ `001200000001`) -> hệ thống giữ nguyên toàn bộ 12 ký tự số, không cắt số `0` ở đầu.
- Họ và tên hoặc Nơi thường trú chứa ký tự tiếng Việt có dấu UTF-8 đầy đủ -> hiển thị nguyên vẹn không lỗi font.
- Ngày sinh hoặc Ngày cấp sai định dạng `DDMMYYYY`, không tồn tại trên lịch (như `31022000`), ở tương lai hoặc Ngày cấp sớm hơn Ngày sinh -> hệ thống từ chối bản ghi và báo trường dữ liệu không hợp lệ.
- Thẻ Căn cước thế hệ mới có nhiều hơn 7 trường phân tách bằng dấu `|` -> hệ thống vẫn hiển thị đúng 7 trường chuẩn và không gây lỗi ứng dụng.
- Mã QR trên thẻ CCCD có góc xoay 90/180/270 độ hoặc ánh sáng yếu -> bộ giải mã vẫn hỗ trợ nhận diện hoặc hướng dẫn người dùng giữ thẻ thẳng, đủ sáng.
- Trang web bị mở qua đường dẫn không bảo mật (không phải HTTPS) trên điện thoại -> hệ thống cảnh báo sớm rằng trình duyệt di động không cho phép mở camera trong môi trường không bảo mật.
- Người dùng xoay ngang/dọc điện thoại hoặc chuyển sang ứng dụng khác rồi quay lại -> luồng camera được giải phóng khi rời màn hình, và thông tin phiên không bị lưu lại ngoài ý muốn.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống MUST thực hiện toàn bộ việc tạo mã QR đường dẫn, đọc mã QR CCCD và giải mã thông tin cá nhân cục bộ ngay trên thiết bị người dùng; tuyệt đối không gửi hình ảnh hay dữ liệu cá nhân công dân ra máy chủ bên ngoài.
- **FR-002**: Hệ thống MUST cung cấp màn hình tạo mã QR truy cập cho phép sinh mã QR từ đường dẫn trang quét mặc định hoặc đường dẫn do người vận hành nhập, kiểm tra cú pháp URL hợp lệ, cảnh báo nếu đường dẫn không dùng HTTPS (trừ môi trường cục bộ), không nhúng dữ liệu cá nhân vào mã QR, và cho phép tải ảnh PNG hoặc trình chiếu gọn để người dùng quét bằng điện thoại.
- **FR-003**: Hệ thống MUST hỗ trợ quét trực tiếp mã QR CCCD bằng camera điện thoại (ưu tiên camera sau) với khung định vị trực quan, tự động nhận diện mã QR hợp lệ, dừng camera ngay khi quét xong và giải phóng camera tức thì khi người dùng dừng hoặc rời trang.
- **FR-004**: Hệ thống MUST tách và xác thực chặt chẽ chuỗi QR CCCD phân tách bằng ký tự `|` gồm 7 trường chuẩn: Số CCCD (đúng 12 chữ số, giữ nguyên chữ số `0` đầu), Số CMND cũ (rỗng hoặc đúng 9 chữ số), Họ và tên (UTF-8 không rỗng), Ngày sinh (`DDMMYYYY` hợp lệ trên lịch và không ở tương lai), Giới tính (`Nam` hoặc `Nữ`), Nơi thường trú (UTF-8 không rỗng), Ngày cấp (`DDMMYYYY` hợp lệ trên lịch và không sớm hơn Ngày sinh); đồng thời giữ an toàn các trường mở rộng nếu thẻ có nhiều hơn 7 trường.
- **FR-005**: Hệ thống MUST hiển thị tức thời 7 trường thông tin công dân đã định dạng dễ đọc trên màn hình điện thoại (hiển thị ngày dạng `DD/MM/YYYY`, hiển thị `"Không có"` khi thiếu Số CMND cũ) tối ưu cho thao tác một tay trên màn hình nhỏ.
- **FR-006**: Hệ thống MUST hoạt động theo mô hình hiển thị tức thời một bản ghi duy nhất: chỉ giữ bản ghi đang xem trong bộ nhớ tạm thời, tự động thay thế hoàn toàn khi quét thẻ mới, xóa sạch ngay khi người dùng bấm "Xóa thông tin / Quét lại", tự động xóa khi đóng/rời trang hoặc sau 3 phút không tương tác, và tuyệt đối không lưu dữ liệu công dân vào cơ sở dữ liệu hay bộ nhớ lưu trữ lâu dài của thiết bị.
- **FR-007**: Hệ thống MUST cung cấp thông báo lỗi tiếng Việt rõ ràng và gợi ý khắc phục cho từng tình huống: đường dẫn tạo QR không hợp lệ/thiếu HTTPS, không có quyền camera, thiết bị không có camera, môi trường không bảo mật chặn camera, không tìm thấy mã QR trong ảnh, mã QR không đúng chuẩn CCCD, hoặc trường dữ liệu CCCD không hợp lệ.
- **FR-008**: Hệ thống MUST hỗ trợ chế độ quét dự phòng bằng cách chọn/chụp tệp ảnh (`PNG`, `JPG/JPEG`, `WebP`, tối đa 10 MB) khi người dùng không thể hoặc không muốn dùng camera trực tiếp, và không lưu lại ảnh sau khi giải mã.
- **FR-009**: Hệ thống MUST cung cấp nút bật/tắt chế độ che bớt các chữ số giữa của Số CCCD và Số CMND cũ trên màn hình hiển thị (kèm chỉ báo đếm ngược tự xóa phiên) để bảo vệ quyền riêng tư khi người dùng xem thông tin ở nơi đông người.
- **FR-010**: Hệ thống MUST không ghi dữ liệu cá nhân công dân (PII) hay chuỗi QR thô vào nhật ký hệ thống (logs).

### Key Entities *(include if feature involves data)*

- **AccessQrConfig (Cấu hình mã QR truy cập)**: Thông tin dùng để sinh mã QR mở trang quét, gồm đường dẫn đích (`targetUrl`), tiêu đề/hướng dẫn ngắn đi kèm, trạng thái kiểm tra hợp lệ URL và cờ cảnh báo bảo mật HTTPS (`isSecureContextUrl`). Tuyệt đối không chứa PII.
- **CitizenIdRecord (Bản ghi CCCD tức thời)**: Thông tin công dân đã giải mã và xác thực từ một thẻ CCCD, gồm `cccdNumber` (12 chữ số dạng chuỗi), `oldIdNumber` (9 chữ số hoặc rỗng), `fullName`, `dateOfBirth` (chuẩn hóa & `DD/MM/YYYY`), `gender` (`Nam` | `Nữ`), `permanentAddress`, `issueDate` (chuẩn hóa & `DD/MM/YYYY`), `extraFields` (nếu có) và `scannedAt`.
- **ScanResult (Kết quả quét)**: Đầu ra một lần quét từ camera hoặc ảnh dự phòng, gồm trạng thái thành công/thất bại, nguồn quét (`camera` hoặc `upload`), bản ghi `CitizenIdRecord` (nếu thành công) hoặc thông tin lỗi có cấu trúc tiếng Việt (nếu thất bại).
- **EphemeralDisplayState (Trạng thái hiển thị phiên tức thời)**: Trạng thái bộ nhớ tạm của màn hình kết quả, chỉ chứa tối đa 1 `currentRecord` (hoặc rỗng), trạng thái ẩn/hiện số định danh (`maskSensitiveIds`) và bộ đếm thời gian tự xóa (`remainingSeconds`, mặc định 180 giây).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng quét mã QR truy cập (tạo từ US2) bằng camera mặc định của điện thoại, mở trang web, đưa thẻ CCCD vào khung camera và xem đầy đủ 7 trường thông tin trong tổng thời gian dưới 10 giây (thời gian giải mã sau khi bắt nét dưới 2 giây).
- **SC-002**: 100% chuỗi QR CCCD hợp lệ trong bộ kiểm thử giả lập (có/không có CMND cũ, số bắt đầu bằng `0`, tiếng Việt có dấu, thẻ có trường mở rộng) được giải mã và hiển thị chính xác toàn bộ trường không sai lệch ký tự.
- **SC-003**: 100% mã QR không phải CCCD (bao gồm chính mã QR đường dẫn mở trang ở US2) hoặc dữ liệu CCCD sai định dạng đều bị từ chối với thông báo lỗi tiếng Việt tương ứng.
- **SC-004**: 0 byte thông tin cá nhân công dân hoặc hình ảnh thẻ được gửi ra ngoài mạng, và 0 bản ghi còn sót lại sau khi người dùng bấm xóa, quét thẻ khác, đóng trang hoặc hết 3 phút chờ phiên.
- **SC-005**: 100% mã QR đường dẫn được tạo từ URL hợp lệ có thể quét thành công bằng camera điện thoại ở khoảng cách tiêu chuẩn (20–50 cm) và mở chính xác màn hình quét của ứng dụng.

## Assumptions

- Ứng dụng được triển khai qua địa chỉ công khai có chứng chỉ bảo mật HTTPS (hoặc chạy cục bộ qua `localhost` khi thử nghiệm) để trình duyệt di động cho phép truy cập camera.
- Ứng dụng chỉ hiển thị tức thời thông tin của 1 thẻ CCCD mỗi lần quét trên chính màn hình điện thoại của người dùng; không có danh sách lưu lịch sử nhiều thẻ, không có tính năng xuất CSV/JSON và không có cơ sở dữ liệu trong phiên bản v1.
- Ứng dụng không đọc chip NFC trên thẻ CCCD và không kết nối xác thực trực tuyến với cơ sở dữ liệu dân cư quốc gia trong phiên bản v1.
- Mọi dữ liệu kiểm thử và minh họa trong dự án đều sử dụng thông tin giả lập hoàn toàn (synthetic data).
