# PhoneLink iOS 1.0.0

Đồng bộ số phiên bản với Windows và Android. Cần build và chạy XCTest trên macOS trước khi cài.

### Thay đổi

- Quét mã ghép ứng dụng trực tiếp hoặc chọn ảnh QR trong Photos. Dùng đúng QR ghép ứng dụng, không dùng QR Quick Share. Chọn ảnh chỉ xử lý cục bộ. Không chia sẻ ảnh QR với người khác.
- Nhập lại IPv4 LAN và cổng khi PC đổi địa chỉ. Chỉ cập nhật Keychain sau khi xác minh chứng chỉ PC và phiên ghép cũ.
- Truyền từng phần 2 MiB, tối đa 16 MiB mỗi tệp, xác minh SHA-256. Tạm dừng ở ranh giới từng phần. Chọn lại chính nút gửi hoặc lưu của mục đang dở để tiếp tục. Giữ nguyên mục đã chọn vì chọn tệp mới tạo lượt gửi khác. Khi thoát app, chỉ bản nháp Share Extension còn hạn mới giữ được định danh gửi. Dữ liệu nhận dở chỉ nằm trong bộ nhớ và được thay thế khi chọn tệp khác.
- Lịch sử văn bản lưu tối đa 12 mục trong bộ nhớ. Chọn để điền lại, dùng nút gửi để xác nhận. Ẩn ReplayKit khi PC tắt quyền màn hình. Chưa hỗ trợ thông báo ANCS, điều khiển từ xa, studio hoặc VPN trên iPhone.

Mã nguồn thử nghiệm cho iPhone. Máy Windows đã kiểm tra cú pháp và giao thức phía PC. Chưa chạy trình biên dịch Apple, ký ứng dụng hoặc thử trên thiết bị.

## Dựng trên macOS

Cần Xcode với iOS SDK và XcodeGen. Từ thư mục đã giải nén chạy `sh check.sh`. Script sinh dự án, biên dịch ứng dụng, extension và chạy XCTest trên iPhone Simulator có sẵn. Chọn Simulator iOS 16+ cụ thể bằng `SIMULATOR_ID=<UDID> sh check.sh` hoặc chỉ kiểm tra biên dịch bằng `BUILD_ONLY=1 sh check.sh`.

Để cài lên iPhone, đặt bundle ID và App Group phù hợp với tài khoản phát triển trong project.yml, giữ bundle ID của extension bắt đầu bằng bundle ID ứng dụng và dấu chấm. Chạy lại `xcodegen generate`. Mở PhoneLink.xcodeproj, chọn đội ký cho cả hai target và dùng cùng App Group. Xác minh entitlement trong bản đã ký. Chọn scheme PhoneLink và chạy trên iPhone iOS 16 trở lên. Có thể chọn ảnh mã QR nếu máy thiếu DataScanner.

## Kiểm thử thực địa

1. Từ chối quyền camera, thử lại khi có quyền. Dùng QR ghép ứng dụng. Đối chiếu mã, thử chỉ duyệt văn bản rồi thu hồi và ghép với quyền tệp. Kiểm tra mở lại ứng dụng, mất mạng và khóa cũ sau khi thu hồi.
2. Thử chuỗi Unicode, URL, tệp trùng tên, ảnh và tệp trên 16 MiB. Kiểm tra quyền từ chối, bản nháp hết hạn, hủy, thay thế và xác nhận trên app. Kiểm tra tệp tải từ PC bằng SHA-256.
3. Thử ReplayKit khi chưa mở cửa sổ ghim, khi từ chối quyền, khi đã xác nhận, chuyển nền và dừng từ hai phía. PC chỉ nhận hình trong ứng dụng. Không gửi micro, âm thanh hay cử chỉ.
4. Thử tải 5 MiB, dừng sau phần đầu và gửi tiếp, xác minh chỉ có một bản trên PC. Đổi cổng trên PC, thử sai địa chỉ, thử lại đúng địa chỉ, xác minh mở lại ứng dụng. Thử tắt quyền màn hình trên PC.
5. Kiểm tra riêng Safari và Bluetooth. Không dùng dữ liệu nhạy cảm khi thử.
