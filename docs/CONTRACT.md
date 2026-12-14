# WorkSpace — Hợp đồng frontend ↔ backend (Tauri 2)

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
   Nhận diện: `*.csproj`/`*.sln` → dotnet; `go.mod` → go; `Cargo.toml` → rust; `package.json` → node (đọc scripts + dependencies để phân loại React/Vite/Next/Node).
   ProjectInfo: `{ id, name, path, stack: "dotnet"|"go"|"rust"|"react"|"next"|"node", stackLabel, runCommand, port: number|null, gitBranch: string|null, gitDirty: number|null }`
   - id: hash ổn định từ path (hex).
   - runCommand mặc định: dotnet `dotnet run --project "<file>.csproj"`, go `go run .`, rust `cargo run`, react/next/node: `npm run dev` nếu có script dev, không thì `npm start`.
   - port suy ra: launchSettings.json (applicationUrl), vite.config (port:), package.json script (--port N), .env (PORT=), mặc định dotnet 5000 / react 5173 / next 3000 / go 8080 / rust null / node 3000.
   - git: nếu có `.git` ở project hoặc thư mục cha gần nhất trong root: branch + số file dirty (git status --porcelain).
3. `start_project(id: String, path: String, runCommand: String) -> Result<RunInfo, String>`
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
- Sidebar trái: logo M vàng + "WorkSpace", nav Projects / Terminal / Doctor / Settings, nút thu gọn sidebar.
- Projects: header (thư mục gốc hiện tại, Chọn thư mục, Quét lại, Run All, Stop All), 4 ô tổng quan (Đang chạy x/y, CPU tổng + sparkline, RAM tổng + sparkline, Cần xử lý), tìm kiếm + lọc trạng thái, bảng project (tên+stack, trạng thái, CPU, RAM, port bấm mở localhost, branch+dirty, Run/Stop/Restart), checkbox chọn để chạy nhóm.
- Inspector dưới bảng cho project đang chọn: tab Logs (stream realtime từ event, lọc info/warn/error, tìm kiếm, follow/pause, copy, xoá, tối đa 1500 dòng/project), Process (PID, port, uptime, lệnh run sửa được, sparkline CPU/RAM), Git (branch, dirty, ahead/behind, commit gần nhất, nút Pull + kết quả).
- Scan dialog: chọn thư mục (pick_folder) → scan_root → danh sách phát hiện, checkbox chọn thêm vào quản lý; trạng thái rỗng khi không thấy project.
- Run All: chạy project đủ điều kiện; project thiếu toolchain (theo doctor) hỏi riêng. Stop từ 2 process trở lên: hỏi xác nhận. (Mặc định đã chốt thay 4 câu hỏi vòng 1.)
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
