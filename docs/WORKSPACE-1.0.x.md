# Lộ trình WorkSpace 1.0.1–1.0.7

Các mốc là bản source cục bộ, không tự xuất bản tag cập nhật. Giữ Run và Build độc lập.

| Mốc | Phạm vi |
|---|---|
| 1.0.1 | Install Packages, ghim, cảnh báo build, lịch sử, ngưỡng tài nguyên, icon |
| 1.0.2 | Thứ tự chạy theo phụ thuộc, môi trường và kiểm tra HTTP |
| 1.0.3 | Sơ đồ phụ thuộc |
| 1.0.4 | Cron, JWT, so sánh file |
| 1.0.5 | cURL, bộ sưu tập, lịch sử API |
| 1.0.6 | Git nhiều kho, nhánh, stash, tìm commit, diff |
| 1.0.7 | Conflict, worktree, blame và kiểm thử |


## Cách dùng 1.0.7

### Projects

- Nhấp chuột phải vào project để ghim lên đầu, đặt ngưỡng CPU/RAM hay xem 40 sự kiện Run, thoát và build gần nhất. Đặt 0 để tắt cảnh báo. Thông báo lặp cách nhau ít nhất 60 giây mỗi project.
- Chọn **Project Inspector → Build → Install Packages**. Với FE, app dò packageManager và lock file. Chọn Install, thêm hoặc gỡ từng package, kiểm tra phiên bản cũ hoặc npm ci. Có bước xác nhận lệnh. npm ci thay thế node_modules. Script của project có thể chạy khi cài. Chỉ thực hiện với source tin cậy. Kết quả và mã thoát dùng chung khung Build. npm outdated có thể trả mã 1 nếu có gói cũ.
- **Lệnh** cho đổi lệnh cài đặt. Lệnh tự nhập thay thế menu tham số mặc định. Dựa vào thông báo để đối chiếu engines.node với Node trên máy. So sánh dependency chi tiết áp dụng cho package-lock có trường packages. Dấu thời gian chỉ là gợi ý.
- Sau Build hoặc Rebuild thành công trong app, khi chọn project và định kỳ 30 giây khi đang xem Projects, WorkSpace kiểm tra một số đuôi file source theo thời điểm sửa. Bỏ qua node_modules, bin, obj, target, build, dist, thư mục ẩn. Tối đa 10.000 mục. Chưa phát hiện đầy đủ file xóa, thay đổi ở dependency bên ngoài và build từ IDE. Không tự build.
- **Môi trường & phụ thuộc** đặt biến ASPNETCORE_ENVIRONMENT, DOTNET_ENVIRONMENT, APP_ENV và NODE_ENV với project có package.json khi khởi động lần tới. Mặc định không ghi đè. Không sửa file cấu hình. Các framework có thể ghi đè biến từ launch profile. Cấu hình môi trường của API Client và liên kết DB riêng biệt.
- Chọn các project rồi **Run theo thứ tự**, hoặc chuột phải nhóm → **Chạy theo phụ thuộc**. Xem danh sách gồm cả phụ thuộc ngoài nhóm trước khi chạy. Chọn 1–3 project song song mỗi lượt. Nếu có vòng phụ thuộc, app từ chối trước khi chạy. Khi lỗi có thể tiếp tục nhánh độc lập. Project đã chạy không bị dừng khi hết thời gian chờ. Giữ app hiện trong lúc chờ vì việc ẩn app tạm dừng lấy mẫu trạng thái.
- Health Check tùy chọn thực hiện GET HTTP đến 127.0.0.1 tại port thực tế hoặc dự kiến, chỉ nhận 2xx, không theo redirect. Dùng endpoint không làm thay đổi dữ liệu. Mỗi lần chờ phản hồi tối đa ba giây. Bỏ trống nếu service chỉ hỗ trợ HTTPS hoặc cần đăng nhập. Ready khác với trạng thái Running của tiến trình.
- Nút sơ đồ cạnh bộ lọc nhóm cho xem quan hệ theo danh sách đang lọc. Nét liền là phụ thuộc do người dùng chọn, nét đứt là gợi ý theo ProjectReference, localhost và dấu hiệu cấu hình DB. Có thể sai khi nhiều service dùng chung port hoặc trùng tên. Không đọc giá trị kết nối DB ra giao diện. Giới hạn gợi ý ở 80 project đầu.

### Hỗ trợ và API

- **Cron Expression** hỗ trợ Unix/Hangfire 5 trường, tập con Quartz 6–7 trường, dấu ?, ngày L cuối tháng và thứ theo tuần #. Chưa hỗ trợ mọi biến thể như W, LW, L-n. Múi giờ cố định UTC và UTC+7. Kiểm tra 5/10/20 lần chạy tới, không tự đặt lịch chạy tác vụ.
- **JWT Inspector** đọc header/payload, tìm claim, đổi mốc thời gian, đếm ngược exp. Có thể mở từ Auth của API Client. Không xác minh chữ ký, không lưu JWT. Nội dung hiển thị có thể chứa dữ liệu nhạy cảm.
- **File Compare** hỗ trợ hai văn bản, chọn file hoặc thả vào vùng soạn, Inline hoặc hai cột, bỏ hoa thường, bỏ khoảng trắng, chuẩn hóa JSON. Giới hạn 1 MB/file và kích thước ma trận so sánh. Component này dùng chung với Git.
- **Import cURL** phân tích văn bản và hỏi trước khi điền request. Không chạy shell, không tự gửi. Hỗ trợ các câu lệnh curl/curl.exe thông dụng, chưa hỗ trợ mọi quy tắc quoting, multipart hay tham chiếu tệp. Kiểm tra URL và headers trước khi gửi. **Export cURL** có Bash, PowerShell, CMD. Dữ liệu có ký tự không an toàn trên CMD cần chọn shell khác.
- **+ Lưu** dùng tên dạng Nhóm / Thư mục / Request. Trong Collections có bộ lọc theo đường dẫn, đổi tên, nhân bản và JSON theo định dạng WorkSpace. Dữ liệu được mã hóa Windows DPAPI theo project và môi trường. Lọc header và khóa nhạy cảm theo mẫu. Không lưu body ngoài JSON trong collection. Cần kiểm tra preview vì bộ lọc không nhận biết mọi bí mật. File JSON xuất ra là văn bản thường.
- **Lịch sử** giữ tối đa 100 lượt gửi mỗi môi trường với method, URL bỏ query, thời gian và kết quả. Không giữ request body, header hoặc phản hồi. Cần nhập lại dữ liệu khi mở lại. Tổng bộ sưu tập và lịch sử tối đa 2 MiB mỗi môi trường.

### Git

- **Nhiều kho** gom theo thư mục làm việc Git. Chọn Fetch, Pull fast-forward, tạo hoặc chuyển nhánh. Các kho chạy tuần tự. Kho chưa sạch chỉ cho Fetch. Không tự reset, stash hay hoàn tác các kho đã thành công khi một kho khác lỗi.
- **Công cụ Git** có Diff HEAD với thư mục làm việc, tìm commit toàn kho (tối đa 300 kết quả), Stash Save/Apply/Pop/Drop, Worktree, Blame và Conflict Editor. Stash Save gồm cả file untracked.
- Worktree tạo nhánh mới từ HEAD ở thư mục mới. Chỉ gỡ worktree phụ sạch, kể cả file bị ignore. Không xóa nhánh.
- Conflict Editor cần hai phiên bản văn bản UTF-8 ở stage 2 và 3. Chọn toàn bộ một phía hoặc sửa Result thủ công. Kiểm tra file thay đổi trước khi ghi. Mở lại Diff và tự Stage sau khi review. Chưa hỗ trợ xung đột nhị phân hoặc một phía đã xóa. Blame và Diff dùng cho file nhỏ.

## Kiểm thử

- Rust bản 1.0.7 có 72 bài đạt, 8 bài bỏ qua theo cấu hình. Có thử Git trên kho tạm với commit, stash, worktree, conflict, blame, diff. Kiểm tra health qua HTTP loopback trong runtime Tauri. Kiểm tra nhận diện package manager, dấu thời gian và gợi ý từ cấu hình.
- Node đạt 12 bài trong tools/workspace-107.test.cjs và tools/openapi.test.cjs.
- Chrome headless với dữ liệu demo ở 984×625 và 1664×955 kiểm tra Projects, Inspector, preview npm, sơ đồ, Cron, Diff, nhập/xuất cURL và lưu collection. Sáu nhóm kiểm thử giao diện PhoneLink đạt.
- Chưa chạy npm install trên source thật, chưa thử Pull hoặc chuyển nhánh hàng loạt trên kho người dùng. Chưa kiểm tra chuỗi microservice thật hoặc các thao tác mới trên WebView2 bản phát hành.
- Các ZIP 1.0.1–1.0.6 là mốc source để đối chiếu, có cập nhật chung phần HTTP bất đồng bộ từ 1.0.2. Kết quả kiểm thử toàn bộ ở trên áp dụng cho mốc cuối. Không thay bản phát hành GitHub.
