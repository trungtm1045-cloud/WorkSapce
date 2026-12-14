# Tiến độ WorkSpace · 14/12/2026

WorkSpace 0.1.0 chạy trên Windows với Tauri 2 và Rust. Bản này bổ sung Database Explorer và cải thiện cách chọn lệnh chạy dự án Go.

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

- Các tab cùng kết nối dùng chung transaction. Đóng tab không hủy lệnh đã gửi. Khi ngắt kết nối hoặc thoát app, bản nháp và kết quả không được khôi phục.
- SQL Console hiển thị tối đa 500 dòng mỗi bộ kết quả. Với bảng lớn, dùng LIMIT hoặc TOP và ORDER BY.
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
