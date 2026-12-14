WorkSpace

Build bản chạy trực tiếp trên Windows bằng `./build-release.ps1`. Đóng phiên cũ trước khi thay thế. Script luôn cập nhật một file `WorkSpace.exe` tại thư mục gốc.

Mục Database hỗ trợ kết nối đồng thời PostgreSQL, SQL Server và Redis, quét cấu hình backend, kiểm tra đăng nhập và lưu bằng Windows DPAPI. Xem [hướng dẫn Database](docs/CONTRACT.md#database).

SQL Console dùng CodeMirror đóng gói sẵn trong ui/vendor. Khi sửa mã trình soạn, chạy `npm ci --prefix tools/sql-editor --ignore-scripts` rồi `node tools/sql-editor/build.mjs` trước khi build EXE.

[Tổng hợp tiến độ, hướng dẫn sử dụng và kết quả kiểm thử ngày 14/12/2026](./docs/PROGRESS.md)

WorkSpace (identifier com.modozu.workspace) là ứng dụng desktop Windows-first đóng vai trò bảng điều khiển chạy code: quét một thư mục gốc để nhận diện nhiều project (.NET, Go, Rust, React/Vite, Next.js, Node.js), chạy/dừng nhiều project cùng lúc mà không cần mở IDE, theo dõi CPU/RAM/port/uptime từng process, xem log realtime, kiểm tra Git cơ bản, mở terminal tích hợp và tự kiểm tra/cài toolchain còn thiếu (có hỏi quyền).

Version hiện tại: 0.1.0 (MVP)
Stack: Tauri 2 + Rust backend, frontend HTML/CSS/JS thuần trong ui/ (không bundler, dùng withGlobalTauri: true, terminal xterm.js đặt sẵn trong ui/vendor/)
Nền tảng mục tiêu: Windows 10/11 (sẵn sàng mở rộng macOS/Linux về sau)
Tính năng chính (MVP)
Scan project: chọn thư mục gốc, quét đệ quy tối đa 3 cấp, bỏ qua node_modules, bin, obj, target, .git, dist, .next, vendor, .vs. Nhận diện .csproj/.sln, go.mod, Cargo.toml, package.json (phân loại react/next/node).
Run / Stop / Restart từng project hoặc nhiều project cùng lúc; chạy qua cmd /C (Windows) hoặc sh -c (Unix) với cờ CREATE_NO_WINDOW để không bật cửa sổ console phụ.
Theo dõi tài nguyên: CPU %, RAM (MB), PID, uptime cho từng project; CPU/RAM tính gộp cả process con cháu.
Log realtime qua event project-log (stream: out | err, kèm timestamp) và project-exit (kèm exit code).
Git cơ bản: branch, dirty file count, ahead/behind, last commit, git pull --ff-only (chưa hỗ trợ commit/push ở MVP).
Terminal tích hợp: PTY thật qua portable-pty, PowerShell / CMD / Git Bash, mở đúng thư mục project, nhiều tab, đổi kích thước, ghi dữ liệu, đóng tab.
Doctor (kiểm tra môi trường): kiểm tra dotnet, node, go, cargo, git; thiếu thì gợi ý cài qua winget install --id <id> -e ... sau khi người dùng xác nhận.
Settings / 7 theme: Dark Graphite, Light Paper, Midnight Navy, Forest, Sunset Peach, Lagoon Aqua, Mono Contrast (theme thuộc vòng 2B - frontend, backend chỉ ghi nhận).
Yêu cầu hệ thống
Windows 10/11 (để build và chạy; WebView2 Runtime được cài kèm offline installer trong bộ NSIS).
Rust (rustup, toolchain stable; khuyến nghị 1.100+).
Node.js 22 + npm (chỉ để chạy npm create tauri-app lần đầu hoặc dùng tauri-cli; frontend thuần không cần build bước nào khác).
NSIS sẽ được Tauri CLI tự tải khi build bundle NSIS.
Trên máy chạy app: không bắt buộc cài sẵn các SDK - app tự dò và gợi ý cài nếu thiếu.
Chạy ở chế độ dev
# Trong thư mục gốc repo, cùng cấp với thư mục src-tauri
cargo install tauri-cli --version "^2"   # hoặc dùng npm create tauri-app lần đầu

# Nếu ổ C:\ ít dung lượng, chuyển target/ sang ổ khác (ví dụ D:)
$env:CARGO_TARGET_DIR = "D:\target\workspace"

cargo tauri dev

Lần chạy dev đầu tiên Rust sẽ tải dependency khá lâu (sysinfo, portable-pty, tauri runtime). Các lần sau nhanh hơn nhiều nhờ cache.

Build bộ cài Windows (NSIS .exe)
$env:CARGO_TARGET_DIR = "D:\target\workspace"   # tùy chọn, tiết kiệm ổ C:
cargo tauri build

Output bộ cài nằm tại:

src-tauri\target\release\bundle\nsis\WorkSpace_0.1.0_x64-setup.exe
Cấu trúc thư mục
workspace/
├── ui/                     # frontend HTML/CSS/JS thuần (vòng 2B)
│   ├── index.html
│   ├── app.css
│   ├── app.js
│   ├── logo.png            # logo chữ M vàng của chủ dự án
│   └── vendor/
│       ├── xterm.js        # terminal, đã có sẵn
│       └── xterm.css
├── src-tauri/
│   ├── Cargo.toml
│   ├── build.rs
│   ├── tauri.conf.json
│   ├── capabilities/
│   │   └── default.json    # quyền Tauri: chỉ cho phép lắng nghe event
│   ├── icons/              # bộ icon app có sẵn của chủ dự án
│   └── src/
│       └── main.rs         # toàn bộ backend: scan / run / metrics / git / pty / doctor
└── docs/
    └── SRS.md              # đặc tả yêu cầu phần mềm
Trạng thái v0.1.0

Đây là bản MVP nội bộ: mới có backend Rust hoàn chỉnh và cấu hình build; frontend HTML/CSS/JS sẽ được giao ở vòng 2B theo đúng hợp đồng command/event đã thống nhất. Một số tính năng nâng cao (commit/push Git, symlink project ngoài thư mục gốc, nhập và quản lý nhiều workspace, xuất/import settings) chưa có trong MVP.

Xem docs/SRS.md cho phần đặc tả chi tiết yêu cầu và kiến trúc.
