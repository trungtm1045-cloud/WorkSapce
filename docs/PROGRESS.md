# Tiến độ WorkSpace · 15/12/2026

WorkSpace 0.1.2 chạy trên Windows với Tauri 2 và Rust. Xem [hướng dẫn cập nhật trực tiếp](UPDATES.md).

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
