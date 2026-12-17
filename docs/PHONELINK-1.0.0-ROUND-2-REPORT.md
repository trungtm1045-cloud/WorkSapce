# PhoneLink 1.0.0 · Bàn giao sau review vòng 2

Ngày 17/12/2026 · WorkSpace 1.0.0 · Android 1.0.0 (versionCode 100) · Personal

Đã triển khai bốn đợt A–D theo [phản hồi vòng 2](PHONELINK-1.0.0-REVIEW-ROUND-2.md). Đã kiểm tra hai cửa sổ trên EXE Windows thật. Còn mở nghiệm thu thiết bị và cập nhật hai phiên bản. Báo cáo này thay thế kết quả build cũ trong [báo cáo vòng 1](PHONELINK-1.0.0-REPORT.md).

## A · Giữ trạng thái người dùng

- LAN/VPN — tách auto_lan khỏi trạng thái phiên. Giữ lựa chọn trước khi đóng LAN hoặc chuyển VPN, giữ địa chỉ, cổng và card LAN. Hồ sơ cũ lấy giá trị enabled hiện còn. Nếu bản cũ đã ghi mất lựa chọn, người dùng cần kiểm tra lại trong Tên và quyền.
- Android — dừng dịch vụ tạm thời khi không đọc được vault hoặc thiếu quyền thông báo vẫn giữ lựa chọn chạy nền. Dừng chủ động và quên thiết bị vẫn xóa lựa chọn. Chạy lại còn phụ thuộc kết nối và quyền hệ thống.
- PhonePad — bỏ đầu vào chờ hơn 400 ms, báo trên điện thoại và cho phép tiếp tục. Lỗi truyền thực sự vẫn có thể dừng phiên.
- Backup — phân vùng marker theo máy và thư mục, chuyển dần marker cũ, giữ dấu tệp bị ẩn bởi bộ lọc. Tránh dọn theo kết quả quét chưa đủ.

## B · Phân quyền và dữ liệu chia sẻ

- Khai báo lệnh trong src-tauri/permissions/workspace.toml và tách capability cho main, screen-* và note-*. Viewer chỉ được gọi screen_frame và còn phải khớp phiên. Ghi chú chỉ có note_window. Giữ CSP và withGlobalTauri. Kiểm thử giao diện thành công chỉ chứng minh đường gọi hợp lệ.
- Mặc định bỏ query URL, cho chọn lại từng tham số. Che thêm key và pin trong văn bản, cho chọn che cột hash. Cần xem preview trước khi gửi vì không thể nhận diện mọi bí mật.
- Tăng lọc tên nhạy cảm khi duyệt và đóng ZIP, gồm credentials, bản sao khóa id_rsa và thư mục .config trên Windows.

## C · Truyền tệp và Android

- Giới hạn recovery theo định danh, theo dõi thao tác đang ghi. Đưa đọc, ghi và đồng bộ chunk tệp ra ngoài khóa chung, kiểm tra lại quyền và hạn mức khi trở lại. Chưa có số đo độ trễ video/JPEG dưới tải.
- Tách đường hủy khỏi tác vụ truyền đang chờ. Khi mất kết nối và chưa nhận xác nhận hủy, vẫn phải kiểm tra phần lưu tạm phía PC.
- Cho chọn lại nơi lưu khi job tạm dừng. Với kích thước chưa biết, thử tìm cuối tệp. Từ chối nếu không xác nhận được đích rỗng. Áp hạn mức cả đường tải cũ.
- Tách xử lý ảnh và danh sách ứng dụng khỏi hàng đợi mạng. Giữ một phần trạng thái qua tạo lại Activity trong cùng tiến trình và cùng thiết bị. Phải cấp lại quyền cho thư viện hoặc Studio khi được yêu cầu.

## D · Cập nhật và đóng gói

- Đồng bộ lúc bắt đầu cập nhật với việc mở phiên PhoneLink, chặn phiên mới trong lúc thay EXE và nhả chặn khi thay lỗi. Theo dõi kích thước đầu ra Git trong lúc chạy. Giữ cơ chế giám sát khởi động 25 giây, còn giới hạn với treo hoặc lỗi muộn.
- Đóng gói Personal. APK ký bằng khóa cá nhân, manifest có chữ ký. EXE chưa ký Authenticode, Windows vẫn có thể cảnh báo. Cài APK thủ công vì giữ nguyên mã phiên bản.

## Bằng chứng kiểm thử

| Hạng mục | Kết quả |
|---|---|
| Rust | 68/68 và 37/37 đạt trong hai bộ có dùng chung ca. Bốn ca phụ thuộc IIS/DB ngoài chưa chạy. |
| Gói phát hành | 3/3 ca kiểm tra chữ ký đạt. Bộ release.test.ps1 kiểm tra gói và tệp bị sửa đạt. |
| Java qua HTTPS | Truyền hai chiều 12 MiB + 321 byte, thử ngắt và nối lại ở 4 MiB. Dùng mã Java trên PC. |
| Chrome | 6/6 nhóm đạt, gồm lọc dữ liệu, QR và thử lại. H.264 và JPEG đạt trong Chrome. |
| WebView2 Windows | Chạy WorkSpace.exe tại thư mục dự án. Ghép QA-Round2 cục bộ, đối chiếu tên và mã. Screen và Studio đều hiển thị JPEG 320×180 và báo FPS. Đã bấm Độ trễ thấp, Lật ảnh và Dừng. Nguồn gửi phát hiện cả hai phiên đóng. Đã thu hồi hồ sơ, xác minh android-pair.dpapi không còn. |
| Mã nguồn | git diff --check đạt. |

## Ca cần nghiệm thu tiếp

1. LAN → đóng → VPN → khởi động lại Windows với cả hai lựa chọn tự mở. Xác nhận đúng card và cổng LAN.
2. Android thật chạy nền, tắt rồi cấp lại quyền thông báo, xoay máy, mất mạng, thử thao tác pad trễ khi truyền file lớn. Kiểm tra MediaProjection, camera, mic, MediaCodec và đồng bộ âm thanh.
3. Sao lưu A → B → A, đổi PC và bộ lọc. Hủy khi recovery rồi kiểm tra phần còn dở. Thử provider báo kích thước -1, tệp có sẵn và chọn lại đích. So sánh SHA-256 và dữ liệu cũ.
4. Kiểm tra từ chối lệnh vượt quyền bằng bản kiểm thử riêng. Đo độ trễ khi truyền tệp đồng thời với video. Thử thay hai EXE thật trong môi trường tách biệt, gồm mở phiên đồng thời, khởi động lỗi, rollback và thoát bình thường.

## SHA-256 để đối chiếu

| Tệp | SHA-256 |
|---|---|
| Source trước đợt A | `672B1F00FA99D4969DD4AB4D2AE8433B154DE797CC6B3CA3B4A7FA1E91BDCD29` |
| WorkSpace.exe | `DB15BF97E95D363ED63272B1C35795FC0D41CCA2383A2A1B43DE8568040ACC3A` |
| PhoneLink-1.0.0.apk | `903179E1EE5D50CC35AC340F88393D753D8BB746D3072D15E1459ED0E4B973ED` |
| WorkSpace-PhoneLink-1.0.0-Personal.zip | `5FFAE1C0C2877102A51EB21F92D88191E68524A91F1218C0AEBF278F226C821A` |

Source sạch chứa chính tài liệu này. Đối chiếu mã băm ZIP source riêng trong tin nhắn bàn giao.
