# AI Hub · Chốt phạm vi v3.1 và phản hồi review Spike 0

## Cập nhật sau thử nghiệm

[Biên bản S06 và S08](AI-HUB-SPIKE-0.md) xác nhận hai danh tính Team chạy đồng thời ba vòng trên CLI 0.172.0. S07 chưa đạt cách ly đọc tệp. S09 được chủ dự án hoãn để giữ cả hai hồ sơ. Không cần đổi phương án sang API vì lỗi hạn mức ngắn của B đã được xác nhận phục hồi qua provider.
**Quyết định: giữ phạm vi sản phẩm v3.1, cho phép chuẩn bị và khảo sát đợt 0. Chưa giao code A1–A3.** Đánh giá điểm số là ý kiến của người review. Kết quả cần căn cứ vào từng ca có bằng chứng.

### Ba quyết định có xác nhận trực tiếp

Chủ dự án đã trả lời trong cuộc trao đổi với bên soạn tài liệu. Dưới đây là nguyên văn ba lựa chọn, không suy diễn từ lời của reviewer.

| Mã | Lựa chọn của chủ dự án | Giới hạn |
| --- | --- | --- |
| Q1 | “Dùng cá nhân trước, giữ khả năng phát hành sau” | Không cấp quyền phân phối CLI hay cho phép đăng nhập thuê bao của bên thứ ba. |
| Q2 | “Cho phép đưa API vào MVP như lựa chọn riêng, mặc định tắt” | Không có ngân sách được duyệt. Không tự dùng API khi thuê bao lỗi. |
| Q3 | “Chấp nhận tạm, vẫn ghi rõ chưa có chat trong Hub” | Câu hỏi nêu cụ thể thẻ quản lý, hộp thư kết quả và mở app gốc cho bot chưa hỗ trợ chat. |

**Điểm chưa chốt:** nếu chỉ một thuê bao dùng được tại một thời điểm thì chủ dự án cần xem kết quả và quyết định có chấp nhận MVP giới hạn hay không. Quyết định cho phép đưa API vào sản phẩm không đồng nghĩa đồng ý thay thuê bao thứ hai bằng API.

### Phản hồi sáu nhóm rủi ro

| Nhóm | Xử lý |
| --- | --- |
| 1. Đa thuê bao và S10 | Đồng ý. Đã đối chiếu binary và schema cục bộ ở [S01](AI-HUB-SPIKE-0.md). S10 giả lập chỉ đo phản ứng của Hub. Tách bằng chứng từ provider thật theo từng mã lỗi. |
| 2. DDL | Đồng ý. Giữ thiết kế logic, không tự chốt migration trước khi biết cách provider định danh và lưu phiên. Bắt buộc có phụ lục DDL đã chạy thử trước khi code A1. |
| 3. Adapter và ngữ cảnh | Bổ sung phương án kênh nạp, mốc đã nạp, định giá và giữ chỗ. Đã thêm JSON Schema nháp cho tám loại sự kiện Hub. Sau spike phải chốt ánh xạ với từng phiên bản thật và kiểm tra các điều kiện ngoài schema. |
| 4. Bàn giao | Đồng ý tách bằng chứng file và lệnh, bổ sung thay đổi, HEAD, worktree và trạng thái lỗi. Gói v2 sửa theo bản nháp chưa phát hành. Không tự diễn giải cancelled là đã dừng bên ngoài. |
| 5. Tải | Giữ ngưỡng làm giả thuyết. Không tăng đồng thời từ stream mô phỏng. Phải đo lại với provider và công cụ thật, đúng phần cứng. |
| 6. Ước lượng | 29–50 ngày công chỉ cho A1–A3 một adapter. Chưa bao gồm khảo sát, nhà cung cấp thứ hai, Graphify, WebView, điều phối, kho repo hoặc học sở thích. |

**Điểm cần điều chỉnh trong đề xuất của reviewer:** có thể kiểm tra schema, giao thức và một phần hành vi provider trước khi có Hub. Không thể chứng nhận khả năng chống gửi lặp hoặc khôi phục của một Hub chưa triển khai. Đợt 0 chốt kịch bản S10 và thử phần nào đã có bộ chạy. Nghiệm thu S10 đầu cuối vẫn bắt buộc trên bản tích hợp trước khi công bố đa thuê bao.

## Lịch sử · Phản hồi v3.1 ngày 19/12/2026

[Phiếu đợt 0](AI-HUB-SPIKE-0.md) · [Kế hoạch](AI-HUB-PLAN.md) · [Đặc tả](AI-HUB-SPEC.md)

**Kết luận.** Đồng ý mở khảo sát trước, chưa giao đồng loạt A1–A3. Điểm 8,5 hay 6,5–7 là ý kiến reviewer, không phải kết quả kiểm thử. Độ khớp sản phẩm, độ đầy đủ hợp đồng và kết quả tích hợp thực tế phải đánh giá riêng.

| Nhóm nhận xét | Phản hồi v3.1 |
| --- | --- |
| API và chi phí | Đồng ý. Chủ dự án cho phép lựa chọn API riêng trong MVP, mặc định tắt. Quyết định này không cho phép tiêu tiền khi chưa duyệt ngân sách. |
| Bot mở ngoài | Đã chấp nhận tạm thẻ quản lý, inbox và mở app gốc. Không ghi đạt chat native, không cần spike WebView ở đợt này. |
| Đa thuê bao | Chưa chứng minh. Tách process và CODEX_HOME chỉ là điều kiện thử. Tài khoản API, hai key hoặc hai thread không thay được hai thuê bao. |
| Adapter | Bổ sung hợp đồng sự kiện, lỗi, chặn quyền và khôi phục. Việc model nói “chỉ đọc” không chứng minh sandbox thực thi. |
| Dữ liệu và bàn giao | Đồng ý sửa schema và khóa ghép. Nâng gói lên v2 có snapshot bằng chứng. Mẫu cũ v1 chỉ dùng khi nhập tài liệu lịch sử có xác nhận. |
| DPAPI và tìm kiếm | Đồng ý về xung đột nếu đặt unique trên ciphertext. Dùng khóa thay thế ngẫu nhiên và đối chiếu giá trị sau giải mã trong giao dịch giới hạn phạm vi. Không thêm hash rõ cho email hay đường dẫn. |
| Tệp, stream, quyền | Giới hạn A ở văn bản, phân biệt tệp chat với gói xuất. Gom delta và chỉ ACK sau commit bền vững. Không coi cùng user Windows là cách ly bí mật tuyệt đối. |
| Tiến độ và tải | Bỏ ước lượng MVP cũ, thêm dải ngày công có điều kiện và phép đo để nâng giới hạn. Hai lượt là ngưỡng xuất phát, không phải cam kết tăng tốc. |

Các thay đổi tài liệu đóng phần thiếu thiết kế ở mức đề xuất. Chưa đóng nghiệm thu đăng nhập, quyền, độ bền DB, tải và chi phí. Cần ghi kết quả thật vào biên bản trước khi tuyên bố hỗ trợ.

## Lưu trữ · Kết luận v3 trước vòng review này

Xem phần đầu tài liệu để biết quyết định mới nhất.

**Đính chính quan trọng.** V2 đã suy diễn sai mong muốn dùng các app hiện có thành chỉ cần luồng việc gắn chat ngoài. Yêu cầu mới chốt rõ chat thật trong WorkSpace, nhiều tài khoản và nhiều side chat đồng thời. V3 thay thế quyết định đó. Lịch sử v2 bên dưới giữ để truy vết, không dùng làm tiêu chí nghiệm thu hiện tại.

| Yêu cầu ngày chốt | V3 đáp ứng trong thiết kế | Cách chứng minh khi triển khai |
| --- | --- | --- |
| 1. Nhiều agent và bộ nhớ | A2–A3, B | Chuyển việc không lặp yêu cầu, không lộ chat riêng. |
| 2. Graphify | C | Truy vấn đồ thị qua Hub đúng phạm vi, vẫn chat được khi tắt graph. |
| 3. Kho repo | R1/R2 | Có mặc định, quét theo nút, thuật toán hoặc model lựa chọn, không tự cài. |
| 4. Trợ lý cá nhân | A1 và B | Dot, Duet, Gemini Agent, Grok, Muse có thẻ gắn tài khoản, hiển thị đúng khả năng. |
| 5. Phân công thích nghi | D/E | Xem lý do chọn tài khoản và agent, sửa và hoàn tác được. |
| 6. Lưu nhiều tài khoản | A1 | Thêm, đăng nhập lại, thu hồi độc lập. |
| 7. Chọn tài khoản trong chat | A2–A3 | Hai lượt hoạt động đồng thời và không lẫn dữ liệu. |
| 8. Side chat và chuyển khi hết quota | A3 | Tách phiên mới với gói bàn giao an toàn, không dùng quyền cũ. |
| 9. Danh sách bot và mở chat | A1–A2, B | Bấm đúng bot mở chat thật nếu được hỗ trợ. Bot chỉ mở ngoài còn thiếu chức năng chat và phải ghi rõ. |
| 10. Chỉ lập kế hoạch | Hiện tại | Chỉ sửa tài liệu, không thử đăng nhập hay gọi API bằng tài khoản thật. |

**Điểm cần giữ ý kiến.** Có giao thức chat chưa đủ chứng minh đăng nhập thuê bao đồng thời, API liệt kê bot, hủy thật hoặc quyền phát hành. Chế độ token ngoài của Codex là thử nghiệm. Không suy ra sử dụng cá nhân được miễn giới hạn của Claude. Antigravity App, CLI và IDE có thể chia sẻ đăng nhập. Các nguồn chính thức được dẫn ở mục 2 của kế hoạch.

## Lưu trữ · Review v2 trước khi chốt lại phạm vi

Các ước lượng bên dưới chưa bao gồm lớp đăng nhập và giao diện chat v3.

**Kết luận:** nên tiến hành khảo sát đợt 0, chưa giao triển khai đồng loạt. Nhận xét về phạm vi lớn và rủi ro tích hợp là đúng. Chỉ số 8,5/10 hay 5,5–6/10 là đánh giá cá nhân của người review. Chưa có thang chấm độc lập để xác nhận độ chính xác. Dùng điều kiện qua từng đợt thay cho điểm tổng.

## Đối chiếu đủ 12 nhóm

| Mục | Kết luận | Phần giữ lại, thay đổi và lý do |
| --- | --- | --- |
| 1. Baseline | Đồng ý | Ghi commit đang làm việc khác tag phát hành, máy quan sát được, module có thật và ranh giới cửa sổ. Máy phát triển không đại diện cho máy sạch. |
| 2. Side chat | Đồng ý | Chọn luồng việc gắn chat ngoài vì người dùng đã yêu cầu dùng app sẵn có. Tránh xây thêm chat client trong MVP. |
| 3. Danh tính | Đồng ý có điều kiện | Phân biệt app, account, thiết bị, phiên, agent, lần chạy. Mã ghép chỉ chứng minh người cầm mã tại thời điểm ghép. Không chứng minh danh tính app nếu thiếu xác nhận từ nhà cung cấp. |
| 4. Đầu độc bộ nhớ | Đồng ý | Nội dung nhập về là dữ liệu chưa duyệt. Chỉ người dùng có quyền quyết định ràng buộc. Duyệt một bản không duyệt ngầm mọi sửa đổi sau đó. |
| 5. Dữ liệu | Đồng ý có điều kiện | Bổ sung quan hệ, khóa, JSON Schema, giới hạn, backup và migration. Không ghi chỉ mục FTS trên đĩa cho ghi chú đã mã hóa. Đề xuất chỉ mục trong bộ nhớ theo phạm vi. |
| 6. MCP | Đồng ý về kiểm chứng | [MCP Tools](https://modelcontextprotocol.io/specification/latest/server/tools) để model lựa chọn gọi công cụ. Chỉ có tên tool chưa chứng minh agent luôn gọi. V1 đã nêu giới hạn, v2 thêm bài thử quan sát từng thao tác và đường lui thủ công. |
| 7. Local và cloud | Đồng ý một phần | Dịch vụ cloud không tự đọc được named pipe trên PC. Tuy nhiên [Dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) có thể dùng local skill sau khi cấp quyền riêng. Phân loại theo đường dữ liệu thực tế, không cố định theo hãng. |
| 8. Graphify | Đồng ý trong phạm vi Hub | Chỉ Hub truy vấn graph cho kết nối do Hub quản lý. Lọc kết quả cuối chưa đủ nếu graph chứa node, đếm hoặc đường đi qua file cấm. Cần giới hạn đầu vào trước khi dựng. Không thể cấm tool ngoài Hub tự đọc dữ liệu mà nó vốn có quyền. |
| 9. Điều phối | Đồng ý, tách giai đoạn | A có trạng thái và kiểm tra revision. B thêm nhận việc nguyên tử. D mới có heartbeat, worktree và điều phối thực. Đưa toàn bộ hệ thống lease vào A sẽ tạo cảm giác theo dõi được một chat thủ công. |
| 10. Kho repo | Đồng ý | Tách thành R1/R2 nhưng vẫn giữ trong lộ trình vì đây là yêu cầu trực tiếp. Có thể phát triển độc lập sau khi đo giá trị A. |
| 11. Vận hành | Đồng ý | Giao diện tiếng Việt, một máy trước, đủ trạng thái lỗi, sao lưu và phục hồi ở A. Không đợi đợt cuối mới thử mất dữ liệu. |
| 12. Kiểm thử | Đồng ý, tăng yêu cầu | 8/10 đo chất lượng bàn giao. Một ca lộ dữ liệu, sai quyền hoặc mất checkpoint vẫn chặn phát hành dù điểm trung bình đạt. |

## Bổ sung ngoài review

- **Tách quyền đọc với quyền xuất.** Agent xem được nội dung trong phạm vi Hub vẫn phải qua chính sách riêng khi gửi ra provider hoặc thư mục đồng bộ. Một lần copy thủ công có thể vào lịch sử clipboard của hệ điều hành.
- **Giải quyết mâu thuẫn giữa revision và checkpoint.** Chỉ đổi revision nhiệm vụ khi thay chỉ thị hoặc giao lại. Checkpoint tăng số thứ tự sự kiện riêng. Tránh tự làm kết quả trả về lỗi thời sau mỗi lần lưu.
- **Thu hồi không xóa được bản đã phát.** Khóa lượt tiếp theo, dừng phát dữ liệu chờ gửi và ghi sổ đích nhận. Bản ngoài quyền kiểm soát cần xử lý tại dịch vụ đó.
- **Khôi phục không làm sống lại quyền cũ.** Sau restore phải hủy luôn phiên, quyền và việc đang chờ gửi, đối chiếu danh sách đã xóa trước khi cho tìm kiếm.
- **Tiêu chí dừng.** Nếu A không giúp tiết kiệm thời gian, ưu tiên sửa cách chọn bối cảnh. Nếu Graphify không tốt hơn tìm kiếm thường trên ngôn ngữ nào, không bật mặc định cho ngôn ngữ đó.

## Tiến độ và ước lượng

Giữ dải thời gian của reviewer để tham khảo riêng, gồm 3–5 ngày khảo sát, 2–4 tuần cho A, 2–3 tuần cho phần tích hợp ban đầu, 3–6 tuần phối hợp, 3–5 tuần cho kho repo và 2–4 tuần thích nghi. Mốc 2–3 tuần của review gộp hai rủi ro khác nhau là B và C. Cần đo lại từng phần. Không tính thời gian chờ tài khoản, nhà cung cấp mở quyền hoặc chính sách doanh nghiệp thành thời gian lập trình.

**Có thể giao ngay việc lập ma trận, chuẩn bị dữ liệu giả và thử nghiệm thủ công.** Trước khi giao code A cần chốt mô hình dữ liệu nghỉ, phạm vi backup, môi trường kiểm thử và duyệt các mặc định sản phẩm ở đầu kế hoạch. Không có tích hợp nào được đánh dấu đạt từ việc chỉ đọc tài liệu.
