# Công cụ WorkSpace 1.2.1

Mở **Hỗ trợ → Công cụ**. Tìm theo tên hoặc mô tả, đánh dấu sao để ghim. Danh sách gần đây và yêu thích lưu cục bộ theo mã công cụ. Tên PowerToy giữ tiếng Anh, mô tả theo ngôn ngữ giao diện.

- Smart Input nhận diện dữ liệu và gợi ý công cụ xử lý tại máy. JSON Editor & Viewer hỗ trợ định dạng, thu gọn và xem cây.
- JSON to Class sinh mã mẫu C#, TypeScript, Java, Go hoặc Rust. Kiểm tra lại trường tùy chọn, kiểu null và mảng không đồng nhất trước khi dùng.
- Timestamp Converter hỗ trợ Unix giây và mili giây, UTC và giờ địa phương. Quick Calculator tính biểu thức số học.
- Image Resizer tạo bản tải xuống riêng. Giữ bản gốc nếu cần metadata hoặc ảnh động.
- Project Cleaner quét trực tiếp node_modules, .next, target, bin và obj theo dấu hiệu loại project. Chỉ xác nhận sau khi xem đường dẫn và sao lưu dữ liệu cần giữ. Phải được Git bỏ qua, không có file được theo dõi, dung lượng không đổi và project không được báo đang chạy. Windows có thể không hỗ trợ Thùng rác trên ổ đích.
- Trong PowerToy, bật Mouse Highlighter để đánh dấu click trái và phải. Screen Curtain che vùng đã chọn, nhấp đúp để đóng. Đây là lớp phủ hiển thị, không bảo vệ nội dung khi chia sẻ cửa sổ. File Locksmith dùng Restart Manager để liệt kê tiến trình giữ file, không ép dừng ứng dụng.

## Phát triển

Đăng ký thẻ tại ui/features/tools/tools.js, logic chuyển đổi tại convert.js. Dùng powerCatalog cho công cụ PowerToy, tránh khai báo thẻ trùng. Bổ sung mô tả vào ui/locales và chạy tools/tools.test.cjs, tools/powertoy.test.cjs, tools/i18n.test.cjs. Kiểm thử Windows trong tools/powertoy.test.ps1.

## Windows Search

Với bản portable, đặt shortcut WorkSpace.lnk trỏ đến WorkSpace.exe trong thư mục shell:programs của từng người dùng. Cập nhật đích khi di chuyển EXE. Windows có thể cần thời gian để lập chỉ mục.
