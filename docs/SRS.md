SRS — WorkSpace

Phiên bản: 0.1.0 (MVP) · Ngày: 2026-12-13 Chủ dự án: Modozu · Nhận diện app: com.modozu.workspace · Tên hiển thị: WorkSpace

1. Mục đích

WorkSpace là ứng dụng desktop Windows-first đóng vai trò bảng điều khiển chạy code (code runner / dev process manager). Người dùng có nhiều project trên máy; mỗi lần chạy phải mở từng project trong IDE rồi run từng cái — tốn RAM, tốn thời gian, khó theo dõi project nào đang chạy, ngốn bao nhiêu tài nguyên, log ở đâu, Git ra sao. WorkSpace giải quyết bằng cách cho phép:

Quét một thư mục gốc, tự nhận diện project theo manifest đặc trưng của từng stack.
Chạy / dừng / khởi động lại nhiều project cùng lúc ngay trong app, không cần mở IDE.
Theo dõi CPU, RAM, port, uptime, trạng thái (running / stopped / crashed / starting) cho từng process.
Xem log realtime, lọc và tìm kiếm trong log.
Kiểm tra Git cơ bản (branch, dirty, ahead/behind, pull).
Mở terminal tích hợp (PowerShell / CMD / Git Bash) tại thư mục project.
Tự kiểm tra toolchain (dotnet, node, go, cargo, git) và gợi ý cài thành phần còn thiếu qua winget, có xin phép trước.
2. Phạm vi

Trong phạm vi MVP:

Quét, nhận diện, chạy/dừng/restart project, theo dõi metrics, log realtime, Git cơ bản, terminal PTY, Doctor (kiểm tra + cài toolchain), Settings (theme, thư mục mặc định, shell mặc định, tần suất cập nhật CPU/RAM).
7 theme: Dark Graphite, Light Paper, Midnight Navy, Forest, Sunset Peach, Lagoon Aqua, Mono Contrast (theme cài đặt ở frontend vòng 2B).
Phát hành cho người dùng cuối bằng file .exe bộ cài NSIS, tải về dùng ngay (kèm WebView2 offline installer).

Ngoài phạm vi MVP (đánh dấu để phát triển sau, không chặn MVP):

Git commit / push / stash; Git advanced (rebase, submodule).
Quản lý nhiều workspace, nhập/xuất cấu hình.
Quản lý Docker, database, network, AI assistant.
Nền tảng macOS / Linux (kiến trúc backend đã tách điều kiện #[cfg] để sẵn sàng mở rộng nhưng chưa đảm bảo chất lượng trên nền tảng khác).
App tray icon, auto-update, telemetry, báo cáo sử dụng.
3. Người dùng
Vai / Mô tả / Nhu cầu chính
Developer chính / Người viết code, chạy nhiều project local / Mở nhanh, chạy nhiều project cùng lúc, không tốn RAM như IDE, thấy log/tài nguyên ngay
Dev mới vào nhóm / Cần chạy project demo mà chưa cài đủ SDK / Được app tự dò toolchain và gợi ý cài phần thiếu có xin phép
Leader / reviewer / Cần kiểm tra nhanh trạng thái nhiều service / Bảng tổng quan, trạng thái màu rõ, port và Git ngay trên danh sách
4. Yêu cầu chức năng (theo module)
4.1 Quét project (Scan): FR-SCAN-1 chọn thư mục gốc qua rfd; FR-SCAN-2 quét đệ quy tối đa 3 cấp, bỏ qua node_modules, bin, obj, target, .git, dist, .next, vendor, .vs; FR-SCAN-3 nhận diện *.csproj/*.sln → dotnet, go.mod → go, Cargo.toml → rust, package.json → react/next/node; FR-SCAN-4 trả id/name/path/stack/stackLabel/runCommand/port/gitBranch/gitDirty; FR-SCAN-5 runCommand mặc định; FR-SCAN-6 suy đoán port (launchSettings, vite.config, --port, .env; mặc định dotnet 5000, react 5173, next 3000, node 3000, go 8080, rust không port); FR-SCAN-7 git branch + dirty.
4.2 Chạy/dừng/restart: FR-RUN-1 cmd /C + CREATE_NO_WINDOW (0x0800_0000) / sh -c; FR-RUN-2 pipe stdout/stderr, event project-log {id,line,stream,ts}; FR-RUN-3 project-exit {id,code} + dọn state; FR-RUN-4 chặn start trùng; FR-RUN-5 kill cây taskkill /PID <pid> /T /F, Unix SIGTERM/SIGKILL; FR-RUN-6 thread wait không giữ Mutex.
4.3 Metrics: FR-MET-1 poll 1-10s; FR-MET-2 {id,pid,cpu,memMb,uptimeSec,alive}; FR-MET-3 cộng cây con cháu sysinfo; FR-MET-4 giữ System trong state.
4.4 Log: FR-LOG-1 realtime; FR-LOG-2 BufReader::lines() không mất dòng; FR-LOG-3 stream out/err.
4.5 Git: FR-GIT-1 git_status {isRepo,branch,dirty,ahead,behind,lastCommit}, lỗi → isRepo false; FR-GIT-2 rev-list --left-right --count HEAD...@{upstream}; FR-GIT-3 git_pull --ff-only; FR-GIT-4 không commit/push/stash.
4.6 Terminal: FR-TERM-1 PTY portable-pty PowerShell/CMD/Git Bash; FR-TERM-2 term-data {id,data}, term-exit {id}; FR-TERM-3 term_write/resize/close; FR-TERM-4 nhiều tab; FR-TERM-5 xterm.js global Terminal.
4.7 Doctor: FR-DOC-1 doctor() 5 tool {id,label,version,wingetId}; FR-DOC-2 wingetId Microsoft.DotNet.SDK.8/OpenJS.NodeJS.LTS/GoLang.Go/Rustlang.Rustup/Git.Git; FR-DOC-3 install_tool winget install --id <id> -e --accept-source-agreements --accept-package-agreements; FR-DOC-4 xin phép trước; FR-DOC-5 badge cảnh báo thiếu toolchain.
4.8 Settings: FR-SET-1 7 theme; FR-SET-2 thư mục gốc mặc định; FR-SET-3 shell mặc định; FR-SET-4 tần suất CPU/RAM; FR-SET-5 inspector dưới bảng; FR-SET-6 chạy nhóm đã chọn + hỏi riêng thiếu toolchain, dừng phiên ngoài hoặc ≥2 project hỏi xác nhận.
5. Yêu cầu phi chức năng: NFR-1 nhẹ RAM không Electron; NFR-2 khởi động nhanh; NFR-3 NSIS + WebView2 offline; NFR-4 offline; NFR-5 Windows-first #[cfg]; NFR-6 xin quyền cài toolchain; NFR-7 xác nhận dừng nhiều process; NFR-8 mật độ thông tin cao, icon Lucide/tự vẽ không emoji; NFR-9 không tokio, thread std + Mutex; NFR-10 scrollbar mảnh, sidebar thu gọn; NFR-11 logo/icon có sẵn ui/logo.png, src-tauri/icons/.
6. Kiến trúc: WebView2 HTML/CSS/JS (ui/index.html, app.css, app.js, xterm.js) ↔ IPC Tauri invoke/event ↔ Rust main.rs (pick_folder, scan_root, start/stop, metrics, git, doctor, term_*, open_external, app_info), State Mutex<AppState>{sys,running,ptys,seq}, không tokio ↔ Windows 10/11 (WebView2, Git/winget CLI, PowerShell/CMD/Git Bash, process tree). Luồng Scan/Run/Metrics/Terminal/Doctor như mô tả trong bản gốc. Quyết định vòng 1: tên WorkSpace, inspector dưới bảng, chạy nhóm đã chọn, dừng phiên ngoài hoặc ≥2 project xác nhận, 7 theme, màu trạng thái, sidebar thu gọn/scrollbar mảnh.
7. So sánh định tính Tauri 2+Rust (chọn) vs Wails+Go vs .NET WPF/WinUI vs Electron theo RAM idle/khởi động/bộ cài/process-terminal-git/độ khó/đa nền tảng; lý do chốt Tauri: nhẹ RAM, khởi động nhanh, bộ cài nhỏ, Rust gọi process/PTY/Git trực tiếp, sysinfo+portable-pty ổn định, chi phí học Rust chấp nhận. Không phải benchmark.
8. Rủi ro/giới hạn: zombie process (taskkill /T /F), sysinfo cần khoảng nghỉ refresh, port dự đoán có thể sai, git pull --ff-only xung đột, winget có thể thiếu, Windows-first, đa workspace/symlink giới hạn 3 cấp, không auto-update/telemetry.
9. Roadmap: v0.2 nhiều workspace + Git commit/push/stash/diff; v0.3 macOS/Linux + tray icon; v0.4 auto-update + lịch sử CPU/RAM; v1.0 Docker/database + plugin.

Tài liệu này mô tả MVP 0.1.0. Các thay đổi lớn về phạm vi cần được chủ dự án duyệt trước khi triển khai.
