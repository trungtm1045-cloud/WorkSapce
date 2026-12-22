# WorkSpace AI Studio · Đề xuất sản phẩm và thiết kế thử

**Bản 01, để thảo luận.** [Mở bản tương tác](AI-STUDIO.html) hoặc [xem ảnh](AI-STUDIO.png). Mở HTML bằng trình duyệt, không cần cài thư viện. Mọi phiên, model, thay đổi và kết quả đều là mẫu trong RAM. Tải lại để đặt lại. Không lưu khóa, gọi dịch vụ hay đọc repo.

## 1. Quyết định sản phẩm

Người dùng cần tiếp tục công việc trên cùng dự án khi chuyển giữa GPT, Claude và Gemini. Đơn vị lưu trữ chính là **phiên công việc** của WorkSpace. Dưới mỗi phiên có các lượt làm việc với từng nhà cung cấp. Nếu chuyển hãng, lịch sử hiển thị vẫn liền mạch, nhưng dịch vụ mới chỉ nhận phần ngữ cảnh được cho phép. Không cam kết đồng bộ lịch sử từ ba ứng dụng gốc.

Đặt **một mục AI Studio** trong menu WorkSpace, hỗ trợ cả ba kiểu bố cục và bốn ngôn ngữ. Mở từ Projects, Git hay Terminal đều đi vào cùng màn hình. Màn hình đầu tiên chỉ cần chọn dự án, nhập việc và chọn model. Khi hỏi đáp thông thường, cho phép chọn “Không gắn dự án” và ẩn toàn bộ thao tác với repo.

## 2. Học gì từ ba ứng dụng

| Nguồn chính thức | Điểm đáng học | Áp dụng và giới hạn |
|---|---|---|
| [OpenAI Codex app](https://openai.com/index/introducing-the-codex-app/) và [quy trình Codex](https://developers.openai.com/blog/mastering-codex-remote-for-engineering) | Phiên theo repo, worktree, xem diff, tiếp tục và điều hướng công việc đang chạy | Mỗi task có nhánh, trạng thái và lối quay lại. Chỉ tạo worktree khi cần viết song song. Chưa làm tự động hóa định kỳ trong MVP. |
| [Claude Projects](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects) và [Artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them) | Tri thức cấp dự án, tài liệu đặt cạnh hội thoại | Chỉ lưu quyết định được duyệt. Có xem, sửa, xóa, ghim và nguồn tham chiếu. Không mặc định chia sẻ mọi chat của dự án. |
| [Claude Code Desktop](https://claude.com/resources/articles/claude-code-desktop-redesign) | Lọc phiên theo trạng thái, bố trí chat, bản xem trước, terminal và diff | Hàng đợi chờ duyệt đặt ngay trong thanh phiên. Dùng lại terminal và công cụ so sánh của WorkSpace. Hoãn chia khung tùy ý để khỏi làm màn hình rối. |
| [Antigravity](https://antigravity.google/docs/overview/) và [Artifacts](https://antigravity.google/docs/artifacts/) | Duyệt kế hoạch, nhận xét trực tiếp, theo dõi bằng chứng từ trình duyệt | Một khung bên phải đổi nội dung theo bước. Kết quả phải nêu được test nào đã chạy, có ảnh hay log nào, cái gì chưa thử. Tách quyền điều khiển trình duyệt. |

**Điểm khác biệt của WorkSpace** là đã biết project, nhánh Git, tiến trình, cổng và lệnh build. Ví dụ, từ một build IIS Express thất bại, người dùng chọn “Phân tích với AI”, xem phần log đã lọc, duyệt kế hoạch, thử bản sửa trên nhánh riêng rồi xem lại chính kết quả build trong phiên. Chỉ chuyển dữ liệu khi được chọn. Không tự gửi môi trường, thông tin DB hay toàn bộ terminal.

## 3. Luồng giao diện đề xuất

![Bản nháp](AI-STUDIO.png)

- **Trái** chứa phiên mới, tìm kiếm, chờ duyệt và nhóm theo project. Mỗi phiên có trạng thái chữ kèm biểu tượng ở bản thật. Lọc theo người thực hiện, nhánh và lỗi. Khi mở từ project, chọn sẵn repo đó.
- **Giữa** là luồng công việc. Gom tool call thành một dòng có thể mở rộng. Hiện câu trả lời, hành động và bằng chứng. Không hiển thị suy luận nội bộ. Ctrl+K tạo phiên, Ctrl+Enter gửi trong bản thử. Bản tích hợp cần kiểm tra xung đột phím tắt với editor và terminal.
- **Phải** hiển thị kế hoạch, thay đổi, kiểm thử hoặc bộ nhớ. Khi hẹp, chuyển thành khay trượt. Trên máy nhỏ thêm chế độ tập trung. Khi duyệt diff dài cho phép phóng to toàn vùng.
- **Thanh nhập** chọn nguồn kết nối, tài khoản, model, chế độ, phạm vi tệp, quyền và ngân sách. Hiện nhãn thuê bao hoặc API bên cạnh model. Khóa nút gửi nếu kết nối chưa sẵn sàng và cho biết lý do. Không hiển thị mọi tùy chọn nâng cao cùng lúc.

| Chế độ | Quyền mặc định | Kết quả mong đợi |
|---|---|---|
| Hỏi đáp | Chỉ nội dung đã nhập hoặc đính kèm | Câu trả lời, tài liệu, đoạn mã |
| Lập kế hoạch | Đọc tệp được chọn, không chạy lệnh | Mục tiêu, danh sách tệp, bước làm, tiêu chí đạt |
| Viết code | Quyền ghi trong worktree riêng sau khi duyệt | Bản sửa có diff và cách hoàn tác |
| Review | Chỉ đọc diff và bằng chứng được chọn | Nhận xét theo mức độ, vị trí và cách kiểm tra lại |

**So sánh** gửi cùng yêu cầu và cùng phiên bản ngữ cảnh đến 2–3 model được chọn sau khi xác nhận danh sách đích và chi phí. Mặc định không cấp tool. So sánh cách giải quyết, bằng chứng, độ trễ và chi phí. Người dùng chọn một phương án hoặc tổng hợp thủ công. Không tự phát sinh lượt thứ tư để chấm.

**Bàn giao** cho một model mới. Hiện trước bản tóm tắt thực sẽ gửi gồm mục tiêu, quyết định, nhánh và commit, tệp liên quan, diff, kết quả test, việc còn lại và phần bị loại. Cho sửa trước khi gửi. Nếu repo hoặc quyền thay đổi thì yêu cầu xem lại. Đổi tài khoản cùng hãng cũng tạo ranh giới mới.

### Kịch bản thử bản HTML

1. Mở “Tối ưu menu ngang”, xem kế hoạch, duyệt thử, xem thay đổi và chạy kiểm thử mẫu.
2. Vào Bộ nhớ, bỏ chọn tệp, mở bộ chọn model và thử bàn giao cho Claude. Kiểm tra danh sách đã gửi thử.
3. Chọn So sánh, chọn Gemini và xem cách đổi model cho lượt sau. Đây là các câu trả lời viết sẵn.
4. Mở Phiên mới, nhập nội dung, đổi phiên rồi quay lại. Bấm Kết nối để xem các đường tích hợp dự kiến.

## 4. Kết nối thực tế và mục tiêu một ứng dụng

**Đường dùng gọn nhất** là WorkSpace gọi trực tiếp API do người dùng cấu hình. Không cần cài ba giao diện hãng. Đường thứ hai là kết nối tiến trình agent chính thức khi cần tính năng riêng hoặc quyền thuê bao hợp lệ. Có thể cần cài thành phần bổ sung và đăng nhập. Mỗi kết nối chỉ chạy khi dùng.

| Hãng | Không cần desktop của hãng | Nhánh tích hợp sâu cần kiểm chứng |
|---|---|---|
| OpenAI | Responses API. [Danh mục model](https://developers.openai.com/api/reference/resources/models/methods/list) | [Codex app-server](https://developers.openai.com/blog/codex-as-a-platform) cho luồng thread, turn, sự kiện và duyệt. [Sign in with ChatGPT cho nguồn mở](https://developers.openai.com/siwc/token-sharing-open-source/) chỉ cho yêu cầu đủ điều kiện, cần đăng ký, chấp thuận và kiểm tra phạm vi. Không cấp lịch sử ChatGPT. |
| Anthropic | Messages API với thông tin xác thực được hỗ trợ. [Danh mục và khả năng](https://platform.claude.com/docs/en/api/models/list) | Nếu chạy Claude Code nguyên bản trong sản phẩm, kiểm tra [điều kiện thương mại và xác thực](https://code.claude.com/docs/en/legal-and-compliance). Không dùng thông tin đăng nhập thuê bao của Claude Code làm khóa Messages API. |
| Google | Gemini API, [danh mục model và phương thức](https://ai.google.dev/api/models) | [Antigravity SDK](https://antigravity.google/docs/sdk/authentication/) có các lựa chọn xác thực và môi trường riêng. Không suy ra gói Antigravity cá nhân trả cho Gemini API. Đánh giá lợi ích trước khi thêm Python hoặc tiến trình phụ. |

**Phân biệt** model sinh câu trả lời, agent thực thi quy trình, kết nối quyết định quyền và cách tính tiền. Một model có thể hiện nhiều lần theo tài khoản. Danh mục thực tế là giao giữa model hãng công bố, quyền tài khoản, phương thức tích hợp và chức năng WorkSpace đã hỗ trợ. Có mặt trong danh sách chưa chứng minh gọi được. Hiện trạng thái chưa thử, đã dùng được, thiếu quyền hoặc tạm giới hạn. Không tự gọi model để kiểm tra khi chưa duyệt chi phí. Hỗ trợ text trước, sau đó ảnh và tệp. Model tạo ảnh, video, audio, embedding cần giao diện và kiểm thử riêng.

## 5. Thiết kế kỹ thuật cho WorkSpace hiện tại

Giữ Tauri 2, Rust, HTML/CSS/JS. Không phụ thuộc mã nghiệp vụ AI Hub cũ. Dùng một lớp giao tiếp chung giữa giao diện và Rust. Tách adapter gọi model trực tiếp khỏi adapter điều khiển agent. Nếu agent đã có vòng điều phối công cụ thì WorkSpace chỉ quản lý phiên, quyền và sự kiện, tránh chạy công cụ hai lần.

- **Kho cục bộ** đề xuất SQLite riêng cho phiên, lượt, bản tóm tắt, quyết định, lần gọi, phê duyệt và bằng chứng. Lưu khóa trong kho thông tin xác thực Windows. Không để trong JavaScript, log, bản xuất hoặc repo. Cho phép xóa theo project. Xóa lịch sử cục bộ không đồng nghĩa xóa ở hãng.
- **Giao thức** gồm liệt kê model, kiểm tra khả năng, gửi lượt, hủy, tiếp tục nếu được hỗ trợ, lấy usage. Mỗi sự kiện có project, session, run, số thứ tự. Luồng cơ bản gồm bắt đầu, đoạn trả lời, yêu cầu quyền, kết quả công cụ, tài liệu, usage và trạng thái cuối. Khử trùng lặp khi nối lại. Khi mất phản hồi chưa rõ kết quả, không tự chạy lại hành động ghi hay gọi có phí.
- **Quyền** kiểm tra phía Rust theo cửa sổ, thư mục, hành động, diff và thời hạn. Tách đọc, sửa, chạy lệnh, mạng, trình duyệt, commit và push. Worktree tách mã, không phải sandbox. Nếu adapter không bảo đảm giới hạn thì chỉ cho chat hoặc đề xuất patch. Dữ liệu lấy từ repo, log và web không có quyền tự phê duyệt.
- **Bộ nhớ** gồm quy tắc dự án, quyết định đã ghim, tóm tắt phiên và dữ kiện tạm thời. Chọn lọc theo nhiệm vụ, giới hạn token, ghi nguồn và commit. Khi file đổi, đánh dấu cũ. Dùng tìm kiếm văn bản trước, chỉ thêm đồ thị sau khi đo được lợi ích. Không khôi phục toàn bộ chat cho mỗi lượt.
- **Chi phí** tắt API tính phí theo mặc định, không chuyển từ thuê bao sang API âm thầm. Duyệt trần mỗi phiên, giữ ngân sách trước khi gửi song song, hiển thị ước lượng riêng với số hãng trả về. Không biết giá hoặc quota thì ghi chưa biết. Không tự cấp quyền ghi khi hết quota và chuyển model.
- **Hiệu năng** tải tính năng khi mở, không quét toàn repo khi khởi động, chỉ lập chỉ mục theo yêu cầu, gộp các đoạn stream, giới hạn số tiến trình. Mặc định một tác vụ ghi trên mỗi worktree. Khi thoát giữa chừng phải lưu trạng thái và báo tác vụ bị gián đoạn.

## 6. Lộ trình và tiêu chí quyết định

| Đợt | Giao được | Điều kiện qua |
|---|---|---|
| 0 · Kiểm chứng | Ma trận từng hãng × đường đăng nhập × chi phí × khả năng | Thử bằng nội dung vô hại sau khi được phép. Ghi rõ bản SDK, cách hủy, lỗi quota, điều kiện phát hành và thành phần phải cài. Không công bố khả năng chỉ dựa trên mock. |
| 1 · Một cửa sổ chat | Hồ sơ kết nối, danh sách model, stream, dừng, lưu phiên, đổi model với bản xem trước | Trên máy sạch thử ít nhất một kết nối hợp lệ mỗi hãng, khởi động lại giữ phiên, không rò dữ liệu giữa hai project, không gọi có phí khi chưa bật. |
| 2 · Làm việc trên code | Đọc có chọn lọc, kế hoạch, diff, duyệt, test và hoàn tác | Mọi thao tác ngoài phạm vi bị chặn. Tệp người dùng sửa sau khi duyệt không bị ghi đè. Có log kiểm chứng độc lập với lời model. |
| 3 · Phối hợp | So sánh, bàn giao, một người sửa nhiều người review, hàng đợi | Không chạy trùng, không vượt trần đã đặt trong thử nghiệm, đổi tài khoản thu hồi quyền cũ, hủy riêng từng lượt. |
| 4 · Mở rộng | Browser preview, MCP, model cục bộ, API tương thích, tự động hóa | Từng adapter phải qua kiểm thử khả năng và quyền. Chỉ thêm khi có nhu cầu thực tế. |

**Đề xuất chốt trước khi code** ưu tiên một app duy nhất, không yêu cầu cài ba desktop, API có kiểm soát và tùy chọn dùng thuê bao khi được hỗ trợ. Nếu bắt buộc chỉ dùng các thuê bao đang có, đợt 0 phải chứng minh từng kết nối trước khi cam kết cả ba hãng. Chưa có số đo thực tế để xếp hạng model hoặc ước lượng chi phí hàng tháng.
