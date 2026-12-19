# AI Hub B · WorkSpace 1.1.0

- EXE `dist/1.1.0-B/WorkSpace.exe` phiên bản 1.1.0, 16.803.840 byte, chưa ký Authenticode. SHA-256 `32C8ACE1F3C44C4435D6F330DED7E2BA4DFDC2166E14B46845D2673F789558EB`. Kiểm thử stdio trực tiếp trên EXE đạt. Chưa ghép với client bên ngoài thật.
Đợt B có hai đường kết nối riêng. Claude API là kênh chat tính phí do người dùng bật. MCP stdio dành cho ứng dụng ngoài đọc một gói bàn giao và trả kết quả. Hub không tự cài cấu hình, lấy khóa của Claude Code, đọc chat cá nhân hay đăng xuất Codex.

## Claude API

1. Mở **AI Hub → + Claude API**, đặt tên, nhập khóa API riêng của Anthropic và ngân sách phiên bằng USD. Đánh dấu đồng ý rồi chọn **Kiểm tra và bật**. Hub dùng GET tới [API tra cứu model](https://platform.claude.com/docs/en/api/typescript/models/retrieve) để kiểm tra quyền truy cập. Việc này không gửi prompt và không xác minh được danh tính người dùng Claude Code.
2. Chọn một phòng, mở chat mới, chọn hồ sơ Claude và model. Không có đường tự chuyển từ Codex sang Claude khi hết hạn mức. Mỗi lượt đều cần xem trước và duyệt số tiền. Chỉ một hồ sơ Claude API được bật tại một thời điểm. Có thể dùng đồng thời với Codex nếu còn chỗ trong giới hạn máy.
3. Payload gửi tới `https://api.anthropic.com/v1/messages` gồm tin hiện tại, chỉ thị tĩnh, dữ liệu được duyệt và tối đa 12 cặp hỏi đáp hoàn thành gần nhất trong chat đó. Lịch sử sử dụng câu hỏi và câu trả lời đã lưu. Tệp cũ không tự đính kèm lại. Vì Claude không dùng thread Codex, gói bàn giao và memo hợp lệ được dựng lại khi xem trước. Kiểm tra cả lịch sử trong bản xem trước rồi mới gửi. Adapter giới hạn khoảng 120.000 byte cho văn bản lịch sử và 130.000 byte cho cả JSON.
4. Model ghim là `claude-haiku-4-5-20251001`. Đơn giá tham chiếu [Claude Haiku 4.5](https://platform.claude.com/docs/en/models/haiku-4-5/overview) là 1 USD cho một triệu token đầu vào và 5 USD cho một triệu token đầu ra. Bảng giá này được ghi cố định, cần kiểm tra lại nếu hãng đổi giá. Dự toán theo số byte JSON cộng đệm 1.024 token và dự phòng 2.048 token đầu ra. Dự toán không phải cam kết trần tính phí của hãng.
5. Khoản dự phòng được ghi cùng lượt trước khi gửi. [Luồng SSE](https://platform.claude.com/docs/en/build-with-claude/streaming) trả usage thì Hub tính lại theo đơn giá trên. Khi thiếu xác nhận, giữ dự toán và không tự gửi lại. Dừng khi đang chờ mạng có thể cần đợi dữ liệu hoặc hết thời gian chờ 120 giây. Chi phí đã phát sinh vẫn có thể được tính.
6. Chọn **Ngắt liên kết** hoặc thoát hẳn WorkSpace để bỏ khóa phiên. Thu xuống khay vẫn giữ phiên. Khóa nằm trong bộ nhớ được DPAPI bảo vệ giữa các lượt. Kho SQLite chỉ lưu dấu vân tay khóa được DPAPI bảo vệ để so khớp, trạng thái, lịch sử và số liệu sử dụng. Bật lại cần nhập đúng khóa và duyệt ngân sách phiên mới. Khi đổi khóa hãy tạo hồ sơ mới. Ngắt liên kết khóa chat cũ theo chính sách A3.

## MCP trong một phòng

1. Tạo **Hồ sơ ngoài** theo ứng dụng đích, ví dụ Claude Code hoặc Antigravity. Trong chat gốc đã hoàn tất, mở **Tách nhánh / Bàn giao**, chọn bot ngoài, kiểm tra gói và lưu. Chỉ dùng dữ liệu mà người nhận được phép nhận.
2. Mở **Hộp thư → chọn gói ngoài → MCP**. Mẫu chạy dùng đúng đường dẫn EXE hiện tại và đối số `--ai-mcp`. Dùng một tiến trình MCP riêng cho phiên cần ghép. Cấu hình không cần mã bí mật. Không thêm MCP vào hai hồ sơ Codex A/B do Hub quản lý vì adapter chat Codex yêu cầu danh sách MCP rỗng.
3. Bấm **Bắt đầu ghép**. Trong ứng dụng ngoài gọi `hub_pair`. Đối chiếu phòng và mã gói. Trong Hub bấm **Làm mới**, nhập mã sáu chữ số từ client và cấp quyền. Hết 2 phút hoặc sai 5 lần thì cần ghép lại. Không dán mã vào file cấu hình.
4. Client được phép gọi `hub_read` để đọc gói đã chọn. Gọi `hub_ack` với trường `package` bằng packageId để xác nhận nhận việc. Gọi `hub_submit` với `result` là ID kết quả duy nhất, `body` là văn bản, `outcome` thuộc submitted, needs_input, blocked, failed hoặc cancelled. Kết quả trong hộp thư chưa được kiểm chứng. Không tự ghi memo hay chạy nội dung trả về.
5. Quyền tối đa 15 phút cho tiến trình MCP đã ghép. **AI Hub → Kết nối → Thu hồi phiên MCP** để ngắt ngay. Bàn giao mới, ngắt hồ sơ, thu quyền, gỡ bot hoặc restore cũng vô hiệu hóa phiên. Nên thu hồi trước khi chuyển chat vì ứng dụng có thể dùng chung một tiến trình giữa các cuộc hội thoại. Thu hồi không xóa dữ liệu đã chuyển.
6. Phiên bản này hỗ trợ một phiên cầu nối tại một thời điểm. Bridge dùng Windows named pipe cục bộ theo user, chặn client từ xa, bảo vệ dữ liệu qua DPAPI, không mở cổng TCP. Chỉ khi bắt đầu ghép mới mở bộ lắng nghe. Sau thu hồi bộ lắng nghe tồn tại tới khi thoát ứng dụng, không cấp quyền đọc. Nhật ký ghi phiên, mã gói, thao tác, kết quả và thời gian, dọn mục cũ hơn 30 ngày khi ghi log. Không có bảo đảm cách ly với tiến trình độc hại cùng user Windows.

### Mẫu cấu hình

Với [Claude Code](https://code.claude.com/docs/en/mcp) hoặc [Antigravity](https://antigravity.google/docs/cli/mcp/), ghép mục workspace-hub vào cấu hình MCP hiện có. Thay đường dẫn khi chuyển EXE.

```json
{
  "mcpServers": {
    "workspace-hub": {
      "command": "D:/My/WorkSpace-source-v0.1.0/dist/1.1.0-B/WorkSpace.exe",
      "args": ["--ai-mcp"]
    }
  }
}
```

Với [Codex ngoài Hub](https://developers.openai.com/codex/mcp/) dùng cấu hình TOML trong một hồ sơ riêng đã chọn.

```toml
[mcp_servers.workspace-hub]
command = 'D:\My\WorkSpace-source-v0.1.0\dist\1.1.0-B\WorkSpace.exe'
args = ["--ai-mcp"]
```

## Trợ lý cá nhân

| Kênh | Đã có | Chưa xác nhận |
| --- | --- | --- |
| Dot, Duet | Mở trang ChatGPT hoặc Claude, sao chép gói và nhập kết quả | Điều khiển bot cá nhân hoặc chat qua thuê bao |
| Gemini, Grok | Mở trang dịch vụ, nhận và trả việc thủ công | Chat hoặc đồng bộ tự động trong Hub |
| Muse | Thẻ, sao chép và hộp thư thủ công | Sản phẩm và đường dẫn khởi chạy cụ thể |
| Claude Code, Antigravity, Codex ngoài | Cấu hình MCP stdio, ghép, đọc, xác nhận, nộp kết quả và thu hồi | Chưa kiểm thử đầu cuối từng client thật |

Nút mở trang chỉ mở trang chủ, không truyền gói. **Đã sao chép** được ghi sau khi ghi clipboard thành công. **Đã nhận** cần xác nhận thủ công hoặc hub_ack. **Kết quả** được đếm riêng, chống trùng theo gói. Dữ liệu đã sao chép có thể còn trong clipboard hệ điều hành.

## Nghiệm thu kỹ thuật

- [Migration v4](../src-tauri/src/ai_hub/connect.sql) mở rộng hồ sơ, lịch sử nhận gói, audit MCP và dự toán API. Tạo snapshot trước khi nâng cấp. EXE cũ không đọc được kho phiên bản mới. Giữ snapshot khi cần quay lại thử bản cũ.
- [Claude](../src-tauri/src/ai_hub/claude.rs) đã thử với sự kiện SSE mô phỏng, chặn khi chưa duyệt, thiếu ACK, giữ chỗ, đối soát token, phiên hết hạn và ngân sách không đủ. Chưa gửi yêu cầu Claude thật.
- [Cầu nối](../src-tauri/src/ai_hub/bridge.rs) và [kiểm thử IPC](../src-tauri/src/ai_hub/b_tests.rs) dùng named pipe thật với dữ liệu giả, kiểm tra chưa cấp quyền, sai client, sai mã, đọc, xác nhận, nộp, trùng kết quả, khóa sau năm lần sai và thu hồi. Giao thức tham chiếu [MCP stdio 2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports).
- Bộ Rust workspace có 84 ca đạt, 11 ca bỏ qua trong lần chạy mặc định. Đã thử giao việc, xác nhận, nhận kết quả và ngắt liên kết với cả năm thẻ Dot, Duet, Gemini, Grok, Muse bằng dữ liệu mẫu cục bộ. Chrome mô phỏng chạy ở 982 × 624 và 1662 × 954. Chưa click-test WebView2. Không chạy lại các ca dùng hạn mức Codex.
- Chạy lại với `cargo test --offline --manifest-path src-tauri/Cargo.toml --bin workspace`, `node tools/project-scan.test.cjs` và `node tools/ai-mcp.test.cjs` khi EXE đã build. Bài stdio chỉ yêu cầu khởi tạo, danh sách công cụ, ping và một lệnh không có thật. Không ghép quyền.
