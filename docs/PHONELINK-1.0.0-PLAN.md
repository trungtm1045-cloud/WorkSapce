# PhoneLink 1.0.0 · Kế hoạch sửa lỗi và nghiệm thu

Đối chiếu theo số mục trong [phản hồi review](PHONELINK-REVIEW-RESPONSE.md). Giữ phiên bản Windows và Android 1.0.0, versionCode 100. Dùng SHA-256 trong release.json để phân biệt các bản đóng gói.

| Đợt | Mục | Thay đổi | Cách nghiệm thu |
|---|---|---|---|
| 1. Truyền tệp và sao lưu | 1, 2, 6, 8, 17, 18 | Dừng tạm khi mất quyền, giữ cấu hình, bỏ qua job backup bị pause, dọn marker sau lượt quét đầy đủ, sửa phép tính quota, giới hạn staging và kiểm tra đích trống. Tách hash và copy tiền tố khi nối lại khỏi khóa phiên. | Kiểm tra 400 + 50 MiB, mốc 512 MiB, mất quyền và kết nối lại, tiếp tục đúng tệp, hết bộ nhớ và hủy lúc ghi. |
| 2. Quyền và dữ liệu | 4, 5, 15, 16, 20 | CSP, kiểm tra cửa sổ chính, lọc thêm dữ liệu Developer và ZIP, xác nhận danh sách tệp từ ứng dụng khác, kiểm tra quyền tải và quyền gửi khung hình. Giới hạn kết nối theo IP. | Gửi dữ liệu giả qua bảng, API, log và URL. Kiểm tra quyền khi thu hồi. Thử các tệp nhạy cảm giả trong thư mục con. |
| 3. Kết nối | 3, 7, 9, 11, 12, 13, 14 | Tách công việc tệp, media và bàn di chuột. Giữ lựa chọn chạy nền khi nhận 403. Phân biệt lỗi mạng và từ chối xác thực. Giữ tuyến LAN khi dùng VPN. Web có timeout, thử lại thủ công và ID gửi theo tệp. | Đổi mạng, tắt mở quyền, tạo lại Activity, mất phản hồi sau upload, thay đổi IP và quay về LAN. |
| 4. Trình chiếu và UI | 10, 19 và nhận xét bổ sung | Bỏ khung JPEG lỗi, tăng thời gian chờ khung đầu, chặn click trễ, dừng pad khi xuống khay, kiểm tra kích thước ảnh trước giải mã. Giữ draft trả lời cùng phiên khi mất luồng tạm thời. | Thử JPEG lỗi rồi khung tốt, xoay máy, camera/mic, mất mạng khi trả lời, đóng khay khi đang điều khiển. |
| 5. Cập nhật và kiểm thử | Nhận xét bổ sung | Hoãn cập nhật khi mở PhoneLink. Giới hạn thời gian Git và theo dõi dung lượng pack. Tiến trình cũ theo dõi mã thoát của bản mới trong 25 giây sau khi Tauri đóng. Kiểm tra hash hai EXE trước khi khôi phục. | Kiểm tra chữ ký, hash, tệp bị sửa, lỗi spawn và cặp EXE đúng/sai khi khôi phục. Kiểm tra cập nhật thật giữa hai phiên bản trên Windows riêng. |

## Phạm vi xác minh

Đợt chạy sau khi cập nhật source đạt 65 bài trong bộ chính và 35 bài trong bộ tích hợp. Hai bộ có các trường hợp dùng chung. Giao diện đã qua sáu nhóm Chrome và một bài video riêng.

- Windows và Rust có test đơn vị, cập nhật Git cục bộ, DPAPI và Registry tạm. Các test cần IIS hoặc máy chủ DB riêng chạy độc lập với đợt này.
- Java và Rust trao đổi qua HTTPS loopback. Test truyền tệp dừng ở mốc 4 MiB để kiểm tra giữ tiến độ, nối lại và đối chiếu nội dung cuối.
- Chrome chạy với dữ liệu mô phỏng. Có thể đặt CHROME_PATH khi trình duyệt được cài ở vị trí khác. Luồng web thử xóa fragment QR, gửi lại cùng mã tệp, mất mạng và 403. Video thử H.264 và JPEG.
- Khi cài thủ công bản cùng version, giữ bản cũ dự phòng, thoát ứng dụng từ khay và giải nén nguyên bộ vào thư mục mới. Android dùng APK cùng khóa Personal. Trình cập nhật chỉ đề xuất số phiên bản cao hơn.

## Nghiệm thu còn cần thiết bị thật

- [ ] Trên Android, thử tắt quyền tệp khi truyền 60%, mở lại quyền, chia sẻ lại tệp cùng nội dung và bấm Tiếp tục. Kiểm tra thư mục backup vẫn được nhớ và thử khi có job lỗi.
- [ ] Thử Android tạo lại Activity, provider từ chối ghi, đích đã có dữ liệu và bộ nhớ gần đầy. Xác minh các tệp đích ban đầu còn nguyên.
- [ ] Kiểm tra Wi-Fi tính phí, VPN, mất mạng khi khóa máy, Android hạn chế foreground service và chạy nền dài hạn.
- [ ] Kiểm tra WebView2 thực tế với CSP, cửa sổ ghim, camera, encoder, âm thanh, QuickReply, bàn di chuột và ẩn khay.
- [ ] Thử môi trường cập nhật riêng với bản mới thoát bất thường trong lúc khởi động. Kiểm tra EXE đang chạy và khả năng khôi phục.

## Giới hạn

Bộ lọc bí mật dựa trên mẫu. Cần xem lại preview trước khi gửi. Sao lưu tự động yêu cầu Wi-Fi không tính phí và tắt VPN. Android cần đích mới, rỗng, đọc ghi được và báo kích thước. Trình duyệt thiếu API ghi theo luồng vẫn dùng Blob và hiện xác nhận cho tệp lớn. Bản Personal dùng chữ ký APK và manifest. Windows Authenticode cần chứng chỉ phát hành riêng.
