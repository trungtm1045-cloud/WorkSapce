# AI Studio Design v2.1 · Phạm vi và nghiệm thu

**Bổ sung thiết kế:** [Tab Web cạnh hội thoại](#web) · [Hạn mức, token và chi phí USD](#usage). Hai mục này chưa có trong prototype v2 ở mức mô tả dưới đây.

**Trạng thái: đề xuất chốt thiết kế, chưa nghiệm thu sản phẩm.** Đọc cùng [Design v2](AI-STUDIO-DESIGN-V2.md) và [prototype v2](AI-STUDIO-V2.html). Phụ lục này thay lộ trình 11 đợt, quy tắc phím gửi và các giả định liên quan trong v2. Giao diện thử vẫn là v2, chỉ dùng dữ liệu giả.

## 1. Điều kiện nghiệm thu từng đợt

Mỗi đợt cần bản chạy thử, biên bản ghi phiên bản, môi trường, ca kiểm thử, kết quả, bằng chứng đã che thông tin riêng và lỗi còn mở. Lỗi mất dữ liệu, lẫn danh tính, thực thi ngoài quyền hoặc phát sinh phí ngoài phê duyệt đều chặn nghiệm thu. Chỉ đánh dấu **Đạt** khi đủ bằng chứng. **Chưa thử**, **Bị chặn** và **Không hỗ trợ** là ba trạng thái riêng.

| Đợt | Kết quả tối thiểu để nghiệm thu | Ngày công sơ bộ |
|---|---|---:|
| 0 · Khảo sát | Có ma trận Codex, Claude và Antigravity theo phiên bản, cách đăng nhập, điều kiện phân phối, cách tách hồ sơ, quota và độ tươi, khả năng dừng và tiếp tục. Xác định đường kết nối cho Codex và chọn hãng thứ hai theo bằng chứng. Ghi lý do và phương án dự phòng nếu không khả thi. Chốt lại phạm vi và dự toán trước đợt 1. | 4–8 |
| 1 · Phiên và điều phối | Workspace, Connections, Doctor, Overview cơ bản và hàng đợi có dữ liệu thật. Giữ phiên qua khởi động lại. Hủy một việc không làm mất việc khác. **Codex phải qua bài hai tài khoản bên dưới nếu đợt 0 xác nhận đường khả thi.** | 8–14 |
| 2 · Đa hãng | **Hãng thứ hai phải qua cùng bài hai tài khoản** nếu có đường khả thi. Đo riêng trạng thái hỗ trợ hãng thứ ba. Bàn giao có xem trước ngay từ lần đổi hãng đầu tiên. Chứng minh mục bị bỏ chọn không xuất hiện trong yêu cầu gửi đi. Compare Answers chạy thật với hai hãng trên cùng đầu vào được phép. | 12–20 |
| 3 · Thực thi song song | Hai bản sửa cùng commit ở hai worktree, thiết lập phụ thuộc và cổng riêng. Chạy cùng bộ test, chọn một diff để review. Thử xung đột với phần người dùng tự sửa. Hoàn tác không làm mất phần đó. Project không Git có chế độ chỉ đọc. | 12–22 |
| 4 · Công cụ chung | Có kho Skills/MCP và gợi ý repo bằng thuật toán. Quét bằng AI chỉ chạy khi người dùng chọn model và duyệt dữ liệu, chi phí. Graphify và trình duyệt chỉ chạy theo yêu cầu. Thử đầu vào không đáng tin từ repo, web và MCP, xác minh không tự cấp quyền hay ghi vào bộ nhớ. | 10–18 |
| 5 · Hoàn thiện | Thử phân vai và lịch chạy có giới hạn, dừng được và không chạy trùng sau restart. Bot ngoài đạt đúng mức đã công bố ở mục 2. Kiểm tra cài trên máy sạch, xuất và khôi phục dữ liệu, ma trận giao diện và điều kiện phát hành. | 12–28 |

### Bài bắt buộc cho hai tài khoản cùng hãng

1. Dùng hai tài khoản thật hợp lệ, cùng hãng và đúng phương thức xác thực cần công bố. Đối chiếu định danh do hãng cung cấp đã ẩn thông tin cá nhân. Hai thư mục, hai tên hiển thị, hai thread hoặc hai API key không chứng minh hai thuê bao.
2. Khởi chạy hai phiên A và B với hai mã mẫu riêng. Ghi thời điểm gửi và hoàn tất của từng lượt. Chỉ đạt song song khi khoảng thực thi giao nhau và có bằng chứng cả hai đã bắt đầu xử lý, không tính thời gian chỉ nằm trong hàng đợi.
3. Xác minh đúng người nhận, đúng phiên, đúng lịch sử và đúng quyền. Không rò nội dung, sự kiện hoặc thông báo phê duyệt giữa A/B. Nếu có quota, kiểm tra nguồn dữ liệu theo đúng hồ sơ. Không yêu cầu hai tài khoản phải có số quota khác nhau.
4. Dừng hoặc hủy A khi B đang làm việc. B tiếp tục và trả đúng kết quả. Mở lại WorkSpace và đối chiếu ánh xạ phiên của từng hồ sơ. Không đăng xuất hoặc thu hồi tài khoản thật nếu chưa được phép. Kiểm thử thu hồi đăng nhập là ca riêng.
5. Lưu bằng chứng đã che dữ liệu gồm phiên bản, phương thức, mã phiên giả danh, mốc thời gian, kết quả và ca âm. Chỉ công bố khả năng trong tổ hợp đã thử. Không dùng mock, một thuê bao cộng một API hoặc hai hãng khác nhau để thay thế.

**Khi không đạt:** Nếu đợt 0 chưa có tài khoản, chưa có quyền thử, thiếu quota hoặc không tách được danh tính, ghi rõ nguyên nhân. Có thể tiếp tục các phần độc lập. Không tự hạ tiêu chí hoặc ghi đợt đã đạt. Muốn phát hành phạm vi một tài khoản phải có quyết định thay đổi phạm vi của chủ dự án, ghi hãng và giới hạn trong biên bản. Nếu có nhiều hãng ứng viên, có thể đổi thứ tự đợt 2 theo kết quả đợt 0.

## 2. Bot ngoài và giới hạn cam kết

Áp dụng riêng cho Dot, Duet, Grok và Muse theo đúng ứng dụng và loại tài khoản người dùng đang dùng. Chưa mặc định bot nào có giao thức tích hợp nội bộ.

| Mức | Bằng chứng cần có | Giao diện được phép công bố |
|---|---|---|
| Cơ bản · cam kết đợt 5 | Có thông tin ứng dụng, kiểm tra được đường mở chính thức nếu có | Thẻ quản lý, mở ứng dụng hoặc trang gốc. Nếu chưa cấu hình được đường mở thì hiển thị hướng dẫn. Ghi rõ “Chưa có chat trong WorkSpace”. |
| Nhận kết quả · có điều kiện | Người dùng tự nhập kết quả hoặc có kênh chính thức cho phép nhận | Hộp thư ghi nguồn và phân biệt nhập tay với đồng bộ tự động. |
| Chat hoặc agent · ngoài cam kết hiện tại | Có giao thức và quyền hợp lệ, qua thử xác thực, gửi nhận, hủy và tính phí | Chỉ bật những khả năng đã kiểm chứng. API của một họ model không tự cấp quyền truy cập bot, thuê bao hay lịch sử ứng dụng gốc. |

Không đọc cookie phiên, tự điều khiển đăng nhập hay dùng WebView để thay thế giao thức thiếu.

## 3. Ngân sách ngữ cảnh

Dùng cùng đơn vị token theo model đích. Trước khi phân bổ, xác định cửa sổ thực, trần input và trần đầu ra. Đặt **C** là cửa sổ dùng chung, **R** là phần dành cho phản hồi, **T** là dự phòng kết quả công cụ, **I** là trần input nếu nhà cung cấp công bố, **F** là chi phí cố định của chỉ dẫn bắt buộc, schema công cụ và định dạng, **S** là biên an toàn.

**Ngân sách phân bổ B = max(0, min(I, C − R) − T − F − S).** Nếu không có trần input riêng, dùng C thay I. Nếu hãng tách hẳn input và output, lấy I làm trần đầu vào và không trừ R lần nữa. Không trừ hai lần phần đã được runtime giữ chỗ. Nếu chưa xác định được giới hạn, ưu tiên gói nhỏ, báo ước lượng và yêu cầu kiểm tra trước khi gửi.

Tỷ lệ dưới đây tính trên **B sau dự phòng**. Đây là cấu hình khởi điểm để đo, không phải hạn mức của hãng.

| Kiểu việc | Quy tắc dự án tùy chọn | Mục tiêu | Lịch sử | Source | Diff, lỗi, bằng chứng | Bộ nhớ dài hạn | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|
| Hỏi đáp | 10% | 40% | 10% | 20% | 5% | 15% | 100% |
| Lập kế hoạch | 10% | 25% | 15% | 25% | 10% | 15% | 100% |
| Viết code | 10% | 15% | 15% | 35% | 15% | 10% | 100% |
| Review | 5% | 15% | 5% | 25% | 45% | 5% | 100% |

Ví dụ với cửa sổ dùng chung 128.000 token, không có trần input riêng, R = 16.000, T = 8.000, F = 3.000 và S = 1.000, còn B = 100.000. Review ưu tiên tối đa 45.000 token cho diff và bằng chứng trước khi phân bổ lại phần dư.

Lọc quyền và bí mật trước khi xếp hạng. Bảo toàn yêu cầu hiện tại và chỉ dẫn bắt buộc. Loại trùng, chọn theo mức liên quan, phiên bản và độ mới. Phần dư chuyển cho nhóm còn thiếu theo ưu tiên nhiệm vụ. Không tự lấy lại nguồn đã bỏ tích. Nếu phần bắt buộc vượt trần, dừng và cho người dùng thu hẹp. Khi đổi model, tính lại gói và hiện phần bị cắt trước khi gửi. So sánh nhiều model dùng cùng gói có thể chứa ở mọi đích đã chọn.

## 4. Ước lượng và phạm vi

**58–110 ngày công** là tổng sáu dải ước lượng phát triển sơ bộ, không phải thời gian lịch hoặc báo giá phát hành trọn gói. Không cộng giả định mới vào con số cũ mà chưa định lượng.

| Khoản việc | Phạm vi của mốc 58–110 |
|---|---|
| Thiết kế và tài liệu | Gồm ghi chú kỹ thuật cần thiết cho từng đợt. Chưa tính đầy đủ việc soạn, phản biện và chốt 7 đặc tả riêng về kiến trúc, DDL, hợp đồng sự kiện, bộ nhớ, bảo mật, worktree và kiểm thử. |
| Kiểm thử | Gồm test chức năng và hồi quy trực tiếp của phần phát triển. Chưa tính chiến dịch nghiệm thu đầy đủ 4 ngôn ngữ × 3 bố cục × kích thước × phiên bản Windows. |
| Đóng gói | Gồm EXE thử theo đợt và kiểm tra cơ bản trên máy sạch. Chưa tính mua chứng chỉ, xác minh nhà phát hành, tích hợp ký số, timestamp và nghiệm thu bộ cài công khai. |
| Sửa lỗi | Gồm sửa lỗi được phát hiện trong lúc phát triển để qua bài kiểm thử cơ bản. Chưa tính vòng sửa sau khi bàn giao mỗi đợt, thay đổi yêu cầu hoặc thay đổi giao thức hãng. |
| Ngoài phạm vi | Phí dịch vụ, chờ phê duyệt, xây dịch vụ cloud, đồng bộ PhoneLink, kết nối native chưa có giao thức và nhập tự động cơ sở dữ liệu AI Hub cũ. |

**Cuối đợt 0** phải lập lại dự toán theo từng adapter và từng khoản ngoài ước lượng, tách công phát triển, đặc tả, nghiệm thu, sửa lỗi, đóng gói, ký và thời gian chờ. Ghi rõ số vòng sửa dự kiến cùng giả định nhân lực. Chưa đủ dữ liệu thì ghi chưa ước lượng. Những mục bắt buộc để phát hành vẫn phải qua nghiệm thu dù chưa có trong mốc ban đầu.

## 5. Ô nhập và phím gửi

Mặc định **Enter gửi**, **Shift+Enter xuống dòng**. Tùy chọn cá nhân “Gửi bằng Ctrl+Enter” đổi Ctrl+Enter thành gửi, Enter và Shift+Enter thành xuống dòng. Lưu theo người dùng, cập nhật gợi ý trên nút gửi và bảng phím tắt ngay khi đổi. Trong cấu hình mặc định, Ctrl+Enter vẫn gửi để giữ thói quen từ prototype v2.

- Chỉ xử lý trong ô nhập chính đang có focus. Khi IME đang ghép chữ, Enter xác nhận chữ. Khi danh sách @file hoặc /skill đang mở, Enter chọn gợi ý. Không đồng thời gửi tin.
- Không gửi khi giữ phím, khi nội dung trống hoặc khi hành động trước chưa được ghi nhận. Đang chạy thì hiển thị rõ “Xếp hàng” trước khi nhận yêu cầu mới.
- Trên cửa sổ rộng hiện hãng, model, tài khoản, chế độ và môi trường. Khi hẹp gom model và hồ sơ thành một nút. Luôn nhìn thấy cảnh báo phí và quyền ghi nếu có.
- Nghiệm thu cả hai cấu hình sau mở lại app, với bộ gõ Việt, Trung và Nhật, bốn ngôn ngữ giao diện và ba kiểu menu. Đảm bảo phím gửi không ảnh hưởng terminal, editor, tìm kiếm hoặc hộp thoại.

## 6. Sao lưu và PhoneLink

MVP lưu cục bộ. Có bản sao trước migration, xuất Markdown để đọc, JSON có phiên bản để nhập lại có chọn lọc. Kiểm tra schema, kích thước, trùng ID và đường dẫn khi nhập. Không khôi phục quyền, lệnh chờ thực thi, phiên đăng nhập hay khóa. Thử khôi phục trên kho trống và kho có dữ liệu.

**Đồng bộ nhiều máy, cloud và PhoneLink chỉ là hướng nghiên cứu.** Không nằm trong mốc phát hành hoặc ước lượng. Không tự gửi nội dung phiên trên kênh PhoneLink đã ghép trước đó.

Nếu mở nghiên cứu, yêu cầu tối thiểu gồm mã hóa đầu cuối giữa các thiết bị được xác minh, bảo vệ dữ liệu lưu trên thiết bị, quyền riêng theo thiết bị và phiên, xem trước phạm vi, thu hồi và nhật ký. Mặc định loại source, diff, log, ảnh, bằng chứng và bí mật. Tách quyền đọc trạng thái khỏi quyền xem nội dung hay điều khiển. Phải thiết kế xử lý mất thiết bị và xung đột dữ liệu trước khi thử với dữ liệu thật.

<a id="web"></a>
## 7. Workspace · Tab Web bên cạnh hội thoại

**Mục tiêu:** vừa xem và thao tác trên website thật, vừa chat với AI trong cùng cửa sổ. Giữ năm màn hình hiện tại. Web là tab của phiên trong Workspace. Không cần AI điều khiển để người dùng tự duyệt web.

```text
┌ Chat · Kiểm tra API           ┬ Web · localhost:7019/swagger  ×   + ┐
│ Codex · A       5 giờ còn 68% │ ←  →  ↻   Địa chỉ…      ↗  ⇄  ⛶    │
│                               │                                    │
│ Hãy kiểm tra endpoint này…    │        Website tương tác           │
│                               │        trong khung phải            │
│ 2.400 token · ≈ $0,0072       │                                    │
│ [Nhập yêu cầu…]            ↑  │                                    │
└───────────────────────────────┴────────────────────────────────────┘
```

- **Mở Web** từ thanh công cụ phiên, liên kết trong hội thoại hoặc nút mở localhost của Projects. Cho nhập địa chỉ HTTP/HTTPS, mở nhiều tab và đóng từng tab. Ưu tiên URL chạy thực tế kèm đường dẫn đã cấu hình như Swagger. Không tự suy đoán cổng hoặc gọi endpoint thay người dùng.
- **Bố cục mặc định** khi mở Web là chat bên trái, tab Web bên phải. Tạm thu danh sách phiên và bảng chi tiết để có chỗ. Kéo vạch chia, đảo bên, phóng to và khôi phục. Ghi nhớ tỷ lệ và vị trí theo máy. Nếu không đủ chỗ, chuyển giữa tab Web và Chat, giữ bản nháp và trạng thái trang khi còn mở. Đóng Web cuối cùng trả về bố cục trước đó.
- Có quay lại, tiến, tải lại, dừng tải, mở bằng trình duyệt mặc định và báo lỗi khi project chưa chạy. Không tự bỏ qua lỗi chứng chỉ. Đổi phiên không để lẫn tab giữa dự án. Không tự tải lại URL nhạy cảm sau khi khởi động.
- **Tách quyền:** mặc định trang chỉ người dùng thấy. Mở web không gửi URL, DOM, nội dung, ảnh hay cookie vào AI. Chia sẻ đoạn chọn hoặc ảnh vùng màn hình cần xem trước, che dữ liệu và chọn đích. Điều khiển trình duyệt là quyền riêng theo phiên và trang, có chỉ báo và nút dừng. Không kế thừa quyền khi đổi hãng hoặc chuyển nguồn trang.
- **Khảo sát kỹ thuật:** thử WebView2 riêng cho web ngoài, không cấp IPC Tauri, quyền local hay dùng chung hồ sơ đăng nhập với giao diện nội bộ. Kiểm tra popup, tải tệp, chuyển hướng, tiêu điểm, bộ nhớ và phím tắt. Trang không tương thích phải có lựa chọn mở ngoài. Chỉ khởi tạo khi mở tab, giải phóng tài nguyên khi đóng.

**Nghiệm thu:** mở project local và trang HTTPS ngoài cạnh chat. Thử nhập, cuộn, đổi kích thước, chuyển phiên, đóng tab, URL lỗi và thu hẹp cửa sổ. Xác minh tin nhắn gửi khi chưa chọn chia sẻ không có dữ liệu trang. Kiểm tra trang ngoài không gọi được lệnh desktop và không chiếm phím tắt của ô chat.

<a id="usage"></a>
## 8. Hạn mức, token và chi phí theo câu hỏi

### 8.1 Vị trí hiển thị

| Vị trí | Thông tin chính | Khi bấm hoặc rê chuột |
|---|---|---|
| Đầu phiên và bộ chọn hồ sơ | Hãng, tài khoản, hạn mức gần chạm nhất, thời điểm đặt lại | Từng cửa sổ hạn mức, nhóm model, nguồn, thời điểm cập nhật, làm mới |
| Ô nhập | Context đã dùng / dung lượng khả dụng và cảnh báo phí | Token dự kiến gửi, phần dự phòng trả lời, giá đầu vào ước tính, trần ngân sách còn lại |
| Dưới câu trả lời | Tổng token của câu hỏi và chi phí USD kèm nhãn nguồn | Đầu vào, đầu ra, cache, lượt gọi phụ, công cụ, retry, thời gian, giá áp dụng và khoản chưa biết |
| Tổng kết phiên | Số câu, token, trung bình USD/câu, tổng USD | Tách theo model, hồ sơ và nguồn tính tiền. Bấm để mở danh sách từng câu |
| Overview → Sử dụng | Hôm nay, 7 ngày, tháng này, tùy chọn hoặc toàn bộ | Lọc theo dự án, phiên, tài khoản, hãng, model và loại phí. Xem từng ngày, câu tốn nhất và xuất CSV không kèm nội dung chat |
| Compare | Token và USD từng phương án, tổng chi phí so sánh | Số lượt gọi, giá từng hãng, kết quả thiếu dữ liệu và chi phí tổng hợp nếu duyệt thêm |

**Ba chỉ số riêng biệt:** dung lượng context mô tả mức đầy của lượt hiện tại, tổng token phản ánh lượng xử lý cộng dồn, quota phản ánh giới hạn của hãng. Không suy ra quota từ token. Ghi rõ “còn” hay “đã dùng”, thời điểm reset theo giờ địa phương và mốc cập nhật. Nếu nhiều cửa sổ thì hiển thị từng cửa sổ, không cộng hay lấy trung bình. Khi hãng không báo, hiện “Chưa rõ”. Khi mất kết nối, gắn nhãn “Dữ liệu cũ”. Ưu tiên sự kiện từ runtime, không gọi model chỉ để dò hạn mức.

### 8.2 Một câu hỏi được tính như thế nào

- Mỗi lần gửi yêu cầu mới tạo một ID câu hỏi. Một câu có thể phát sinh nhiều lượt gọi model, đọc lại lịch sử, gọi công cụ, thử lại, agent con hoặc nhiều phương án Compare. Gắn từng lượt với câu gốc, tính cả lượt bị hủy hoặc lỗi nếu đã phát sinh usage. Thử lại cùng câu không tăng mẫu số. Tin nhắn chưa gửi và việc bị hủy trước lần gọi đầu không được tính.
- Compare tính một câu ở tổng chung, từng model có phần chi phí riêng. Tác vụ định kỳ độc lập có nhóm riêng, tính vào tổng chi tiêu nhưng không chia vào trung bình câu chat. Chuyển model không ghi lại phí cũ sang hồ sơ mới.
- Token đầu vào thực có thể gồm chỉ dẫn, lịch sử, source và kết quả công cụ. Dùng số liệu cuối của hãng nếu có, phân biệt số cộng dồn và số gia tăng. Khử trùng sự kiện bằng ID lượt gọi và ID sự kiện. Không cộng lần nữa cache đã nằm trong input hoặc reasoning đã nằm trong output. Khi runtime thiếu số liệu, ghi “Ước tính” hoặc “Chưa rõ” theo mức có thể xác định.
- Lưu theo từng lượt gồm ID câu, lượt gọi, hồ sơ, model thực, thời gian, loại thanh toán, token theo nhóm, phí ngoài token, nguồn, phiên bản giá, đơn vị, USD và độ đầy đủ. Không cần lưu nguyên văn prompt vào sổ chi phí. Dùng số thập phân, chỉ làm tròn lúc hiển thị. Hỗ trợ giá nhỏ hơn $0,01.

### 8.3 Quy đổi và tổng hợp

| Nhãn | Cách hiểu |
|---|---|
| USD hãng xác nhận | Chỉ dùng nếu có số tiền đối chiếu được đúng phạm vi. Nếu hãng chỉ trả tổng tháng thì không gán ngược thành phí chính xác từng câu. |
| ≈ USD theo giá API | Dùng usage và bảng giá đúng model, phiên bản, bậc độ dài, phương thức, cache và các khoản ngoài token. Có thể khác hóa đơn. |
| ≈ USD tương đương API | Với thuê bao, chỉ hiển thị nếu có model đối chiếu và dữ liệu đủ tin cậy. Dùng để tham khảo, không phải phí phát sinh, không cộng vào tổng tiền API. |
| Chi phí thuê bao phân bổ | Tùy chọn khi biết phí gói và kỳ. Chia phí gói cho số câu trong kỳ được WorkSpace ghi nhận. Phải nêu rõ nếu thiếu sử dụng ngoài ứng dụng. Không cộng lại phí gói và phí phân bổ. |
| Chưa rõ | Thiếu dữ liệu hoặc giá. Không thay bằng $0. Chỉ hiển thị $0 khi xác minh miễn phí trong phạm vi đó. |

Với mỗi nhóm token loại trừ lẫn nhau, lấy số token nhân đơn giá USD cho một triệu token rồi chia 1.000.000. Cộng phí công cụ, tìm kiếm, ảnh hoặc khoản khác theo đơn vị áp dụng, tránh tính lại khoản đã gộp. Nếu nhà cung cấp xác nhận phí cho chính lượt đó, dùng số xác nhận thay cho ước tính. Giữ bản giá có ngày hiệu lực theo lượt, không tự đổi giá lịch sử khi làm mới danh mục. Đối chiếu nguồn [OpenAI](https://openai.com/api/pricing/), [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) và [Google](https://ai.google.dev/gemini-api/docs/pricing) khi triển khai.

- **Chi phí câu** là tổng các lượt thực sự phát sinh thuộc câu đó, tách theo loại phí. Nếu thiếu lượt thì hiện phần đã biết kèm nhãn “Chưa đủ”.
- **Tổng phiên, dự án hoặc khoảng thời gian** cộng mỗi lượt đúng một lần theo thời điểm phát sinh và múi giờ đã chọn. Tách số đã xác nhận, số ước tính chưa đối soát, thuê bao và giá tương đương. Không cộng subtotal của phiên vào các dòng lượt đã tính.
- **Trung bình USD/câu** tính riêng từng loại bằng tổng phí các câu đủ dữ liệu chia số câu đủ dữ liệu trong cùng bộ lọc. Hiện độ phủ, ví dụ “8/10 câu”. Không đủ mẫu thì hiện “—”. Khi lọc theo ngày, lấy phần chi phí của câu phát sinh trong kỳ và chỉ đếm ID câu đó một lần trong kỳ. Không lấy trung bình của các trung bình.

**Ví dụ minh họa, không phải giá hiện hành của hãng:** câu 1 có 2.000 token đầu vào giá $2/triệu và 400 token đầu ra giá $8/triệu, tương đương $0,0072. Câu 2 tốn $0,0128. Hai câu có tổng $0,0200 và trung bình $0,0100/câu. Nếu câu 3 chưa có usage thì vẫn hiển thị trung bình trên 2/3 câu và ghi tổng chưa đầy đủ.

### 8.4 Lộ trình bổ sung

| Đợt | Nội dung cần chứng minh |
|---|---|
| 0 | Ma trận từng kết nối về quota, reset, token, cache, giá, độ tươi và số tiền thực có thể đối soát. Kiểm chứng khả năng cô lập tab web. |
| 1 | Hiển thị quota theo hồ sơ, token và USD từng câu, tổng và trung bình phiên với Codex khi có đủ dữ liệu. Thử tab Web do người dùng điều khiển nếu đạt điều kiện cô lập. |
| 2 | Bổ sung các hãng còn lại, tổng hợp Overview, phân tách phí khi bàn giao và Compare. Không tự gọi API trả phí. |
| 3–4 | Đối chiếu chi phí lượt phụ, retry và agent song song. Chia sẻ bằng chứng và quyền tự động hóa trình duyệt kiểm thử riêng với chức năng xem web. |

**Nghiệm thu:** kiểm tra số học ví dụ trên, các trường hợp cache nằm trong input, sự kiện stream lặp, hủy giữa chừng, nhiều agent, thay bảng giá, bộ lọc thời gian, không có câu, thiếu dữ liệu và dùng thuê bao. Đảm bảo mở lại app không nhân đôi số liệu. Hạng mục mới cần được ước lượng lại cuối đợt 0, chưa mặc định nằm trọn trong 58–110 ngày công.
