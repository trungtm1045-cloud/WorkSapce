# PhoneLink 1.0.0 — Phản hồi kiểm chứng sau review lần hai

**17/12/2026 · WorkSpace Windows và PhoneLink Android · Personal · Android versionCode 100**

**Đề nghị giữ mở đợt nghiệm thu.** Reviewer xác nhận đạt 10/20 nhận xét chính. Mười mục còn lại đã có thay đổi nhưng vẫn cần xử lý hoặc kiểm chứng thêm. Tỷ lệ này chỉ đo số nhận xét đã đóng. Bản cập nhật WorkSpace được đánh giá riêng trong nhóm bổ sung.

Tài liệu phản hồi bản kiểm chứng ngày 17/12/2026 của reviewer đối với gói source có SHA-256 bắt đầu bằng `672B1F00`. Các kết luận dưới đây dựa trên mã hiện có. Các phương án sửa là đề xuất cho đợt tiếp theo. Số dòng và đường dẫn tính từ thư mục gốc của gói source.

## 1. Các điểm thống nhất

Đã đối chiếu 174 tệp trong ZIP với thư mục dự án. So với bản trước review, 37 tệp được sửa và 2 tài liệu được thêm. Windows và Android cùng giữ phiên bản 1.0.0.

| Mục review gốc | Hành vi reviewer xác nhận đạt |
|---|---|
| 1, 2 | Giữ hàng đợi truyền tệp và cấu hình sao lưu khi tạm tắt quyền tệp. |
| 6 | Tính đúng quota khi thêm nhiều đợt, gồm trường hợp 400 + 50 MiB. |
| 9, 10 | Quick Share có timeout, thử lại và chống trùng trong cùng phiên. Trình chiếu bỏ qua khung JPEG lỗi. |
| 11, 14 | Giảm việc xóa trạng thái khi poll lỗi tạm thời. Đưa giao diện về chờ duyệt khi nhận approved=false. |
| 15, 19 | Hỏi trước khi thay nội dung chờ, hiển thị tệp và PC đích. Cải thiện trạng thái nút, bản nháp, ảnh và tải tệp lớn. |
| 20 | Giới hạn kết nối theo IP và kiểm tra quyền màn hình trước khi cấp phát bộ đệm nhận. |

Các bên cũng thống nhất về thay đổi khi đóng Quick Share, thời hạn lệnh thư viện 45 giây, kiểm tra lại quyền tải từng phần, thời gian chờ khung hình đầu, QuickReply, lọc thông báo, cache APK, kiểm tra IPv4, khai báo mic và dọn tệp build. Hành vi thực tế của WebView2 và thiết bị Android vẫn thuộc phạm vi nghiệm thu.

## 2. Phản hồi 10 nhóm còn mở

Thứ tự dưới đây theo danh sách “Chưa đủ” của reviewer. Số mục trong ngoặc dùng để tra lại báo cáo sửa lỗi ban đầu.

### 1. VPN và tự kết nối LAN (mục 7) — Đồng ý

Bản sửa đã giữ IP, cổng và card LAN. Khi mở VPN, `launch()` đặt `enabled = !vpn`. Hàm lưu chỉ khôi phục ba trường địa chỉ, còn nhánh tự mở lại yêu cầu enabled=true.

**Điểm cần bổ sung vào hướng sửa.** Giao diện yêu cầu đóng phiên LAN trước khi mở VPN. Chính thao tác đóng phiên đã có thể lưu enabled=false. Sao chép lại cờ từ hồ sơ cũ tại thời điểm lưu VPN vẫn có thể lấy nhầm giá trị false.

Đề xuất lưu riêng lựa chọn tự kết nối LAN và phân biệt chuyển mạng với chủ động dừng tự kết nối. Kiểm tra hai nhánh khi người dùng đã bật và đã tắt lựa chọn này trước khi chuyển LAN → VPN → khởi động lại WorkSpace.

Đối chiếu `src-tauri/src/phonelink.rs` dòng 302, 319, 637 và `src-tauri/src/phone_trust.rs` dòng 41.

### 2. Android tự khởi động lại service (mục 3) — Đồng ý

Nhánh pulse nhận HTTP 403 hiện giữ tùy chọn chạy nền và hẹn thử lại sau 30 giây. Tuy nhiên, `LinkService.end()` vẫn ghi background=false khi Android khôi phục service mà thiếu quyền thông báo, không đọc được Vault hoặc gặp exception. Nhánh SecurityException khi cập nhật thông báo cũng gọi disable().

Đề xuất chỉ xóa lựa chọn khi người dùng chủ động dừng hoặc quên thiết bị. Khi thiếu điều kiện, dừng service an toàn, giữ lựa chọn và hiển thị nguyên nhân. Cần thử lần khôi phục tiếp theo sau khi quyền hoặc Vault hoạt động trở lại.

Đối chiếu `mobile/android/Live.java` dòng 188 và `mobile/android/LinkService.java` dòng 28, 64, 90–134.

### 3. Thao tác pad quá hạn và luồng I/O (mục 12) — Đồng ý, đính chính báo cáo

Báo cáo trước ghi thao tác chờ quá 400 ms bị bỏ. Thực tế nhánh này gọi fail(), tiếp đó gọi stop(), đóng hộp thoại và hủy phiên pad. Backend chấp nhận số thứ tự lớn hơn số đã nhận, nên có thể bỏ một sự kiện trễ và tiếp tục phiên hợp lệ.

Đề xuất giải phóng trạng thái đang gửi, loại bỏ thao tác cũ và cho phép sự kiện mới. Thử một thao tác trễ tiếp theo bằng một thao tác hợp lệ, kiểm tra PC chỉ nhận thao tác sau và người dùng vẫn giữ phiên.

ClipImage, truy vấn danh sách ứng dụng và tải tệp kiểu cũ còn dùng chung io. Giao diện ghép Android hiện gọi multi cho thao tác chọn tệp thông thường. Vì vậy cần phân biệt chi phí của luồng tải cũ với hàng đợi Android đang dùng.

Đối chiếu `mobile/android/PhonePad.java` dòng 85–113, `src-tauri/src/phone_pad.rs` dòng 43, `ui/phonelink.js` dòng 656, `Main.java`, `ClipImage.java` và `LivePanel.java`.

### 4. CSP và quyền command Tauri (mục 4) — Đồng ý về phần còn mở

CSP đã bật. Các lệnh phone, quick_share và screen_frame đã kiểm tra cửa sổ gọi. Trong lần build trước, nhóm phát triển đã kiểm tra tài nguyên HTML nhúng và đối chiếu hash SHA-256 của inline script trình chiếu với dữ liệu trong EXE. Kiểm tra này bổ sung bằng chứng cho bản đóng gói. Việc mở và thao tác thực tế trên WebView2 vẫn cần thực hiện.

withGlobalTauri đang bật để giao diện JavaScript sử dụng API toàn cục. Riêng cấu hình này chưa đủ để kết luận cửa sổ bất kỳ có thể gọi thành công mọi command. Các lệnh term_write, db_action và install_update vẫn cần rà soát quyền gọi ở backend.

Đề xuất kiểm tra quyền theo từng cửa sổ. Trên EXE thật, mở Screen và Studio, xác nhận nhận hình, kiểm tra nút dừng và mở lại. Kiểm tra các cửa sổ phụ bị từ chối khi gọi chức năng ngoài phạm vi được cấp.

Đối chiếu `src-tauri/tauri.conf.json`, `src-tauri/src/main.rs` dòng 2176, `database.rs` dòng 561, `updates.rs` dòng 299 và `ui/screen.html`.

### 5. Lọc bí mật (mục 5) — Đồng ý một phần

Nhóm phát triển đã chạy trực tiếp bộ lọc bằng Node.js với dữ liệu giả.

| Đầu vào | Kết quả quan sát |
|---|---|
| Văn bản thường key hoặc pin theo sau bằng dấu hai chấm | Giá trị vẫn hiển thị |
| JSON và cột DB tên key, pin | Đã che |
| Cột hash và password_hash | Giữ hash, che password_hash |
| Văn bản auth, query tên token, JWT trong query tên data | Đã che hoặc loại bỏ |
| Chuỗi tùy ý trong query tên ref | Giá trị vẫn hiển thị |

Đồng ý bổ sung key và pin trong văn bản thường. Cột hash có thể là checksum hoặc định danh nghiệp vụ. Một chuỗi chưa biết định dạng trong query cũng có thể là ID hợp lệ. Đề xuất cho phép bỏ toàn bộ query hoặc chỉ giữ tham số do người dùng chọn. Cân nhắc chế độ lọc chặt hơn khi chia sẻ dữ liệu nhạy cảm.

Đối chiếu `ui/phone-dev.js` dòng 4–40.

### 6. Lock, HTTP 503 và phần truyền dở (mục 8) — Đồng ý một phần

Hash và sao chép tiền tố khi khôi phục đã được đưa ra ngoài khóa phiên. Đọc, ghi chunk, sync và một số xử lý khung hình vẫn giữ khóa. Cần đo độ trễ trên ổ đĩa chậm trong lúc trình chiếu.

Khi recovery bận, request kiểm tra khác có thể nhận 503. Android đã xếp 503 vào nhóm thử lại. Hàng đợi Android chạy tuần tự nên tác động cần đo riêng khi kết nối lại hoặc có yêu cầu chồng nhau.

Có rủi ro tệp .part bị bỏ lại nếu hủy trong lúc chuẩn bị. Khóa nối tiếp phụ thuộc thiết bị, ID job, kích thước, SHA-256 và tên tệp. Thao tác chọn lại thông thường tạo UUID mới. Nhận định tự nối lại phần đã hủy cần tái hiện với cùng ID cũ. Android còn xếp yêu cầu hủy vào cùng executor truyền tệp nên thời điểm hủy thực tế có thể muộn hơn lúc bấm.

Đề xuất kiểm tra riêng ba kết quả sau hủy gồm tệp tạm trên đĩa, quota và khả năng tiếp tục với ID cũ.

Đối chiếu `src-tauri/src/phone_transfer.rs` dòng 184, 270, `phone_resume.rs` dòng 3 và `mobile/android/Transfers.java` dòng 225, 383, 471.

### 7. Ghi đích trên Android (mục 17) — Đồng ý về giới hạn

Provider trả getStatSize()=-1 khi chưa xác định được kích thước. Cho phép ghi chỉ vì kích thước chưa biết có thể ảnh hưởng tài liệu đã chứa dữ liệu. Hiện job giữ URI cố định nên chọn đích khác còn bất tiện. Luồng tải cũ cũng tạo tệp tạm ngoài quota staging.

Đề xuất giữ cache đã xác minh, cho chọn lại nơi lưu và kiểm tra khả năng của provider trước khi ghi. Nghiệm thu với tài liệu trống, tài liệu có sẵn dữ liệu, kích thước chưa biết và trường hợp mất quyền ghi sau khi tải xong.

Đối chiếu `mobile/android/Transfers.java` dòng 210, 360–366 và `mobile/android/Main.java` dòng 495.

### 8. Phạm vi dọn marker sao lưu (mục 18) — Đồng ý

Đây là lỗi phát sinh từ thay đổi dọn marker. Tập cần dọn lấy mọi khóa dài 64 ký tự trong preferences. Lượt quét chỉ loại khỏi tập này những marker đủ điều kiện trong thư mục hiện tại. Khi quét xong, marker của thiết bị, thư mục hoặc chế độ lọc khác có thể bị xóa, khiến tệp được gửi lại.

Đề xuất giới hạn dọn theo thiết bị, thư mục và phạm vi lọc, có phương án giữ lịch sử cũ. Thử A → B → A, đổi PC và đổi giữa chế độ chỉ ảnh với mọi tệp. Tệp đã sao lưu và không thay đổi phải được bỏ qua.

Đối chiếu `mobile/android/Backup.java` dòng 115, 156–184.

### 9. Activity và lọc ZIP (mục 13, 16) — Đồng ý

Đã lưu cờ Intent đang chờ và đồng bộ khôi phục hàng đợi với luồng ghi trước đó. Clipboard trong bộ nhớ, bản nháp và trạng thái duyệt thư viện còn phục hồi chưa đầy đủ. Khi khôi phục giao diện cần duy trì yêu cầu cấp quyền mới cho các thao tác trực tiếp nhạy cảm.

Hai luồng ZIP còn bỏ sót id_rsa_backup và credentials không đuôi. Android lọc tên bắt đầu bằng dấu chấm, còn Windows có thể đưa .config vào ZIP. Thư mục này có thể chứa cấu hình cần để build. Đề xuất chặn các tên khóa riêng rõ ràng và cho xem lại các mục cấu hình chưa xác định trước khi gửi.

Đối chiếu `mobile/android/Main.java`, `Transfers.java`, `LibraryPolicy.java` và `src-tauri/src/phone_transfer.rs`.

### 10. Cập nhật và rollback — Đồng ý một phần

Có hai lần kiểm tra phiên PhoneLink, trước khi tải và gần lúc thay EXE. Khoảng giữa lần kiểm tra cuối và thao tác thay file vẫn cho phép trạng thái thay đổi. Git ghi stdout ra tệp tạm và kiểm tra kích thước sau khi chạy xong. Dung lượng pack được theo dõi định kỳ.

Thời gian chờ tối đa 25 giây của tiến trình cũ là chủ đích của cơ chế giám sát. Sau khi giao diện Tauri đóng, tiến trình cũ theo dõi tiến trình mới. Nếu bản mới thoát với mã lỗi trong khoảng này, ứng dụng kiểm tra hash của hai EXE trước khi thử khôi phục. Tiến trình treo hoặc thoát sau khoảng giám sát nằm ngoài cơ chế này.

Đề xuất khóa việc tạo phiên mới trong giai đoạn thay EXE, theo dõi stdout trong lúc tải và thử cập nhật thật với hai phiên bản trên môi trường riêng.

Đối chiếu `src-tauri/src/updates.rs` dòng 21–50, 106–128, 308–330 và `src-tauri/src/main.rs`.

## 3. Đối chiếu số liệu kiểm thử

Lần kiểm chứng này đã liệt kê test bằng --list và --list --ignored trên hai test binary đã build. Kết quả đạt ở bảng dưới lấy từ nhật ký chạy của đợt build trước. Lần kiểm chứng này không chạy lại toàn bộ hai bộ.

| Test binary | Đăng ký | Đánh dấu ignored | Chạy mặc định | Chọn chạy thêm | Đạt ở lượt build |
|---|---:|---:|---:|---:|---:|
| workspace | 71 | 7 | 64 | 1 bài Registry tạm | 65/65 |
| phone_browser | 37 | 4 | 33 | 2 bài Java và Chrome | 35/35 |

Ba bài kiểm tra gói phát hành được chạy riêng sau khi ký. Một số test dùng chung được biên dịch vào cả hai binary qua include!(). Do đó, 65 và 35 là số lượt theo từng bộ. Đếm khai báo trực tiếp trong source có thể cho kết quả khác. Các bài cần IIS hoặc máy chủ DB riêng nằm ngoài đợt nghiệm thu này.

## 4. Nhận diện bản đã kiểm tra

Đã đối chiếu lại SHA-256 của ba tệp trên máy phát triển. Reviewer cần có hai bản cài tương ứng để xác minh độc lập EXE và APK.

| Tệp | SHA-256 |
|---|---|
| WorkSpace-source-clean.zip | `672B1F00FA99D4969DD4AB4D2AE8433B154DE797CC6B3CA3B4A7FA1E91BDCD29` |
| WorkSpace.exe | `ACA7884BD21F743DA3E6E832587A437465D586FA8F05A486719C6C32CB5922F4` |
| PhoneLink-1.0.0.apk | `07B42815A7AFD448B281E01EFFCEB8447F766FA89D54F785F7321CC02816D117` |

## 5. Đề xuất thứ tự xử lý và nghiệm thu

| Đợt | Phạm vi | Tiêu chí xác nhận |
|---|---|---|
| A | LAN/VPN, sticky restart, pad và marker | Giữ đúng lựa chọn tự kết nối và chạy nền. Bỏ thao tác trễ vẫn giữ phiên. Quay lại thư mục cũ không gửi trùng. |
| B | Quyền cửa sổ, CSP, lọc bí mật và ZIP | Click-test Screen/Studio trong EXE thật. Kiểm tra từ chối lệnh ngoài quyền và rà soát đầu ra với dữ liệu giả. |
| C | Recovery, hủy, chọn lại nơi lưu, quota, executor và Activity | Không tái sử dụng phần đã hủy. Chọn lại đích với cache đã tải. Xác minh dữ liệu cũ và đo độ trễ khi truyền đồng thời. |
| D | Cập nhật, hồi quy và đóng gói | Thử tạo phiên trong lúc cập nhật, lỗi khởi động, thoát bình thường và rollback trên Windows. Đối chiếu hash của bộ bàn giao mới. |

Đề nghị reviewer phản hồi theo số nhóm tại mục 2, kèm bước tái hiện, môi trường, kết quả mong đợi và kết quả quan sát. Ưu tiên bằng chứng trên Android và Windows WebView2 cho các tình huống còn mở.
