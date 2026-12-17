# Phản hồi review kỹ thuật PhoneLink 1.0.0

Tài liệu này phản hồi 20 nhận xét chính và các nhận xét bổ sung về PhoneLink trong WorkSpace 1.0.0. Kết luận dựa trên đối chiếu mã nguồn. Các tác động phụ thuộc thiết bị, mạng hoặc thời điểm thực thi được ghi rõ để reviewer có thể kiểm tra lại. Đây là phản hồi review, chưa kèm thay đổi mã nguồn hay bản cài.

**Đồng ý** xác nhận hành vi hoặc lỗi trong mã. **Một phần** xác nhận cơ chế nhưng giới hạn lại điều kiện hoặc tác động. **Phản biện** nêu điểm không khớp với luồng thực thi. Đường dẫn trong tài liệu tương đối với thư mục gốc của source.

## 20 nhận xét chính

| # | Kết luận | Phản hồi |
|---|---|---|
| 1 | Đồng ý | Khi Android nhận quyền tệp bị tắt và hàng đợi đã được khôi phục, `state()` gọi `clear()`, dọn job, journal, cache và quyền URI liên quan. Lưu quyền trên PC đóng phiên trước, nên lỗi xuất hiện khi Android vào lại phiên đã duyệt với quyền tệp tắt. Backend trả mảng offers rỗng khi không có mục. Đề xuất giữ trạng thái khi tạm ngắt quyền, dọn dữ liệu khi người dùng hủy hoặc xóa ghép nối. [Transfers.java](../mobile/android/Transfers.java), [phonelink.rs](../src-tauri/src/phonelink.rs) |
| 2 | Đồng ý | `Backup.connected()` gọi `stop()` nếu thiếu quyền tệp hoặc sai định danh PC. Hàm này nhả quyền đọc và xóa cấu hình thư mục. Tạm ngừng khi thiếu quyền, giữ cấu hình gắn đúng PC. [Backup.java](../mobile/android/Backup.java) |
| 3 | Một phần | Pulse nhận HTTP 403 khi service đang chạy sẽ gọi `disable()` và ghi `background=false`. Đóng listener cũng có thể dẫn tới lỗi mạng hoặc timeout, các lỗi đó đi qua nhánh khác. Cần lưu riêng lựa chọn của người dùng và trạng thái service hiện tại. [Live.java](../mobile/android/Live.java), [LinkService.java](../mobile/android/LinkService.java) |
| 4 | Một phần | Xác nhận CSP tắt, Tauri global bật và `phone()` thiếu kiểm tra nhãn cửa sổ. `quick_share()` và `screen_frame()` có kiểm tra. Có 26 vị trí dùng innerHTML trong app.js. Cần truy vết từng nguồn dữ liệu và quyền thực tế của từng command để kết luận có XSS hoặc gọi được command nào. Đồng ý bổ sung CSP, rà soát DOM và giới hạn cửa sổ gọi command. [tauri.conf.json](../src-tauri/tauri.conf.json), [app.js](../ui/app.js), [phonelink.rs](../src-tauri/src/phonelink.rs) |
| 5 | Đồng ý | Bộ lọc còn bỏ sót tên trường và một số mẫu bí mật. JWT trong query có tên chung có thể đi qua vì URL lọc query theo tên. Preview URL chỉ đọc. Dữ liệu DB đã lọc theo cột và giá trị trước khi format, sau đó bỏ qua lượt redact tổng quát. Nên kiểm tra nội dung cuối và cho sửa preview. Tránh mặc định coi mọi trường hash là bí mật vì nhiều trường dùng đối chiếu dữ liệu. [phone-dev.js](../ui/phone-dev.js) |
| 6 | Đồng ý | Gọi A là dung lượng hiện tại, B là batch mới. Khi danh sách giữ nguyên, kiểm tra cuối tương đương `2A + B > 512 MiB`. Trường hợp 400 + 50 MiB bị từ chối sai. Kiểm tra tổng hiện tại cộng batch dưới lock để giữ quota khi có thao tác đồng thời. [phone_transfer.rs](../src-tauri/src/phone_transfer.rs) |
| 7 | Đồng ý | Mở VPN ghi IP, cổng và adapter vào cùng hồ sơ LAN. Adapter có thể rỗng vì tra qua danh sách LAN. Không tự mở lại VPN là hành vi hiện tại theo thiết kế. Cần giữ cấu hình LAN riêng để quay về. [phonelink.rs](../src-tauri/src/phonelink.rs) |
| 8 | Đồng ý | Khôi phục phần dở và kiểm tra tệp có sẵn có thể hash, sao chép hoặc quét thư mục dưới lock phiên. Trạng thái, hình và input có thể phải chờ. Mất heartbeat phụ thuộc thời gian I/O thực tế. Release dùng `panic = "abort"`, đây là vấn đề riêng với độ trễ do lock. [phone_transfer.rs](../src-tauri/src/phone_transfer.rs), [phone_resume.rs](../src-tauri/src/phone_resume.rs), [Cargo.toml](../src-tauri/Cargo.toml) |
| 9 | Một phần | Web thử lại sau 1, 2 và 4 giây rồi có thể xóa auth và hàng đợi. Bảy giây là tổng khoảng chờ, chưa tính thời gian request. Backend có thể vẫn còn phiên. Fetch thiếu timeout do ứng dụng đặt. Khi request đã lỗi, web ẩn nội dung nhận. Mất phản hồi sau khi PC ghi xong vẫn có thể tạo tệp trùng nếu gửi lại. [phone.html](../src-tauri/src/phone.html) |
| 10 | Đồng ý | Lỗi giải mã JPEG rơi vào catch ngoài và gọi stop xuống backend. Mất gói trên Wi-Fi thường gây chậm hoặc lỗi kết nối qua TCP/TLS. Cần kiểm tra riêng trường hợp decoder nhận JPEG lỗi và đánh giá khả năng bỏ khung khi phiên còn hợp lệ. [screen.html](../ui/screen.html) |
| 11 | Đồng ý | Một exception của resume/state dừng ScreenService, Studio, pad, nhạc và QuickReply, đồng thời dọn clipboard hiển thị và thư viện. Cần ngắt quyền trực tiếp khi xác thực không còn tin cậy và cho phép khôi phục trạng thái phù hợp sau lỗi mạng tạm thời. [Main.java](../mobile/android/Main.java) |
| 12 | Một phần | Poll, staging, checksum, truyền tệp, thư viện và tải APK dùng chung executor một luồng. QR, studio và pad có tuyến xử lý frames dùng chung. Backup, Live và ScreenService có cơ chế riêng. Pad kiểm tra revision trước khi gửi. Độ trễ và khả năng thao tác tới sai thời điểm trong cùng phiên cần đo. [Main.java](../mobile/android/Main.java), [PhonePad.java](../mobile/android/PhonePad.java), [Backup.java](../mobile/android/Backup.java) |
| 13 | Một phần | Recreate có thể mất trạng thái tạm và dừng studio/thư viện. Hàng đợi có journal, ghép nối có Vault, backup có preferences và onCreate đọc lại intent. Khóa portrait giảm một số lần recreate. Tranh chấp dọn cache giữa hai Activity cần tái hiện. [Main.java](../mobile/android/Main.java), [Transfers.java](../mobile/android/Transfers.java), [AndroidManifest.xml](../mobile/android/AndroidManifest.xml) |
| 14 | Phản biện | Nhánh approved=false thiếu cập nhật giao diện phòng vệ. Source hiện trả false khi đang chờ duyệt. Đóng hoặc thu hồi phiên thường ngắt phiên hoặc làm xác thực thất bại. Chưa thấy luồng thông thường đang duyệt chuyển về false mà cùng client vẫn đọc được state. [Main.java](../mobile/android/Main.java), [phonelink.rs](../src-tauri/src/phonelink.rs) |
| 15 | Đồng ý | Intent mới xóa pending cũ. Preview cho biết số tệp và có văn bản, thiếu tên tệp và PC đích. File vẫn cần xác nhận trước khi vào hàng đợi. Nên cho xem danh sách và báo khi thay thế nội dung chờ. [Main.java](../mobile/android/Main.java) |
| 16 | Một phần | Hai luồng ZIP còn bỏ sót thư mục .aws, .docker và một số tên tệp khóa không đuôi. Thư viện Android đã lọc mọi tên bắt đầu bằng dấu chấm và các tên khóa SSH thông dụng. Tên như credentials.json và secret.txt vẫn cần xem xét ở cả ba luồng. [Transfers.java](../mobile/android/Transfers.java), [LibraryPolicy.java](../mobile/android/LibraryPolicy.java), [phone_transfer.rs](../src-tauri/src/phone_transfer.rs) |
| 17 | Một phần | Giới hạn 50 job và giới hạn từng tệp chưa tạo quota tổng staging. Bước tạo staging đã kiểm tra hủy giữa các lượt đọc. Bước copy cuối sang URI đích dùng wt và thiếu kiểm tra hủy theo đoạn. Tác động tới tệp cũ phụ thuộc URI và nhà cung cấp tài liệu. Nhánh tải legacy thiếu SHA-256/resume tương đương hàng đợi. [Transfers.java](../mobile/android/Transfers.java), [Main.java](../mobile/android/Main.java) |
| 18 | Đồng ý | Job backup lỗi nằm lại trong hàng đợi khiến lần quét sau tiếp tục chờ. Marker lưu theo phiên bản tệp và chưa có dọn định kỳ. Điều kiện Wi-Fi chưa kiểm tra metered. Với VPN, kết quả phụ thuộc transport mà mạng đang hoạt động báo về. [Backup.java](../mobile/android/Backup.java) |
| 19 | Một phần | Handler bật lại nút vô điều kiện. Preview null có thể gây lỗi nếu callback chạy đúng lúc trạng thái thay đổi. Mất quyền trả lời tạm thời có thể xóa draft. Ảnh được yêu cầu giải mã trước khi kiểm tra 24 MP. Quick Share tải cả tệp qua Blob. Mức RAM và khả năng tab Safari bị đóng cần đo trên máy thật. [phonelink.js](../ui/phonelink.js), [phone.html](../src-tauri/src/phone.html) |
| 20 | Đồng ý | Có giới hạn sáu kết nối chung, timeout và lọc địa chỉ. Chưa thấy phân bổ theo IP hoặc dành chỗ cho phiên đang dùng. Endpoint màn hình đọc body có giới hạn trước khi kiểm tra quyền. Ghi nhận rủi ro tính khả dụng trong LAN, chưa đo tác động thực tế. [phonelink.rs](../src-tauri/src/phonelink.rs), [phone_screen.rs](../src-tauri/src/phone_screen.rs) |

## Nhận xét bổ sung

| Nhận xét | Phản hồi |
|---|---|
| Đóng Quick Share làm tắt tự mở lại | Đồng ý. Action stop lưu enabled=false cho hồ sơ mà chưa phân biệt loại phiên. |
| Quota tính trùng tệp đã nhận | Một phần. Cùng ID đã có receipt trong cùng phiên được nhận diện. Khôi phục qua phiên mới từ tệp đã tồn tại có thể ghi nhận dung lượng vào quota phiên mới. |
| Lệnh thư viện thiếu deadline | Đồng ý. Lệnh có thể giữ trạng thái bận đến khi refresh, reset hoặc nhận phản hồi. |
| /apk-info hash lại APK | Đồng ý. Đây là chi phí xác minh lại gói. APK 1.0.0 khoảng 361 KB nên ưu tiên thấp. |
| /pull thiếu xác thực lại dưới lock | Đồng ý. Có xác thực trước khi dispatch, nhưng vùng đọc chunk không kiểm tra lại khóa và trạng thái phiên. Cửa sổ đua có thể ảnh hưởng một chunk tối đa 2 MiB. |
| Cập nhật WorkSpace | Đồng ý về thiếu timeout tổng và gián đoạn PhoneLink. Giới hạn kích thước áp dụng sau fetch. Rollback hiện xử lý lỗi khởi chạy tiến trình, chưa kiểm tra bản mới hoạt động ổn định sau khi spawn. |
| Hộp thoại MediaProjection làm hết ticket | Phản biện. Android nhận xác nhận trước khi khởi động ScreenService. Service mới gọi /screen/start để lấy ticket. Cần thử riêng viewer ngừng poll trong lúc chờ và encoder chậm sau khi có ticket. |
| FGS dừng trước startForeground | Một phần. Có đường xử lý dừng sớm. Cần thử từng luồng khởi động và từng phiên bản Android để xác định có crash. |
| Watchdog màn hình 4,5 giây | Đồng ý về ngưỡng trong code. Cần đo thời gian khởi tạo encoder trên máy yếu. |
| QuickReply ghi đã dùng trước khi gửi | Đồng ý. Nếu gửi ném lỗi, mục có thể vẫn bị đánh dấu. Cần phân biệt thất bại rõ ràng với chưa biết kết quả để tránh gửi trùng. |
| Preview thông báo bị ẩn khi có số | Đồng ý về điều kiện lọc và metadata vẫn hiển thị. Chưa có dữ liệu để kết luận đa số tin nhắn mất nút trả lời. |
| APK cache đã tồn tại | Một phần. Code dựa vào renameTo, hành vi thay thế đích phụ thuộc hệ thống. Cần tái hiện trước khi coi là lỗi tất định. |
| Peer.lan parse IP | Một phần. Regex chưa chặn octet vượt 255 trước khi gọi InetAddress. Có thể phân tích IPv4 trực tiếp. DNS trên main thread với đầu vào lỗi còn phụ thuộc nơi gọi và runtime. |
| Manifest, camera và truy vấn ứng dụng | Đồng ý. Thiếu khai báo microphone tùy chọn. Camera API cũ được mở từ luồng giao diện. Truy vấn ứng dụng có thể làm UI chậm trên máy cài nhiều app. |
| AVC API 26–29 và key mới | Phản biện cho API 26–28 vì hai key được đặt có điều kiện API ≥ 29. API 29 vẫn cần test với encoder thực. |
| Build Android và chẩn đoán | Đồng ý. Script tạo thư mục build riêng và liệt kê Java thủ công. Một số exception bị bỏ qua, làm thiếu dữ liệu chẩn đoán. |
| Regex VPN và progress | Một phần. Nhãn UI dùng /^100\./, backend lọc đúng 100.64.0.0/10. Danh sách VPN đến từ backend đã lọc. UI nên kẹp phần trăm, backend đã kiểm tra offset ở nhiều luồng. |
| Nhấn giữ và thu nhỏ xuống khay | Đồng ý về thao tác trên 1,5 giây bị bỏ. Hành vi document.hidden, polling và pad khi ẩn cửa sổ cần kiểm thử trên Windows WebView2. |

Nguồn đối chiếu bổ sung gồm [cập nhật Windows](../src-tauri/src/updates.rs), [xác minh APK](../src-tauri/src/phone_apk.rs), [lệnh thư viện](../src-tauri/src/phone_library.rs), [ScreenService](../mobile/android/ScreenService.java), [LinkService](../mobile/android/LinkService.java), [QuickReply](../mobile/android/QuickReply.java), [Privacy](../mobile/android/Privacy.java), [PhoneUpdate](../mobile/android/PhoneUpdate.java), [Peer](../mobile/android/Peer.java), [AvcEncoder](../mobile/android/AvcEncoder.java) và [script Android](../mobile/android/build.ps1).

## Phạm vi kiểm thử

- **Mock giao diện.** Test Chrome mô phỏng Tauri và fetch nên kết quả xác nhận hành vi UI với phản hồi đã dựng. Bộ test độc lập Rust và Java còn chạy giao thức qua HTTPS loopback. [Test giao diện](../tools/phonelink.test.cjs), [test tích hợp](../src-tauri/tests/phone_browser.rs)
- **QR và Quick Share.** Fixture thay đoạn history.replaceState nên chưa chứng minh xóa khóa QR khỏi URL trong luồng đó. Cần bổ sung ca fetch treo và mất phản hồi sau khi PC đã nhận đủ tệp.
- **Dừng trực tiếp.** Test Rust hiện chứng minh quyền trực tiếp bị thu hồi và dữ liệu nhận hoàn tất được giữ. Chưa có bài tích hợp chạy truyền thật song song với nút dừng. Cần thử thêm giữ pad khi thu nhỏ xuống khay. [Test phiên](../src-tauri/src/phonelink.rs)
- **Bộ lọc bí mật.** Các mẫu đã thử gồm password, Authorization, Cookie và URL chứa thông tin đăng nhập. Cần thêm dữ liệu giả cho các tên cột và định dạng đã ghi nhận ở mục 5, kể cả sau khi format.
- **Video.** Test có xoay hình mô phỏng, H.264, JPEG và thu hồi quyền. MediaCodec Android, WebView2, thay đổi mạng và đồng bộ audio vẫn cần máy thật. Hai script Chrome đang dùng đường dẫn cố định trên Windows. [Test video](../tools/phonelink-video.test.cjs)

## Đề nghị thứ tự xử lý

1. Giữ hàng đợi và cấu hình backup khi quyền bị tạm tắt. Sửa quota và bảo toàn dữ liệu đích khi hủy hoặc lỗi.
2. Củng cố CSP, quyền gọi command và kiểm tra quyền khi truyền. Đồng bộ bộ lọc ZIP và dữ liệu Developer.
3. Tách trạng thái mất mạng, đóng phiên và thu hồi. Giữ cấu hình LAN khi dùng VPN, giảm I/O dưới lock và tách tác vụ Android có độ trễ cao.
4. Ổn định trình chiếu, Quick Share, thông báo và cập nhật. Đưa các ca thiết bị thật còn thiếu vào checklist nghiệm thu.

Reviewer có thể phản hồi theo số mục. Với các mục cần tái hiện, thông tin có ích nhất là phiên bản EXE/APK, thiết bị, loại mạng, bước thực hiện và hành vi quan sát được.
