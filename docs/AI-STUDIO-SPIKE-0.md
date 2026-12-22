# AI Studio · Biên bản đợt 0

Đối chiếu [cổng nghiệm thu v2.1](AI-STUDIO-DESIGN-V2.1.md). Mốc khảo sát trên máy Windows của chủ dự án, 22/12/2026. Xem kết quả mới nhất ở cuối tài liệu. Không phải thông báo hỗ trợ chính thức các thuê bao.

## Kết quả khảo sát ban đầu

| Runtime | Đã xác minh trên máy | Chưa chứng minh |
|---|---|---|
| Codex CLI 0.172.0 | Hai tiến trình app-server riêng, hai hồ sơ A và B có thông tin đăng nhập ChatGPT khác nhau qua account/read. account/rateLimits/read trả hai cửa sổ 300 và 10.080 phút, có mốc reset trên cả hai. Hai thread thử chạy chồng 4.271 ms (4,271 giây). | Hủy riêng A giữa lượt khi B đang chạy, resume sau khi mở lại app, độ trễ cập nhật quota, chi phí và usage từng câu, quyền phân phối. |
| Claude Code 2.1.332 | Chạy được lệnh kiểm tra phiên bản và auth status. Trạng thái ban đầu chưa đăng nhập trong môi trường kiểm tra tách biến API. | Chưa có phiên thật để thử tài khoản, hủy, resume, quota hoặc model. |
| Antigravity CLI 1.6.1 | ACP initialize v1 thành công, agent công bố loadSession. Sau khi chủ dự án chạy agy login, agy usage --json trả một cửa sổ tuần, remaining_fraction = 1 và reset_time UTC. Lệnh kiểm tra báo 0 token. Đã xác nhận đường đọc quota qua CLI riêng. | Công bố khả năng chưa chứng minh khôi phục phiên. Chưa thử inference, hai tài khoản, độ trễ làm mới hoặc quota qua ACP thuần. |

**Hãng thứ hai được chọn là Google Antigravity.** Mốc quan sát ban đầu là 100% còn lại trong cửa sổ tuần, không đại diện cho các model hay tài khoản khác. Trước khi đăng nhập lệnh usage báo lỗi. Sau khi đăng nhập, bộ kiểm tra Rust đọc trường command.data.groups[].buckets[], quy đổi tỷ lệ còn lại thành phần trăm đã dùng và chỉ đưa cửa sổ, phần trăm, thời điểm đặt lại ra giao diện. Không lưu mã bucket. Không suy ra thời điểm cố định nếu mốc reset thay đổi giữa các lần kiểm tra.

Hai lần kiểm tra dưới sandbox và tài khoản desktop có thể khác nhau vì quyền truy cập kho đăng nhập. Trên máy này hai hồ sơ Codex cùng lỗi giao thức trong sandbox nhưng trả kết quả hợp lệ khi chạy chương trình kiểm chứng trong phiên người dùng. Không kết luận mất đăng nhập chỉ vì bắt tay thất bại.

## Bằng chứng hai lượt Codex

Công cụ riêng [studio-parallel.cjs](../tools/studio-parallel.cjs) yêu cầu tham số đồng ý rõ ràng và **có tiêu hao hạn mức**. Không chạy trong test tự động. Chủ dự án đã duyệt và đã dùng đúng một lượt trên mỗi tài khoản. Muốn lặp lại cần ngân sách thử mới. Không gửi source. Mỗi lượt dùng mã ngẫu nhiên trong thư mục trống, thread tạm thời, chế độ chỉ đọc và không chấp nhận công cụ.

| Hồ sơ | Bắt đầu (Unix ms) | Kết thúc (Unix ms) | Phản hồi |
|---|---:|---:|---|
| A | 1797908288468 | 1797908296257 | Đúng mã A, có delta, hoàn tất, không tool |
| B | 1797908288468 | 1797908292739 | Đúng mã B, có delta, hoàn tất, không tool |

Đo từ sự kiện turn/started tới turn/completed nhận bởi chương trình trên PC. Kiểm tra ID thread khác nhau, ID turn, nội dung cuối và sự kiện stream. Đây là bằng chứng hai lượt đồng thời ở cấp giao thức, không suy ra kiến trúc máy chủ. Không lưu email, token, mã thử, transcript hay ID thật trong biên bản. Không đăng xuất, thu hồi hay sửa cấu hình đã lưu của A/B.

## Phần đã có trong WorkSpace

- Trang AI Studio → Kết nối AI. Kiểm tra theo yêu cầu, không quét khi khởi động. Ba hãng kiểm tra lần lượt, riêng A/B dùng hai tiến trình. Không gửi prompt, đăng nhập, cài đặt hay đổi tài khoản qua trang này.
- Command studio_check chỉ cho cửa sổ chính. Chỉ nhận tên adapter thuộc danh sách cho phép. Mỗi lần chỉ một yêu cầu kiểm tra, có giới hạn thời gian cho từng RPC. Tên, mật khẩu, token và nội dung phản hồi thô không được trả ra UI.
- Hỗ trợ trước các đường cài Windows x64 đã thấy trên máy: Codex và Claude cài qua npm theo người dùng, Antigravity dưới LocalAppData. Codex hiện chỉ đọc hồ sơ thử home-A và home-B của WorkSpace-Spike0 với keyring và thư mục thử tương ứng. Không tự đọc tài khoản Codex mặc định. Chưa hỗ trợ cấu hình đường dẫn và thêm hồ sơ từ giao diện.
- Số liệu hiển thị là ảnh chụp tại lần kiểm tra gần nhất, không phải số liệu thời gian thực. Chưa có dữ liệu thì không điền 0%. Phiên bản file HTML chỉ xem giao diện, không gọi được runtime.
- [Bộ kiểm tra Rust](../src-tauri/src/studio_probe.rs) dùng chung cho khảo sát và app. Đã kiểm tra Cargo offline, ba unit test độc lập về giới hạn dữ liệu, tỷ lệ quota và danh sách lệnh, ACL sinh tự động cho 51 command, Chrome hai kích thước với dữ liệu mẫu. Chưa click-test bản EXE tích hợp.

## Cập nhật đợt 0–1

Chọn Codex app-server cho đợt 1. Hai tiến trình Google Antigravity ACP tạo được phiên trống với thư mục khác nhau. Chưa chứng minh hai tài khoản Google độc lập. Claude dự phòng. Dùng cá nhân với CLI cài riêng, không tự chuyển API. Chưa chốt quyền phân phối.

| Phiên thử Rust | Bắt đầu Unix ms | Kết thúc | Kết quả | Token báo về |
|---|---:|---:|---|---:|
| A1 | 1797909145738 | 1797909145915 | Xác nhận hủy khi B đang chạy | — |
| B1 | 1797909145556 | 1797909150925 | Trả đúng mã | 10226 |
| A2 | 1797909162757 | 1797909167684 | Mở lại thread A, đúng mã | 8628 |
| B2 | 1797909162076 | 1797909166020 | Mở lại thread B, đúng mã | 10244 |

Đã dùng hết bốn lượt được duyệt với mã mẫu. Giữ đăng nhập. Sau lượt đầu đã kết thúc tiến trình thử và mở tiến trình mới dùng lại SQLite. DPAPI bảo vệ tiêu đề và nội dung chat trong Studio, CLI có thể lưu lịch sử riêng.

Giá USD tham khảo theo đơn giá nhập theo model, tách input cache. Tổng và trung bình chỉ tính lượt có giá. Chưa đối soát hóa đơn. Phần giá thêm sau bài thử thật. Chưa có chi phí hoặc cache từng lượt của hai hãng còn lại.

Cargo check offline, 5 test Rust và ACL 53 command đạt. Chrome 984 và 1664 px đạt với dữ liệu mẫu cho chat, phím gửi, hồ sơ, giá, tổng quan và Web. Kiểm tra ngôn ngữ 10 trang đạt. WebView2 độc lập không có cầu Tauri, tắt host objects và web messaging. Kết quả kiểm tra EXE được bổ sung dưới đây.

### Dự toán tạm tính

Một người, một vòng sửa. Ngày công theo thứ tự đặc tả / phát triển / nghiệm thu / sửa. Codex đợt 1 gồm Web và chi phí 2 / 6–10 / 2–3 / 1–2. Google và bàn giao đợt 2 dự kiến 2–3 / 7–12 / 2–4 / 1–3 nếu tách được tài khoản. Chưa ước lượng Claude, ký số, thời gian chờ đăng nhập và quyền phân phối. Đóng gói thử 1–2 ngày trong đợt 5. Giữ dự toán đợt 3–5 theo thiết kế.

## Đợt 1 · Kiểm chứng ứng dụng Windows

- EXE debug WorkSpace 1.1.1 đã mở AI Studio. Kết nối nhận đúng hai danh tính riêng, hai cửa sổ quota mỗi hồ sơ, Google ACP đọc được báo cáo tuần, Claude chưa đăng nhập. WebView2 mở example.com trong tài liệu riêng bên phải và đóng được, giữ nguyên tài liệu Tauri chính.
- Mở hai lần bản EXE kiểm thử từ cùng mã Rust, định danh và kho riêng, có thêm script kiểm tra lúc tải. Dùng bản sao SQLite của bài A/B. Cả hai lần đọc qua studio_task đúng 2 lượt mỗi phiên, A hủy rồi hoàn thành, B hoàn thành cả hai. Lượt thứ hai mỗi phiên khớp mã riêng. Số dấu kiểm tra sau từng lần là 1 rồi 2, cả hai lần thoát mã 0. Không gửi lại câu hỏi. Đây là thử khôi phục lịch sử qua IPC. Thử hủy và resume model thật chạy riêng ở backend như mục trên. Không thử đăng xuất.
- Bộ lọc cargo test studio khớp 8 test đạt, trong đó 7 test AI Studio và một test Visual Studio có sẵn. Bao gồm nâng cấp SQLite hai hồ sơ, chống phát lại lệnh Compare, khởi động lại và giới hạn URL. Chrome qua hai kích thước cùng kiểm tra i18n.

## Đợt 2 · Đã chạy hai hãng, chưa đạt hai tài khoản Google

- Antigravity CLI 1.6.1 qua ACP, tài khoản OAuth mặc định. Kiểm tra đăng nhập và hạn mức trước khi gửi, đối chiếu dấu nhận dạng khi mở tiếp. Không cấp quyền qua RPC. Kiểm thử thật chỉ dùng phiên mới, chưa xác minh loadSession hay hủy giữa lượt của Google.
- Chọn So sánh để xem lại văn bản, duyệt hai đích và gửi vào hai phiên mới. Backend ghi chung một giao dịch trước khi xếp hàng riêng. Codex A và Google đã trả đúng cùng mã thử. Bàn giao lấy mã phản hồi Codex làm ngữ cảnh sang phiên Google mới, trả đúng mã thứ hai. Tổng cộng 1 lượt A, 2 lượt Google. Không gửi source, không dùng API tính phí.
- Bàn giao cho phép chọn từng câu hỏi, câu trả lời, chỉnh nội dung cuối và xác nhận. Kiểm thử trình duyệt với dữ liệu giả xác nhận câu bỏ chọn vắng mặt trong payload. Tổng quan tính phí trên các lượt có dữ liệu, hiển thị độ phủ. Compare để trống tổng USD nếu thiếu giá một bên. Không suy ra chi phí từ quota. Số liệu tổng hợp mới nhất được kiểm thử trên source sau lần mở EXE debug chính.
- Chưa xác nhận đường đăng nhập Google thứ hai. Lệnh login --status không nhận --app-data-dir, hai phiên ACP không chứng minh hai danh tính. Không đăng nhập đè. Claude Code 2.1.332 chỉ có kiểm tra kết nối, chưa có chat. Chưa có chọn model cụ thể trong từng hãng. Chưa phát hành.
