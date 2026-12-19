# WorkSpace 1.1.0 · Source, điều phối, kho repo và gợi ý

## Kết quả trên máy phát triển

- Bản Personal `dist/1.1.0-E/WorkSpace.exe` có ProductVersion 1.1.0, 16.906.240 byte, chưa ký Authenticode. SHA-256 `7332F5CB9768E7B5AEC98849685014BE515469CB0A1860A92A881F708D39457E`. MCP stdio trực tiếp trên bản đóng gói đạt.
- Rust mặc định đạt 88 ca, 0 lỗi, 14 ca được đánh dấu chạy riêng. Đã chạy riêng thành công 3 ca Graphify mẫu, Graphify trên 4 file WorkSpace và GitHub công khai. Hai worktree Git tạm đã kiểm tra trùng và tách file, thu hồi quyền và hủy việc.
- Graphify trên ai-desk.js, desk.rs, desk.sql và build-release.ps1 ghi nhận 15 nút, 26 cạnh trong 3.802 ms. Kiểm tra bỏ qua lần quét không thay đổi và mở lại kho tạm đạt. Kết quả không đại diện cho cả solution.
- Node đạt 13 ca gồm 5 ca bảng điều phối và 8 ca chính sách. Chrome 982 × 624 và 1662 × 954 đạt với backend mô phỏng, gồm nháp riêng tư không tự gửi. Chưa thử luồng tương ứng trong WebView2 hoặc gửi tới model thật. Không chạy lại các lượt Codex và không gọi API trả phí.
Bản thử cá nhân cho Windows. Vào **AI Hub → chọn dự án → chọn hoặc tạo phòng**. Bốn nút cạnh Mở chat dùng chung dữ liệu của phòng. Không có lượt chat, truy vấn GitHub hay quét Graphify tự phát khi mở bảng. Kiểm tra trạng thái Codex sẵn có của Hub vẫn hoạt động.

## C · Tra cứu source

1. Mở **Source → Xem danh sách file**, lọc theo tên rồi tích các file cần dùng. Chọn theo lọc cộng vào danh sách hiện có. Bỏ hết để bắt đầu lại. Xem lại toàn bộ đường dẫn khi xác nhận.
2. **Tìm văn bản** tìm chuỗi trong các file đã chọn, tối đa 100 dòng trích dẫn. Khi thiếu Graphify, vẫn dùng được tìm văn bản, memo, chat và công việc. File phải là UTF-8, tối đa 512 KiB/file, 500 file và 12 MB/lượt. Nếu vượt 2.500 file hoặc 20.000 mục khi liệt kê, chọn dự án con.
3. **Lập đồ thị** gọi [Graphify](https://github.com/Graphify-Labs/graphify#readme) bằng `extract . --code-only` trên bản sao tạm đã lọc. Máy thử dùng Python 3.12.16 và gói `graphifyy==0.9.131` trong `%LOCALAPPDATA%\WorkSpace-Graphify\venv`. Máy khác cần tạo môi trường riêng cùng đường dẫn có `Scripts\graphify.exe`. Không phân phối Python hay Graphify kèm EXE.
4. Bộ lọc bỏ file ẩn, reparse point, tên nhạy cảm phổ biến, phần lớn thư mục build và dependency. Không phát hiện được mọi bí mật trong code. Kiểm tra kỹ trước khi chia sẻ. Tiến trình chỉ nhận một số biến môi trường, tắt backend model và query log. Đây là CLI cục bộ, chưa có sandbox hệ điều hành chặn mạng riêng cho CLI.
5. **Tra symbol → Quan hệ** chọn đúng hàm theo file và dòng. Tối đa 100 kết quả/lần. Mỗi cạnh dẫn đến symbol liên quan và hiện nhãn độ tin cậy từ Graphify. Có thể chuyển từng kết quả vào công việc, nháp memo hoặc nháp chat mới. Người dùng quyết định lưu memo, chọn bot, model và xem trước khi gửi. Chat mới từ nháp chọn chế độ riêng tư ban đầu.
6. Đồ thị là ảnh chụp tại lần lập gần nhất. Kiểm tra lại bằng nút Lập đồ thị. Nếu HEAD và dấu vết nội dung các file đã chọn còn nguyên, Hub bỏ qua xử lý. Khi thay đổi, lập lại cả tập đã chọn. Hủy hoặc lỗi sẽ giữ bản đã lưu. Chỉ chạy một lượt lập đồ thị, tối đa 90 giây cho CLI. Không theo dõi file liên tục.

**Giới hạn**. Tra quan hệ một bước, chưa vẽ sơ đồ tương tác. Chưa có cập nhật từng node, tự động nạp graph theo từng lượt chat hoặc cho model tự gọi tool. SQL mẫu cần tìm văn bản. Không dùng đồ thị để khẳng định đầy đủ tác động xuyên ngôn ngữ.

## D · Điều phối trong phòng

- Cấp quyền đọc memo trong phòng cho bot định giao. Hub lọc trạng thái hồ sơ, quyền và hạn mức đã biết. Việc giao chỉ ghi phân công trong Hub. Muốn gửi hãy mở **Bản giao → Nháp chat**, chọn model rồi duyệt nội dung. Kênh ngoài dùng sao chép hoặc luồng bàn giao [MCP](AI-HUB-B.md).
- Tạo nháp có mục tiêu, loại việc, phạm vi, tiêu chí hoàn thành, người phụ trách, reviewer và các việc phụ thuộc. Phụ thuộc chỉ trỏ về việc đã tạo trước để tránh vòng lặp. Hoàn thành việc trước rồi giao việc phụ thuộc. Reviewer phải khác bot phụ trách.
- Luồng chính đi từ nháp, sẵn sàng, giao việc, xác nhận nhận, đang làm, review đến hoàn tất. Mỗi bước do người vận hành xác nhận. Có ghi chú, trả sửa, chờ người dùng, chặn, hủy, xác minh và mở lại. Sau hai lần trả sửa cần xác minh. Khi quá 30 phút, kiểm tra diff, tiến độ và người đang giữ việc trước khi tiếp tục. Chưa có heartbeat do model phát. Hết hạn không giải phóng quyền ghi tự động.
- Tích **Cần sửa file** để giữ một việc ghi mỗi worktree, kể cả giữa các phòng. Dùng đường dẫn từ gốc Git, mỗi dòng một file. Hai worktree cùng kho chỉ cho giao ghi song song khi khai báo phạm vi tách biệt. Bỏ trống phạm vi hoặc có dấu hiệu lockfile, migration, API, contract sẽ bị chặn khi có việc ghi khác cùng kho. Phạm vi do người dùng khai báo. Đây là quy tắc phân công, không khóa hệ thống file, tiến trình bên ngoài hoặc cổng, DB, dịch vụ.
- Mở worktree đã có dưới dạng dự án riêng. Chưa tự tạo worktree, phân tích diff thật, ép reviewer ký xác nhận, chạy lệnh ghi, merge hoặc push. S07 vẫn chưa đạt. Không tự chuyển tài khoản, bật API hoặc tiêu hạn mức.

## R · Kho repo

- Có 12 ứng viên mặc định. Có thể ghim URL GitHub, lọc, quét bằng từ khóa công khai và chọn trang, ngôn ngữ, license, thời gian hoạt động. Chỉ gửi bộ lọc khi xác nhận. Tránh nhập tên dự án riêng tư. Dữ liệu lưu riêng theo phòng.
- **Kiểm chứng** đọc GitHub API cho repo đã chọn, commit HEAD và danh sách tên ở gốc. Không clone, cài hoặc chạy repo. Dừng khi API trả lỗi, giữ dữ liệu cũ. Có thư mục test không chứng minh test đã chạy. Ngày push thay đổi không đảm bảo có bản phát hành mới.
- Điểm tối đa 100 gồm phù hợp do người dùng chấm 30, độ mới 20, dấu hiệu test và tài liệu 15, giấy phép và quyền 15, Windows 10, cộng đồng 10. Chưa biết cho 0. Repo archive nhận 0. Kiểm tra điều khoản thực tế trước khi dùng. Điểm dùng để sàng lọc.
- Chọn 2–3 repo để so sánh. **Đánh giá AI** dùng 1–5 repo đã chọn hoặc 5 ứng viên có dữ liệu cao điểm nhất. Hub tạo một nháp chat để chọn model, duyệt và gửi. Chỉ đưa metadata công khai vào đề bài, loại nhận xét riêng. Có thể sao chép đề bài và lưu đánh giá qua Nhận xét. Chi phí theo hồ sơ đã chọn. Chưa tự đồng bộ kết quả AI theo commit/model, chưa có môi trường chạy thử từng repo.

## E · Gợi ý và học sở thích

- Mặc định tắt học. Xếp hạng theo loại việc 35, kết quả 25, kinh nghiệm với việc phụ thuộc 20, tải 10, chi phí chưa biết 5/10. Khi thiếu dữ liệu, dùng điểm trung lập và hiện độ tin cậy thấp. Không suy luận năng lực theo thương hiệu.
- Khi bật học, mỗi việc hoàn tất ghi bot, loại và số lần trả sửa. Mở lại sẽ bỏ mẫu tương ứng. Ba mẫu trở lên không trả sửa sẽ có đề xuất ghim. Đây là quy tắc thống kê đơn giản, không huấn luyện model. Chưa đo chất lượng code hoặc kiểm thử độc lập.
- Có thể tắt học, xóa lịch sử học trong phòng, ghim theo loại việc và hoàn tác lần ghim gần nhất. Lịch sử công việc và snapshot cũ được giữ. Nút lưu quy tắc cho phép đề xuất đưa việc chỉ đọc không phụ thuộc vào hàng chờ của bot đã ghim khi tạo nháp. Cần xác nhận và không dùng hồ sơ API trả phí. Thay ghim cần bật lại quy tắc.

## Dữ liệu và quay lại bản trước

[Migration v5](../src-tauri/src/ai_hub/desk.sql) thêm bảng desk khóa theo dự án và phòng, dữ liệu bảo vệ bằng Windows DPAPI. Giới hạn 500 việc và 4 MB cho nội dung bảng mỗi phòng. Mỗi lần lưu đối chiếu revision. Nếu có thay đổi từ nơi khác, mở lại bảng để tải bản mới. Dữ liệu nháp chưa lưu có thể mất khi đóng.

Trước lần mở đầu tiên với kho cũ, Hub sao lưu thành `snapshot-…-migration.sqlite` trong `%LOCALAPPDATA%\com.modozu.workspace\ai-hub`. Bản B chỉ đọc đến v4. Nếu cần quay lại, thoát hẳn app kể cả khay hệ thống, giữ riêng bản sao toàn bộ thư mục hiện tại, dùng bản sao v4 trước nâng cấp dưới tên `hub.sqlite` trong thư mục ai-hub riêng đã tách khỏi các file WAL/SHM cũ, cùng tài khoản Windows. Không ghi đè kho đang mở. Các cập nhật sau thời điểm sao lưu không có trong bản cũ. Khôi phục qua UI bản E sẽ nâng bản sao lên v5 và ngắt liên kết theo chính sách restore.

## Kiểm thử lại

- Rust mặc định dùng `cargo test --offline --manifest-path src-tauri/Cargo.toml --bin workspace`.
- Chạy riêng từng bộ lọc `real_graph`, `workspace_graph` với `-- --ignored --nocapture` để thử Graphify. `public_catalog` chỉ dùng GitHub công khai. Không bật toàn bộ ignored vì có ca dùng tài khoản thật.
- Node dùng `node --test tools/ai-desk.test.cjs tools/spike-policy.test.cjs` và `node tools/project-scan.test.cjs`. Chrome dùng dữ liệu mẫu, không xác minh trực tiếp WebView2.
- EXE dùng `node tools/ai-mcp.test.cjs dist/1.1.0-E/WorkSpace.exe`. Ca này chỉ kiểm tra giao thức khởi tạo stdio.
