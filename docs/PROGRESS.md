# Tiến độ WorkSpace · 1.0.7

Đã phát hành [1.0.7 Personal](RELEASE-1.0.7.md). Xem [các mốc 1.0.1–1.0.7](../CHANGELOG.md) và [cách sử dụng](WORKSPACE-1.0.x.md).

- Đã bàn giao Projects, Git nhiều kho, API Client và nhóm Hỗ trợ. Android đồng bộ phiên bản 107.
- Đã sửa tên 5 tệp trong tag cập nhật, tải lại từ GitHub và xác minh chữ ký cùng SHA-256. Script đóng gói trong cây làm việc đã có bước kiểm tra từng tên. Bản source được gắn tag trước khi sửa script.
- Còn mở bước thay EXE trên máy dùng bản cũ, kiểm tra WebView2 và dịch vụ thật. Theo dõi tại [danh sách nghiệm thu](RELEASE-1.0.7.md#nghiệm-thu-còn-mở).

## Nhật ký đến 17/12/2026

WorkSpace 1.0.0 chạy trên Windows với Tauri 2 và Rust. Xem [hướng dẫn cập nhật trực tiếp](UPDATES.md).

## Thay đổi ngày 17/12

- [PhoneLink 1.0.0](PHONELINK.md) · Thu hồi quyền trực tiếp khi đổi phiên, tách quét sao lưu Android khỏi kết nối và phục hồi Quick Share sau mất mạng ngắn.

- **0.9.0 · PhoneLink** — iOS Companion hỗ trợ ảnh QR, đổi IP có xác minh, gửi nhận theo phần, lịch sử văn bản và ReplayKit theo quyền. Quick Share web có hàng đợi nhiều tệp. Đã thử giao thức iPhone mô phỏng trên Windows, chưa biên dịch hoặc ký iOS. [Hướng dẫn](PHONELINK.md).

## Thay đổi ngày 16/12

- **0.8.0 · PhoneLink** — Gộp studio camera/mic Android, chuột PC được duyệt theo phiên và mở lại ghép đôi qua VPN riêng. [Cách thử và giới hạn](PHONELINK.md). Không cài trình điều khiển ảo, VPN hay mở cổng router.

- **0.7.0 · PhoneLink** — Gộp các mốc 0.6.1–0.7.0. Điều chỉnh nhịp kiểm tra trạng thái, quản lý tệp có xác nhận, sao lưu một chiều, ghim clipboard, điều khiển nhạc theo phiên, cuộn và tùy chọn độ trễ thấp. [Hướng dẫn và giới hạn](PHONELINK.md).

- **0.6.0 · PhoneLink** — Tìm theo tên trong thư mục Android, lọc theo loại, sắp xếp trước khi chia trang, quay về thư mục cha qua đường dẫn. Xem ảnh tối đa 960 px, chọn tệp trên trang và xác nhận gửi bản gốc tại điện thoại. Xem [cách thử](PHONELINK.md).

- [PhoneLink 0.5.5](PHONELINK.md) · Trung tâm quyền riêng tư theo thiết bị, lịch sử thao tác tại PC, đóng phiên khi lưu quyền và cập nhật APK từ gói phát hành đã ký.

- [PhoneLink 0.5.4](PHONELINK.md) · Bật hoặc gỡ Gửi đến PhoneLink từ Explorer theo tài khoản Windows. Mở QR, chọn tệp hoặc thư mục từ khay hệ thống. Xem trước, loại mục trùng và xác nhận thiết bị trước khi gửi.

- [PhoneLink 0.5.3](PHONELINK.md) · Truyền tệp khi thu nhỏ Android theo lựa chọn, tạm dừng hàng đợi từ thông báo, nối tiếp upload sau khi mở lại WorkSpace và thả tệp từ các trang trong cửa sổ chính.

- [PhoneLink 0.5.1 và 0.5.2](PHONELINK.md) · Tự nối lại trên card mạng đã chọn, chẩn đoán kết nối, điều khiển H.264 theo phiên và tự điều chỉnh chất lượng. Bàn giao chung ở 0.5.2.

- [PhoneLink 0.5.0](PHONELINK.md) · Android chia sẻ hình ảnh H.264 qua WSS, tối đa HD hoặc Full HD. Windows ưu tiên giải mã phần cứng. Chế độ chuột tiếp tục dùng JPEG.

- [WorkSpace và PhoneLink 0.4.8](UPDATES.md) · Ký manifest, xác minh cập nhật, tách cấu hình Personal và Production, cố định khóa Android cho bản Personal. Chưa có chứng thư Authenticode.

- [PhoneLink 0.4.7](PHONELINK.md) · Tìm và đánh dấu thông báo trên PC, trả lời qua quyền riêng của phiên Android, cảnh báo pin yếu, sạc đầy và ngắt sạc. Cần nghiệm thu trên máy thật.

- [PhoneLink 0.4.4–0.4.6](PHONELINK.md) · Quản lý 8 thiết bị, chẩn đoán, clipboard, thư viện theo quyền và khôi phục tệp trên Android. Chưa nghiệm thu điện thoại thật.

- [PhoneLink 0.4.2 và 0.4.3](PHONELINK.md) bổ sung màn hình chờ Android, ảnh nền, đồng bộ sự kiện qua WSS và thống kê phiên. Đã build EXE và APK 0.4.3. Chưa đo pin trên máy thật.

- [PhoneLink 0.4.1](PHONELINK.md) cải thiện đồng bộ nền, tìm lại máy tính sau thay đổi mạng, trạng thái nghỉ và chẩn đoán quyền Android. Cần đo trên thiết bị thật.

- [PhoneLink đợt 8](PHONELINK.md) bổ sung máy khách iOS thử nghiệm, Share Extension, ReplayKit và kiểm tra BLE cho ANCS. Windows và Android 0.4.0 đã build. Còn kiểm thử Xcode, Safari và iPhone thật.

- [PhoneLink đợt 7](PHONELINK.md) chạm và vuốt theo quyền từng phiên, xử lý xoay, lựa chọn card mạng USB hoặc Wi-Fi và thử QUIC trên loopback.

- [PhoneLink đợt 6](PHONELINK.md) mở cửa sổ ghim xem Android, tùy chọn âm thanh ứng dụng và dừng từ hai đầu. Xác nhận lại từng phiên.

- [PhoneLink đợt 5](PHONELINK.md) chia sẻ URL LAN, tệp project, phản hồi API, kết quả DB, ghi chú và log. Android nhận trạng thái build theo project.

- [PhoneLink đợt 4](PHONELINK.md) cập nhật pin, sạc, thông báo theo ứng dụng và kết nối nền tự chọn trên Android. Giữ ghép nối cũ, tắt chia sẻ thông báo mặc định.

- PhoneLink 0.2.2 có hàng đợi, ZIP thư mục, chia sẻ Android, clipboard thủ công và truyền từng phần kiểm tra SHA-256. Xem [hướng dẫn](PHONELINK.md).

- [PhoneLink đợt 1 và Quick Share](PHONELINK.md) cho phép tạo phiên HTTPS tạm, duyệt thiết bị và chia sẻ file, văn bản trong LAN.
- Đợt 2 (0.2.1) bổ sung APK Android ký thử, ghép bằng QR, thiết lập quyền, tự nối lại khi mở app, thu hồi khóa. Xem [hướng dẫn](PHONELINK.md).

- PostgreSQL hiển thị cây database → schema → bảng khi bật Show all. Đã thử chuyển qua lại hai database, đọc bảng, kiểm tra lỗi tên trống và sai, ngắt toàn bộ phiên trên PostgreSQL 18.6 tạm. Đã ẩn lựa chọn TLS riêng cho PostgreSQL.
- Form PostgreSQL đặt Database và Show all cùng hàng, bỏ hộp chọn xác thực. Kiểu nhập còn Host và cổng hoặc URL / JDBC. Hồ sơ PgPass cũ vẫn dùng được.
- PostgreSQL hỗ trợ PgPass và Show all databases. Báo riêng trường hợp máy chủ từ chối TLS. Đã kiểm tra SCRAM trên PostgreSQL 18.6 tạm, lưu hồ sơ không chứa mật khẩu và chuyển giữa hai database.

- Khi WorkSpace chạy IIS Express, app gửi GET tới trang gốc trên localhost, chờ đọc xong phản hồi 2xx và chấp nhận chuyển hướng hoặc yêu cầu xác thực (3xx, 401, 403). Lỗi khác sẽ ghi log và thử lại. Uptime vẫn tính từ lúc tạo tiến trình. Thời gian khởi động đo tới lúc server phản hồi, không tính thời gian trình duyệt dựng giao diện.
- Gỡ Hạ tầng, Dịch vụ, MariaDB, SQLite, ClickHouse và DuckDB. Không xóa dữ liệu hoặc hồ sơ đã lưu.
- 34 bài Rust mặc định và bài IIS Express riêng đạt. Trên EXE thử, website ASP.NET chờ 4 giây vẫn hiển thị Đang khởi động cho đến khi trả HTTP 200.

## Thay đổi ngày 15/12

- [Đợt 7](PHASES.md#đợt-7) thêm kết nối Oracle, ClickHouse và DuckDB trong Database Explorer. Đã thử file DuckDB thật, HTTP ClickHouse giả lập và xử lý khi thiếu Oracle Instant Client. Cần đối chiếu trên server Oracle và ClickHouse thật.
- [Đợt 6](PHASES.md#đợt-6) thêm mục Công cụ gồm Developer Tools, Log Viewer và Port Manager. Việc lấy mẫu các tiến trình mở cổng chỉ chạy khi mở tab hoặc yêu cầu làm mới.

- [Đợt 5](PHASES.md#đợt-5) thêm API Client và Swagger Explorer. Chọn project hoặc Request tự do, cấu hình Local, Dev, Test và Production riêng. Đọc Swagger 2.0 và OpenAPI 3.x từ URL hoặc file. Có xác nhận khi gửi request ghi hoặc gửi từ Production.

- [Đợt 4](PHASES.md#đợt-4) thêm trang Dịch vụ cho RabbitMQ, Kafka, MinIO, Elasticsearch và OpenSearch. Hồ sơ dùng Windows DPAPI. Mở trang chỉ nạp danh sách cục bộ. Chọn kết nối để truy cập server.

- Thêm biểu tượng khay hệ thống. Nút × mặc định ẩn cửa sổ chính. Mở EXE lần nữa hoặc nhấp biểu tượng để tiếp tục phiên cũ. Menu chuột phải có lệnh thoát. Khi thoát, WorkSpace chờ lưu bản nháp SQL.
- Doctor hiển thị 17 logo cục bộ, hướng dẫn và liên kết chính thức. 16 logo từ [Devicon v2.17.0](https://github.com/devicons/devicon/tree/v2.17.0/icons) dùng [giấy phép MIT](../ui/vendor/db-icons/LICENSE.txt). Logo uv từ [Astral](https://github.com/astral-sh/uv/blob/main/docs/assets/logo-letter.svg).
- Đã thử 6 project trong 3 repo Git cục bộ và ghi nhận 3 lần đọc trạng thái. 10 sự kiện lấy nét liên tiếp không tạo thêm lượt quét. Đã kiểm tra mở lại EXE vẫn giữ nguyên phiên và tắt chạy nền để đóng cửa sổ. Kiểm thử Rust đạt 30 bài, bỏ qua 4 bài cần môi trường riêng.

- [Đợt 3](PHASES.md#đợt-3) thêm trang Hạ tầng cho Windows Services, IIS, Docker và Compose. Chỉ tải khi mở trang, có lọc trạng thái, tìm kiếm, đọc log và xác nhận thao tác trên từng mục.

- [Đợt 2](PHASES.md#đợt-2) mở rộng nhận diện Spring Boot, Kotlin, FastAPI, Flask, Django, Angular, Vue, Nuxt, NestJS, Laravel và Flutter. Quét lại thư mục gốc để cập nhật dự án cũ.
- [Đợt 1](PHASES.md) bổ sung MySQL, MariaDB, MongoDB và SQLite. Xem [phạm vi từng driver](CONTRACT.md#driver-đợt-1).
- Nhận diện IIS Express qua launchSettings, csproj, csproj.user và website ASP.NET có Web.config cùng Global.asax, Default.aspx hoặc App_Code. Khi có cả profile Project và IISExpress, giữ lệnh chạy Project. Phiên IIS Express bên ngoài có thể được đối chiếu bằng site hoặc siteid trong applicationhost.config. Mở lại **Quét** để cập nhật nhãn project đã lưu.

- Database hiển thị logo PostgreSQL, SQL Server và Redis tại danh sách kết nối và trường Loại kết nối. Logo dùng [Devicon v2.17.0](https://github.com/devicons/devicon/tree/v2.17.0/icons), có [giấy phép kèm theo](../ui/vendor/db-icons/LICENSE.txt).
- Header cố định khi cuộn. Một nút mở/thu schema, chỉ mở trường theo từng bảng. Bấm dòng, Ctrl/Shift + bấm hoặc Ctrl+A để chọn. Sao chép, xuất JSON/XML/CSV/TSV và in có tùy chọn tên cột, phạm vi chọn, hiển thị hoặc kết quả gốc đã tải. Menu cột hỗ trợ sắp xếp, lọc và thay thế cục bộ. Redis có thêm định dạng JSON và giải mã URL/Base64.
- Khi kết nối lại, app khôi phục tab SQL, nội dung, tên, trạng thái ghim và tab bảng. Bản nháp được mã hóa theo tài khoản Windows. Bấm **Tải lại** trên tab bảng để đọc dữ liệu. Truy vấn cũ không tự chạy.
- Redis hỗ trợ TCP thường cho IPv4 riêng khi người dùng chọn và xác nhận rõ ràng. Không tự chuyển sang TCP thường khi TLS lỗi. Xem [hướng dẫn Redis](CONTRACT.md#redis).

- Git kiểm tra lần lượt từng repo, ưu tiên project đang chọn. App chờ ít nhất 650 ms giữa các repo và dùng lại kết quả trong 60 giây khi lấy nét. Khi cửa sổ mở, app kiểm tra định kỳ mỗi 5 phút. Khi ẩn vào khay, app tạm dừng lượt kiểm tra mới. App không tự pull. Khi có commit cần kéo, app hiện số lượng trên dòng dự án và thông báo một lần cho mỗi mã commit mới trong phiên. Nếu fetch lỗi, số liệu chỉ phản ánh dữ liệu cục bộ.
- Các vùng thao tác dùng chung [Context Menu](CONTEXT-MENU.md). Vùng trống vẫn ẩn menu mặc định của WebView2 trên cửa sổ chính và ghi chú ghim.

- CPU trong bảng, Inspector và biểu đồ là tỷ lệ trên tổng năng lực CPU của máy. Một luồng bận hoàn toàn trên máy có 8 CPU logic tương ứng khoảng 12,5%. Header chỉ cộng các project đang theo dõi. Cây project con có dòng riêng được tách ra để tránh cộng hai lần.
- App kiểm tra bản portable sau 5 giây và mỗi 6 giờ. Chọn **Cập nhật ngay** trên thông báo hoặc vào **Settings → Kiểm tra cập nhật**. Chọn **Để sau** để ẩn thông báo của phiên bản đó trong phiên hiện tại.

### Kiểm thử 0.1.1

- 17 bài test release đạt, gồm IIS Express, kiểm tra tag, SHA-256 và khôi phục EXE khi khởi chạy lỗi. Bỏ qua 2 bài cần dịch vụ database thật.
- Với một tiến trình Node tạo tải, các mẫu CPU sau mẫu khởi tạo nằm trong khoảng 7,72–8,23%. CPU tính từ thời gian xử lý của Node là 8,01%.
- Trên bản sao EXE, dùng repo Git tạm có tag giả lập 0.1.2 chứa cùng EXE để thử thông báo và nút cài đặt. Phiên cũ thoát, tạo được bản sao lưu và mở tiến trình mới. Chưa phát hành tag lên GitHub.

## Chức năng đã có

| Khu vực | Phạm vi |
| --- | --- |
| Projects | Quét dự án .NET, Go, Rust và JavaScript, chạy hoặc dừng theo nhóm, theo dõi CPU, RAM, port và log. |
| Go | Nhận diện package main ở thư mục gốc, trong cmd hoặc một thư mục con duy nhất của cmd. Nếu có nhiều entry point, kiểm tra lệnh Run của project và chọn đúng ứng dụng. |
| Công cụ | Xem trạng thái Git, mở terminal nhiều tab và kiểm tra toolchain qua Doctor. |
| Kết nối | Kết nối trực tiếp PostgreSQL, SQL Server và Redis. Quét cấu hình backend từ .env và appsettings.json, chọn kết nối, kiểm tra đăng nhập và lưu thông tin với Windows DPAPI. |
| SQL | Duyệt schema, bảng, view và cột. Xem dữ liệu theo trang, mở chi tiết ô, chạy SQL với gợi ý và lệnh tắt tùy chỉnh. |
| Redis | Tìm key bằng SCAN, xem kiểu, TTL và giá trị. Trình duyệt Redis chỉ hỗ trợ đọc. |

## Dùng nhanh

1. Vào **Database**, chọn cấu hình đã lưu hoặc quét backend. Kiểm tra host, port và tên database trước khi kết nối. Dịch vụ DB cần chạy tại địa chỉ đã chọn.
2. Bấm **＋ SQL** hoặc **Ctrl + Alt + Q** để mở truy vấn mới. Gõ `ssf` rồi bấm Tab để chèn mẫu SQL. Dùng **Ctrl + Space** để gọi gợi ý.
3. **Ctrl + Enter** chạy ngay phần SQL được chọn hoặc toàn bộ nội dung nếu không chọn đoạn nào. Lệnh có thể thay đổi dữ liệu theo quyền của tài khoản.
4. Nhấp đúp vào bảng để mở tab dữ liệu. Nhấp đúp lại để quay về tab đó. Mỗi tab giữ bản nháp, kết quả, vị trí cuộn và trang đang xem trong phiên.

## Giới hạn và việc cần kiểm tra tiếp

- Các tab cùng kết nối dùng chung transaction. Đóng tab không hủy lệnh đã gửi. Kết nối lại để mở các tab và bản nháp đã mã hóa. App không lưu kết quả và không tự chạy lại SQL.
- SQL Console cho chọn 500, 1.000 hoặc 5.000 dòng mỗi bộ kết quả. Với bảng lớn, dùng LIMIT hoặc TOP và ORDER BY.
- Áp dụng DATABASE_URL khi chạy project hiện chỉ hỗ trợ PostgreSQL.
- Đã thử trên EXE với PostgreSQL 18.6 bằng truy vấn chỉ đọc. Đổi tab khi truy vấn đang chạy trả kết quả về đúng tab. Đã kiểm tra giữ bản nháp, bộ kết quả thứ hai, vị trí cuộn, kích thước trang và mở lại bảng không tạo tab trùng.
- Cần kiểm tra lại luồng nhiều tab trên SQL Server và duyệt Redis sau các thay đổi giao diện mới nhất.

## Build và kiểm thử

Chạy tại thư mục gốc trong PowerShell. Đóng phiên WorkSpace đang chạy trước khi cập nhật EXE.

```powershell
cargo test --locked --manifest-path src-tauri/Cargo.toml
./build-release.ps1
```

Script đối chiếu SHA-256 sau khi cập nhật một file `WorkSpace.exe` tại thư mục gốc. Git bỏ qua EXE và log cục bộ. Nếu chỉnh trình soạn SQL, build lại CodeMirror theo [README](../README.md) trước khi build ứng dụng.

Xem [hướng dẫn Database](CONTRACT.md#database) và [đặc tả dự án](SRS.md).
