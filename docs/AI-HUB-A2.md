# AI Hub A2 · Chat Codex trên WorkSpace 1.1.0

## Bắt đầu

1. Chọn **Project Inspector → AI Hub** hoặc mở **AI Hub** ở thanh bên rồi chọn dự án.
2. Chọn phòng hoặc tạo phòng. Chờ Hub kiểm tra tài khoản. [A1](AI-HUB-A1.md) mô tả vị trí hồ sơ và bản CLI đã ghim. Giữ nguyên hai thư mục của Spike 0 trên máy.
3. Chọn **Mở chat Codex → Chat mới**. Đặt tiêu đề, chọn đúng tài khoản, bot và model. Thẻ bot ngoài chưa chat được. Bot trong cùng hồ sơ Codex là thẻ cục bộ dùng chung danh tính của hồ sơ.
4. Mặc định chat riêng tư. Nếu muốn chia sẻ memo, lưu memo, tích bot trong **Bot được đọc memo** rồi tạo chat với một trong hai chế độ bên dưới.
5. Nhập câu hỏi. Dùng **Ctrl + Enter** hoặc **Xem trước và gửi**. Kiểm tra tài khoản, bot, model, nội dung, số byte, memo và tệp trước khi bấm **Gửi**. Không nhập khóa hoặc thông tin nhạy cảm. Nút **Dừng** yêu cầu ngắt lượt. Nút **×** chỉ đóng giao diện.
6. Mở lại cùng phòng để xem lịch sử. Chọn chat cũ để tiếp tục với đúng tài khoản, model và thread. Tìm kiếm trong hội thoại đang xem hỗ trợ tiếng Việt có dấu và không dấu.

### Quyền bộ nhớ

| Chế độ | Nội dung gửi |
| --- | --- |
| Riêng tư | Không tự thêm memo phòng. Codex vẫn có lịch sử trong thread đó. |
| Memo cố định | Bản đã lưu khi tạo chat, thêm vào lượt đầu. |
| Theo memo mới | Bản đã lưu mới nhất ở lượt đầu, sau đó thêm lại khi đổi phiên bản. |

Quyền đọc memo được kiểm tra lúc tạo, xem trước và gửi. Nếu bản mới thay đổi giữa xem trước và gửi, phải duyệt lại. Thu quyền sẽ khóa chat dùng memo. Gỡ bot hoặc ngắt tài khoản cũng khóa chat tương ứng. Nên dừng lượt đang chạy trước khi đổi quyền. Sau khôi phục, lịch sử cũ chỉ để đọc. Tạo chat mới sau khi cấp quyền lại. Các thao tác trên máy không xóa dữ liệu đã gửi cho Codex.

### Tệp và hạn mức

- Nhận tối đa ba tệp văn bản UTF-8 cục bộ. Xem danh sách đuôi trong [chat.rs](../src-tauri/src/ai_hub/chat.rs). Giới hạn đọc mỗi tệp 1 MiB, toàn bộ nội dung gửi 256 KiB, câu hỏi 64 KiB, phần thân memo 3.000 byte. Đây là giới hạn byte thận trọng, chưa có tokenizer theo model.
- Hub kiểm tra đuôi, đường dẫn, kích thước, văn bản và một số mẫu bí mật. Bộ lọc có thể chặn nhầm hoặc bỏ sót. Chưa xác định MIME độc lập. Kiểm tra kỹ toàn bộ bản xem trước.
- Tệp đính kèm là bản chữ trong bộ nhớ. Bỏ tệp, đóng cửa sổ chat hoặc gửi xong sẽ bỏ bản nháp tệp. Sau khi gửi, kho Hub giữ tên, số byte và SHA-256. Không lưu riêng nội dung tệp để tải lại. Lịch sử Codex và nội dung trả lời có thể vẫn chứa dữ liệu đã gửi.
- Chỉ một lượt hoạt động trong Hub ở A2. Trước mỗi lượt adapter kiểm tra danh tính, model và hạn mức thuê bao. Không tự đổi tài khoản, gọi API trả phí hoặc gửi lại khi mất xác nhận. Chưa có trần token đầu ra do hãng bảo đảm.
- Vì [S07](AI-HUB-SPIKE-0.md) chưa chứng minh cách ly hệ thống tệp, chưa cung cấp chức năng duyệt và chạy công cụ. Adapter không dùng thư mục dự án làm cwd, yêu cầu sandbox read-only, tắt shell, web, apps, plugin, multi-agent và JS REPL, yêu cầu danh sách MCP rỗng, dừng khi gặp yêu cầu công cụ ngoài phạm vi. Đây không phải bảo chứng cách ly ở cấp hệ điều hành.

## Hợp đồng và phục hồi

- [Migration v2](../src-tauri/src/ai_hub/chat.sql) bổ sung chat và lượt. Trước khi nâng kho A1, Hub lưu snapshot v1. SQLite giữ tiêu đề, ID thread, ID lượt của hãng, prompt, phản hồi và metadata tệp dưới dạng DPAPI theo người dùng. Trạng thái, model, ID cục bộ, mã kiểm tra và thời gian là metadata. Mã hóa của Hub không áp dụng cho kho riêng do Codex quản lý.
- Lệnh Tauri chính là `ai_hub`. Nhóm đọc gồm `chat_list`, `chat_history`, `chat_tail`. Nhóm thao tác gồm `chat_create`, `chat_pick`, `chat_preview`, `chat_send`, `chat_stop`. Chỉ cửa sổ chính được gọi. Mỗi yêu cầu gửi gắn với mã duy nhất, dự án, phòng, chat, tài khoản, bot, model, số lượt, phiên bản memo và digest dữ liệu xem trước.
- Hub lưu trạng thái starting trước khi gọi hãng. Phải khớp phản hồi turn/start và sự kiện turn/started mới ghi running. Phản hồi tạm được lưu theo đợt. UI đọc lượt cuối khoảng 350 ms một lần khi có stream. Chỉ chuyển completed khi có turn/completed đúng ID cùng nội dung trả lời. Nếu mất xác nhận sau gửi, trạng thái unknown khóa tiếp tục chat. Kiểm tra lịch sử trước khi tạo chat khác. Dừng sớm có thể cần chờ kết nối xong.
- Trạng thái interrupted cần xác nhận từ Codex khi lượt đã bắt đầu. Bấm dừng trước khi gửi có thể kết thúc ngay tại Hub. Khi mất kết nối hoặc app đóng đột ngột, lần mở tiếp sẽ bảo toàn phần đã ghi và khóa phiên chưa rõ. Không tự chạy lại.
- [A3](AI-HUB-PLAN.md) còn các tab song song, fork, chuyển giao, inbox và điều phối. Chưa có luồng duyệt tool, OCR hay đồng bộ Graphify.

## Nghiệm thu

- Rust workspace đạt 78 ca, 0 lỗi, 10 ca bỏ qua theo mặc định. Có kiểm tra migration từ kho v1, sai phòng, thu quyền, thay đổi memo sau duyệt, định dạng tệp và mất ACK.
- Test tích hợp riêng trên Codex A gửi ba lượt mã mẫu trong hạn mức được duyệt. Lượt đầu trả đúng mã, lượt hai mở lại thread và nhớ đúng mã, lượt ba nhận interrupted. Không thử chat trên B. Không đưa email, token hoặc nội dung hội thoại thật vào tài liệu.
- Chrome headless dùng dữ liệu mô phỏng để kiểm tra giao diện. Thử App Server thật qua mã Rust là bài riêng. Chưa click-test WebView2 của EXE phát hành. Không coi đây là nghiệm thu mọi provider hay chứng minh S07 và S09.
