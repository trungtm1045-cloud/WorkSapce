# WorkSpace — Hợp đồng frontend ↔ backend (Tauri 2)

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
- `project_defaults(path, stack)` trả `{command, routes, sources, tls}` cho lệnh mặc định, đường dẫn mở nhanh, nguồn phát hiện và cổng HTTPS. Các chỉnh sửa lưu riêng trong WorkSpace. Reset dùng mặc định phát hiện từ mã nguồn, Hoàn tác phục hồi một lần lưu trước.
- Mỗi project có thể thuộc một nhóm. `workspace-projects-v1` bổ sung `group`, `routes`, `previousRoutes`, `previousCommand`. Bộ lọc nhóm giới hạn phạm vi Run và Stop. Ưu tiên hiển thị Running, Starting, Crashed, thiếu công cụ, Stopped.

App: **WorkSpace** v0.1.0, identifier `com.modozu.workspace`, logo M vàng (`ui/logo.png`, icons đã có sẵn).
Stack: Tauri 2 + Rust (backend) + HTML/CSS/JS thuần (frontend, không bundler, `frontendDist: ../ui`, `withGlobalTauri: true`).
Staging: `~/workspace/modozu-work-space-app/` → đồng bộ sang `C:\Users\Windows\Desktop\MyArea\My_Coder\Code_Tool\Modozu_Work_Space` trên máy user, build tại đó (CARGO_TARGET_DIR trên D:).

## Nguyên tắc
- Dự án MỚI hoàn toàn, không copy code app cũ. Giao diện theo prototype vòng 1 (`~/workspace/bulk-code-runner-fable52/Runlane-Prototype-vong-1.html`, 7 theme) nhưng đổi tên Runlane → **WorkSpace**, logo M vàng.
- Windows-first. Mọi lệnh chạy qua `cmd /C` trên Windows (ẩn cửa sổ console: CREATE_NO_WINDOW), `sh -c` trên Unix.
- Frontend chạy được cả ngoài Tauri (mở file HTML): nếu không có `window.__TAURI__` thì hiện banner "Bản xem giao diện — mở trong app WorkSpace để chạy thật" và dùng dữ liệu mẫu tối thiểu, không crash.

## Tauri commands (backend implement, frontend gọi qua `window.__TAURI__.core.invoke`)
Tên command snake_case, tham số camelCase từ JS (Tauri tự map).

1. `pick_folder() -> Option<String>` — hộp thoại chọn thư mục native (rfd).
2. `scan_root(root: String) -> Result<Vec<ProjectInfo>, String>`
   Quét đệ quy sâu tối đa 3 cấp, bỏ qua: node_modules, bin, obj, target, .git, dist, .next, vendor.
   Nhận diện: `*.csproj` → dotnet (tiếp tục quét project con trong thư mục `.sln`); `go.mod` → go; `Cargo.toml` → rust; `package.json` → node (đọc scripts + dependencies để phân loại React/Vite/Next/Node).
   ProjectInfo: `{ id, name, path, stack: "dotnet"|"go"|"rust"|"react"|"next"|"node", stackLabel, runCommand, port: number|null, gitBranch: string|null, gitDirty: number|null }`
   - id: hash ổn định từ path (hex).
   - runCommand mặc định: dotnet `dotnet run --project "<file>.csproj"`, go `go run .`, rust `cargo run`, react/next/node: `npm run dev` nếu có script dev, không thì `npm start`.
   - port suy ra: launchSettings.json (applicationUrl), vite.config (port:), package.json script (--port N), .env (PORT=), mặc định dotnet 5000 / react 5173 / next 3000 / go 8080 / rust null / node 3000.
   - git: nếu có `.git` ở project hoặc thư mục cha gần nhất trong root: branch + số file dirty (git status --porcelain).
3. `start_project(id: String, path: String, runCommand: String, port?: number | null) -> Result<RunInfo, String>`
   Spawn process, pipe stdout+stderr, thread đọc từng dòng emit event `project-log` `{ id, line, stream: "out"|"err", ts }`.
   Khi process thoát emit `project-exit` `{ id, code: number|null }`.
   RunInfo: `{ id, pid, startedAt }` (startedAt epoch ms).
   Chặn start trùng id đang chạy → Err.
4. `stop_project(id: String) -> Result<(), String>` — kill cả cây process (Windows: `taskkill /PID <pid> /T /F`; Unix: kill process group / SIGTERM rồi SIGKILL). Sau khi kill emit project-exit.
5. `project_metrics(ids: Vec<String>) -> Vec<Metrics>` — Metrics `{ id, pid, cpu: number, memMb: number, uptimeSec: number, alive: bool }`, cpu/mem cộng cả process con cháu (sysinfo). Gọi lặp mỗi 2s từ frontend.
6. `git_status(path: String) -> GitInfo` — `{ isRepo, branch, dirty, ahead, behind, lastCommit }` (git CLI, timeout ngắn, lỗi → isRepo false).
7. `git_pull(path: String) -> Result<String, String>` — `git pull --ff-only`, trả output; lỗi trả Err(output).
8. `doctor() -> Vec<ToolInfo>` — `{ id: "dotnet"|"node"|"go"|"cargo"|"git", label, version: string|null, wingetId }` chạy `<tool> --version` (dotnet --version, node --version, go version, cargo --version, git --version).
9. `install_tool(id: String) -> Result<String, String>` — `winget install --id <wingetId> -e --accept-source-agreements --accept-package-agreements`, trả output cuối. Chỉ gọi sau khi user xác nhận ở UI.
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
