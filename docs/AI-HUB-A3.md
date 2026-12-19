# AI Hub A3 · WorkSpace 1.1.0

Bản thử cá nhân cho Windows. [A1](AI-HUB-A1.md) quản lý tài khoản, bot, phòng và kho. [A2](AI-HUB-A2.md) giải thích cách tạo chat, quyền memo và giới hạn tệp. A3 cho phép chạy hai lượt độc lập và chuyển ngữ cảnh có duyệt. API trả phí và công cụ vẫn tắt.

## Hai tab song song

1. Vào **AI Hub → chọn dự án → chọn phòng → Mở chat Codex**. Chờ xác minh hồ sơ hoàn tất.
2. Tạo chat trên A và một chat khác trên B. Dùng thanh tab để đổi hội thoại. Nút × trên tab chỉ gỡ khỏi thanh tab. Lịch sử vẫn còn ở cột trái.
3. Gửi ở A rồi chuyển sang B để gửi câu khác. Mỗi lượt đều có bước xem trước. Chấm tròn biểu thị tab bận, dấu ✓ hoặc ! báo kết quả khi đang xem tab khác. Dừng chỉ tác động tới đúng lượt của chat hiện tại.
4. **Giới hạn máy** cho chọn một hoặc hai lượt và được lưu trong SQLite. Mỗi hồ sơ tối đa một lượt. Khi RAM trống dưới 1 GiB, Hub từ chối mở lượt thứ hai. Hạ giới hạn không tự hủy lượt đang chạy. Vượt giới hạn cần gửi lại khi có chỗ, Hub không xếp hàng tự gửi.
5. Mã các tab mở và tab hiện tại được nhớ theo dự án và phòng trong bộ lưu của WebView. Bản nháp là dữ liệu trong RAM, tệp nháp được bỏ khi đóng cửa sổ chat. Lịch sử đã lưu dùng DPAPI như A2.

## Chuyển sang hồ sơ khác

- Bôi đen phần tin nhắn muốn mang theo nếu cần. Chọn **Tách nhánh / Bàn giao**. Khi lượt cuối báo QUOTA, cùng nút này hiển thị **Chuyển tài khoản…**. Không tự chuyển qua tài khoản khác. Chỉ chuyển khi được phép sử dụng đích đó.
- Chọn bot, model, tiêu đề, mục tiêu, tóm tắt, checkpoint và bước kế tiếp. Bổ sung quyết định, cách đã thử, kiểm tra và ràng buộc. Mỗi dòng là một mục. Nội dung nhập có thể nhạy cảm, luôn kiểm tra trước khi duyệt.
- **Xem gói** hiển thị đích và JSON. Không tự lấy transcript, session đăng nhập, quyền công cụ, tệp, memo, mã nguồn hay diff. Gói sang chat tối đa 3.000 byte, gói thủ công tối đa 256 KiB. Các trường repos, evidence và changes ở bản này để trống.
- **Tạo nhánh** lưu liên kết nguồn và mở một chat riêng tư mới trong cùng phòng. Bot đích chỉ nhận gói khi người dùng duyệt và gửi tin đầu tiên. Không tái sử dụng thread Codex của nguồn. Bấm **Chat gốc** để quay lại. Khi nguồn chưa có xác nhận kết thúc, Hub chặn bàn giao. Nếu hồ sơ đích hoặc nội dung thay đổi sau xem trước, cần duyệt lại.
- Gỡ bot hoặc ngắt hồ sơ nguồn sẽ khóa cả chuỗi nhánh phụ thuộc. Cần hoàn tất hoặc dừng các lượt trước khi ngắt. Sau phục hồi từ snapshot, các chat cũ chỉ để đọc.

## Bot ngoài và hộp thư

Tạo **Hồ sơ ngoài** trên AI Hub. Chọn bot thủ công trong biểu mẫu bàn giao và **Lưu vào hộp thư**. Chọn **Hộp thư → Sao chép gói ngoài**, tự dán trong ứng dụng đích. Kết quả được nhập dưới dạng văn bản kèm trạng thái cho đúng gói. Hub đánh dấu chưa kiểm chứng, chặn trùng, không thực thi nội dung và không tự ghi vào memo. Gói đã sao chép có thể còn trên clipboard hệ điều hành. Chưa kết nối chat native hoặc tự nhận kết quả từ ứng dụng ngoài.

## Kỹ thuật

- [Migration v3](../src-tauri/src/ai_hub/side.sql) thêm handoff, inbox và hub_limit. Giữ checksum migration v1/v2, tạo bản sao trước nâng cấp, kiểm tra giải mã và khóa ngoại. Sau restore phản hồi cũ vẫn xem được.
- [Điều phối](../src-tauri/src/ai_hub/chat.rs) dùng mã yêu cầu riêng cho từng lượt, giữ khóa đọc khi có stream và khóa ghi cho các thay đổi nhạy cảm. Không giữ transaction SQLite suốt cuộc gọi mạng.
- [Bàn giao](../src-tauri/src/ai_hub/side.rs) kiểm tra nguồn, bot, model, phòng, số lượt nguồn và digest gói. Tạo chat và liên kết trong cùng transaction. Gói dùng cấu trúc v2 với ID công việc cục bộ của lần chuyển. Chưa có bộ điều phối task hoặc tự chọn người nhận.
- [Giao diện chat](../ui/ai-chat.js) và [biểu mẫu bàn giao](../ui/ai-side.js) không dùng dịch vụ ngoài để tóm tắt.

## Kiểm chứng và giới hạn

- Rust tích hợp qua App Server thật, profile A và B, một lượt mã thử mỗi bên. Thời gian từ turn/started đến turn/completed giao nhau 4.141 ms. Cả hai trả đúng mã riêng. Kiểm tra lại hai subject sau khi chạy đạt. Không dùng API tính phí. Bài live_pair_a3 bị bỏ qua mặc định, không chạy lại khi chưa có đồng ý mới.
- Chrome headless dùng dữ liệu giả lập ở 982 × 624 và 1662 × 954. Kiểm tra hai lượt xen kẽ, tab chưa đọc, bản nháp riêng, tách nhánh và khôi phục tab. Chưa click-test bản EXE trong WebView2.
- [Bộ 10 ca ngoại tuyến](../src-tauri/tests/fixtures/a3-cases.json) chia đều điều tra lỗi, review, test, tài liệu và thay đổi source. Mỗi dòng lần lượt là tên, mục tiêu, quyết định, cách đã thử, bước tiếp theo và dữ liệu cũ không được gửi. Bài ten_offline_handoffs đối chiếu gói được tạo và bản xem trước ở đích, sau đó sao lưu và phục hồi.
- Điểm chất lượng 8/10 và thời gian chuẩn bị giảm 50% trong [đặc tả](AI-HUB-SPEC.md) vẫn cần người chấm độc lập, so sánh cùng model ở phiên mới và ghi thời gian cả hai cách. Kiểm thử truyền đủ trường không chứng minh model hiểu đúng. Chưa thử đăng xuất thật S09 và chưa bật tool vì S07.
