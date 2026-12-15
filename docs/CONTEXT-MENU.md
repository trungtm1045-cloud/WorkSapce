# Menu chuột phải trong WorkSpace

Nhấp chuột phải trực tiếp vào đối tượng cần thao tác. Dùng ↑ ↓ để di chuyển, → ← để mở hoặc quay lại từ menu con, Enter để chọn và Esc để đóng. Các mục màu xám chưa áp dụng được với đối tượng hiện tại.

| Vị trí bấm | Thao tác |
|---|---|
| Dòng Projects | Chạy, dừng, chạy lại, sửa lệnh, terminal, log, Git, localhost, thư mục, gán nhóm và gỡ khỏi danh sách |
| Tên nhóm trên dòng hoặc bộ lọc nhóm | Gán dự án, đổi tên, chạy hoặc dừng cả nhóm, xóa nhóm và giữ lại dự án |
| Số port | Mở localhost hoặc Swagger, sao chép URL, đổi port và sao chép PID của project |
| Log | Sao chép dòng, sao chép kết quả, lưu file .log, tìm kiếm, lọc lỗi và xóa bộ đệm |
| Nội dung terminal | Sao chép, dán, chọn tất cả, xóa màn hình, chia đôi bằng shell mới và dừng terminal |
| Tab terminal | Đổi tên, mở bản sao cùng shell và thư mục, khởi động lại, đóng một hoặc nhiều tab |
| Git → nhánh | Checkout, Fetch, Pull, Push, tạo nhánh, merge, so sánh, sao chép tên và xóa nhánh local bằng git branch -d |
| Git → commit | Sao chép mã và nội dung, xem diff, so sánh với HEAD, tạo nhánh, checkout detached, cherry-pick, revert |
| Git → Thay đổi / Đã stage → tên file phía trên diff | Xem diff, mở Notepad, sao chép đường dẫn, stage, unstage, bỏ thay đổi chưa stage |
| Database → kết nối | Kết nối, mở dữ liệu, ngắt, test, sửa, nhân bản không kèm mật khẩu, xóa cấu hình |
| Tên bảng / view | Mở dữ liệu, soạn SELECT 1000 dòng hoặc COUNT, tạo mẫu SELECT / INSERT / UPDATE, xem cấu trúc và làm mới |
| Tên cột trong cây | Sao chép tên và kiểu, chèn tên, tạo bản nháp ORDER BY hoặc lọc theo giá trị |
| Ô hoặc tiêu đề cột kết quả | Sắp xếp ASC/DESC, tìm và thay thế tạm thời (Ctrl+F), lọc (Ctrl+F11), so sánh =, <>, >, < theo ô, giá trị nhập hoặc clipboard. Sao chép, xuất, in, xem JSON và bỏ lọc |
| Trình soạn SQL | Chạy phần chọn hoặc toàn bộ truy vấn, định dạng theo hệ quản trị, bật tắt chú thích, sao chép, dán, lưu .sql |
| Tab SQL / dữ liệu | Đổi tên, nhân bản, ghim, đóng tab hoặc đóng các tab chưa ghim. Đóng hết sẽ mở một tab trống |
| Redis → key | Sao chép key, đọc giá trị hoặc JSON trang đầu, xem TTL và tải lại. Redis chỉ đọc |
| Ghi chú | Ghim, đổi tiêu đề, nhân bản, checklist, định dạng và xóa. Nhân bản và xóa thực hiện tại cửa sổ chính |
| Doctor → dòng công cụ | Kiểm tra, cài hoặc nâng cấp qua winget, mở thư mục và sao chép phiên bản |
| Sidebar | Thu gọn, sắp xếp, hiện hoặc ẩn mục và khôi phục thứ tự. Projects luôn khả dụng |

## Lưu ý

- Pull và Push áp dụng cho nhánh hiện tại. Push dùng nhánh cùng tên trên remote đã cấu hình hoặc origin. Merge, cherry-pick và revert có thể gặp xung đột. Xử lý trong terminal trước khi tiếp tục. Bỏ thay đổi chưa stage sẽ ghi đè nội dung bằng bản trong index.
- Mẫu SQL mở trong tab mới. Thay dấu ? bằng dữ liệu phù hợp và kiểm tra điều kiện trước khi chạy. Chọn giới hạn 500, 1.000 hoặc 5.000 dòng trước khi chạy. Khi chạy từ menu trình soạn, câu lệnh được gửi ngay với quyền của tài khoản hiện tại.
- Đóng tab không hủy SQL đã gửi. Trạng thái ghim được giữ khi kết nối lại. Chia đôi terminal tạo một shell độc lập và không sao chép lịch sử lệnh.
- File CSV dùng phạm vi đã chọn, thêm dấu nháy đơn trước ô có thể bị bảng tính hiểu là công thức. File xuất không được mã hóa.

## Mã nguồn

`ui/context-menu.js` xử lý hiển thị, điều hướng, đóng menu và menu con. Đăng ký bằng `ContextMenu.bind(element, event => [title, items])`. Mỗi mục có dạng `[icon, label, commandOrItems, disabled, shortcut, destructive]`. Dùng `null` làm đường phân cách. Từng màn hình tự quyết định thao tác và xác nhận. Lệnh Git theo file, revision, lưu file và mở thư mục công cụ nằm trong `src-tauri/src/menu.rs`.
