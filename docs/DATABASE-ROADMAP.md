# Database Explorer

## Đã triển khai

- Khi xem định nghĩa, chỉ nội dung cuộn theo hai chiều. Tiêu đề và nút Đóng luôn hiển thị.
- Tab bảng và view có nút **Lọc trên server**. Chọn một điều kiện và một cột sắp xếp độc lập. Có thể mở từ menu chuột phải của ô để điền sẵn giá trị. Phân trang và tải lại giữ điều kiện trong phiên. **Đặt lại** quay về trang đầu. Để thứ tự ổn định giữa các trang, ưu tiên sắp xếp theo cột duy nhất. Các mục lọc trong trang vẫn chỉ tác động dữ liệu đã tải.
- Trong tab SQL, **Lịch sử** giữ tối đa 50 lệnh vừa chạy theo kết nối trong RAM, có thời gian, thời lượng, trạng thái, tìm theo nội dung và xóa. Bấm một lệnh để mở bản nháp mới. Bản nháp được lưu theo cơ chế khôi phục tab hiện có. Bật **Lưu lịch sử mã hóa** nếu muốn khôi phục sau khi thoát. Lịch sử dùng chung file DPAPI với bản nháp, tối đa 50 lệnh hoặc 2 triệu ký tự mỗi kết nối. Tắt tùy chọn để bỏ lịch sử khỏi lần lưu tiếp theo.

- Kéo cạnh phải tiêu đề để chỉnh độ rộng, nhấp đúp để vừa nội dung đang hiển thị hoặc dùng Tab rồi ← / → để thay đổi 10 px. Độ rộng được nhớ trong phiên ứng dụng cho tối đa 100 bố cục kết quả.
- Cây hiển thị theo schema và loại đối tượng, có số lượng và ô tìm kiếm. Chỉ các nhóm có đối tượng mới xuất hiện. Nhấp đúp bảng hoặc view để xem dữ liệu. Ctrl + nhấp chèn tên đã kèm schema vào SQL.
- PostgreSQL 11 trở lên hỗ trợ nhóm hàm, thủ tục, trigger, sequence và materialized view. SQL Server có thêm synonym. Định nghĩa hàm, thủ tục và trigger chỉ được yêu cầu khi mở. Sequence và synonym hiển thị thông tin tóm tắt. Quyền tài khoản và giới hạn bộ kết quả ảnh hưởng danh sách.

## Công cụ đã bổ sung

| Tính năng | Cách dùng và giới hạn |
| --- | --- |
| Hủy lệnh | Bấm **Hủy lệnh** trên tab đang chạy SQL, kế hoạch hoặc tải trang. PostgreSQL dùng CancelToken, SQL Server gọi SqlCommand.Cancel. Chờ phản hồi để biết kết quả. Lệnh đã xong hoặc còn xếp hàng có thể không hủy được. Không tự hoàn tác những giao dịch đã commit. |
| Chỉ đọc | Bật trên thanh kết nối. WorkSpace chặn chạy SQL tự do, tạo kế hoạch và ghi qua trình sửa. Vẫn duyệt bảng và dùng bộ lọc được. Nên dùng tài khoản được cấp quyền chỉ đọc trên server ở production. |
| Điều hướng FK | Chuột phải ô trong tab bảng, chọn **Mở dòng liên kết**. Dùng dữ liệu gốc và toàn bộ cột của khóa ghép để lọc tab mới. |
| Sơ đồ ER | Chuột phải bảng hoặc vào **Công cụ**. Xem quan hệ trực tiếp theo từng cặp cột, hướng từ khóa ngoại tới bảng đích. |
| Kế hoạch | Trong tab SQL chọn **Công cụ → Kế hoạch truy vấn ước tính**. Dùng kết nối riêng với EXPLAIN hoặc SHOWPLAN_XML. Chọn một câu lệnh. Không dùng được bảng tạm của phiên gốc. |
| So sánh | Mở hai kết nối SQL. Chọn **So sánh với kết nối khác** trên bảng nguồn. So sánh tối đa 200 dòng mỗi bên theo một cột khóa chính, cùng tên schema và bảng. Khác biệt cách biểu diễn ngày, số hoặc thứ tự chuỗi có thể ảnh hưởng kết quả. |
| DDL | Tạo bản nháp CREATE TABLE có cột, kiểu, mặc định, nullability, PK và FK. Kiểm tra thêm identity, cột tính toán, index, constraint và các thuộc tính riêng của hệ quản trị trước khi dùng. |
| Cây Redis | Nhóm các key đã quét theo dấu hai chấm, tối đa 30 cấp. Bấm **Danh sách** để xem toàn bộ tên key. |
| Data Editor | Chuột phải ô trên tab bảng có PK, chọn **Sửa ô trong database**. Hỗ trợ sửa một ô ngoài PK, xem trước SQL và hủy trước khi ghi. Commit dùng phiên riêng và kiểm tra PK cùng giá trị cũ. Khi cập nhật lỗi hoặc số dòng ảnh hưởng khác 1, giao dịch tự rollback. Không có hoàn tác sau commit. Phân biệt với thay thế tạm trên lưới. |
| Dashboard | **Công cụ → Phiên, khóa và truy vấn đang chạy**. Xem tối đa 500 phiên của DB hiện tại, thời gian chạy, trạng thái chờ, phiên gây chặn và đoạn SQL. Bấm làm mới để lấy ảnh chụp mới. Phạm vi phụ thuộc quyền tài khoản. |

## Hướng mở rộng

- So sánh đầy đủ theo lô và hỗ trợ khóa ghép khi đối chiếu hai database.
- Sửa nhiều dòng trong một giao dịch, hiển thị diff trước khi ghi.
- Biểu đồ lịch sử tải và khóa theo thời gian, sơ đồ nhiều cấp, xuất DDL đầy đủ hơn.

Tham khảo [DataGrip Data Editor](https://www.jetbrains.com/help/datagrip/explore-data-in-data-editor.html), [DataGrip Query History](https://www.jetbrains.com/help/datagrip/find-recent-queries-and-files.html), [DBeaver ER Diagrams](https://dbeaver.com/docs/dbeaver/ER-Diagrams/) và [DBeaver Query Execution Plan](https://dbeaver.com/docs/dbeaver/Query-Execution-Plan/).
