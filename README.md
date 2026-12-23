# WorkSpace 1.2.1 · Preview

[Hướng dẫn và kiểm thử 1.2.1](docs/PREVIEW-1.2.1.md) · [Bản đồ module và bộ UI dùng chung](docs/UI-COMPONENTS.md)

Bản công khai bên dưới vẫn là 1.2.0.

[PowerToy · Hướng dẫn bản thử 1.2.1](docs/POWERTOY.md)

[Tải bản Windows](https://github.com/trungtm1045-cloud/WorkSapce/releases/tag/v1.2.0) · [Ghi chú phát hành](docs/RELEASE-1.2.0.md) · [PhoneLink Android 1.1.1](https://github.com/trungtm1045-cloud/WorkSapce/releases/tag/v1.1.1)

[AI Studio · Chat, tài khoản, project và tab Web](docs/AI-STUDIO-DESK.md)

### Gán nhiều nhóm cho project

- Nhấp chuột phải vào project → **Gán nhóm** hoặc mở **Nhóm** để chỉnh nhiều project cùng lúc. Tích các nhóm cần tham gia rồi nhấn **Lưu nhóm**. Project đã có nhóm vẫn giữ nhóm cũ khi nâng cấp.
- Bật **Luôn hiện khi lọc nhóm** để project xuất hiện dù đang lọc nhóm nào, kể cả khi project chưa thuộc nhóm nào. Tìm kiếm và lọc trạng thái vẫn áp dụng.
- Khi khởi động lại cả nhóm, WorkSpace chỉ xử lý thành viên của nhóm đó. Muốn chạy thêm project dùng chung, hãy tích chọn các dòng cần chạy.

### Khởi động lại project

- Chọn tên nhóm trong bộ lọc rồi nhấn biểu tượng khởi động lại cạnh **Nhóm** để xử lý cả nhóm, kể cả các dòng bị ẩn bởi tìm kiếm hoặc lọc trạng thái. Có thể dùng menu chuột phải của nhóm.
- Nếu chỉ muốn xử lý một số project, tích các dòng rồi nhấn **Khởi động lại nhóm** trên thanh chọn. Project đang dừng sẽ được khởi động. WorkSpace xử lý tối đa hai project cùng lúc, không chờ dịch vụ sẵn sàng theo thứ tự phụ thuộc.
- Với một project, chọn **Khởi động lại** trong menu chuột phải hoặc **Restart** trong Project Inspector. Với phiên ngoài, kiểm tra tên, PID, cổng và lệnh chạy trước khi xác nhận. Dừng cưỡng bức có thể làm mất thao tác đang xử lý. WorkSpace khởi chạy bằng cấu hình đã lưu, không khôi phục debugger hoặc biến môi trường riêng của IDE. IDE hay trình theo dõi có thể tự mở lại dịch vụ.
- Nếu tiến trình thay đổi, dừng lỗi, đang build hoặc thiếu công cụ, WorkSpace bỏ qua project đó. Lỗi ở một project không hủy các project còn lại.


Trong **Cài đặt → Ngôn ngữ giao diện** (Settings → Interface language), chọn **Tiếng Việt** hoặc **English**. Xem [phạm vi bản dịch và cách kiểm thử](docs/I18N.md).

[Tải bản 1.0.7](https://github.com/trungtm1045-cloud/WorkSapce/releases/tag/v1.0.7) · [Lịch sử thay đổi](CHANGELOG.md) · [Bàn giao, SHA-256 và kiểm thử](docs/RELEASE-1.0.7.md) · [Yêu cầu](docs/SRS.md) · [Giao tiếp Tauri](docs/CONTRACT.md)

**Nếu cập nhật báo thiếu `release.json`**, mở **Settings → Kiểm tra cập nhật** để nhận lại thông tin gói đã sửa rồi chọn **Cập nhật ngay**. [Cách chẩn đoán và khôi phục](docs/UPDATES.md).

[Hướng dẫn Project Manager, Git, Hỗ trợ và API Client trong 1.0.1–1.0.7](docs/WORKSPACE-1.0.x.md)

[Chữ ký bản phát hành, đóng gói và kiểm tra EXE/APK](docs/UPDATES.md)

[Hướng dẫn sử dụng PhoneLink 1.0.0](docs/PHONELINK-GUIDE.md)

### Build project thủ công

Mở **Project Inspector → Build** hoặc nhấp chuột phải lên project và chọn **Build / Rebuild / Clean**. Chọn **Lệnh** để xem, sửa hoặc đặt lại lệnh riêng của project. Lệnh chạy tại thư mục project. Chỉ dùng với mã nguồn tin cậy. WorkSpace không tự gọi ba tác vụ này khi lưu file, Run hoặc Restart. Lệnh chạy của project vẫn có thể tự biên dịch theo cơ chế của công cụ, ví dụ `dotnet run`.

WorkSpace chạy một tác vụ build tại một thời điểm. Bấm kết quả trong cột trạng thái để xem log gần nhất của project trong phiên. **Hủy tác vụ** chỉ nhắm vào tiến trình build. Clean và Rebuild có thể xóa đầu ra cũ. Với IIS Express, dừng site trước nếu gặp lỗi khóa DLL. Nếu project cần build cả solution, chỉ định đường dẫn tới tệp .sln trong **Lệnh**.

[PhoneLink · Android Companion, Quick Share và kế hoạch phát triển](docs/PHONELINK.md)

Mở [Công cụ](docs/PHASES.md#đợt-6) để xử lý JSON, Base64, URL, thời gian, UUID và SHA-256, xem log nhiều project hoặc tra cứu tiến trình theo cổng TCP.

Chọn **API** trong Project Inspector hoặc **API Client và Swagger** trong menu chuột phải của project. Bấm **Tải** để đọc OpenAPI từ server hoặc **Mở file** để nhập JSON/YAML. Chọn endpoint, kiểm tra môi trường và bấm **Gửi**. Xem [hướng dẫn đợt 5](docs/PHASES.md#đợt-5).

Nhấn **×** để giữ phiên trong khay hệ thống. Nhấp biểu tượng WorkSpace hoặc mở lại EXE để quay lại cửa sổ cũ. Để thoát hẳn, nhấp chuột phải vào biểu tượng và chọn **Thoát WorkSpace**. Có thể tắt chế độ này trong **Settings → Chạy nền khi đóng cửa sổ**.

Khi ẩn, WorkSpace tạm dừng các lượt kiểm tra Git và lấy mẫu CPU/RAM mới. Các project, terminal và kết nối đang mở vẫn có thể sử dụng tài nguyên. Thông tin Git sẽ cập nhật sau khi mở lại.

WorkSpace sử dụng [giấy phép MIT](./LICENSE). Các thư viện bên thứ ba giữ giấy phép riêng.

Build bản chạy trực tiếp trên Windows bằng `./build-release.ps1`. Đóng phiên cũ trước khi thay thế. Script luôn cập nhật một file `WorkSpace.exe` tại thư mục gốc.

Mục Database hỗ trợ PostgreSQL, SQL Server, Redis, MySQL, MongoDB và Oracle. Có thể kiểm tra kết nối và lưu cấu hình bằng Windows DPAPI. Xem [hướng dẫn Database](docs/CONTRACT.md#database) và [cách cài driver đợt 7](docs/PHASES.md#đợt-7).

SQL Console dùng CodeMirror đóng gói sẵn trong ui/vendor. Khi sửa mã trình soạn, chạy `npm ci --prefix tools/sql-editor --ignore-scripts` rồi `node tools/sql-editor/build.mjs` trước khi build EXE.

[Tiến độ và hướng dẫn sử dụng](./docs/PROGRESS.md) · [Cách cập nhật và phát hành bản Windows](./docs/UPDATES.md)

WorkSpace (identifier com.modozu.workspace) là ứng dụng desktop Windows-first đóng vai trò bảng điều khiển chạy code: quét một thư mục gốc để nhận diện nhiều project (.NET, Go, Rust, React/Vite, Next.js, Node.js), chạy/dừng nhiều project cùng lúc mà không cần mở IDE, theo dõi CPU/RAM/port/uptime từng process, xem log realtime, kiểm tra Git cơ bản, mở terminal tích hợp và tự kiểm tra/cài toolchain còn thiếu (có hỏi quyền).

## Tài liệu MVP 0.1.0 lưu để đối chiếu

Các lệnh, đường dẫn bộ cài và giới hạn bên dưới thuộc bản đầu. Với bản 1.0.7, dùng [quy trình build và phát hành](docs/UPDATES.md).

Stack: Tauri 2 + Rust backend, frontend HTML/CSS/JS thuần trong ui/ (không bundler, dùng withGlobalTauri: true, terminal xterm.js đặt sẵn trong ui/vendor/)
Nền tảng mục tiêu: Windows 10/11 (sẵn sàng mở rộng macOS/Linux về sau)
Tính năng chính (MVP)
Scan project: chọn thư mục gốc, quét đệ quy tối đa 3 cấp, bỏ qua node_modules, bin, obj, target, .git, dist, .next, vendor, .vs. Nhận diện .csproj/.sln, go.mod, Cargo.toml, package.json (phân loại react/next/node).
Run / Stop / Restart từng project hoặc nhiều project cùng lúc; chạy qua cmd /C (Windows) hoặc sh -c (Unix) với cờ CREATE_NO_WINDOW để không bật cửa sổ console phụ.
Theo dõi tài nguyên: CPU %, RAM (MB), PID, uptime cho từng project; CPU/RAM tính gộp cả process con cháu.
Log realtime qua event project-log (stream: out | err, kèm timestamp) và project-exit (kèm exit code).
Git cơ bản: branch, dirty file count, ahead/behind, last commit, git pull --ff-only (chưa hỗ trợ commit/push ở MVP).
Terminal tích hợp: PTY thật qua portable-pty, PowerShell / CMD / Git Bash, mở đúng thư mục project, nhiều tab, đổi kích thước, ghi dữ liệu, đóng tab.
Doctor kiểm tra 17 công cụ. Chọn **Hướng dẫn cài** trên dòng còn thiếu để xem cách cài, lệnh kiểm tra và liên kết chính thức. Có thể mở hướng dẫn từ menu chuột phải ở cả các dòng đã cài. Nút **Cài đặt** dùng WinGet và yêu cầu xác nhận tên gói trước khi chạy. Nếu PATH thay đổi, thoát hẳn WorkSpace rồi mở lại.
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
