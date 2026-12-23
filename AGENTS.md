# WorkSpace · Điểm vào cho người và AI

Đọc [bản đồ module và UI chung](docs/UI-COMPONENTS.md) trước khi thêm giao diện. Cập nhật bảng đăng ký trong tài liệu đó khi thêm hoặc đổi API dùng chung. Phạm vi của bản thử 1.2.1 ở [ghi chú kiểm thử](docs/PREVIEW-1.2.1.md).

- Tìm implementation bằng tên id, hàm hoặc lệnh IPC trước khi tạo file mới. JS chạy trực tiếp qua script thường và cả file://. Tránh import cần máy chủ khi xem trước.
- Giao diện chung ở ui/components, hạ tầng ở ui/core, nghiệp vụ ở ui/features. ui/app.js còn điều phối và một số màn hình cũ. Đừng tạo bản sao của file đã chuyển.
- Không dựng HTML từ dữ liệu project, SQL, ghi chú hoặc log chưa xử lý. Chỉ dùng icon từ registry nội bộ. Chuỗi giao diện dùng wsT và kiểm tra vi, en, zh, ja.
- Lệnh Rust mới phải có handler, quyền trong src-tauri/permissions/workspace.toml, kiểm tra phạm vi cửa sổ và test. Mặc định chỉ main. Không ghi credential vào log, localStorage, dữ liệu test hoặc git.
- Chạy test tính năng và kiểm tra lazy load, đổi tab, khay hệ thống. Dùng fixture hoặc thư mục tạm. Tác vụ kiểm thử trên tài khoản, database thật và publish cần đúng phạm vi người dùng cho phép.
- Không dọn toàn bộ target. Có SDK và dữ liệu ngoài cache build trong đó.
