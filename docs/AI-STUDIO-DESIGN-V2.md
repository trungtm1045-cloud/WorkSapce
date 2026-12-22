# WorkSpace AI Studio Design v2

**Bản thiết kế để duyệt · Chưa tích hợp vào WorkSpace**

[Mở prototype độc lập](AI-STUDIO-V2.html) · [Đối chiếu thiết kế v1](AI-STUDIO-DESIGN.md) · [Giao diện v1](AI-STUDIO.html)

## 1. Mục tiêu và quyết định thiết kế

Người dùng mở một dự án trong WorkSpace, chọn AI và giao việc. Khi cần đổi model, họ giữ được lịch sử cục bộ, chọn dữ liệu muốn chuyển và xem kết quả ở cùng một nơi. Khi nhiều AI làm việc, người dùng biết việc nào đang chạy, việc nào chờ duyệt, ai đã thay đổi tệp nào và cách quay lại.

Bản này tổng hợp [AI Studio v1](AI-STUDIO-DESIGN.md) và đề xuất “AI Hub hợp nhất trong WorkSpace” ngày 22/12/2026 do chủ dự án cung cấp. Các quyết định dưới đây là đề xuất để duyệt. Không khôi phục mã nghiệp vụ AI Hub cũ.

| Vấn đề | Quyết định v2 | Lý do |
|---|---|---|
| Đơn vị trung tâm | Một nhiệm vụ thuộc một dự án, có thể qua nhiều phiên và nhiều lượt chạy | Chuyển AI vẫn giữ mục tiêu và bằng chứng |
| Khi mở Studio | Vào thẳng Workspace, có thể ghim Overview làm trang đầu về sau | Giao một việc không cần qua bảng quản lý |
| Tích hợp | Ưu tiên tiến trình agent chính thức cho lập trình. Hỗ trợ ACP và đường API độc lập | Giữ chức năng riêng của hãng, hỗ trợ thêm model không có agent |
| Nhiều tài khoản | Hồ sơ tách biệt, chuyển thủ công, cho xem quyền và nguồn tính phí | Không tự chuyển khi hết quota |
| So sánh | Hai chế độ trả lời và triển khai | Tránh tạo worktree hoặc phát sinh ba lượt thực thi khi chỉ cần tư vấn |
| Bộ nhớ | Chọn theo dự án, phiên và đích nhận. Graphify theo yêu cầu | Hạn chế gửi dữ liệu, RAM và thời gian khởi động |
| Duyệt | Kế hoạch, quyền thực thi, diff và merge là những quyết định riêng | Duyệt phương án không cấp toàn quyền cho agent |
| Phân phối | Cá nhân trước, có đường phát hành sau | Kiểm tra lại quyền phân phối runtime, đăng nhập và thương hiệu trước khi phát hành |

### Ranh giới bản thử

File HTML chứa toàn bộ CSS, JavaScript và dữ liệu mẫu, mở trực tiếp bằng trình duyệt. Không đọc repo, quét máy, kết nối mạng, cài runtime, đăng nhập, thu tiền hoặc chạy lệnh. Trạng thái chỉ nằm trong tab. Tải lại để đặt lại. Không nhập mã nguồn hay thông tin bí mật thật.

Tên model, quota, thời gian, diff, tiến độ và kết quả kiểm thử đều để minh họa. Phiên tạo mới dùng kịch bản mẫu theo dự án. Không dùng số liệu này để so sánh năng lực các hãng. Prototype có tiếng Việt và một số nhãn kỹ thuật tiếng Anh. Bản tích hợp dự kiến dùng hệ thống vi/en/zh/ja và ba bố cục menu sẵn có.

## 2. Năm màn hình của cùng một tính năng

### 2.1 Workspace · Làm việc

![Phiên làm việc](AI-STUDIO-V2-0.png)

- Trái có phiên mới, tìm kiếm, chờ duyệt, phiên theo dự án, tài khoản hiện tại và bộ nhớ. Giữa có mục tiêu, người thực hiện, thao tác gập được, yêu cầu phê duyệt và ô nhập. Phải có kế hoạch, diff, kiểm thử, log và bộ nhớ.
- Trên cửa sổ hẹp, chi tiết và danh sách phiên mở thành bảng trượt. Thanh điều hướng chuyển sang icon có tooltip. Nút dấu hỏi mở hướng dẫn.
- Mỗi phiên giữ bản nháp riêng. Ctrl+K tạo phiên, Ctrl+Enter gửi thử từ ô nhập. Hỏi phụ được lưu tách biệt cho tới khi người dùng đưa câu hỏi về ô nhập. Gửi khi đang chạy đưa nội dung vào hàng đợi. Bản thật cần phân biệt xếp hàng và chỉ dẫn tức thời khi agent hỗ trợ.
- Bản thử cho phép từ chối, duyệt, nhận xét dòng thay đổi mẫu, xem bằng chứng, bỏ diff và mở lại kế hoạch. Bản thật cần neo nhận xét theo đường dẫn, phiên bản diff và dòng. Nếu tệp đã đổi thì đánh dấu nhận xét cũ.
- Sau MVP mới thêm chia đôi hai phiên, terminal thực, xem trước trình duyệt, video và nhận xét theo lô. Không cần viết lại IDE.

| Chế độ | Dữ liệu và quyền mặc định | Kết quả mong đợi |
|---|---|---|
| Hỏi đáp | Chỉ nội dung chọn gửi | Câu trả lời hoặc tài liệu |
| Lập kế hoạch | Chỉ đọc dữ liệu trong phạm vi đã duyệt | Các bước, tệp dự kiến và cách kiểm tra |
| Viết code | Chỉ ghi trong worktree đã cấp quyền | Diff và bằng chứng |
| Review | Chỉ đọc bản sửa và kết quả kiểm thử | Vấn đề theo mức độ, vị trí và cách tái hiện |

Trong bản thử, Lập kế hoạch và Viết code dùng chung bước duyệt mẫu để minh họa chuyển trạng thái. Bản thật phải chuyển rõ sang quyền sửa khi người dùng đồng ý.

### 2.2 Overview · Điều phối

![Bảng điều phối](AI-STUDIO-V2-1.png)

Xem theo bảng hoặc danh sách, lọc theo dự án và trạng thái. Bấm một việc để mở đúng phiên. “Chờ duyệt” là cần quyết định trước hành động. “Chờ review” là đã có sản phẩm để xem. Số trên thẻ là dữ liệu chung với Workspace.

Vòng đời dự kiến gồm bản nháp → xếp hàng → chạy → chờ duyệt → chạy tiếp → chờ review → hoàn tất. Có các nhánh tạm dừng, từ chối, hủy, cần trả lời, hết hạn mức, mất kết nối, xung đột và lỗi. Khi chưa rõ lệnh có thực thi hay chưa, hiển thị trạng thái cần xác minh thay vì gửi lệnh lần nữa. Chỉ hiển thị % khi có tổng số bước đáng tin cậy.

### 2.3 Compare · So sánh

![So sánh](AI-STUDIO-V2-2.png)

| | Câu trả lời | Bản triển khai |
|---|---|---|
| Đầu vào | Cùng câu hỏi và bản ngữ cảnh đã duyệt | Cùng commit gốc, dữ liệu mẫu và tiêu chí kiểm thử |
| Thực thi thật | 2–3 lượt độc lập, không tool mặc định | Mỗi phương án có worktree, cổng, thư mục tạm và cấu hình thử riêng |
| Đối chiếu | Lập luận, giả định, rủi ro, thời gian, chi phí | Diff, số tệp, build, test, hồi quy, khả năng hoàn tác |
| Quyết định | Chọn model cho lượt sau | Đưa một diff vào review, không tự merge |

Bản thử có ba cột cố định. Vào Bản triển khai → Xem và chọn diff → Đưa vào review. Dùng cùng bộ test độc lập khi triển khai thật. Không dùng độ dài diff, tốc độ hay điểm do agent tự chấm làm tiêu chí duy nhất. Nếu phương án lỗi vẫn cho xem nguyên nhân nhưng phải có bước xác nhận trước khi áp dụng. Bắt buộc ước lượng chi phí theo từng đích và giới hạn số lượt đồng thời trước khi gửi.

### 2.4 Connections · Kết nối

![Kết nối](AI-STUDIO-V2-3.png)

Thẻ theo hãng hiển thị runtime, hồ sơ và hạn mức. Thử thêm, ngắt, kết nối lại hồ sơ và bật thử ngân sách. Không cho ngắt khi có phiên chạy hoặc tạm dừng. Hạn mức không rõ phải hiển thị “Chưa rõ”. Nút kiểm tra runtime chỉ trình diễn kết quả mẫu.

Bản thật dùng Environment Doctor để phát hiện bản cài, kiểm tra phiên bản, nguồn phát hành, chữ ký hoặc checksum và dung lượng. Chỉ cài sau khi người dùng đồng ý. Cho biết rõ có cần CLI, SDK, Node hoặc Python. Chỉ khởi động tiến trình khi dùng. Tách hồ sơ theo hãng, tài khoản và môi trường. Không suy ra hai tài khoản độc lập chỉ vì có hai thư mục cấu hình.

### 2.5 Memory · Bộ nhớ

![Bộ nhớ](AI-STUDIO-V2-4.png)

Đổi dự án, chọn phiên, thêm, sửa, xóa quy tắc rồi tích phần cần chia sẻ. Sửa ghi nhớ sẽ bỏ chọn bản cũ. Lựa chọn đồng bộ với tab Bộ nhớ trong Workspace. Xem gói bàn giao trước khi chuyển. Trong bản thật, xóa bản cục bộ không thể thu hồi dữ liệu đã gửi đi.

| Tầng | Nội dung | Cách nạp đề xuất |
|---|---|---|
| 1 | Quy ước và quyết định dự án | Chỉ các quy tắc cho phép chia sẻ |
| 2 | Mục tiêu và tóm tắt nhiệm vụ | Xác nhận khi chuyển đích |
| 3 | Thử nghiệm, lỗi và quyết định liên quan | Tìm theo nhiệm vụ |
| 4 | Trích đoạn tệp, thay đổi và chứng cứ | Duyệt trước khi gửi |
| 5 | Quan hệ mã nguồn qua Graphify | Theo yêu cầu, chỉ cập nhật phần cần thiết nếu hỗ trợ |

Gói bàn giao thật cần có dự án, nhánh, worktree, commit gốc và hiện tại, thay đổi chưa commit, mục tiêu, bước đã làm, quyết định, lần thử thất bại, bản sửa, bằng chứng, việc tiếp theo và phần đã loại. Người dùng xem chính nội dung chuẩn bị gửi cùng tài khoản nhận. Lưu phiên bản bộ nhớ và mã băm của gói theo đích. Nếu nguồn thay đổi sau khi duyệt thì duyệt lại. Không gửi khóa, quyền của lượt trước, trạng thái suy luận nội bộ hay phiên đăng nhập. Không hứa chuyển toàn bộ trạng thái riêng của hãng.

## 3. Các luồng dùng thử

| Luồng | Thao tác | Kết quả cần nhìn thấy |
|---|---|---|
| Duyệt | Tối ưu menu ngang → Duyệt bản sửa thử → Kiểm thử mẫu | Overview cập nhật trạng thái, tab Kiểm thử có kết quả mẫu |
| Đổi hãng | Bộ nhớ → bỏ chọn tệp → chọn tài khoản Claude → kiểm tra gói → xác nhận | Tệp bị loại, lịch sử cũ vẫn còn, lượt mới về Hỏi đáp |
| Chạy song song | Overview → Giảm tải lúc khởi động → gửi yêu cầu → mở hàng đợi | Chỉ phiên đó có yêu cầu chờ, có thể đưa về ô nhập |
| So sánh | Compare → Bản triển khai → chọn một diff → review → bỏ bản sửa | Không tự merge, phiên trở lại chờ duyệt |
| Hồ sơ | Connections → thêm hồ sơ → kiểm tra hạn mức → ngắt | Hồ sơ mới chưa rõ hạn mức, không ngắt tài khoản có việc đang chạy |
| Dữ liệu | Memory → thêm quy tắc → tích ở một phiên → chuyển phiên → sửa quy tắc | Không tự chia sẻ sang phiên khác, cần chọn lại sau sửa |

## 4. Kiến trúc đề xuất

Giữ Tauri 2, Rust, HTML, CSS và JavaScript của WorkSpace. Tách giao diện khỏi quyền thực thi. Tên API và cấu trúc dưới đây để thiết kế, chưa có command nào được thêm vào app.

```text
AI Studio UI · 5 màn hình
    │ sự kiện và yêu cầu có kiểu dữ liệu, phiên bản
Rust
    ├─ Project / Task / Session / Run
    ├─ Account / Capability / Quota / Budget
    ├─ Context / Memory / Handoff
    ├─ Approval / Worktree / Checkpoint / Evidence
    └─ Adapter
         ├─ Codex app-server
         ├─ Claude Code hoặc Agent SDK theo điều kiện tích hợp
         ├─ ACP client → agy acp và agent tương thích
         └─ API trực tiếp hoặc local khi bật
```

### Ba đường kết nối

1. **Agent chính thức** được ưu tiên khi cần thao tác với source. WorkSpace hiển thị hành động và phê duyệt khi giao thức hỗ trợ. Không tự thực thi lại thao tác agent đã chạy.
2. **API** dùng khi người dùng chủ động chọn. Phải phân biệt rõ API và gói thuê bao. Không tự chuyển sang API khi hết quota. Model local có giới hạn RAM riêng.
3. **Ứng dụng ngoài** chưa có giao thức phù hợp có thể chỉ có thẻ mở app gốc sau này. Không nhúng trang đăng nhập hay lấy cookie để giả tích hợp.

Mỗi profile có danh sách khả năng theo phiên bản. Phân biệt chat, chọn model, resume, hủy, chỉ dẫn tức thời, tool, diff, phê duyệt, báo quota và browser. Khả năng chưa xác minh phải ghi rõ, không tự mở bằng cách đổi nhãn UI. Tách runtime khỏi model và nguồn tính phí. Một tài khoản có thể chỉ thấy một phần danh mục. Ghim phiên bản đã kiểm thử và lưu fixture giao thức không chứa bí mật.

### Dữ liệu, quyền và tính ổn định

- Đề xuất lưu SQLite cục bộ với khóa dự án, nhiệm vụ, phiên, lượt chạy, từng sự kiện, phiên bản ghi nhớ, hồ sơ và bằng chứng. Thông tin xác thực do runtime giữ nếu đăng nhập qua runtime. Khóa API hoặc OAuth riêng thuộc kho bí mật Windows. Không lưu vào chat, log, bộ nhớ hay file xuất.
- Sự kiện gồm phiên bản, ID dự án, phiên, lượt chạy, adapter, số thứ tự, thời điểm, loại và dữ liệu. Phân biệt delta, kế hoạch, yêu cầu quyền, hành động, diff, chứng cứ, usage, hạn mức, lỗi và kết thúc. Ghi bền vững trước khi xác nhận, khử trùng lặp khi nối lại. Có thời hạn chờ và cơ chế hủy.
- Quyền kiểm tra ở Rust theo cửa sổ, hành động, đường dẫn thật, môi trường, phiên bản diff và thời hạn. Tách riêng đọc, ghi, lệnh, mạng, trình duyệt, commit, push. Nếu không thực thi được giới hạn thì chỉ cho chat với dữ liệu được chọn. Worktree không thay thế sandbox. Không cho nội dung từ repo tự phê duyệt.
- Mỗi worktree chỉ có một lượt ghi. Kiểm tra trạng thái cây làm việc trước và sau. Chỉ hoàn tác phần do AI tạo khi không xung đột với phần người dùng sửa. Nếu xung đột, mở trình so sánh và yêu cầu quyết định. Không tự xóa nhánh khi còn dữ liệu chưa lưu.
- Tách hạn mức thuê bao do hãng báo, usage thực và giá API ước tính. Hiện nguồn, lần cập nhật, cửa sổ reset khi biết. Giữ ngân sách trước khi gọi song song, không tự đổi tài khoản hoặc mua thêm. Chưa có giá tin cậy thì yêu cầu quyết định.
- Tải Studio khi mở, không quét mọi repo hoặc khởi động đồng loạt CLI khi chạy WorkSpace. Dừng tiến trình rảnh sau khi lưu trạng thái. Giới hạn đồng thời theo số đo máy thật. Đo mở lạnh, RAM nhàn rỗi, CPU khi stream, độ trễ hủy và thử lại khi mất mạng.
- Không tái sử dụng kho hay đọc lịch sử AI Hub cũ trong MVP. Tương lai có thể thêm nhập dữ liệu chọn lọc sau khi người dùng duyệt.

## 5. Lộ trình và cổng nghiệm thu

| Đợt | Phạm vi | Chỉ chuyển tiếp khi |
|---|---|---|
| 0 | Kiểm chứng Codex, Claude, Antigravity và ACP | Ghi phiên bản, tài khoản hợp lệ, khả năng thực, login, resume, quyền, lỗi, cách tính phí và khả năng phân phối. Thử hai hồ sơ nếu có tài khoản và được phép. |
| 1 | Core, giao diện, Connections, Doctor | Lưu phiên qua restart. Không lộ khóa, không tự cài và không tự gọi dịch vụ. |
| 2 | Một tác vụ Codex xuyên suốt | Chat, stream, dừng, duyệt, diff, kiểm thử, phục hồi sau ngắt. Có worktree và bảo vệ ghi cơ bản trước lần sửa thật đầu tiên. |
| 3 | Claude và Antigravity | Từng adapter có hợp đồng kiểm thử riêng. Đổi model, phân biệt quyền và tài khoản, không tự fallback. |
| 4 | Bộ nhớ và bàn giao | Chuyển một việc sang hãng khác, xác minh nội dung đã gửi và dữ liệu bị loại. |
| 5 | Worktree song song, checkpoint, rollback, review | Thử hai AI và một người cùng đổi code, không mất phần sửa thủ công. |
| 6 | Điều phối, hàng đợi, hỏi phụ | Trạng thái bền vững, hủy từng việc, không chạy trùng sau khi mất kết nối. |
| 7 | Hai chế độ so sánh | Cùng đầu vào, kiểm thử độc lập, chi phí rõ, chọn được một bản mà không tự merge. |
| 8 | Graphify, MCP, Skills, trình duyệt | Xác nhận quyền, dữ liệu và chi phí tài nguyên cho từng kết nối. |
| 9 | Vai trò và tự động hóa | Người dùng duyệt phân công, lịch và ngân sách. Không tự chạy vô hạn. |
| 10 | Đóng gói | Nghiệm thu trên máy sạch, bốn ngôn ngữ, hiệu năng, dữ liệu và điều kiện phát hành. |

An toàn, kiểm thử và hiệu năng được kiểm tra xuyên suốt. Không lấy 29–50 ngày công của kế hoạch cũ cho phạm vi mới. Chỉ chốt ước lượng sau khi có số đo và ma trận thực tế đợt 0.

## 6. Nguồn và điểm còn mở

- [Codex app](https://openai.com/index/introducing-the-codex-app/) và [Codex app-server](https://developers.openai.com/blog/codex-as-a-platform) cho tổ chức phiên, worktree và giao tiếp agent. [Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source/) cần đối chiếu điều kiện ứng dụng nguồn mở chạy cục bộ và trường hợp thương mại.
- [Claude Code Desktop](https://claude.com/resources/articles/claude-code-desktop-redesign), [Claude Projects](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects) và [Artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them) cho bố cục, review và bộ nhớ. [Điều kiện Claude Code](https://code.claude.com/docs/en/legal-and-compliance) cần kiểm tra theo phương án phát hành. Không coi token thuê bao là khóa API tự do sử dụng.
- [Antigravity ACP](https://antigravity.google/docs/ide/extensions/acp/) và [Artifacts](https://antigravity.google/docs/artifacts/) cho agent, bằng chứng và phê duyệt. Chưa xác minh bất kỳ hệ số tiêu hao quota cố định nào khi chạy ACP.
- [ACP Initialization](https://agentclientprotocol.com/protocol/initialization) cho việc thương lượng phiên bản và khả năng. Chưa cam kết mọi agent có cùng quyền, resume hay báo quota.

**Câu hỏi cần chốt sau khi xem thử** là ưu tiên phiên làm việc hay bảng điều phối khi mở, mức chi tiết cần hiện cạnh ô nhập, có cần chia đôi hai phiên ngay trong MVP và hãng nào phải dùng được qua thuê bao trước khi chấp nhận thử API. Không có quyết định nào ở đây cho phép phát sinh chi phí.
