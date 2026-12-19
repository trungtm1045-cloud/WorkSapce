# AI Hub 1.1.0 · Bản Hub sau đợt E

Bản thử cá nhân trên Windows. [Hướng dẫn bản E](AI-HUB-C-D-R-E.md) mô tả các bước cơ bản. Các thay đổi dưới đây áp dụng cho thư mục `dist/1.1.0-Hub`.

## Dùng thử trong một phòng

1. Mở AI Hub, chọn dự án và phòng, lưu memo, chọn bot có quyền đọc. Trong Source, chọn file rồi lập đồ thị. Chọn một nút để đổi tâm, xem cạnh và kết quả liên quan. Dùng nút cộng trừ để phóng to hoặc thu nhỏ. Sơ đồ hiển thị tối đa 22 nút trong hai bước. Danh sách bên dưới cho biết chiều quan hệ.
2. Tạo chat ở chế độ **Theo memo mới**. Bật Graphify trong chat nếu muốn gợi ý theo câu hỏi. Tối đa 5 symbol, mỗi symbol tối đa 3 quan hệ. Backend xét tên hàm, đường dẫn và loại mẫu nghi chứa bí mật. Người dùng duyệt lại nội dung trước mỗi lần gửi. Chat riêng và memo cố định không được tự nạp đồ thị. Lựa chọn theo chat chỉ giữ trong phiên. Ngữ cảnh đã gửi có thể còn trong thread ở nhà cung cấp.
3. Khi file thay đổi, lập lại đồ thị. Với cùng tập đường dẫn trong cùng phòng, Hub phục hồi cache AST cho Graphify tự kiểm tra. Cache giữ một tập gần nhất trong RAM, bảo vệ DPAPI. Số mục cache là số đã phục hồi, không đảm bảo mọi mục được tái sử dụng. Graphify vẫn tính lại liên kết và kết quả toàn tập. Không có tác vụ tự quét khi mở máy.
4. Trong Điều phối, nhập mục tiêu, phạm vi và chọn **Chia thành 3 việc**. Ba nháp nối tiếp là phân tích, công việc chính và kiểm thử. Đây là mẫu phân rã theo quy tắc, cho xem các bot đề xuất. Chọn lại người nhận trước khi giao.
5. Với repo Git tin cậy, **+ Worktree** hiển thị HEAD, nhánh mới dạng codex/tên và đường dẫn cạnh repo. Xác nhận mới tạo. Không mang thay đổi chưa commit sang worktree mới. Dùng Projects để thêm thư mục này. Hub không xóa worktree tự động. Khi giao việc ghi, ghi lại HEAD. **Kiểm tra diff** đọc thống kê Git và các file hoặc thư mục chưa theo dõi, đánh dấu ngoài phạm vi đã khai báo. Tối đa 500 dòng. Thay đổi đã có từ trước cũng có thể xuất hiện. Kiểm tra diff chi tiết trong Git trước khi tích hợp.
6. **Bản giao → Nháp chat** cho việc đã giao, đang nhận hoặc đang làm. Chọn đúng bot, model và duyệt từng lượt. Liên kết thuộc lượt đầu tạo từ nháp. Các lượt tiếp theo trong chat không tự nhận là kết quả công việc. Có thể chạy song song theo giới hạn tài khoản đã thiết lập. Mở lại bảng để xem trạng thái từng lượt. Cập nhật khoảng 3 giây khi có lượt chạy. Kết quả rút gọn 4.000 ký tự, xem toàn văn trong chat.
7. Chuyển sang **Chờ review**, dùng nút Review theo bot để tạo yêu cầu độc lập có kèm kết quả gần nhất. Kiểm tra dữ liệu trước khi chuyển cho người khác. Người dùng xác nhận từng reviewer, khai báo kiểm thử và có thể cho điểm 1–5. Kết quả lỗi chặn hoàn tất. Xác nhận thủ công có thể dùng cho review ngoài Hub. Hai bot có thể thuộc cùng một tài khoản. Chọn tài khoản khác nếu cần đánh giá độc lập.
8. Khi bật học, gợi ý dùng điểm tự chấm, tình trạng test, số lần trả sửa và tải của bot. Thời gian từ giao đến hoàn tất bao gồm cả chờ người dùng. Thời gian từng lượt AI hiển thị riêng. Không tự kết luận chất lượng chỉ từ tốc độ.
9. Kho repo nối kết quả đánh giá với danh sách repo, commit nếu đã kiểm chứng, ngày push, model và phiên bản tiêu chí. Đánh giá nhóm được hiển thị dưới từng repo liên quan. Nếu cả tập commit khớp kết quả đã hoàn tất trước đó, Hub hỏi trước khi tạo nháp mới. Các thẻ cho xem tối đa 6 lượt trên 150 liên kết gần đây trong phòng. Không cài hoặc chạy code từ repo tìm được.

## Dữ liệu và giới hạn

[Migration v6](../src-tauri/src/ai_hub/flow.sql) lưu liên kết được bảo vệ với từng lượt chat và thời điểm kết thúc. Hub tạo snapshot trước khi nâng kho cũ. Không mở kho v6 bằng bản cũ. Khi quay lại bản trước, giữ bản sao đầy đủ kho hiện tại rồi dùng snapshot đúng phiên bản, cùng tài khoản Windows, sau khi thoát ứng dụng. Không đồng bộ ngược dữ liệu.

Các thao tác với Git do người dùng chủ động thực hiện. AI không được tự dùng shell, ghi file, merge hoặc push. S07 chưa chứng minh cách ly file. S09 vẫn hoãn để giữ đăng nhập A/B. API tính phí mặc định tắt. Khi hết hạn mức, giữ trạng thái chờ. Không tự chuyển tài khoản. MCP chỉ cấp quyền trên gói đã duyệt theo [quy trình ghép](AI-HUB-B.md).
