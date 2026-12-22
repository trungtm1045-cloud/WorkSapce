# AI Studio · Nhiều file và kho dùng chung

Bản thử WorkSpace Windows 1.1.1. Tài liệu bổ sung cho [đợt 2–3](AI-STUDIO-PHASE-2-3.md) và [thiết kế v2.1](AI-STUDIO-DESIGN-V2.1.md). Phần nhiều file thay giới hạn một file của bản thử trước.

## Thử song song

1. Chọn dự án và nhập tối đa 12 đường dẫn tương đối, mỗi dòng một file. Ví dụ trong monorepo, nhập đường dẫn tính từ thư mục dự án đã chọn. WorkSpace sẽ tính đường dẫn tương ứng từ gốc Git.
2. Xem file gốc và chuyển file bằng ô chọn. Chỉ nhận file văn bản UTF-8 được hỗ trợ, tối đa 64.000 byte mỗi file. Đường dẫn trùng, đường dẫn cha, thư mục ẩn và liên kết con bị chặn. Khi có file chưa commit hay đang sửa, cả nhóm chỉ xem được.
3. Tạo hai worktree cùng commit. Chọn cặp tài khoản và xem trước toàn bộ yêu cầu. Nhiều file dùng một đối tượng JSON có đường dẫn làm khóa, toàn bộ nội dung làm giá trị. Nếu vượt 32.000 byte sau khi ghép, hãy giảm số file. Kiểm tra bí mật và nội dung bị che trước khi gửi.
4. Chuyển file trong từng cột để sửa độc lập. Đề xuất thừa hoặc thiếu đường dẫn sẽ không nạp. Xem câu trả lời gốc qua Hội thoại nếu JSON sai. Ghi vào worktree lưu cả nhóm của cột đó. Bản gốc đưa cả nhóm về bản ban đầu trong trình soạn trước khi ghi.
5. Duyệt lệnh chạy trên hai bản. npm ci, npm test, node --test, dotnet restore, dotnet test và cargo test chỉ dùng cho dự án tin cậy. Lệnh có quyền Windows của người dùng và có thể truy cập mạng. Chỉ nội dung các file đã chọn được đối chiếu với kết quả kiểm thử.
6. Duyệt diff rồi áp dụng một phương án. WorkSpace kiểm tra HEAD, trạng thái Git, mã băm và nội dung trước khi ghi. Nếu file sau gặp lỗi, app thử khôi phục các file đã ghi theo thứ tự ngược. Nếu gặp lỗi rollback, giữ nguyên worktree, kiểm tra từng file với Git trước khi tiếp tục. Không bảo đảm ghi nguyên tử khi máy mất điện hoặc bị kết thúc giữa chừng.
7. Hoàn tác chỉ thực hiện khi nội dung còn đúng bản đã áp dụng và không có thay đổi staged trong nhóm. Khi xung đột, giữ thay đổi của người dùng. Làm mới để so sánh. Dọn worktree chỉ sau khi kiểm tra cả hai cây sạch.

Chưa hỗ trợ thêm, xóa, đổi tên file, file nhị phân hoặc trộn từng phần từ hai bản. Phiên một file cũ vẫn dùng định dạng văn bản ban đầu.

## Kho dùng chung

### Skills · MCP · Memo

Chọn Dùng chung hoặc một dự án. Nhập văn bản hoặc đọc SKILL.md, JSON phản hồi tools/list. Chọn một mô tả MCP để lấy tên, mô tả và tên tham số. Trường lệnh và môi trường trong JSON không được nhập. Chỉ khi bấm Lưu mới ghi vào library.sqlite trong studio-v2. Nội dung được bảo vệ qua DPAPI của tài khoản Windows. Bản ghi có số phiên bản để tránh ghi đè thay đổi từ bản cũ.

Thêm vào bản nháp cho xem trước rồi đưa văn bản vào phiên đang chọn. Chỉ bấm Gửi mới bắt đầu lượt chat. Phạm vi dự án dùng để lọc thư viện, không phải cơ chế phân quyền giữa người dùng. Kho MCP quản lý mô tả ngoại tuyến, chưa khởi động server hoặc thực thi công cụ.

### GitHub

Danh sách gợi ý có sẵn dùng ngoại tuyến. Tìm trên GitHub gửi từ khóa do người dùng nhập tới API công khai, loại fork và repo lưu trữ, lấy tối đa 30 kết quả theo cập nhật gần đây. Không gửi đường dẫn dự án hoặc khóa tài khoản. Xếp hạng cục bộ là gợi ý, không chứng nhận an toàn.

| Tiêu chí | Điểm tối đa |
|---|---:|
| Khớp từ khóa trong tên, ngôn ngữ hoặc mô tả | 30 |
| Số sao theo thang logarit | 35 |
| Có lần push trong 180 ngày | 20 |
| Có định danh giấy phép | 10 |
| Số fork theo thang logarit | 5 |

Đánh giá bằng AI chỉ gửi metadata của các repo đã chọn sau khi duyệt nội dung, hồ sơ, model và một lượt thuê bao. Chưa xác định được USD trước khi chạy. Không tự dùng API trả phí. Liên kết repo mở trong khung Web riêng khi bấm, không tự lấy nội dung trang vào chat.

### Graphify

Chọn dự án, nhập tối đa 100 đường dẫn, mỗi dòng một file, tổng cộng tối đa 2 MB và 64.000 byte mỗi file. Công cụ sao chép file sang thư mục tạm, chạy Graphify update với --no-cluster, đọc graph.json và hiển thị tối đa 1.000 quan hệ đầu để lọc. Giới hạn 90 giây. Dùng bản cài tại %LOCALAPPDATA%/WorkSpace-Graphify/venv/Scripts/graphify.exe. Chỉ phân tích AST, không chạy LLM, không tự đưa kết quả vào bộ nhớ hay chat. Quan hệ có thể thiếu nếu không chọn đủ các file liên quan.

## Kiểm chứng

- Rust với Git thật trong thư mục tạm kiểm tra repo ngoài Git, monorepo, một file, hai file, thay đổi nằm ở file thứ hai, hoàn tác, đường dẫn ngoài danh sách, khôi phục và dọn cây sạch.
- Kiểm tra Graphify cục bộ với hai hàm Python và tìm kiếm GitHub công khai với từ khóa typescript. GitHub cần mạng.
- Chrome ở 984 và 1664 px dùng dữ liệu giả lập. Kiểm tra chọn file, hủy trước khi gửi, HTML không tin cậy, loại lệnh và biến môi trường khi nhập MCP, bắt buộc chọn model và duyệt riêng trước khi đánh giá, không tự ghi thư viện.
- Đợt này không gửi thêm lượt thuê bao. Chưa nghiệm thu câu trả lời nhiều file từ tài khoản thật hoặc chấm repo bằng model thật. Bài hai AI thật ở báo cáo trước dùng một file.

- Cả sáu lệnh thử đã đạt trên fixture cục bộ. Bài .NET dùng SDK 11 và xUnit từ cache NuGet của tài khoản Windows. Đây là kiểm tra lệnh riêng trên dự án mẫu, không khẳng định mọi dự án đều có thể chạy song song.
