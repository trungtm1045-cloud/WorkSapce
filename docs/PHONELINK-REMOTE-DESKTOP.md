# PhoneLink Remote Desktop • Kế hoạch thi công Windows → Android

Hướng triển khai đã chốt. [Mở bản xem trước PC và Android](PHONELINK-PREVIEW.html). Bản HTML chạy độc lập trên trình duyệt, không kết nối thiết bị thật. Tất cả đợt 0–6 dùng chung WorkSpace và PhoneLink 1.2.2. Theo dõi tiến độ bằng số đợt, chỉ công bố sau nghiệm thu. Bản nền WorkSpace 1.2.1.

## Mục tiêu nghiệm thu

Anh mở PhoneLink trên Android dùng 4G/5G, chọn PC đã ghép đang ở mạng khác, xem đúng desktop Windows hiện hành, điều khiển chuột và gõ tiếng Việt. Khi kết thúc, PC ngừng capture, nhả phím và giải phóng encoder. PC luôn hiển thị trạng thái truy cập và có nút ngắt. Không cần Windows App hoặc RDP.

Bản đầu dùng Tailscale cài riêng trên mỗi thiết bị. Không cần tài khoản cloud mới của WorkSpace. Ưu tiên Windows 10/11 và Android. iOS, Wake-on-LAN, đăng nhập trước Windows, thao tác UAC, màn hình riêng ảo và VPN nhúng nằm ngoài phạm vi. Chưa cam kết âm thanh hay 60 FPS.

## Khảo sát source và quyết định

| Thành phần | Tận dụng | Phần phải làm |
|---|---|---|
| src-tauri/src/phonelink.rs, phone_trust.rs | Ghép LAN, hồ sơ Android, chứng chỉ, listener VPN thủ công | Phân biệt phiên VPN và LAN, hiển thị endpoint, kiểm tra lại danh tính khi đổi mạng |
| mobile/android/Peer.java, Main.java, LinkService.java | Kết nối PC, kiểm tra mạng và vòng đời Android | Lưu địa chỉ theo từng PC, khôi phục có giới hạn, UI xem desktop |
| phone_pad.rs, PhonePad.java | Yêu cầu và phê duyệt bàn di chuột 5 phút | Tách quyền phiên desktop, thêm tọa độ tuyệt đối, kéo, bàn phím và xử lý mất phiên |
| phone_screen.rs, phone_video.rs, ScreenService.java | Kinh nghiệm quản lý phiên và video chiều Android → PC | Viết đường capture và encode Windows, decode Android cho chiều ngược lại |
| UI WorkSpace | Dùng component và theme hiện có | Thêm mục trong PhoneLink, dịch vi/en/zh/ja, trạng thái ở khay |

Cơ chế pad hiện cần giao diện PC gia hạn trong vòng 5 giây. Giữ nguyên cho pad cũ. Phiên desktop có trạng thái và quyền độc lập. Không tự cấp điều khiển từ quyền trình chiếu đã lưu.

## Trải nghiệm

- PC mở PhoneLink → Remote Desktop. Hiển thị tên máy, kết nối VPN, thiết bị được phép, màn hình, chất lượng, yêu cầu chờ duyệt, quyền đã cấp, thời gian còn lại, nút ngắt và thu hồi.
- Android chọn PC → Xem màn hình → Yêu cầu điều khiển. Thanh nổi thu gọn gồm touchpad/chạm trực tiếp, bàn phím, phím bổ trợ, chọn màn hình, chất lượng và ngắt. Vuốt hai ngón để cuộn, chụm để zoom. Khi đang zoom phải có thao tác pan riêng.
- Hai trạng thái cần phân biệt rõ là PC có thể liên lạc và PC đã cấp quyền. Chỉ báo Direct/Relay khi lấy được dữ liệu từ Tailscale. Nếu thiếu dữ liệu, hiển thị chưa xác định cùng độ trễ đo được.
- Khi Windows khóa, dừng cung cấp hình và input, xóa khung cuối trên điện thoại. Không tự tiếp tục điều khiển khi mở khóa.

## Chất lượng truyền đã chốt

| Lựa chọn | Độ phân giải | FPS mục tiêu |
|---|---|---:|
| Tối thiểu | 360p | 15 |
| Tiết kiệm | 720p | 15 |
| Cân bằng | 720p | 30 |
| Chất lượng cao | 1080p | 30 |
| Siêu cao | 1080p | 60 |
| Tự động (mặc định đề xuất) | Theo đường truyền và thiết bị | 15–60 |

Cho đổi ngay trong phiên ở cả hai đầu, hiển thị mức yêu cầu và thông số thực nhận riêng. Nếu phần cứng không đáp ứng thì báo rõ trước khi hạ mức. Bản mẫu dùng Cân bằng cho kết nối trực tiếp, Tối thiểu cho kịch bản relay chậm. Các chỉ số chỉ là dữ liệu minh họa.

## Tiến độ theo ngày công

Giả định một người triển khai toàn thời gian, có PC và Android thật, có thể thử hai mạng và có sẵn toolchain. Thời gian gồm code, kiểm thử, sửa lỗi thông thường và đóng gói nội bộ. Không tính chờ thiết bị, ký công khai hoặc phát hành store.

| Đợt | Ngày công | Bàn giao và điều kiện qua đợt |
|---|---:|---|
| 0 • Kiểm chứng | 2–3 | Ghép LAN, chuyển VPN, thử 4G/5G, đo RTT, mất mạng, thử capture một màn hình và decode khung mẫu. Chốt codec và đường truyền sau khi đo. |
| 1 • 1.2.2 | 2–4 | EXE/APK thử kết nối. Lưu endpoint theo máy, báo lỗi VPN, thử lại có giới hạn. Đổi Wi-Fi/4G không mất hồ sơ LAN, từ chối sai chứng chỉ. |
| 2 • 1.2.2 | 4–7 | EXE/APK chỉ xem sau khi PC duyệt. Một màn hình, xoay, zoom, chế độ tiết kiệm. Xem liên tục 30 phút, ngắt thật khi thu hồi, không ảnh hưởng truyền file. |
| 3 • 1.2.2 | 4–7 | Bản điều khiển có người duyệt. Click, kéo, cuộn, phím tắt, gõ tiếng Việt, chọn màn hình. Đúng vị trí ở DPI 100/125/150%, không kẹt phím sau ngắt mạng. |
| 4 • 1.2.2 | 4–6 | Truy cập khi vắng mặt với PC đang đăng nhập và mở khóa. Cấp riêng theo thiết bị tại PC, giới hạn thời gian, xác minh người dùng điện thoại, chỉ báo khay, thu hồi và nhật ký. Nếu chưa đạt kiểm thử quyền, chỉ phát hành chế độ có người duyệt. |
| 5 • 1.2.2 | 4–6 | Quản lý project từ xa. Trạng thái, log đã che dữ liệu nhạy cảm và Git status trước. Start/stop/restart chỉ với project được cho phép và xác nhận riêng, không nhận shell tùy ý. |
| 6 • 1.2.2 | 4–7 | Tối ưu bitrate/FPS, đo pin, tải CPU/GPU/RAM và độ ổn định. Thử âm thanh nếu còn đủ thời gian. Đóng gói, cập nhật tài liệu và checklist hồi quy. |

Cộng dồn 8–14 ngày có bản xem, 12–21 ngày có điều khiển, 16–27 ngày có truy cập khi vắng mặt, 24–40 ngày toàn bộ. Đánh giá lại sau đợt 0 và 2. Nếu cần rút ngắn, dời quản lý project và âm thanh, giữ nguyên kiểm thử quyền và ngắt phiên.

## Thi công kỹ thuật

1. Đợt 0 dùng phiên VPN hiện có trước. Kiểm tra card đúng của Tailscale, quyền liên lạc giữa hai thiết bị và firewall theo đúng địa chỉ/cổng. IP 100.64.0.0/10 chỉ là dấu hiệu. Không mở cổng Internet công cộng. Tắt Wi-Fi điện thoại để chứng minh hai mạng khác nhau.
2. Thử Windows Graphics Capture hoặc DXGI, Media Foundation H.264 và Android MediaCodec. Đo khả năng đọc code trên màn hình điện thoại, độ trễ và CPU. Thử JPEG giới hạn FPS để chẩn đoán hoặc dự phòng. Ưu tiên đường truyền đã xác thực riêng cho video, không chặn điều khiển hoặc heartbeat bằng hàng đợi video. Chỉ chọn WebRTC nếu phép đo cho thấy cần thiết.
3. Phiên đi qua các trạng thái chờ duyệt, chỉ xem, điều khiển, tạm ngắt và kết thúc. Mỗi phiên có ID, thiết bị, màn hình, quyền, thời hạn và số thứ tự. Đổi màn hình hoặc kích thước thì vô hiệu tọa độ cũ. Loại input trễ hoặc trùng. Khi mất mạng, nhả phím và nút chuột, không phát lại thao tác cũ. Tái xác thực trước khi cấp phiên mới.
4. Capture và encode chỉ hoạt động khi có phiên xem hợp lệ. Giới hạn hàng đợi, bỏ khung cũ, yêu cầu khung đồng bộ khi khôi phục. Không giữ khóa trạng thái chung khi encode hoặc gửi qua mạng. Dừng khi Android chuyển nền, PC khóa, hết hạn, mất heartbeat hoặc người dùng thu hồi.
5. Mặc định tắt truy cập khi vắng mặt. Yêu cầu đăng ký khóa thiết bị được bảo vệ bằng Android Keystore và xác minh người dùng trước khi mở phiên. Không tự nâng quyền khi thiếu xác thực. Không lưu hình, nội dung phím, clipboard hay bí mật vào log. Không bật clipboard, âm thanh, file theo quyền điều khiển.
6. Thêm capability phiên bản cho cả hai chiều. APK và EXE cũ vẫn dùng PhoneLink bình thường, ẩn chức năng chưa hỗ trợ. IPC mới giới hạn cửa sổ main, có ACL và kiểm thử. Cập nhật tài liệu phiên bản, quyền và hướng dẫn thu hồi trước mỗi bản test.

## Bảng nghiệm thu

- Thử LAN, VPN khác mạng, đổi sang 4G và ngắt VPN giữa lúc kéo. Ghi rõ kết nối trực tiếp hay chuyển tiếp nếu xác minh được.
- Mục tiêu thử ban đầu 720p 15 FPS trên mạng di động và 1080p 30 FPS khi đường truyền tốt. Đo độ trễ thao tác đến khung phản hồi p50/p95, bitrate, CPU, RAM, pin và thời gian nối lại. Không coi đây là số đo đã đạt.
- Kiểm tra màn hình phụ đặt bên trái, DPI khác nhau, xoay điện thoại, gõ dấu trong Notepad và IDE, nhấn giữ Ctrl, thu hồi khi đang kéo.
- Thử thiết bị chưa ghép, chứng chỉ sai, quyền chỉ xem, quyền đã hết hạn, khóa PC, ẩn xuống khay, thoát app, bật lại PC. Không có hình hay input sau khi kết thúc.
- Chạy hồi quy truyền file, pad cũ, trình chiếu Android → PC, lazy load, khay, ACL và giao diện bốn ngôn ngữ. Kiểm tra CPU/RAM khi không có phiên.
- Mỗi đợt có biên bản đã thử/chưa thử, thông số thiết bị, hash EXE/APK, cách quay về bản trước. Không công bố kết quả máy thật từ test mô phỏng.

## Điều kiện bắt đầu thử thực địa

Cài Tailscale trên PC và Android, đăng nhập cùng mạng riêng có quyền liên lạc. Ghép Android qua LAN trước. Cần người dùng xác nhận trên PC và điện thoại, không gửi mật khẩu hoặc mã đăng nhập cho người phát triển. Tailscale chạy nền không thay thế WorkSpace đang chạy. Máy ngủ hoặc tắt không nhận phiên.
