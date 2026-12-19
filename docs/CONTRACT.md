# WorkSpace — Hợp đồng frontend ↔ backend (Tauri 2)

## Bổ sung 1.0.1–1.0.7

Tên tham số dưới đây theo phía gọi JavaScript. Các command đăng ký trong `src-tauri/src/main.rs`, quyền khai báo ở `src-tauri/permissions/workspace.toml`. Khi thay đổi, đối chiếu cả hai nơi với UI.

| Command và đầu vào | Kết quả khi thành công |
| --- | --- |
| `project_defaults({path,stack})` | Thêm `install` dạng chuỗi và `build` gồm ba lệnh theo thứ tự Build, Rebuild, Clean. Kiểm tra lệnh rỗng trước khi chạy. |
| `start_project` | Tham số tùy chọn `environment` nhận Local, Development, Test, UAT hoặc null. Đặt ASPNETCORE_ENVIRONMENT, DOTNET_ENVIRONMENT, APP_ENV cho tiến trình mới. Khi có package.json, đặt thêm NODE_ENV viết thường. |
| `build_project({path,command,token,output})` | `output` là Tauri Channel nhận các lô chuỗi log. Promise trả mã thoát, 0 là thành công, -1 khi thiếu mã, null khi đã hủy. Lỗi mở tiến trình trả lỗi riêng. |
| `cancel_build({token})` | Yêu cầu hủy tác vụ tương ứng. Đợi kết quả build để biết đã dừng. |
| `project_changes({path,since})` | Mốc thời gian tính bằng mili giây Unix. Trả `{changed,partial}`. Kết quả quét một phần không đảm bảo đã thấy mọi thay đổi. |
| `project_health({port,route})` | Trả mã HTTP khi có phản hồi. GET HTTP trên 127.0.0.1, không proxy hay chuyển hướng, tối đa 3 giây. UI đánh giá 2xx. |
| `project_links({path})` | Danh sách gợi ý gồm tên ProjectReference viết thường, chuỗi dạng `:5000` hoặc dấu hiệu `[db]`. |
| `package_info({path})` | Chuỗi tóm tắt package.json và tình trạng phụ thuộc. |
| `git_tools({path,action,value,detail})` | JSON theo thao tác. Git chạy ở gốc kho. Lỗi trả về qua Promise bị từ chối. |

**Git.** Đối chiếu `ui/git-tools.js` với `src-tauri/src/git_tools.rs`. Nhóm lệnh gồm `search`, `stash-list/save/show/apply/pop/drop` (mỗi lệnh có tiền tố `stash-`), `worktrees`, `worktree-add`, `worktree-remove`, `tracked`, `blame`, `changes`, `visual`, `conflicts`, `conflict` và `resolve`. Stash dùng SHA để tìm lại mục trước thao tác. Visual trả cặp văn bản trước và sau. Conflict trả mảng ours, theirs, văn bản hiện tại. Resolve nhận JSON trong detail gồm ours, theirs, original, merged. Sau khi ghi phải duyệt và Stage riêng.

**API.** `ui/request-book.js` gọi `api_client` với load/save và key có tiền tố `request-book:` theo project và môi trường. Body khi lưu là chuỗi JSON chứa collection và history, tối đa 2 MiB chung. Cấu hình môi trường riêng tối đa 64 KiB. Backend `src-tauri/src/api.rs` bảo vệ dữ liệu bằng DPAPI. Bộ lọc chạy ở UI, có thể bỏ sót bí mật trong đường dẫn hoặc giá trị. Không ghi nội dung vào log chẩn đoán. Xem [hướng dẫn](WORKSPACE-1.0.x.md#hỗ-trợ-và-api).

**Updater.** `src-tauri/src/updates.rs` dùng commit của tag portable, khác commit source. Khi tag đổi giữa check và install, UI cần gọi lại check để lấy cặp version và commit mới. [Quy trình kiểm chứng](UPDATES.md) mô tả cách đọc tệp qua FETCH_HEAD.

## Database

### Driver đợt 1

- MySQL dùng giao thức MySQL, mặc định cổng 3306. Chọn database ngay khi kết nối. Có thể xem bảng, view, cột, index, procedure, function, trigger, event và DDL theo quyền tài khoản. Dùng câu SQL đơn, lọc và sắp xếp trước phân trang. Điều kiện lọc truyền tham số riêng.
- MongoDB mặc định cổng 27017, kết nối trực tiếp một host và chọn database. Có thể bỏ trống tài khoản nếu server thử không xác thực. Auth source mặc định là database đã chọn. Khi cần, điền admin. Nhấp đúp collection rồi chọn **Truy vấn JSON**. Nhập filter, sort và projection dạng object, aggregation dạng mảng. Ví dụ filter `{"active":true}`, sort `{"_id":-1}` và pipeline `[{"$count":"total"}]`. Chỉ hỗ trợ các stage đọc đã khai báo. Chuột phải document để mở JSON, chuột phải collection để xem index.
- Kết nối mạng mới yêu cầu xác minh TLS trừ khi tắt thủ công cho localhost hoặc 127.0.0.1. Cấu hình theo từng trường. Chưa nhận URI SRV, chuỗi .NET và quét appsettings cho các driver mới.
- Giới hạn 4 MB mỗi bộ kết quả của các driver mới. Tính năng hủy lệnh, cập nhật từng ô, sơ đồ FK, dashboard, so sánh và kế hoạch truy vấn của PostgreSQL/SQL Server chưa áp dụng cho nhóm này.

### Duyệt dữ liệu và chạy SQL

- Thao tác `page` nhận tùy chọn `filterColumn`, `operator`, `value`, `sortColumn`, `descending`. Backend áp dụng điều kiện trước phân trang. Hỗ trợ contains, =, <>, >, >=, <, <=, null và notnull. Lọc trên server tải lại trang nên thay đổi tạm trong lưới sẽ mất. Xuất file vẫn chỉ lấy dữ liệu đã tải.

- Xem [Database Explorer](DATABASE-ROADMAP.md) về nhóm đối tượng và độ rộng cột. Các thao tác `browse` gồm `objects` trả về schema, tên, loại, ID và chi tiết, cùng `definition` nhận `objectId` dạng chuỗi số và `kind` để đọc định nghĩa.

- Nút đổi chiều mở hoặc thu các schema, giữ bộ lọc và đóng danh sách trường. Bấm từng bảng để hiện cột.
- Bấm dòng để chọn, Ctrl + bấm để thêm hoặc bỏ, Shift + bấm để chọn khoảng. Khi bảng có tiêu điểm, Ctrl+A chọn các dòng hiển thị và Ctrl+C sao chép TSV kèm tên cột.
- Sao chép, xuất file và in cho phép chọn các dòng đã chọn, các dòng hiển thị hoặc dữ liệu gốc của bộ kết quả hay trang đã tải. Không chạy lại SQL. Khi bỏ tên cột, TSV/CSV bỏ hàng tiêu đề, JSON dùng mảng giá trị, XML bỏ thuộc tính name.
- Sắp xếp, lọc, tìm và thay thế trên bản tạm trong giao diện. Chuyển tab hoặc tải lại sẽ bỏ bản tạm. Chọn kết quả gốc để xuất dữ liệu trước khi thay.
- Redis hiển thị tự động, gốc, JSON đẹp/gọn, giải mã Base64 UTF-8 hoặc URL. Đổi định dạng chỉ dùng dữ liệu đã tải.
- Lệnh `db_action` với action `drafts` lưu SQL, thứ tự tab, tiêu đề, ghim, bảng và tab đang mở trong file DPAPI riêng cho từng kết nối (tối đa 16 MiB). Đóng tab chủ động sẽ gỡ bản nháp đó. Khi xóa cấu hình đã lưu, app cũng xóa nội dung bản nháp của cấu hình.

- Bấm **＋ SQL** hoặc **Ctrl+Alt+Q** để mở thêm tab truy vấn. Nhấp đúp vào bảng hoặc view để mở tab dữ liệu riêng. Nhấp đúp lại để quay về tab đã mở. Dùng dấu × hoặc nút chuột giữa để đóng tab.
- Mỗi tab giữ bản nháp, kết quả và vị trí cuộn trong bộ nhớ của phiên. Các tab cùng kết nối dùng chung transaction. Đóng tab không hủy lệnh đã gửi. Các tab đang mở và bản nháp SQL được mã hóa bằng DPAPI và khôi phục khi kết nối lại. Kết quả chỉ ở trong bộ nhớ, app không tự chạy lại truy vấn.
- Khi kết nối thành công, WorkSpace mở màn hình dữ liệu. Chọn phiên ở góc trên để chuyển nguồn. Nút Kết nối quay về cấu hình mà vẫn giữ phiên. Bấm Mở dữ liệu để trở lại.
- PostgreSQL và SQL Server hiển thị bảng và view theo schema. Tìm theo tên, chọn đối tượng, chọn 25–200 dòng mỗi trang. Bấm vào ô để mở nội dung. Trang có thể thay đổi thứ tự khi dữ liệu thay đổi hoặc DB không đảm bảo thứ tự. Dùng ORDER BY với khóa duy nhất trong SQL Console khi cần thứ tự ổn định.
- SQL Console chạy ngay phần chọn hoặc toàn bộ SQL bằng Ctrl+Enter, không hỏi xác nhận. Lệnh dùng quyền và transaction của phiên hiện tại, có thể ghi dữ liệu. Chọn 500, 1.000 hoặc 5.000 dòng mỗi bộ kết quả trước khi chạy, có cắt bớt ô lớn. PostgreSQL nhận kết quả trước khi giới hạn hiển thị, nên dùng LIMIT cho bảng lớn. SQL Server nhận T-SQL trực tiếp, không tách batch theo GO. Thời gian chờ mặc định 30 giây.
- Gõ lệnh tắt rồi bấm Tab. Ví dụ `ssf` chọn tất cả cột, `st100` giới hạn 100 dòng, `sll` thêm WITH (NOLOCK) trên SQL Server. Quản lý lệnh trong nút Lệnh tắt. Mỗi hệ DB có bộ lệnh riêng lưu trên máy. Dùng `#{1:tên}`, `#{2}` để tạo vị trí nhảy Tab và `#{0}` cho điểm cuối. Khôi phục đặt lại các mã mặc định và giữ mã tự thêm.
- Ctrl+Space gọi gợi ý. Gõ tên bảng hoặc bí danh và dấu chấm để chọn cột. Cây bên trái có thể thu gọn theo schema. Ctrl+nhấp bảng để chèn tên đầy đủ, nhấp mũi tên để mở cột, nhấp cột để chèn vào SQL. Kéo đường phân cách để đổi chiều cao trình soạn.
- Redis duyệt bằng SCAN. Nhập mẫu như user:* và bấm Tìm. Bấm Tải thêm để tiếp tục quét. Chọn key dạng văn bản để xem TTL và giá trị string (1 MiB đầu), hash, list, set, zset hoặc stream. Dữ liệu dạng tập hợp dùng con trỏ hoặc phân trang. Không có lệnh ghi Redis trong trình duyệt.

Chọn **Thêm**, chọn loại kết nối rồi nhập thông tin. Với URL / JDBC, bấm **Đọc chuỗi** rồi kiểm tra lại máy chủ và tài khoản. **Test Connection** mở phiên thử và đóng ngay. **Kết nối** giữ phiên. **Lưu** mã hóa theo tài khoản Windows. Các kết nối PostgreSQL đã lưu vẫn dùng được.

### SQL Server

- Host và cổng mặc định là `localhost` và `1433`. Thử `master` bằng Windows Authentication hoặc chọn SQL Server Authentication để nhập tài khoản SQL.
- Instance có tên như `.\SQLEXPRESS` hoặc `(localdb)\MSSQLLocalDB` dùng cơ chế phân giải instance của Windows. LocalDB cần cài sẵn. Trường cổng sẽ bị khóa.
- Có thể nhập `mssql://user:password@localhost:1433/App`, `jdbc:sqlserver://localhost:1433;databaseName=App;integratedSecurity=true` hoặc `Server=.\SQLEXPRESS;Database=App;Trusted_Connection=True;TrustServerCertificate=True`. Mã hóa ký tự đặc biệt trong URL bằng percent encoding.
- WorkSpace dùng System.Data.SqlClient qua một tiến trình Windows PowerShell ẩn cho mỗi phiên. Chế độ tin cậy chứng chỉ local chỉ dành cho máy cục bộ. Máy chủ từ xa cần chứng chỉ hợp lệ.

### Redis

- Mặc định `127.0.0.1:6379`, DB số 0. Có thể để trống thông tin đăng nhập, chỉ nhập mật khẩu hoặc dùng tài khoản ACL cùng mật khẩu.
- Hỗ trợ `redis://localhost:6379/0`, `rediss://user:password@host:6380/1` và chuỗi .NET một máy chủ như `localhost:6379,defaultDatabase=0`. Kết nối Redis ngoài máy yêu cầu TLS, ngoại trừ khi chọn **Không TLS · Redis IP nội bộ** và xác nhận cho IP riêng IPv4. Khi đó mật khẩu và dữ liệu truyền không mã hóa. Không tự hạ cấp TLS. Kiểm tra bằng PING và dùng SELECT nếu chọn DB khác 0.
- Quét URL và nhóm biến REDIS_ADDR hoặc REDIS_HOST, REDIS_PORT, REDIS_DB, REDIS_USER, REDIS_USERNAME, REDIS_PASSWORD, REDIS_TLS. Chỉ áp dụng biến môi trường khi Run cho PostgreSQL.

### PostgreSQL

- PostgreSQL dùng driver Rust. Trong Database, chọn project rồi Quét cấu hình. WorkSpace đọc các file .env, .env.*, appsetting.json, appsettings.json và các biến thể JSON theo môi trường ngay trong thư mục project. Danh sách hiển thị tên file và khóa. File mẫu cũng có thể xuất hiện.
- Tạo kết nối bằng host và cổng hoặc URL / JDBC. Form PostgreSQL không có bộ chọn TLS. Máy từ xa mặc định xác minh TLS. Nếu máy chủ IPv4 riêng từ chối TLS, WorkSpace hỏi xác nhận trước khi kết nối không mã hóa. Lỗi xác minh chứng chỉ không kích hoạt cơ chế này.
- PostgreSQL nhập mật khẩu trực tiếp. Hồ sơ PgPass đã lưu tiếp tục dùng file cũ khi giữ nguyên máy chủ, cổng, tài khoản và để trống mật khẩu. Nhập mật khẩu mới rồi lưu để thay thế PgPass.
- Trong Explorer, **＋ Kết nối mới** mở form trống và giữ các phiên đang chạy. **Quản lý** quay lại danh sách. **Ngắt kết nối** yêu cầu xác nhận và đóng cả các database con của nguồn đang chọn.
- Nút mở/thu gọn ở đầu cây áp dụng cho database hiện hành. Khi mở, các schema và nhóm đối tượng hiện ra, cột của bảng vẫn đóng. Nút giữ bộ lọc tìm kiếm và không kết nối hàng loạt các database khác.
- Tắt **Show all** để chỉ mở một database. Tên phải được nhập và tồn tại. Khi bật, ô Database là điểm kết nối ban đầu. Nếu để trống hoặc database không tồn tại, app dùng postgres. Nếu tài khoản không có quyền vào postgres, nhập một database được cấp quyền. Explorer hiện các database bên trái, bỏ qua template và database cấm kết nối. Nhấp tên để mở schema, bảng và view. Mỗi lần chỉ mở rộng một database. Các phiên được tạo khi cần, dùng lại khi quay về và đóng cùng kết nối gốc. PgPass cần dòng khớp tên từng database.
- Test Connection mở phiên thử và đóng ngay. Kết nối giữ phiên đến khi ngắt hoặc thoát. Có thể mở nhiều nguồn đồng thời. Nút Lưu ghi cấu hình, gồm mật khẩu, vào postgres.dpapi trong thư mục dữ liệu cục bộ của WorkSpace, mã hóa theo tài khoản Windows. Lần sau chọn nguồn đã lưu và bấm Kết nối. Đổi host, cổng hoặc tài khoản cần nhập lại mật khẩu.
- Dùng phiên này khi Run đặt DATABASE_URL tạm cho project đang chọn. Khôi phục .env xóa thiết lập này. Cần Run hoặc Restart để nhận thay đổi. Việc ngắt phiên quản lý không thay đổi cấu hình Run. Project cần hỗ trợ DATABASE_URL. Không ghi vào mã nguồn backend.

## Trạng thái khởi động và Git trên bảng điều khiển

- `start_project` trả thêm `waitForPort`. Khi khởi động, giao diện đếm giây và lấy mẫu mỗi giây. Với dịch vụ web nhận diện được, chuyển sang Running khi cây process lắng nghe TCP (nếu người dùng chỉ định port thì chờ đúng port đó). Với lệnh khác, chờ ít nhất hai giây và kiểm tra process còn sống hoặc đã mở port. Stop và Restart khả dụng khi đã có PID.
- `git_status` trả thêm `upstream`, `remoteUrl`, `repoRoot`, `fetchedAt` (giây Unix từ thời gian sửa FETCH_HEAD). Tab Git trong Project Inspector hiển thị nhánh, số commit phía sau/phía trước, số file đang sửa, commit gần nhất kèm tác giả, thư mục, URL remote và giờ fetch.
- Terminal dùng Ctrl+C để sao chép vùng chọn, Ctrl+V để dán. Khi không chọn nội dung, Ctrl+C được chuyển vào shell.

## Git, ghi chú và clipboard

- Git có trang riêng trong sidebar. Nhấn tên nhánh trong bảng Projects để mở Git của project trong Inspector. Trang Git hiển thị 150 commit gần nhất trên các ref, các nhánh local, remote, tag, danh sách file thay đổi và diff.
- `git_action(path, action, value)` trả chuỗi hoặc lỗi. Các action đọc dữ liệu gồm `branches`, `history`, `changes`, `working`, `staged`, `commit`. Lịch sử dùng `--topo-order`, trả các trường `%P`, `%H`, `%ad`, `%an`, `%D`, `%s` ngăn bởi ký tự 0x1F để vẽ graph theo hash cha. Với `commit`, value là hash đầy đủ. Các thao tác khác gồm `fetch` (tất cả remote), `create` (tạo và chuyển), `switch` (local), `track` (nhánh remote). Pull tiếp tục dùng `git_pull` với `--ff-only`.
- Ghi chú ở góc trên, lưu cục bộ trong `workspace-notes-v1`, có tiêu đề, ngày, nội dung định dạng, checklist và trạng thái ghim. `note_window(id, open)` tạo hoặc đóng cửa sổ luôn trên cùng cho từng ghi chú. Cửa sổ dùng chung localStorage, dashboard nhận `note-closed` khi cửa sổ đóng. Ctrl+Alt+N mở hoặc đóng. Nút ? liệt kê phím tắt.
- Terminal hỗ trợ Copy/Paste qua clipboard WebView, Ctrl+Shift+C/V, Ctrl+V và Ctrl+C khi đã chọn văn bản. Ctrl+C khi chưa chọn vẫn gửi tín hiệu đến shell.

## Quét và quản lý project

- Go ưu tiên `go run .` khi thư mục gốc có `package main`, sau đó thử `go run ./cmd`, rồi thư mục con duy nhất có `package main` trong `cmd` (ví dụ `go run ./cmd/api`). Khi mở WorkSpace, project Go đã lưu với lệnh cũ `go run .` được kiểm tra lại. Nếu có nhiều chương trình trong `cmd`, chọn lệnh cụ thể trong tab Process. Thư mục làm việc vẫn là thư mục chứa `go.mod`.

- Tên hiển thị .NET lấy từ tên file .csproj. Khi gặp solution ở giới hạn độ sâu 3, quét thêm thư mục con trực tiếp. `repair_dotnet(saved: ProjectInfo[])` trả bản đồ từ ID cũ tới ProjectInfo đã sửa. Chỉ suy đoán thay thế lệnh mặc định bị thiếu khi có một project web phù hợp. Cấu hình nhóm, port tùy chọn và đường dẫn mở nhanh được lưu ở frontend.
- Chuột phải hoặc nút … mở menu project. Gỡ từng project hoặc gỡ các dòng đã chọn chỉ cập nhật danh sách WorkSpace. Nếu có tiến trình do WorkSpace quản lý hoặc terminal đang mở, yêu cầu xác nhận trước khi dừng và đóng. Phiên ngoài tiếp tục chạy.
- Có thể chọn một đoạn của toast để sao chép hoặc bấm nút sao chép toàn bộ.

## Khởi chạy .NET và đóng terminal

- Với lệnh mặc định `dotnet run --project "Tên.csproj"`, truyền đường dẫn thành đối số riêng cho dotnet và chạy trong thư mục chứa project. Khi thư mục lưu là solution, tìm file trùng tên duy nhất ở cấp con trực tiếp. Báo lỗi nếu có nhiều kết quả.
- `term_close` chấp nhận phiên đã đóng. Trên Windows, xác nhận shell đã thoát bằng handle của process. Thread wait dọn PTY. Đóng bằng nút × gỡ tab, shell tự kết thúc vẫn giữ nội dung để xem.
- Các chỉ số tổng nằm cạnh breadcrumb. Nút Cần xử lý mở bộ lọc trên Projects.

## Cập nhật bảng Projects

- `start_project` nhận thêm `port?: number | null` (1–65535). Giá trị trống dùng cấu hình gốc. `port_available(port)` kiểm tra cổng TCP trước khi chạy lại. Lưu riêng `override` trong danh sách project, không ghi cổng phát hiện lúc chạy vào cấu hình.
- `project_metrics` nhận thêm `paths?: Record<string,string>` ánh xạ ID sang thư mục. Mỗi dòng trả thêm `ports: number[]` và `external: boolean`. Windows đọc TCP listener IPv4/IPv6 theo PID. Phiên ngoài chỉ theo dõi, cần khớp đường dẫn và có listener. IIS Express dùng thêm tham số `/path`, `/port` và listener HTTP.sys. Phiên Visual Studio dùng `/config` và `/site` được đối chiếu với đường dẫn và binding của site trong `applicationhost.config`.
- Quét thư mục solution để tìm project con. Web ASP.NET Framework có Web.config và csproj kiểu cũ chạy bằng `iisexpress` trên thư mục đã build. Với project đã lưu, bấm Quét lại để cập nhật lệnh mặc định và port.
- Terminal là tab của Project Inspector. Chỉ mở PTY khi bấm Tab mới. Bảng Projects cuộn độc lập. Inspector có thể phóng to.
- `git_summary(path)` chạy tuần tự sau Doctor và khi app nhận focus, trả `{branch, dirty, behind} | null` từ Git cục bộ. Có sửa đổi ưu tiên vàng. Khi sạch, behind > 0 là đỏ, behind = 0 là xanh, thiếu upstream là trung tính. Không tự fetch.
- `project_defaults(path, stack)` trả `{command, routes, sources, tls, specPaths, install, build}` cho lệnh mặc định, đường dẫn mở nhanh, nguồn phát hiện, cổng HTTPS, gợi ý OpenAPI, cài phụ thuộc và build. Các chỉnh sửa lưu riêng trong WorkSpace. Reset dùng mặc định phát hiện từ mã nguồn, Hoàn tác phục hồi một lần lưu trước.
- Mỗi project có thể thuộc một nhóm. `workspace-projects-v1` bổ sung `group`, `routes`, `previousRoutes`, `previousCommand`. Bộ lọc nhóm giới hạn phạm vi Run và Stop. Ưu tiên hiển thị Running, Starting, Crashed, thiếu công cụ, Stopped.

**WorkSpace** v0.1.2 dùng identifier `com.modozu.workspace`, logo M vàng (`ui/logo.png`).

Trang [Công cụ](PHASES.md#đợt-6) gọi `port_snapshot` theo yêu cầu. Mỗi dòng gồm port, pid, name, cpu và ram theo MiB. Một PID có thể xuất hiện ở nhiều dòng. Dùng `port_available` để kiểm tra lại trước khi lưu cổng của project.

Oracle dùng Service Name và Oracle Instant Client x64. Các hồ sơ kết nối đã ngừng hỗ trợ vẫn nằm trong kho mã hóa và được ẩn khỏi danh sách.

Trang [API Client](PHASES.md#đợt-5) gọi `api_client({input})`. Backend dùng `op` để chọn `parse` (đọc tài liệu từ chuỗi), `spec` (GET và phân tích tài liệu), `send` (HTTP), `load` hoặc `save` (cấu hình của cặp project và môi trường). Kết quả của send gồm status, reason, ms, bytes, headers và body. HTTP 4xx/5xx vẫn có phản hồi để kiểm tra. Danh sách specPaths trong project_defaults chỉ phục vụ gợi ý tài liệu, không đổi thứ tự những đường dẫn mở localhost.

Ứng dụng dùng Tauri 2, Rust và HTML/CSS/JS thuần với `frontendDist: ../ui` và `withGlobalTauri: true`.
Staging: `~/workspace/modozu-work-space-app/` → đồng bộ sang `C:\Users\Windows\Desktop\MyArea\My_Coder\Code_Tool\Modozu_Work_Space` trên máy user, build tại đó (CARGO_TARGET_DIR trên D:).

## Nguyên tắc
- Dự án MỚI hoàn toàn, không copy code app cũ. Giao diện theo prototype vòng 1 (`~/workspace/bulk-code-runner-fable52/Runlane-Prototype-vong-1.html`, 7 theme) nhưng đổi tên Runlane → **WorkSpace**, logo M vàng.
- Windows-first. Mọi lệnh chạy qua `cmd /C` trên Windows (ẩn cửa sổ console: CREATE_NO_WINDOW), `sh -c` trên Unix.
- Frontend chạy được cả ngoài Tauri (mở file HTML): nếu không có `window.__TAURI__` thì hiện banner "Bản xem giao diện — mở trong app WorkSpace để chạy thật" và dùng dữ liệu mẫu tối thiểu, không crash.

## Tauri commands (backend implement, frontend gọi qua `window.__TAURI__.core.invoke`)
Tên command snake_case, tham số camelCase từ JS (Tauri tự map).

1. `pick_folder() -> Option<String>` — hộp thoại chọn thư mục native (rfd).
2. `scan_root(root: String) -> Result<Vec<ProjectInfo>, String>`
   Quét tối đa 3 cấp thông thường và tới 6 cấp trong monorepo. Bỏ qua các thư mục phụ thuộc và đầu ra như node_modules, .venv, bin, obj, target, .git, dist, .next, vendor.
   Nhận diện .NET, IIS Express, Go, Rust, React, Vite, Next, Node và [các framework đợt 2](PHASES.md#đợt-2). Phân loại dựa trên tệp dự án, script, thư viện và mã khởi động.
   ProjectInfo: `{ id, name, path, stack: "dotnet"|"go"|"rust"|"react"|"next"|"node", stackLabel, runCommand, port: number|null, gitBranch: string|null, gitDirty: number|null }`
   - id: hash ổn định từ path (hex).
   - Lệnh mặc định dùng `dotnet run --project "<file>.csproj"` cho .NET SDK, `cargo run` cho Rust và quy tắc riêng cho Go. Với JavaScript, chọn script theo package.json và trình quản lý gói theo packageManager hoặc lockfile.
   - port suy ra: launchSettings.json (applicationUrl), vite.config (port:), package.json script (--port N), .env (PORT=), mặc định dotnet 5000 / react 5173 / next 3000 / go 8080 / rust null / node 3000.
   - git: nếu có `.git` ở project hoặc thư mục cha gần nhất trong root: branch + số file dirty (git status --porcelain).
3. `start_project(id: String, path: String, runCommand: String, port?: number | null, environment?: string | null) -> Result<RunInfo, String>`
   Spawn process, pipe stdout+stderr, thread đọc từng dòng emit event `project-log` `{ id, line, stream: "out"|"err", ts }`.
   Khi process thoát emit `project-exit` `{ id, code: number|null }`.
   RunInfo: `{ id, pid, startedAt }` (startedAt epoch ms).
   Chặn start trùng id đang chạy → Err.
4. `stop_project(id: String) -> Result<(), String>` — kill cả cây process (Windows: `taskkill /PID <pid> /T /F`; Unix: kill process group / SIGTERM rồi SIGKILL). Sau khi kill emit project-exit.
5. `project_metrics(ids: Vec<String>) -> Vec<Metrics>` — Metrics `{ id, pid, cpu: number, memMb: number, uptimeSec: number, alive: bool }`, cpu/mem cộng cả process con cháu (sysinfo). Gọi lặp mỗi 2s từ frontend.
6. `git_status(path: String) -> GitInfo` — `{ isRepo, branch, dirty, ahead, behind, lastCommit }` (git CLI, timeout ngắn, lỗi → isRepo false).
7. `git_pull(path: String) -> Result<String, String>` — `git pull --ff-only`, trả output; lỗi trả Err(output).
8. `doctor() -> Vec<ToolInfo>` trả về id, label, version và wingetId. Trường version chứa phiên bản của dotnet, node, go, cargo, git hoặc đường dẫn trong PATH của 12 công cụ còn lại. Giá trị null khi chưa nhận diện được.
9. `install_tool(id, upgrade)` dùng WinGet với nguồn winget và mã gói cố định cho .NET SDK 8, Node.js LTS, Go, Rustup, Git, Temurin JDK 21, Python 3.12, uv và Bun. Chỉ gọi sau khi người dùng xác nhận. Hướng dẫn thủ công nằm trong ui/tool-guides.js.
10. Terminal PTY (portable-pty):
    - `term_open(id: String, cwd: String, shell: String, cols: u16, rows: u16) -> Result<(), String>` shell: "PowerShell"|"CMD"|"Git Bash" → powershell.exe / cmd.exe / bash.exe (Git). Emit event `term-data` `{ id, data }` (string lossy). Thoát → `term-exit` `{ id }`.
    - `term_write(id: String, data: String)`, `term_resize(id: String, cols: u16, rows: u16)`, `term_close(id: String)`.
11. `open_external(target: String) -> Result<(), String>` — mở URL http://localhost:port hoặc thư mục bằng explorer/trình duyệt mặc định.
12. `app_info() -> { version, os }`.

## Frontend (ui/index.html + ui/app.css + ui/app.js)
- Sidebar trái: logo M vàng + "WorkSpace", nav Projects / Git / Doctor / Settings, nút thu gọn sidebar.
- Projects: header (thư mục gốc hiện tại, Chọn thư mục, Quét lại), 4 ô tổng quan (Đang chạy x/y, CPU tổng + sparkline, RAM tổng + sparkline, Cần xử lý), tìm kiếm + lọc trạng thái, bảng project (tên+stack, trạng thái, CPU, RAM, port bấm mở localhost, branch+dirty, Run/Stop/Restart), checkbox chọn để chạy nhóm.
- Inspector dưới bảng cho project đang chọn: tab Logs (stream realtime từ event, lọc info/warn/error, tìm kiếm, follow/pause, copy, xoá, tối đa 1500 dòng/project), Process (PID, port, uptime, lệnh run sửa được, sparkline CPU/RAM), Git (branch, dirty, ahead/behind, commit gần nhất, nút Pull + kết quả).
- Scan dialog: chọn thư mục (pick_folder) → scan_root → danh sách phát hiện, checkbox chọn thêm vào quản lý; trạng thái rỗng khi không thấy project.
- Run nhóm và Stop nhóm chỉ áp dụng cho project đã tích trong nhóm hiện tại. Dừng nhiều project hoặc dừng phiên ngoài luôn cần xác nhận. Với phiên ngoài, kiểm tra lại PID, thời gian khởi động, thư mục và cổng trước khi dừng riêng tiến trình đó.
- Khi mở localhost, ưu tiên đường dẫn người dùng đã lưu hoặc Swagger nếu phát hiện được. Cổng HTTPS của profile Project vẫn dùng HTTPS khi đặt lại đúng cổng này.
- Terminal: tab nhiều phiên, chọn project + shell, xterm.js (`vendor/xterm.js` + `vendor/xterm.css`, global `Terminal`), resize theo khung.
- Doctor: danh sách toolchain + version, thiếu → nút Cài đặt (hỏi xác nhận rồi install_tool, hiện output).
- Settings: 7 theme (dark Graphite, light Paper, midnight, forest, sunset, lagoon, mono — CSS variables như prototype), thư mục gốc mặc định, shell mặc định, nhịp metrics 1/2/5/10s. Persist localStorage `workspace-prefs-v1`, danh sách project `workspace-projects-v1`.
- Icon SVG inline kiểu Lucide, không emoji. Font hệ thống + Consolas cho mono/số liệu tabular.

## Backend files
- `src-tauri/Cargo.toml`: tauri 2, tauri-build 2, serde, serde_json, sysinfo 0.33, portable-pty 0.8, rfd 0.15.
- `src-tauri/tauri.conf.json`: productName WorkSpace, identifier com.modozu.workspace, window 1280x800 min 960x620, title WorkSpace, bundle nsis+msi? chỉ nsis, icon list sẵn.
- `src-tauri/capabilities/default.json`: core:default + event listen/emit mặc định.
- `src-tauri/src/main.rs` (+ lib.rs nếu cần), `build.rs`.
- Không dùng tokio; thread std + Mutex state.

## Docs
- `README.md` (giới thiệu, tính năng, cách build/chạy, cấu trúc), `docs/SRS.md` (yêu cầu chức năng/phi chức năng, kiến trúc, lý do chọn Tauri+Rust so với Wails/.NET/Electron, roadmap).

## Cập nhật 0.1.1

- CPU trong `project_metrics` là phần trăm công suất toàn máy. Backend cộng `process.cpu_usage()` trong cây và chia cho số CPU logic do sysinfo nhận diện. Một project con đã được theo dõi riêng sẽ tính CPU và RAM ở dòng của nó.
- `check_update()` trả về `null` khi chưa có bản mới hoặc `{ version, commit }` cho bản portable ổn định cao nhất. Lỗi mạng hoặc thiếu quyền trả lỗi riêng.
- `install_update({version, commit})` kiểm tra lại tag, trạng thái phiên, file và checksum trước khi thay EXE. Xem [quy trình phát hành](UPDATES.md).
