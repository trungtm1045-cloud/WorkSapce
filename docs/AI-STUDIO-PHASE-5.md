# AI Studio · Đợt 5 · WorkSpace 1.1.1

## Bản bàn giao

- [WorkSpace.exe](../WorkSpace.exe) · Release Windows · 17.921.024 byte · chưa ký Authenticode.
- SHA-256 `7D91BE1693ED99EE6978B14BD52956134BA81C6ABB24404830D41734AAB857FB`
- Bản cũ của file gốc được lưu ở src-tauri/target/before-studio5-WorkSpace.exe. Bản WorkSpace-1.1.1-new.exe đang chạy không bị thay. Thoát qua khay trước khi mở EXE mới vì ứng dụng chỉ cho chạy một phiên.

## AI Studio → Tác vụ AI

### Phân vai và lịch chạy

Chọn từ một tới bốn vai trò Planner, Developer, Reviewer, Tester. Mỗi vai dùng một lượt riêng trên Codex A, Codex B hoặc Antigravity Google. WorkSpace ghép chỉ dẫn chuyên môn, mục tiêu chung và phần riêng của từng vai. Xem đủ câu hỏi, đích và số lượt trước khi xác nhận. Nội dung đầu ra của một vai không tự chuyển sang tài khoản khác. Cùng hồ sơ chạy nối tiếp, khác hồ sơ có thể chạy đồng thời. Chỉ chat văn bản, không tự sửa repo, chạy lệnh hoặc phê duyệt quyền.

Để trống giờ để chạy ở nhịp kiểm tra tiếp theo hoặc đặt một lần trong 30 ngày. Ứng dụng cần đang mở hoặc ở khay. Nhịp kiểm tra 5 giây. Máy ngủ hoặc ứng dụng đã thoát sẽ không được đánh thức. Sau khi mở lại, lịch trễ quá 5 phút chuyển sang tạm dừng. Tác vụ đang chạy bị gián đoạn cần xác minh, không tự gửi lại. Một nhóm có ID duy nhất và được lưu trong giao dịch SQLite. Tối đa 20 tác vụ đang chờ, chạy hoặc tạm dừng khi đặt lịch. Xác minh lại danh tính trước khi gửi. Dừng nhóm hủy phần chờ và yêu cầu ngắt phần đã chạy. Nhà cung cấp có thể đã tính lượt.

### Trợ lý ngoài

Dot, Duet, Grok, Gemini, Muse và Claude có thẻ quản lý và hộp thư nhập tay. Với ứng dụng chưa có URL xác định, người dùng tự đặt đường HTTPS chính thức. Xem đích trước khi mở. Không chuyển nội dung chat hoặc token qua URL. Hộp thư không tự đồng bộ, không mạo nhận kết nối chat gốc.

### Sao lưu phiên

Chọn phiên để xuất Markdown hoặc JSON v1. Kiểm tra nội dung trước khi chọn file mới. Bản xuất là văn bản chưa mã hóa và có thể chứa thông tin nhạy cảm do người dùng đưa vào chat. Không đưa thông tin xác thực runtime, quyền, lịch và lệnh thực thi vào schema. JSON hỗ trợ tối đa 200 phiên, 5.000 lượt mỗi phiên và 8 MB. Chọn các phiên muốn nhập, bỏ qua ID đã có. Chỉ phục hồi lịch sử đọc, không khôi phục thread trên máy chủ. Không bao gồm worktree, hộp thư, giá, thư viện hoặc lịch. Kho phiên SQLite cũ được sao lưu trước khi thêm bảng điều phối lần đầu.

### MCP

Chỉ dùng server tin cậy tại 127.0.0.1, cổng 1024–65535, đường /mcp. Hỗ trợ tập con HTTP JSON của giao thức 2025-06-18. Mỗi lần gọi đều cần duyệt. Trước khi gọi, client đọc lại danh mục và kiểm tra dấu nhận dạng mô tả công cụ. Yêu cầu readOnlyHint=true, openWorldHint=false và không khai báo destructiveHint=true. Đây là thông tin do server công bố, không bảo đảm cách ly. Không cho mô hình tự gọi, không ghi phản hồi vào bộ nhớ. Chưa hỗ trợ SSE, stdio, OAuth MCP và phân trang danh mục.

### Claude API

Tách riêng khỏi đăng nhập Claude Code. Mặc định tắt, không có chuyển đổi tự động. Cần khóa API Anthropic và model được cấp quyền. Không gửi khóa vào chat. Nhập đơn giá USD trên một triệu token, giới hạn đầu ra và ngân sách ước tính cho mỗi lượt. Duyệt lần đầu để gửi lịch sử tới count_tokens. Duyệt chi phí lần hai mới gọi Messages. Giá là ước tính theo đơn giá nhập tay, không bảo đảm số tiền thực tế. Hội thoại tạm thời, rời mục sẽ xóa khóa và nội dung khỏi giao diện. Chưa nghiệm thu với khóa tính phí thật.

## Bằng chứng

- Mỗi bên Codex A và Google đã dùng đúng hai lượt qua thuê bao, không gọi API trả phí. Cùng sửa hai file mẫu sum.js và sub.js. Cả hai trả JSON đúng tên file, phép cộng và phép trừ. Đây là bài thử phản hồi backend, không tự chạy mã do model sinh. Luồng ghi, xung đột và hoàn tác nhiều file dùng repo fixture độc lập.
- Đặt lịch vai Tester trên Codex A, thoát tiến trình thử rồi mở tiến trình mới dùng cùng kho. Đúng mã WS-T35. Bài kiểm thử cục bộ riêng xác nhận không phát lại lịch, dừng trước giờ và tạm dừng khi trễ.
- Google chọn rust-lang/rust từ hai tên công khai rust-lang/rust và facebook/react. Không gửi mã nguồn dự án.
- Bộ lọc cargo test studio đạt 15 bài thường, gồm một bài Visual Studio có sẵn. Ba bài phụ thuộc môi trường được chạy riêng và đạt gồm bộ lệnh dự án mẫu, Graphify và GitHub. MCP thử với server HTTP mẫu trên loopback. Kiểm tra ACL 53 lệnh đạt.
- Chrome headless với dữ liệu giả lập đạt 4 ngôn ngữ × 3 kiểu menu × 2 độ rộng. Kiểm tra quyền gửi, hủy, thẻ trợ lý, chọn phiên, MCP và Claude API. Lỗi đếm thẻ ban đầu do fixture gắn thêm UI lần hai, đã sửa bộ thử rồi chạy lại.
- Đã build Release và đối chiếu SHA-256 ở thư mục gốc. Chưa chạy thử EXE mới trên máy Windows sạch, chưa kiểm tra đủ vòng đời cài đặt hoặc chứng chỉ phát hành. Bản build còn cảnh báo rustls cũ ở PhoneLink.

## Giới hạn tài khoản

Antigravity CLI 1.6.1 hiện có một phiên Google. Chưa có bằng chứng tách hai danh tính Google trong cùng tài khoản Windows. Không đăng xuất hoặc đăng nhập đè. Claude Code hiện chưa đăng nhập. Claude API là luồng riêng. Xem [xác thực Google](https://antigravity.google/docs/install/?tab=ide), [điều kiện Anthropic](https://code.claude.com/docs/en/legal-and-compliance), [thiết kế v2.1](AI-STUDIO-DESIGN-V2.1.md) và [đợt 3–4](AI-STUDIO-PHASE-3-4.md).
