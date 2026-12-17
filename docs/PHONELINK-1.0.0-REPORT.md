# Báo cáo tiến độ xử lý review PhoneLink 1.0.0

**Ngày 17/12/2026 · WorkSpace cho Windows và PhoneLink cho Android · Bản Personal**

## 1. Trạng thái bàn giao

**Đã đóng gói bản 1.0.0 sau review để nghiệm thu.** Các bộ kiểm thử tự động đã chạy đều đạt ở lượt cuối. Năm nhóm tình huống trên thiết bị và môi trường triển khai thực tế còn chờ xác nhận ở mục 5.

| Hạng mục | Kết quả |
|---|---|
| Phạm vi review | Đã đối chiếu 20/20 nhận xét chính và các nhận xét bổ sung. Mục 2 ghi rõ phạm vi xử lý từng điểm. |
| Source clean | 174 tệp. So với bản trước review có 37 tệp sửa và 2 tài liệu mới. Đã đối chiếu SHA-256 của cả 174 tệp với source dự án. |
| Bản cài | Đã build EXE, APK và ZIP. Giữ phiên bản 1.0.0 và Android versionCode 100. |
| Chữ ký | Đã xác minh khóa ký APK Personal và chữ ký manifest. EXE chưa có Authenticode. |
| Phát hành | Đã kiểm tra đóng gói cục bộ và chạy thử quy trình xuất bản. Chưa đẩy bản này lên GitHub. |

**Thay đổi người dùng cần biết.** Khi mở lại quyền tệp, chọn **Tiếp tục** cho các mục đã tạm dừng. Nếu PC đã đóng phiên, có thể cần chia sẻ lại đúng tệp nguồn. Sao lưu tự động yêu cầu Wi-Fi không tính phí, tắt VPN, đang sạc và tắt tiết kiệm pin. Do giữ cùng phiên bản, cần thoát WorkSpace từ khay hệ thống, giải nén bộ mới và cài đè APK thủ công.

## 2. Đối chiếu 20 nhận xét chính

Số thứ tự khớp với bản review ban đầu. Cột cuối chỉ ra điều kiện còn cần kiểm tra hoặc giới hạn của thay đổi.

### Truyền tệp và sao lưu

| Mục | Vấn đề ghi nhận | Nội dung đã sửa | Phạm vi và điểm cần kiểm tra |
|---|---|---|---|
| 1 | Tắt quyền tệp làm mất hàng đợi | Android tạm dừng job, ẩn danh sách tệp PC và giữ journal, cache cùng quyền URI đã lưu. Khi mở lại, ứng dụng đối chiếu tên, kích thước và SHA-256 với tệp PC chia sẻ. | Thử tắt quyền khi đang tải 60%. Tệp phải nối tiếp đúng vị trí sau khi cấp lại quyền. |
| 2 | Mất cấu hình sao lưu khi thiếu quyền | Giữ thư mục và cấu hình khi quyền tệp tạm tắt. Dừng quét và hiển thị trạng thái chờ. Vẫn dừng sao lưu khi định danh PC thay đổi. | Xác nhận người dùng không phải chọn lại thư mục trên cùng PC. |
| 6 | Hàng đợi tính trùng dung lượng hiện có | Kiểm tra tổng dung lượng hiện tại cộng lô mới dưới khóa. Đã thêm test cho 400 + 50 MiB, đúng 512 MiB và vượt 1 byte. | Ba trường hợp đã đạt. Hai trường hợp đầu được chấp nhận, trường hợp cuối bị từ chối. |
| 8 | Hash và sao chép tệp dở giữ khóa phiên quá lâu | Tách bước kiểm tra tệp đã nhận và dựng lại phần dở khỏi khóa phiên. Kiểm tra lại phiên, hủy và quota trước khi cập nhật dữ liệu dùng chung. | Còn thao tác đọc ghi từng phần dưới khóa. Cần đo độ trễ khi truyền gần 512 MiB cùng lúc với trình chiếu. |
| 17 | Thiếu giới hạn cache và nguy cơ ghi hỏng tệp đích | Kiểm tra cache truyền 512 MiB và dung lượng dự phòng 16 MiB. Kiểm tra hủy theo từng đoạn khi ghi đích. Chỉ ghi vào tài liệu rỗng, thử đưa về rỗng nếu ghi lỗi. Luồng tải cũ nhận qua tệp tạm trước khi ghi đích. | Nhà cung cấp tài liệu phải hỗ trợ đọc ghi và báo kích thước. Luồng tải cũ vẫn thiếu cơ chế nối tiếp và xác minh SHA-256 như hàng đợi mới. |
| 18 | Job lỗi chặn sao lưu, marker tích lũy | Bỏ qua job đã tạm dừng khi quyết định quét, tránh thêm trùng job đang chờ và dọn dấu vết tệp cũ sau lượt quét đầy đủ. Kiểm tra mạng tính phí và VPN. | Hàng đợi đủ 50 mục vẫn cần dọn. Thử thêm ảnh mới khi có một job lỗi và khi dùng hotspot tính phí. |

Mã đối chiếu gồm `mobile/android/Transfers.java`, `Backup.java`, `LibraryPolicy.java` và `src-tauri/src/phone_transfer.rs`.

### Kết nối, chạy nền và vòng đời Android

| Mục | Vấn đề ghi nhận | Nội dung đã sửa | Phạm vi và điểm cần kiểm tra |
|---|---|---|---|
| 3 | HTTP 403 làm mất lựa chọn chạy nền | Giữ tùy chọn chạy nền khi pulse bị từ chối, ngừng trả lời nhanh và chờ thử lại sau 30 giây. | Thử đóng rồi mở phiên PC khi Android khóa màn hình. |
| 7 | VPN ghi đè địa chỉ LAN | Khi lưu hồ sơ qua VPN, giữ IP, cổng và tên card LAN đã lưu cho đúng thiết bị. | Đường VPN vẫn mở thủ công. Kiểm tra LAN → VPN → LAN và khởi động lại PC. |
| 9 | Quick Share bỏ phiên sau ba lần thử và có thể gửi trùng | Thêm timeout, nút **Thử kết nối lại**, mã gửi theo từng tệp và kiểm tra mã phía PC. Nhắc kiểm tra bên nhận khi mất phản hồi. | Chống trùng áp dụng khi giữ nguyên lựa chọn trong cùng phiên. Chọn lại file, tải lại trang hoặc tạo phiên mới có thể sinh mã khác. |
| 11 | Một lỗi poll làm dọn toàn bộ trạng thái | Phân biệt lỗi mạng với HTTP 403. Khi mất mạng, ẩn nội dung nhận, dừng input, nhạc và trả lời nhanh. Giữ khóa và dữ liệu tạm phù hợp để thử lại. | Trình chiếu và studio vẫn có cơ chế tự dừng riêng khi mất tín hiệu. |
| 12 | Hàng đợi I/O chung gây trễ | Tách công việc truyền tệp, thư viện và APK, điều khiển khỏi luồng poll. Kiểm tra lại phiên và bỏ thao tác pad chờ quá 400 ms trước khi gửi. | Cần đo trên máy yếu khi đồng thời truyền, duyệt ảnh và điều khiển. |
| 13 | Activity tạo lại có thể phát lại nội dung chia sẻ hoặc đụng cache cũ | Lưu cờ có nội dung chia sẻ đang chờ. Đồng bộ bước khôi phục journal với luồng ghi trước đó và kiểm tra đúng PC. | Mới xử lý một phần. Clipboard trong bộ nhớ, thư viện và studio chưa được phục hồi đầy đủ sau khi tiến trình bị hủy. |
| 14 | Giao diện có thể giữ trạng thái đã kết nối khi approved=false | Bổ sung nhánh phòng vệ, đóng công cụ đang hoạt động và hiển thị chờ xác nhận. | Luồng bình thường thường trả lỗi xác thực khi thu hồi. Chưa tái hiện chuyển từ đã duyệt về chưa duyệt trên cùng phiên. |

Mã đối chiếu gồm `mobile/android/Main.java`, `Live.java`, `LinkService.java`, `PhonePad.java`, `src-tauri/src/phone_trust.rs`, `phonelink.rs` và `phone.html`.

### Bảo mật, quyền và xác nhận chia sẻ

| Mục | Vấn đề ghi nhận | Nội dung đã sửa | Phạm vi và điểm cần kiểm tra |
|---|---|---|---|
| 4 | Thiếu CSP và giới hạn cửa sổ gọi lệnh | Bật CSP cho giao diện Tauri. Lệnh phone kiểm tra cửa sổ chính. Khởi tạo nội bộ gọi hàm xử lý riêng. | Vẫn dùng global Tauri. Cần rà soát tiếp các điểm đưa dữ liệu vào DOM và quyền của những command khác. |
| 5 | Lọc sót bí mật trong DB, API, log và URL | Bổ sung mẫu tên trường và khóa truy cập, lọc cả giá trị query, cho sửa URL trong cùng origin và kiểm tra lại nội dung trước khi gửi. | Bộ lọc dựa vào mẫu. Trường hash có thể là dữ liệu hợp lệ. Người gửi cần kiểm tra preview. |
| 15 | Intent mới thay nội dung đang chờ | Hỏi trước khi thay. Trước khi gửi tệp, hiển thị tên, nhà cung cấp URI và địa chỉ PC. Kiểm tra lại danh sách và thiết bị khi xác nhận. | Nhà cung cấp URI có thể khác ứng dụng phát Intent. |
| 16 | Bộ lọc ZIP và thư viện khác nhau | Android ZIP dùng chung bộ lọc thư viện. Windows ZIP bổ sung các thư mục cấu hình, tên khóa SSH và một số tệp chứa thông tin xác thực. | Hai nền tảng vẫn khác quy tắc với tên ẩn. Lọc theo tên chưa xác định được bí mật nằm trong tệp tên thông thường. |
| 20 | Kết nối chậm có thể chiếm tài nguyên | Giới hạn bốn kết nối mỗi IP trong tổng sáu. Kiểm tra quyền màn hình trước khi cấp phát body và kiểm tra lại sau khi đọc. Trả 403 rồi xử lý có giới hạn phần dữ liệu còn lại để tránh TCP reset che mất mã lỗi. | Đã xác minh client Java nhận được 403 cho ticket cũ. Cần đo tải đồng thời trong LAN thực. |

Mã đối chiếu gồm `src-tauri/tauri.conf.json`, `src-tauri/src/phonelink.rs`, `phone_screen.rs`, `phone_transfer.rs`, `ui/phone-dev.js` và `mobile/android/Main.java`.

### Trình chiếu và giao diện

| Mục | Vấn đề ghi nhận | Nội dung đã sửa | Phạm vi và điểm cần kiểm tra |
|---|---|---|---|
| 10 | Lỗi giải mã JPEG dừng phiên | Bỏ khung lỗi, hủy thao tác chuột đang chờ và tiếp tục đọc khung kế tiếp. | Chrome đã thử khung lỗi rồi khung hợp lệ. Cần xác nhận trên WebView2 và điện thoại thật. |
| 19 | Nút sai trạng thái, mất draft, ảnh lớn và Blob | Chặn bấm lặp khi đang xử lý, kiểm tra preview, tạm ẩn draft khi mất luồng cùng phiên, đọc kích thước ảnh trước giải mã. Tệp trên 32 MiB có thể ghi theo luồng nếu trình duyệt hỗ trợ. | Khi thiếu API ghi theo luồng, trình duyệt vẫn dùng Blob và hỏi trước với tệp trên 64 MiB. Cần thử Safari và thiết bị ít RAM. |

Mã đối chiếu gồm `ui/screen.html`, `ui/phonelink.js` và `src-tauri/src/phone.html`.

## 3. Nhận xét bổ sung

| Nhóm | Đã xử lý | Giới hạn còn lại |
|---|---|---|
| Phiên và thư viện | Đóng Quick Share chỉ đổi cờ tự mở lại khi phiên thuộc thiết bị đã ghép. Lệnh thư viện hết hạn sau 45 giây. Kiểm tra lại quyền dưới khóa khi tải từng phần. | Khôi phục tệp đã nhận qua phiên mới vẫn có thể tính vào quota phiên mới. APK được kiểm tra lại mã băm mỗi lần đọc thông tin. |
| Cập nhật Windows | Hoãn khi PhoneLink mở phiên. Theo dõi thời gian lệnh Git và dung lượng pack. Tiến trình cũ theo dõi mã thoát của bản mới tối đa 25 giây. Kiểm tra SHA-256 của cả hai EXE trước khi thử khôi phục. | Giới hạn pack được kiểm tra định kỳ. Cơ chế rollback sớm áp dụng khi tiến trình thoát với mã lỗi, chưa phát hiện ứng dụng treo. |
| Camera và trình chiếu | Chuyển bước mở camera khỏi luồng giao diện. Cho phép tối đa 10 giây chờ khung đầu. Khai báo microphone tùy chọn. | Ticket được cấp sau khi người dùng chấp nhận MediaProjection. Camera vẫn dùng API cũ. Cần thử foreground service và encoder trên các phiên bản Android. |
| Thông báo và APK | Đánh dấu phản hồi đã dùng sau khi gửi lệnh thành công. Nới bộ lọc số cho nội dung ngắn, vẫn ẩn khi có từ ba chữ số hoặc từ khóa nhạy cảm. Chuyển truy vấn danh sách ứng dụng sang luồng nền. Thay tệp APK cache đã xác minh cùng tên. | Ứng dụng nguồn quyết định kết quả gửi tin. Cần kiểm tra metadata thông báo khi khóa máy. |
| Mạng và UI | Kiểm tra octet IPv4 trước phân giải. Thu hẹp nhận diện VPN về 100.64.0.0/10. Kẹp tiến độ trong 0–100%, báo khi nhấn giữ quá 1,5 giây và xử lý sự kiện ẩn khay. | Cần thử ẩn và mở lại cửa sổ thật khi đang dùng pad. |
| Build và test | Build Android tự tìm source Java, loại file test và dọn thư mục tạm. Hai script Chrome hỗ trợ biến CHROME_PATH. | Một số lỗi Android còn thông báo chung. Test Chrome vẫn dùng phản hồi mô phỏng cho nhiều thao tác. |

## 4. Kết quả kiểm thử của bản sau review

| Bộ kiểm thử | Kết quả lượt cuối | Nội dung nổi bật |
|---|---|---|
| Bộ chính | 65/65 đạt | Quota, quyền, khôi phục tệp, Registry tạm, cập nhật và kiểm tra cặp EXE khi rollback |
| Tích hợp | 35/35 đạt | Java–Rust qua HTTPS cục bộ, phiên hết hạn, truyền tiếp và chống tạo tệp trùng |
| Gói phát hành | 3/3 đạt | Manifest, tính toàn vẹn APK và tải APK qua TLS đã ghim chứng chỉ |
| OpenAPI | 4/4 đạt | Swagger, OpenAPI và tham chiếu schema |
| Giao diện Chrome | 6/6 nhóm đạt | Desktop, compact, screen, studio, Developer và Quick Share web |
| Video mô phỏng | Đạt | H.264, JPEG, xoay hình, thu hồi và dừng |
| Kiểm tra ZIP | Đạt | Đối chiếu danh sách tệp, chữ ký và SHA-256. Từ chối EXE, APK, manifest, chữ ký hoặc checksum bị sửa, sai phiên bản và sai khóa APK |

Một số test Rust được dùng chung giữa bộ chính và tích hợp. Các test phụ thuộc IIS và máy chủ cơ sở dữ liệu riêng nằm ngoài lượt chạy này.

**Lỗi phát hiện khi test.** Lượt đầu của bài Java–Rust gặp TCP reset khi client gửi khung hình bằng ticket đã hết hiệu lực. Sau khi điều chỉnh cách trả HTTP 403, bài test riêng và bộ tích hợp đều đạt. Bài truyền hai chiều dùng tệp 12 MiB + 321 byte, kiểm tra trạng thái sau khi dừng trực tiếp tại mốc 4 MiB, khởi động lại phiên và so sánh từng byte khi hoàn tất.

## 5. Checklist nghiệm thu còn mở

- [ ] **Quyền và dữ liệu.** Tắt quyền tệp ở mốc 60%, bật lại, xác nhận nối tiếp đúng tệp và còn thư mục backup. Tạo một job lỗi rồi thêm ảnh mới để kiểm tra lượt quét sau.
- [ ] **Vòng đời Android.** Tạo lại Activity, thu hồi quyền URI, thử bộ nhớ gần đầy và đích đã có dữ liệu. Kiểm tra tệp ban đầu còn nguyên và mục đã gửi không tự gửi lại.
- [ ] **Mạng và chạy nền.** Chuyển LAN → VPN → LAN, khóa máy, tắt mở phiên, thử Wi-Fi tính phí và chạy nền dài hạn. Đối chiếu adapter, quyền và trạng thái sao lưu.
- [ ] **Trình chiếu và thao tác.** Thử WebView2, camera, mic, xoay máy, QuickReply và thu nhỏ xuống khay khi dùng pad. Theo dõi RAM, độ trễ và tính ổn định khi truyền tệp lớn.
- [ ] **Cập nhật thực tế.** Dùng hai bản trong môi trường riêng, cho bản mới thoát lỗi sớm và kiểm tra EXE được khôi phục. Kiểm tra cả trường hợp người dùng đóng ứng dụng bình thường.

## 6. Nhận diện đúng bộ bàn giao

Hai bản trước và sau review cùng số phiên bản. Dùng SHA-256 dưới đây để nhận diện tệp đã kiểm tra ngày 17/12/2026.

| Tệp | SHA-256 |
|---|---|
| WorkSpace-source-clean.zip | `672B1F00FA99D4969DD4AB4D2AE8433B154DE797CC6B3CA3B4A7FA1E91BDCD29` |
| WorkSpace-PhoneLink-1.0.0-Personal.zip | `0C28FABC53902E803E25D7555C9C3F9562B1701F62EAE0AB4F7379BB41D4D26E` |
| WorkSpace.exe | `ACA7884BD21F743DA3E6E832587A437465D586FA8F05A486719C6C32CB5922F4` |
| PhoneLink-1.0.0.apk | `07B42815A7AFD448B281E01EFFCEB8447F766FA89D54F785F7321CC02816D117` |

Báo cáo được lập sau khi đóng gói và gửi kèm riêng. Các đường dẫn mã nguồn trong báo cáo tính từ thư mục gốc của WorkSpace-source-clean.
