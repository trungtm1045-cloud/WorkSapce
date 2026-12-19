# WorkSpace AI Hub · Kế hoạch v3.1

**[Bản Hub sau E](AI-HUB-1.1.0-HUB.md)** đã thêm đồ thị hai bước, nạp theo chat có lựa chọn, liên kết lượt chat với công việc và repo, tạo worktree có xác nhận, thống kê diff và điểm do người dùng cung cấp. Giữ giới hạn S07 và S09.
**[Bản thử C, D, R, E](AI-HUB-C-D-R-E.md)** đã có tra cứu Graphify cục bộ, bảng điều phối thủ công, kiểm tra xung đột theo đường dẫn khai báo, kho GitHub và gợi ý dựa trên lịch sử có đồng ý. Chưa tự thực thi, tự lập worktree, đo chất lượng độc lập hay nghiệm thu đầy đủ kết nối ngoài. Xem hướng dẫn trước khi nâng kho AI Hub lên v5.
**Sau review Spike 0:** [ba quyết định được xác nhận trực tiếp](AI-HUB-REVIEW.md) đủ để chốt phạm vi khảo sát. Xem [biên bản thử thực tế](AI-HUB-SPIKE-0.md) để biết trạng thái theo từng ca. Nếu chỉ tách được một thuê bao thì phải trình chủ dự án quyết định mức chấp nhận trước A1. Chỉ công bố hai thuê bao sau khi qua ma trận thật và kiểm thử lỗi. [Điều kiện trước A1](AI-HUB-SPEC.md#điều-kiện-trước-khi-triển-khai-a1).
**Chốt phạm vi ngày 19/12/2026 · Dùng cá nhân trước, giữ khả năng phát hành sau · Chưa triển khai.** V3.1 là phiên bản tài liệu. Source WorkSpace đã tăng lên 1.1.0 trong Spike 0, chưa phát hành. [Phiếu đợt 0 và ước lượng](AI-HUB-SPIKE-0.md) · [Đặc tả v3.1](AI-HUB-SPEC.md) · [Lịch sử phản biện](AI-HUB-REVIEW.md).

**Mục tiêu chính** là mở một dự án trong WorkSpace, chọn đúng tài khoản và bot, chat ngay trong Hub khi kết nối cho phép, chạy nhiều side chat song song và chuyển việc có ngữ cảnh khi cần. Sổ bàn giao của v2 là lớp dữ liệu chung. Chỉ làm sổ bàn giao chưa đạt MVP.

| Quyết định | Phương án v3 | Căn cứ |
| --- | --- | --- |
| Phân phối | Cá nhân trước, chuẩn bị cấu hình phát hành riêng | Người dùng đã chốt. Không mặc định dùng cá nhân được miễn điều kiện nhà cung cấp. |
| Chat đầu tiên | Ưu tiên Codex App Server, kiểm chứng ngay hai profile. Nếu không tách được thì giữ một profile hoạt động trong nhóm dùng chung kho đăng nhập. | Đề xuất kỹ thuật. Khả năng mở thread và khả năng đăng nhập song song là hai phép thử riêng. |
| API tính phí | Được đưa vào MVP dưới dạng lựa chọn riêng, mặc định tắt. Cần chủ động bật, chọn profile và duyệt ngân sách trước khi gọi. | Chủ dự án đã duyệt phạm vi, chưa duyệt phát sinh chi phí. Không tự chuyển từ thuê bao sang API. |
| Dot, Duet, Gemini Agent, Grok và Muse | Thẻ theo tài khoản. Có giao diện quản lý trong Hub, bật chat hoặc task theo từng tính năng đã xác minh. | Chủ dự án đã chấp nhận tạm thẻ quản lý, inbox và mở app gốc. Ghi rõ “Chưa có chat trong Hub”. Không đánh dấu đã đạt yêu cầu chat đối với bot chỉ có thể mở ngoài. |
| WebView2 | Hoãn ra ngoài MVP. Mặc định mở trình duyệt hệ thống hoặc ứng dụng gốc. | Tránh phụ thuộc vào đăng nhập nhúng và phiên web thiếu ổn định. |
| Thiết bị | Một máy Windows x64, nhiều hồ sơ nhà cung cấp trong cùng user Windows. | Đồng bộ giữa các PC vẫn là phạm vi riêng. |

## 1. Trải nghiệm cần đạt

Anh mở **Projects → WorkSpace → AI Hub → Phòng Cập nhật Windows**. Cột trái liệt kê tài khoản, mỗi tài khoản có danh sách bot riêng. Bấm bot có quyền chat sẽ mở tab chat với đúng tài khoản đó. Nút **+ Side chat** cho chọn tài khoản, bot, model, phạm vi dữ liệu và chế độ chỉ đọc hoặc sửa. Mỗi tab có lịch sử, ô soạn và nút dừng riêng.

| Tình huống | Thao tác trong Hub | Kết quả quan sát được |
| --- | --- | --- |
| Điều tra | Chat 1 chọn Codex A, đặt câu hỏi về release.json. | Thấy câu trả lời dần hiện ra, yêu cầu duyệt công cụ và nguồn đã đọc. |
| Review song song | Mở Chat 2 bằng Claude API hoặc profile B đã xác minh. Chọn chỉ đọc. | Cả hai tab tiếp tục nhận sự kiện riêng. Chat 2 thấy quyết định chung, không thấy bản nháp Chat 1. |
| Chia sẻ phát hiện | Chọn đoạn kết luận ở Chat 1 → Đề xuất ghi nhớ → duyệt. | Chat 2 báo có cập nhật. Ở lượt sau có thể nạp phần mới, kèm file và mốc Git. |
| Tài khoản A hết hạn mức | Chọn **Tiếp tục bằng tài khoản khác**, xem trước dữ liệu và chọn B. | Chat 3 mới liên kết với Chat 1, có checkpoint và việc mở. Chat 1 giữ nguyên lịch sử, danh tính và chi phí. |
| Nhờ trợ lý cá nhân | Bấm Dot thuộc tài khoản GPT A. | Nếu chỉ có bàn giao, Hub mở thẻ quản lý, cho xem trước gói, mở app và nhập kết quả. Không dựng phản hồi giả. |
| Quay lại ngày mai | Mở phòng và chọn tab cũ. | Hiện lịch sử cục bộ. Chỉ ghi “đã tiếp tục phiên” sau khi provider xác nhận, nếu không thì đề xuất chat mới kèm tóm tắt. |

Đo cả tốc độ và tính đúng của quá trình chuyển việc. Agent tiếp theo cần trả lời được đang làm gì, đã quyết gì, đã thử gì và còn phải làm gì. Bằng chứng cũ cần đọc lại phần source liên quan.

## 2. Ba làn kết nối

Một nhà cung cấp có thể xuất hiện ở nhiều làn. **Tài khoản API, tài khoản thuê bao và bot cá nhân là các đối tượng riêng**, kể cả khi dùng chung email. Không tự quy đổi quota hoặc tự chuyển sang API tính phí.

| Làn | Khi bấm bot | Điều kiện và giới hạn |
| --- | --- | --- |
| 1 · Chat trong Hub | Mở cuộc trò chuyện thực, gửi và nhận tin bằng API, SDK, CLI hoặc App Server chính thức. | Đo riêng streaming, hủy, resume, tool, tệp, token và nhiều profile. Chỉ bật từng nút khi adapter hỗ trợ. Có thể chat nhưng không có tool hoặc resume. |
| 2 · Trợ lý liên kết | Mở bảng quản lý theo bot, dự án, người nhận, gói bối cảnh, inbox và lịch sử bàn giao. | Khi đã thử được gửi việc và nhận kết quả thì bật theo dõi task. Chỉ mở ô chat thật khi có kênh hội thoại hai chiều được hỗ trợ. Nếu chưa có thì dùng tài liệu đã duyệt, chuyển thủ công hoặc mở app. |
| 3 · Web tùy chọn | Mở trang hãng ở profile WebView2 riêng nếu được phép và kiểm thử thành công. | Người dùng tự thao tác. Không đọc DOM, cookie hoặc tự gửi tin. Không cho web ngoài truy cập Tauri, vault hay MCP. Nếu login bị chặn thì mở ngoài. Không tính là đã làm chat native. |

### Đường tích hợp ưu tiên

| Nhà cung cấp | Cơ sở kỹ thuật và giới hạn cần kiểm chứng |
| --- | --- |
| [Codex App Server](https://developers.openai.com/codex/app-server/) · [Đăng nhập](https://developers.openai.com/codex/auth/) | Thử đăng nhập do App Server quản lý, tạo thread, gửi turn, nhận delta, duyệt, ngắt và resume. Chế độ cấp token ngoài `chatgptAuthTokens` là thử nghiệm và yêu cầu host quản lý vòng đời đăng nhập. Không dùng làm mặc định, không lấy token từ ChatGPT Desktop. Tách process không tự chứng minh kho đăng nhập tách biệt. |
| [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) | Ưu tiên API key cho ứng dụng tích hợp, kiểm tra session/resume/fork. Không cung cấp đăng nhập claude.ai hoặc sử dụng hạn mức thuê bao trong sản phẩm bên thứ ba nếu chưa có chấp thuận cần thiết. Không dùng token lấy từ Claude Code. |
| [Google Antigravity](https://antigravity.google/docs/install/?tab=ide) · [SDK](https://antigravity.google/docs/sdk/overview) | App, CLI và IDE có thể chia sẻ thông tin đăng nhập. Mặc định khóa chạy song song giữa profile dùng chung kho auth. Thử đường SDK với API key, ADC tách được danh tính hoặc model cục bộ. Không thay tài khoản Google toàn máy khi đổi chat. |
| [Gemini](https://github.com/googleapis/python-genai), [Grok](https://github.com/xai-org/xai-sdk-python), [Meta](https://dev.meta.ai/docs/overview) | Thử chat model bằng profile API riêng. Không biến model thành bot thuê bao trong danh sách và không giả định API có lịch sử của app cá nhân. |

### Tương tác với app đang dùng

Danh sách sau bổ sung cách liên kết chat hoặc công cụ có sẵn. MCP cho agent gọi công cụ bộ nhớ và không tự cung cấp giao diện chat. Khi chuyển thủ công, hiển thị riêng “đã sao chép”, “đã nhận” và “đã nộp kết quả”.

| Ứng dụng | Cách thử đầu tiên | Điều cần kiểm chứng trên máy |
| --- | --- | --- |
| [Codex](https://developers.openai.com/blog/codex-as-a-platform) | Cho phiên đang dùng gọi công cụ bộ nhớ qua MCP. App Server là lựa chọn cho luồng do WorkSpace khởi tạo. | Phiên nào thực sự có quyền đọc, ghi và tiếp tục. Không mặc định truy cập được chat Codex Desktop đang mở. |
| [Google Antigravity](https://antigravity.google/docs/mcp/) | Đăng ký MCP cho đúng workspace, thử lấy mục tiêu và ghi checkpoint. | Kiểm tra với đúng bản IDE/App, khả năng nạp hướng dẫn khi mở chat mới. |
| [Claude Code](https://code.claude.com/docs/en/hooks) | Dùng MCP, thử hook khi bắt đầu hoặc kết thúc nhiệm vụ nếu được phép. | Có kiểm soát được nội dung gửi lại hay không. Không bật thu toàn bộ transcript. |
| [ChatGPT Dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) | Thử local skill khi Dot được kết nối với máy. Có thể nhờ Dot giao việc cho Codex. | Quyền máy của Dot độc lập với Codex. Thử hai chiều với dữ liệu mẫu trước khi tự động hóa. |
| [Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet) | Thử connector tài liệu chung đã cấp quyền. Duet hoạt động trên máy cloud. | Kiểm tra đọc/ghi tài liệu riêng, khả năng nhận task và trả kết quả. Không giả định truy cập localhost Windows. |
| [Google Gemini Agent](https://support.google.com/gemini/answer/19051148?hl=en) | Tạm hiểu đây là bot Google. Thử tệp bàn giao qua Google Workspace khi tài khoản cho phép. | Xác nhận tên app, region, quyền tài liệu và khả năng trả kết quả. |
| [Grok](https://grok.com/product/grok/connectors) | Thử connector tài liệu hoặc repo đã cho phép, ưu tiên review chỉ đọc. | Xác nhận phạm vi tài khoản và tính năng dùng được ở từng giao diện. |
| [Meta Muse](https://about.fb.com/news/2026/12/meet-muse-your-personal-ai-agent-now-in-the-eu/) | Tạm hiểu Muse là trợ lý Meta. Trước hết chuyển bản tóm tắt hoặc tệp công việc. | Thử mở, nhận và xuất lại kết quả. Chỉ nâng lên kết nối trực tiếp khi có giao diện chính thức tương thích. |

**Bài kiểm tra kết nối** dùng phòng mẫu có một mã ngẫu nhiên. Yêu cầu app đọc mã, trả lời bằng checkpoint, sau đó thử đọc phòng bị chặn và thử lại sau thu hồi quyền. Chỉ bật những tính năng đã vượt kiểm tra. Mọi đường dẫn trong bảng là căn cứ thiết kế, chưa phải kết quả tích hợp thực tế.

**Model API là lựa chọn riêng** cho chat trong Hub, đánh giá repo và điều phối. Ví dụ [Gemini SDK](https://github.com/googleapis/python-genai), [xAI SDK](https://github.com/xai-org/xai-sdk-python), [Meta Model API](https://dev.meta.ai/docs/overview). Không coi API là chính app đã đăng nhập, không suy ra có lịch sử, quota hay gói thuê bao dùng chung. Không lấy cookie trình duyệt, không đọc kho chat riêng của ứng dụng.

### Hồ sơ tài khoản và bot

- Thêm nhiều tài khoản cho cùng provider, đặt bí danh và lưu kết nối theo lựa chọn. Đăng nhập bằng trình duyệt chính thức, CLI được hỗ trợ hoặc nhập khóa trong cửa sổ bảo mật. Chỉ lưu tham chiếu tới kho bí mật. Không thu mật khẩu. Mở lại Hub kiểm tra trạng thái trước khi dùng.
- Thẻ profile có phương thức đăng nhập, danh tính đã che, gói/region nếu biết, model mặc định, số lượt đang chạy, giới hạn song song, phòng được phép, trạng thái, nguồn và thời điểm đo quota. Phân biệt sắp hết hạn đăng nhập, lỗi mạng, chờ giới hạn tốc độ, hết hạn mức và chưa biết.
- Mỗi profile có **Bot của tôi**. Phân biệt do hãng trả về, do người dùng liên kết và cấu hình tạo trong Hub. Không tự phát hiện bot nếu thiếu API liệt kê. Cho tạo liên kết tên + địa chỉ đã duyệt, ghim, làm mới hoặc gỡ. Gỡ liên kết không xóa bot trên dịch vụ.
- Chọn tài khoản trước khi gửi tin đầu tiên. Sau khi đã có lượt, chọn tài khoản khác mở luồng tạo side chat mới có xem trước. Từ chối tự chuyển khi khác chính sách dữ liệu, chưa xử lý thao tác ghi đang dở, không biết đích tính phí hoặc không chứng minh cách ly danh tính. Không xoay tài khoản để né hạn mức.

## 3. Bộ nhớ dùng chung và side chat

**Luồng việc** nhóm các nhiệm vụ. **Side chat** là cuộc hội thoại thật, có thể mở nhiều cuộc trong cùng luồng việc. **Phiên provider** là liên kết kỹ thuật phục vụ gửi và tiếp tục. Một bot chỉ mở ngoài sẽ có lịch sử bàn giao, không có transcript chat tự sinh. Tin nhắn trong Hub mặc định riêng. Chỉ quyết định và checkpoint đã được người dùng duyệt, đúng phạm vi và còn hiệu lực mới được dùng làm ràng buộc.

### Phạm vi

| Phạm vi | Nội dung | Quy tắc |
| --- | --- | --- |
| Cá nhân | Ngôn ngữ, cách review, mức tự động | Chỉ áp dụng sở thích đã duyệt. Không mang mã nguồn qua dự án. |
| Dự án | Kiến trúc, quy ước, quyết định dài hạn | Gắn với ID dự án, có thể gồm nhiều repo FE, BE, mobile. |
| Phòng | Mục tiêu chung, thành viên, mốc phát hành | Chỉ các trợ lý được mời mới thấy. |
| Luồng việc / side chat | Thử nghiệm, bản nháp, tin nhắn và kết quả tạm | Mặc định riêng. Có nút **Chia sẻ với phòng** và **Ghi nhớ cho dự án**. |
| Nhiệm vụ | Phạm vi file, nhánh, mốc source, kết quả | Ràng buộc với lần thực thi và phiên bản nhiệm vụ. |

Một dự án có thể có nhiều phòng song song. Ví dụ **Sửa hotfix** và **Nghiên cứu tính năng** cùng thừa hưởng quy ước dự án. Không tự chia sẻ bản nháp hoặc kết luận của hai phòng. Tạo side chat cho phép chọn **riêng**, **kế thừa tại thời điểm tách** hoặc **theo dõi cập nhật phòng**. Khi nhập kết quả về, chỉ duyệt phần thay đổi.

### Dữ liệu và vòng đời

- Mỗi ghi chú có ID, nguồn, người hoặc agent tạo, thời điểm, phạm vi, loại, độ tin cậy, bằng chứng, mốc Git, ngày xem lại và bản ghi thay thế. Tách **yêu cầu**, **quyết định**, **giả thuyết**, **kết quả đã kiểm tra**, **việc mở**.
- Phân biệt thông tin tác giả báo cáo và kết quả do WorkSpace chạy thật. Không tự nâng ý kiến agent thành quyết định. Nếu xung đột, hiển thị song song để anh chọn. Ghi mới theo số phiên bản để tránh ghi đè âm thầm.
- Sau một bước quan trọng, agent ghi checkpoint gồm việc đã làm, tệp thay đổi, lệnh kiểm tra, kết quả và bước tiếp. Nếu bị ngắt giữa chừng, đánh dấu lần chạy chưa hoàn tất. Không suy diễn thành công từ việc phiên đóng.
- Khi đổi nhánh, pull hoặc có tệp chưa commit, đối chiếu HEAD và dấu vết nội dung của tệp liên quan. Gắn nhãn **Cần kiểm tra lại** trên bằng chứng cũ. Không lấy số dòng cũ làm bằng chứng duy nhất.
- Có tìm kiếm văn bản, ghim, lịch sử chỉnh sửa, xuất Markdown/JSON, thu hồi và xóa. Khi xóa phải dọn cả chỉ mục, bản tóm tắt và bộ nhớ đệm. Hiển thị danh sách bản đã xuất ra dịch vụ khác vì không thể bảo đảm thu hồi các bản đã sao chép.

### Cách tiếp nhận ngữ cảnh

Khi nhận việc, truy vấn theo quyền trước, sau đó lấy mục tiêu, ràng buộc bắt buộc, quyết định đang hiệu lực, checkpoint mới, phần thay đổi kể từ lần đọc trước và liên kết source liên quan. Mặc định thử 3.000 token theo công thức và giới hạn byte trong đặc tả v3.1. Đếm ước lượng khi chưa có tokenizer của model. Nếu quá giới hạn, giữ nguyên ràng buộc và liệt kê phần lược bỏ để mở thêm. Không tự tóm tắt mất điều kiện quan trọng.

**Mẫu bàn giao người dùng xem được**

> **WS-42 · Review cập nhật Windows · revision 6**  
> Mục tiêu kiểm tra gói 1.0.7 có đọc được qua Git.  
> Phạm vi chỉ đọc, không thay tag, không chạy EXE.  
> Đã biết tên tệp cũ thừa CR. Đã xác minh 5 blob sau sửa.  
> Căn cứ gồm tools/publish-portable.ps1, src-tauri/src/updates.rs và docs/RELEASE-1.0.7.md.  
> Còn mở bước nâng cấp từ máy chạy bản cũ.  
> Trả về phát hiện, bằng chứng và đề xuất bước tiếp. Không ghi đã nghiệm thu nếu chưa thử.

Gói bàn giao có mã nhiệm vụ và revision. Kết quả trả về sai phòng, đã cũ hoặc trùng được giữ riêng để đối chiếu. Khi đổi agent, đánh dấu người phụ trách mới và vô hiệu quyền ghi của lượt cũ.

## 4. Graphify trong WorkSpace

[Graphify](https://github.com/Graphify-Labs/graphify) cung cấp đồ thị mã nguồn, truy vấn đường liên kết và máy chủ MCP cục bộ. WorkSpace giữ quyết định, phân quyền và trạng thái công việc. Có thể tạo lại đồ thị từ source mà vẫn giữ lịch sử bàn giao.

1. Doctor kiểm tra phiên bản Python, Graphify và khả năng chạy trên Windows. Đề xuất bản đã kiểm thử, hỏi trước khi cài. Chưa cài vẫn dùng ghi chú và tìm kiếm văn bản.
2. Anh chọn repo và xem danh sách phạm vi trước khi quét. Mặc định loại vùng bí mật, output build, dependency, log và dữ liệu thật. Chạy tiến trình riêng với môi trường giới hạn. Cấu hình ban đầu dùng `graphify extract . --code-only`, `GRAPHIFY_BACKEND=none`, `GRAPHIFY_QUERY_LOG_DISABLE=1` theo [hướng dẫn upstream](https://github.com/Graphify-Labs/graphify#readme). Không tự kích hoạt backend cloud theo biến môi trường có sẵn.
3. Gắn mỗi đồ thị với repo, worktree, HEAD, dấu vết tệp chưa commit, phiên bản Graphify và cấu hình. Lưu ngoài Git hoặc dùng vùng làm việc tạm đã lọc. Tạo xong mới đổi sang bản mới. Hủy giữa chừng vẫn giữ được bản tốt trước.
4. Chỉ backend WorkSpace gọi CLI hoặc `graphify-mcp` qua stdio trong luồng do Hub quản lý. Agent gọi công cụ của Hub. Lập đồ thị từ tập file được phép và lọc lại node, cạnh, đường dẫn, trích dẫn trước khi trả. Không đăng ký trực tiếp Graphify cho agent qua Hub. Khi tên trùng, yêu cầu chọn đúng symbol.
5. Chỉ cập nhật repo thay đổi khi người dùng bấm hoặc bật tự làm mới. Kiểm tra incremental trên phiên bản đã ghim. Với tài liệu Markdown, mặc định lập chỉ mục văn bản cục bộ. Phân tích ngữ nghĩa qua model chỉ khi đã chọn model và duyệt dữ liệu.
6. Minh họa truy vấn **Sửa script đóng gói ảnh hưởng đâu?** Hiển thị đường dẫn liên quan, tài liệu và test. Quan hệ giữa PowerShell và Rust qua tên tệp có thể cần ghi thủ công. Phân biệt cạnh trích từ source, cạnh người dùng xác nhận và cạnh suy đoán.

Đo trên repo WorkSpace và một solution .NET thử. Kiểm tra riêng Rust, JS, C#, SQL và PowerShell. Khi parser thiếu hỗ trợ thì hạ xuống tìm kiếm văn bản. Đối chiếu giấy phép từng thành phần trước khi đóng gói kèm ứng dụng.

## 5. Điều phối công việc

### Ba mức tự động

1. **Thủ công** mặc định. Anh chia việc và chọn trợ lý. Hệ thống tạo gói bàn giao và cảnh báo xung đột.
2. **Gợi ý**. Hệ thống đề xuất người làm, người review, thứ tự, phạm vi và lý do. Anh sửa trước khi giao. Có thể ghim quy tắc như “mọi sửa đổi updater đều cần reviewer khác”.
3. **Tự phối hợp có giới hạn**. Chỉ tự giao loại việc đã cho phép, trong ngân sách và quyền đã duyệt. Nếu app chỉ hỗ trợ bàn giao thủ công, tạo việc chờ anh gửi. Không âm thầm đổi sang nhà cung cấp trả phí.

### Vòng đời và xử lý va chạm

**Nháp → Sẵn sàng → Chờ nhận → Đã nhận → Đang làm → Chờ review → Hoàn tất.** Có nhánh Chờ người dùng, Bị chặn, Đã hủy và Cần xác minh. Mỗi task có một người chịu trách nhiệm, nhiều người quan sát, phụ thuộc và điều kiện hoàn thành. Phát hiện vòng phụ thuộc trước khi chạy.

- Mặc định cho một agent sửa và một agent đọc/review. Chỉ mở nhiều người sửa khi file tách biệt và có worktree riêng. Chặn giao tự động khi hai nhiệm vụ đụng cùng file, lockfile, migration hoặc cùng thay đổi API. Worktree không cách ly cổng, DB hay dịch vụ đang chạy.
- Phiên trực tiếp giữ quyền nhận việc có thời hạn, gia hạn theo tín hiệu hoạt động. Khi mất kết nối, kiểm tra diff và kết quả trước khi giao lại. Phiên thủ công dùng xác nhận của anh. Không tự giao lại chỉ vì app im lặng.
- Agent khác có thể hỏi đáp qua nhận xét gắn task. Mỗi vòng cần đầu ra cụ thể. Sau hai lần trả về sửa mà không tiến triển thì chuyển cho anh quyết định. Cấm tự sinh chuỗi agent vô hạn.
- Với giai đoạn đầu, người dùng duyệt ghi đè, cài gói, dùng dữ liệu thật, gửi ra ngoài, merge, push và release. Quyền bên WorkSpace chỉ ràng buộc thao tác đi qua WorkSpace. Quyền có sẵn trong app ngoài phải được kiểm tra riêng.

### Phân công thích nghi

Chọn bộ provider, tài khoản, bot và model sau khi áp dụng lựa chọn ghim của anh. Nếu lựa chọn ghim không khả dụng thì hỏi trước khi đổi. Lọc trước theo quyền, kiểu dữ liệu được chia sẻ, khả năng thực tế, mức sẵn sàng và hạn mức. Sau đó tính điểm đề xuất trên 100 gồm phù hợp loại việc 35, chất lượng lần trước 25, hiểu nhiệm vụ hiện tại 20, tải và thời gian chờ 10, chi phí 10. Thiếu dữ liệu dùng mức trung lập và hiển thị độ tin cậy thấp. Không mặc định hãng nào giỏi hơn.

Ghi nhận kết quả được chấp nhận, số lần sửa lại, kiểm thử thực tế và lựa chọn đổi người của anh. Không coi việc chat dài là chất lượng tốt. Tùy chọn **Học sở thích** tắt mặc định. Chỉ đề nghị thay quy tắc sau nhiều lần lặp lại, cho xem lý do, hoàn tác và xóa lịch sử học. Chi phí chưa có dữ liệu phải hiện “chưa biết”.

## 6. Kho đề xuất theo nền tảng

Mục tiêu là tìm đúng công cụ cho từng việc. Chia danh mục thành **Kết nối**, **Skill**, **Bộ nhớ**, **Phối hợp** và **Tham khảo theo công nghệ dự án**. Danh sách dưới đây là ứng viên mặc định để xem, chưa benchmark và không tự cài.

| Nhóm | Repo khởi điểm | Mục đích |
| --- | --- | --- |
| Đồ thị | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | Thử đầu tiên cho source và truy vấn quan hệ. |
| Tauri/Rust | [modelcontextprotocol/rust-sdk](https://github.com/modelcontextprotocol/rust-sdk) | Thử xây cầu nối MCP với backend hiện tại. |
| Codex | [openai/codex](https://github.com/openai/codex), [openai/skills](https://github.com/openai/skills) | Tham khảo giao thức và chọn skill phù hợp. |
| Claude | [anthropics/skills](https://github.com/anthropics/skills), [anthropics/claude-agent-sdk-python](https://github.com/anthropics/claude-agent-sdk-python) | Skill, phiên lập trình tùy chọn. Không suy ra điều khiển được Duet. |
| Google | [google/adk-python](https://github.com/google/adk-python), [googleapis/python-genai](https://github.com/googleapis/python-genai) | Thử luồng tác vụ và tùy chọn model. Ưu tiên kết nối Antigravity có sẵn. |
| Grok | [xai-org/xai-sdk-python](https://github.com/xai-org/xai-sdk-python) | Model đánh giá tùy chọn, độc lập với app Grok. |
| Dot, Duet, Gemini Agent, Muse | Theo dõi connector chính thức của từng app ở mục 2 | Không tự chọn repo bên thứ ba chỉ vì tên giống sản phẩm. Chưa có repo trực tiếp đã xác minh thì hiện rõ. |
| GitHub | [github/github-mcp-server](https://github.com/github/github-mcp-server) | Cân nhắc tác vụ GitHub giới hạn quyền đọc. Quét repo cơ bản dùng REST trực tiếp. |
| Mở rộng sau | [a2aproject/A2A](https://github.com/a2aproject/A2A), [mem0ai/mem0](https://github.com/mem0ai/mem0) | Nghiên cứu giao tiếp agent và so sánh giải pháp bộ nhớ khi đã có số đo. |

### Khi bấm Cập nhật danh mục

1. Chọn nền tảng, công nghệ, loại repo, giới hạn số ứng viên, giấy phép, ngôn ngữ và thời gian hoạt động. Cho dán URL hoặc ghim repo thủ công. Không quét GitHub lúc mở app.
2. Dùng [GitHub Search](https://docs.github.com/en/rest/search/search) và [bộ lọc repository](https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories). Truy vấn công khai chỉ gửi từ khóa chung. Không dùng tên dự án nội bộ, đường dẫn, URL remote riêng hoặc nội dung chat. Lưu thời điểm, commit và nguồn số liệu. Dừng khi chạm giới hạn API, tiếp tục từ trang trước khi có thể.
3. Gộp bản trùng, đánh dấu fork, archive, thiếu license, thiếu test, thiếu hỗ trợ Windows hoặc cần quyền rộng. Chỉ tải metadata và phần tài liệu giới hạn. Không chạy lệnh từ README, cài package hay clone hàng loạt.
4. So với lần trước, chia thành **Mới**, **Đáng thử**, **Có bản mới**, **Rủi ro tăng**, **Không còn duy trì**. Giữ nguyên repo đang ghim và phiên bản đang dùng. Phân biệt rõ **làm mới danh mục** với **nâng cấp công cụ**.
5. Trang chi tiết cho so sánh 2–3 repo, dẫn chứng, điểm trừ, quyền cần thiết, chi phí, khả năng thay thế, ngày kiểm tra và cách gỡ. Có nút thử trên repo mẫu trước khi đề nghị cài.

### Hai cách chấm điểm

**Thuật toán cục bộ** không cần model. Công thức thử nghiệm gồm tương thích nền tảng và bài toán 30, mức duy trì 20, chất lượng test/tài liệu 15, minh bạch giấy phép và quyền 15, chạy trên Windows và tài nguyên 10, mức sử dụng cộng đồng 10. So sánh trong cùng loại, giảm ảnh hưởng của số sao. Nếu thiếu dữ liệu, hiện độ phủ bằng chứng riêng. Một repo nhiều sao vẫn có thể không đủ điều kiện cài. Repo thiếu giấy phép hoặc cần quyền vượt chính sách chỉ cho xem xét thủ công.

**AI đánh giá bổ sung**. Chạy thuật toán trước, mặc định lấy 5 ứng viên. Chọn app đang kết nối, model cục bộ hoặc API có cấu hình. Chỉ hiển thị danh sách model mà kết nối thực sự hỗ trợ. Nếu app không cho chọn model, cho xuất đề bài để anh chọn model trong app và nhập nhận xét về. Xem trước dữ liệu, số lượt và chi phí ước tính. Giới hạn tổng thời gian, cho hủy và dùng lại kết quả theo commit, model và phiên bản tiêu chí.

AI đọc tài liệu như dữ liệu không tin cậy, không được thực thi hướng dẫn hoặc gọi công cụ ghi. Kết quả bắt buộc có căn cứ, điểm chưa biết, mức phù hợp và phép thử đề nghị. Hiển thị điểm thuật toán và nhận xét AI riêng. Nếu mâu thuẫn, đưa lý do cho người dùng. Đo hiệu quả bằng danh sách repo mẫu và đánh giá của anh, không mặc định AI chính xác hơn.

## 7. Bố cục giao diện

- **Project Inspector → AI Hub** mở theo dự án đang chọn. Có nút tiếp tục việc gần nhất và chỉ báo đồ thị đã cũ. Menu trái có một mục AI Hub cho nhiều dự án.
- **Phòng làm việc** hiển thị danh sách tài khoản → bot và cây phòng bên trái, các tab side chat có thể chia đôi cùng timeline ở giữa, task, quyền và ngữ cảnh sắp gửi bên phải. Thu gọn hai bên, kéo thay đổi kích thước, giữ header và chỉ cuộn vùng nội dung. Tránh nhúng nhiều WebView cho từng chatbot.
- **Bàn giao** cho so sánh thông tin mới với lần trước, bỏ từng mục, xem đích nhận, dấu hiệu bí mật và chi phí rồi xác nhận. Hiển thị trạng thái “đã sao chép”, “đã nhận” và “đã hoàn tất” riêng.
- **Bộ nhớ** xem theo dòng thời gian, quyết định hoặc đồ thị. Chọn node để xem việc, file và nguồn liên quan. Có nút sửa, thay thế và quên.
- **Kết nối** hiển thị năng lực thực tế, kiểm tra lại, ngắt và thu hồi. **Kho đề xuất** có bộ lọc, nút cập nhật thủ công, chế độ đánh giá và chọn model.
- Dùng chung theme, Context Menu, toast và phím tắt của WorkSpace. Khi xuất kết quả, mở lại Git Diff, File Compare, Build hoặc Terminal theo đúng worktree. Không tự khởi chạy lệnh của agent.

### Phác thảo màn hình chính

```text
AI Hub    [Dự án ▾] [Phòng ▾]    [+ Side chat]  [Chia đôi]  [Hàng đợi]
Tài khoản +         │ Sửa lỗi · A ●    Review · B ●   │ Bộ nhớ · 2 mới
  Codex A           │ [Codex A ▾] [Model ▾] [Chỉ đọc] │ Quyết định đã duyệt
    Agent code      │ Tin nhắn / Markdown / diff      │ Nguồn · HEAD
  Claude API B      │ Yêu cầu tool [Duyệt] [Từ chối]  │ Task đang giữ
  GPT cá nhân       │ [Đính kèm] [Soạn tin…] [Gửi]    │ Graphify
    Dot · Liên kết  │ [Dừng] [Thử lại] [Tách chat]    │ Gói bàn giao
```

Mỗi tab giữ bản nháp, tìm kiếm và vị trí cuộn riêng. Hiển thị tài khoản nhận ngay cạnh nút gửi, cảnh báo khác tổ chức và chi phí nếu có. Khi thu nhỏ chuyển về một cột chat, các tab khác vẫn chạy. Thông báo không làm đổi tab đang gõ.

## 8. Thiết kế kỹ thuật dự kiến

| Thành phần | Quyết định đề xuất |
| --- | --- |
| Giao diện | Tauri 2, HTML/CSS/JS hiện có. Tách trang AI Hub và không tải graph khi mở dashboard. |
| Bộ nhớ | Đề xuất SQLite nhúng cho metadata, giao dịch và tìm kiếm văn bản. Đây là kho nội bộ, không thêm lại driver SQLite trong Database Manager. Kiểm chứng tìm kiếm tiếng Việt có/không dấu. |
| Bảo vệ | Tận dụng cách dùng DPAPI của cấu hình API trong src-tauri/src/api.rs. Khóa truy cập tách khỏi memo. Không đưa đoạn nhạy cảm vào chỉ mục tìm kiếm rõ, log hay Git. |
| Tài khoản và chat | Rust quản lý kho tham chiếu, adapter theo provider, định tuyến sự kiện theo profile, chat và lượt. Một adapter không được làm đổi tài khoản của tab khác. |
| Cầu nối | Rust quản lý phạm vi. Thử MCP stdio theo app với tiến trình cầu nối nhẹ về WorkSpace qua named pipe giới hạn tài khoản Windows. Không mở thêm cổng mạng mặc định. |
| Hệ thống việc | Giao dịch nhận task theo revision, mã chống ghi trùng, lưu sự kiện và hàng chờ phục hồi. Không chạy lại thao tác có tác dụng phụ khi mở lại app. |
| Tích hợp Git | Tái sử dụng worktree trong src-tauri/src/git_tools.rs. Ghi nhận nhánh gốc và repo thật, kiểm tra thay đổi trước khi dọn. |
| Hiệu năng | Một lượt lập chỉ mục tại một thời điểm, giới hạn số tiến trình, theo dõi CPU/RAM, hỗ trợ hủy. Tạm dừng việc nền không thiết yếu khi máy bận. Không mở hàng loạt terminal khi khởi động. |

**Giao diện công cụ tối thiểu dự kiến** gồm lấy tóm tắt, tìm ghi chú, xem nguồn, nhận việc, gửi checkpoint, đề xuất quyết định và nộp kết quả. Backend tự xác định phạm vi từ quyền đã cấp. Không tin ID phòng do model tự yêu cầu. Không cung cấp công cụ shell toàn quyền qua bộ nhớ chung.

**Luồng dữ liệu** từ app → kiểm tra quyền → truy vấn ghi chú, Git và Graphify → lọc dữ liệu → xem trước khi vượt phạm vi → chuyển giao → xác minh kết quả → lưu sự kiện. Giao tiếp cloud cần lựa chọn rõ ràng. Chạy graph cục bộ vẫn có thể đưa dữ liệu ra ngoài nếu chuyển kết quả cho model cloud. Khi WorkSpace tắt, app ngoài có thể tiếp tục làm việc riêng. Chỉ hiển thị trạng thái đã xác nhận khi kết nối lại.

## 9. Lộ trình triển khai và điều kiện qua đợt

| Đợt | Phần giao được | Điều kiện qua đợt |
| --- | --- | --- |
| 0 · Khảo sát | Kiểm chứng Codex đầu tiên. Thử cùng lúc hai profile và hai thread bằng dữ liệu giả, xác nhận chính sách phân phối. Kiểm tra Claude và Antigravity làm ứng viên tiếp theo. | Lập ma trận theo app, tài khoản và thao tác. Nếu không có đường chat thật, ghi rõ điểm nghẽn, không thay bằng demo clipboard để tuyên bố đạt. |
| A1 · Tài khoản và bot | Két thông tin đăng nhập, lưu và mở lại profile, thẻ bot, quyền dự án, phòng, memo, backup. | Thêm hai profile, đóng mở lại, xác minh đúng danh tính, thu hồi một profile không làm đổi profile kia. |
| A2 · Chat thật | Adapter native đầu tiên, streaming, lịch sử, tìm kiếm, đính kèm theo quyền, duyệt tool, hủy, phục hồi và bộ nhớ. | Gửi và nhận thật trong WorkSpace. Không gắn sự kiện nhầm tab. Không hiển thị trạng thái thành công nếu chưa có ACK. |
| A3 · Side chat song song | Nhiều tab, cách ly profile, giới hạn máy, chuyển tài khoản bằng chat mới, gói bàn giao và inbox cho bot ngoài. | Hai tài khoản hợp lệ hoạt động đồng thời, thử đổi khi hết quota bằng lỗi giả lập, khôi phục và kiểm tra 10 ca. Thử riêng hai tài khoản cùng hãng trước khi công bố hỗ trợ hãng đó. |
| B · Thêm kết nối | Bổ sung provider native thứ hai, thử MCP và các kênh liên kết trợ lý cá nhân. | Đo từng bot, xác minh nhận/trả việc, kiểm tra thu hồi. Không đánh đồng SDK với bot cá nhân. |
| C · Graphify | Đồ thị cục bộ qua backend cho chat, bộ nhớ và giao việc. | Phân quyền cả đầu vào và đầu ra. Thiếu Graphify vẫn chat được. |
| D · Điều phối | Phụ thuộc, lease, nhiều worktree, review, xung đột và chọn agent theo tài khoản. | Không giao trùng khi rớt phiên, không trộn thay đổi. Trước D chỉ cho một người ghi trên mỗi repo. |
| R1/R2 · Kho repo | Module độc lập giữ danh sách mặc định, cập nhật bằng nút, chấm thuật toán rồi AI có chọn model. | Không tự cài. Ghi nhận nguồn, model, ngân sách và lý do chấm. |
| E · Thích nghi | Quy tắc gợi ý từ lịch sử đã cho phép. | Xem lý do, tắt hoặc hoàn tác. Không tự mở rộng quyền hay dùng tài khoản khác để vượt giới hạn. |

**MVP v3.1 gồm A1–A3, triển khai tuần tự.** Chỉ giao khảo sát đợt 0 trước. Dải sơ bộ cho A1–A3 là 29–50 ngày công, cần ước lượng lại sau [thử nghiệm Codex](AI-HUB-SPIKE-0.md). Trạng thái hai tài khoản khác hãng chạy được không chứng minh hai tài khoản thuê bao cùng hãng cách ly được. Khi chưa đạt, công bố đúng phạm vi thử được và giữ yêu cầu còn mở. Trước khi phát hành cho người khác phải kiểm tra lại điều kiện từng provider, quyền phân phối CLI/SDK, đăng ký OAuth, dữ liệu và chi phí. Không đóng gói bất kỳ tài khoản cá nhân nào.

### Bộ đo để quyết định có mở rộng

Chọn trước 10 nhiệm vụ mẫu gồm sửa lỗi, review, viết test, tài liệu và bàn giao sau khi đổi nhánh. So sánh cùng nhiệm vụ khi tự dán bối cảnh và khi dùng Hub. Ghi riêng theo app, model và phương thức kết nối.

- Mục tiêu thử nghiệm ngay cuối A3 là ít nhất 8/10 lần chuyển việc trả lời đúng cả bốn câu ở mục 1, thời gian chuẩn bị bàn giao trung vị giảm một nửa. Đo lượng văn bản truyền đi thay vì đoán số token nếu app không cung cấp.
- Không chấp nhận trường hợp đọc chéo phạm vi, mất quyết định đã duyệt, chạy trùng thao tác ghi hoặc gửi ra cloud ngoài chính sách.
- Đo thời gian mở WorkSpace, mức RAM khi rảnh, thời gian truy vấn và tải CPU khi lập chỉ mục trước/sau. Trước khi chốt ngưỡng, dùng máy và repo thực tế của anh.
- Không nâng lên tự động nếu chỉ mới kiểm tra bằng mock. Đánh dấu rõ tài khoản, phiên bản app, ngày thử và lỗi còn tồn tại.

**Tiến độ** đã thử Spike 0, triển khai [A1](AI-HUB-A1.md), [A2 · chat Codex](AI-HUB-A2.md) và [A3 · chat song song](AI-HUB-A3.md). Hai lượt A/B thật giao nhau 4.141 ms. Đã thử truyền dữ liệu qua 10 tình huống ngoại tuyến, chưa chấm chất lượng câu trả lời độc lập hoặc đo thời gian đối chứng. S09 vẫn chờ để giữ hai hồ sơ. S07 chưa đạt nên chưa bật công cụ. Nghiệm thu đầy đủ WebView2, Graphify và phát hành công khai vẫn ở các bước sau.

**[Đợt B](AI-HUB-B.md)** đã thêm adapter Claude Messages API và cầu nối MCP cho một gói bàn giao. Đã thử kênh Windows cục bộ và phản hồi Claude mô phỏng. Cần kiểm chứng riêng Claude thật và từng ứng dụng ngoài. Không thay đổi thiết lập đăng nhập Codex hay bật quyền thực thi công cụ.
