# WorkSpace • Đánh giá hiệu năng và kiến trúc nâng cấp

Ngày 28/12/2026 • Mốc Git `b7f7bc0` cùng các thay đổi đang có trong thư mục làm việc • Desktop 1.2.2

## 1. Quyết định đề xuất

**Giữ Tauri 2, Rust và WebView2. Viết lại lần lượt các phần quản lý tiến trình, truy cập dữ liệu và hiển thị danh sách.** Chuyển dần từ một chương trình dùng chung nhiều trạng thái sang các module có chủ sở hữu dữ liệu, giới hạn tài nguyên và vòng đời riêng. Vẫn phát hành một ứng dụng desktop.

Lý do chọn hướng này là phép đo cho thấy chỉ thay lượng DOM phải dựng, dù giữ nguyên thuật toán lọc và công nghệ giao diện, đã tạo khác biệt lớn. Tương tự, truy vấn lịch sử AI chậm dần theo lượng dữ liệu dù đã viết bằng Rust và có chỉ mục. Đổi ngôn ngữ toàn bộ sẽ không tự giải quyết hai vấn đề này.

Ba việc nên làm đầu tiên sau khi có bộ đo tự động

1. Bảng Projects chỉ dựng dòng đang nhìn thấy và cập nhật từng ô. Giữ nguyên hành vi chọn nhiều dòng, nhóm, bàn phím, menu chuột phải, sắp xếp và Inspector.
2. Tách hàng đợi theo phiên Database, bỏ khóa dùng chung khi truy vấn, truyền kết quả theo đợt giới hạn byte. Giữ đúng giao dịch và khả năng hủy.
3. Tách danh sách chat, nội dung từng trang và luồng trả lời của AI Studio. Chỉ tính tổng khi có thay đổi. Đưa phần theo dõi tiến trình và lưu dữ liệu xuống Rust trước khi tối ưu sâu chế độ khay.

## 2. Phạm vi và độ tin cậy

- Đã thống kê 263 tệp trong ui, src-tauri, mobile, tools bằng rg --files, bỏ target, gen và build. Trong đó 193 tệp thuộc các đuôi mã nguồn, giao diện và script đã đếm, gồm cả test và vendor. Đọc sâu đường thực thi quan trọng, đối chiếu manifest, script phát hành, danh mục component và test. Không phải kiểm toán từng dòng hay đánh giá bảo mật toàn diện.
- UI tự viết ngoài vendor và locales có 51 tệp trong nhóm đếm, khoảng 820 KB. ui/app.js dài 3.080 dòng, studio-desk.js 1.243, explorer.js 966. src-tauri/src/main.rs dài 2.653 dòng. Độ dài là tín hiệu về chi phí bảo trì, không tự chứng minh chậm.
- Đo bản HTML hiện tại bằng Chrome headless, dữ liệu giả, profile tạm. Đo SQL bằng SQLite trong RAM. Đo Git local trên chính repo này. Đọc bộ đếm tiến trình EXE đang mở. Không build, không gọi AI, không thử database thật, không fetch, không điều khiển điện thoại hay thay đổi phiên đang chạy.
- EXE đang chạy có thể khác source chưa đóng gói. Không dùng số RAM của EXE để kết luận riêng về thay đổi chưa build. Chưa đo cold start WebView2, GPU, tốc độ cập nhật thật, latency mạng, độ mượt 4G hay pin Android/iOS.

## 3. Những gì đã đo

### 3.1. Projects

Chrome headless 1440 × 900, tắt GPU theo harness tools/project-scan.test.cjs. Tạo thêm project giả từ mẫu thứ hai, mỗi project có ID và đường dẫn riêng. Sau khi trang ổn định, luân phiên chuỗi rỗng và chữ e, phát input và đọc offsetHeight của bảng để buộc tính layout. Đo bằng performance.now(), làm tròn từng lần đến ms. Khoảng cách 50 ms, 11 lần mỗi lượt. Không đo thời gian vẽ pixel cuối cùng lên màn hình.

| Project | Số phần tử DOM toàn trang chính | Trung vị xử lý và layout | Khoảng quan sát | Số mẫu |
|---:|---:|---:|---:|---:|
| 5 | 2.248 | 5,5 ms | 3–23 ms | 22 |
| 50 | 3.598 | 46 ms | 23–59 ms | 11 |
| 200 | 8.098 | 111 ms | 60–197 ms | 11 |
| 500 | 17.098 | 135 ms | 112–497 ms | 11 |

**Đối chứng riêng với 500 project**. Chạy theo thứ tự toàn bộ, 40 dòng, 40 dòng, toàn bộ. Mỗi biến thể có 22 mẫu. Bản sao tạm vẫn lọc và sắp xếp đủ 500 project, chỉ thay vòng dựng dòng trong paintTable bằng list.slice(0,40).

| Biến thể | DOM | Trung vị | Khoảng |
|---|---:|---:|---:|
| Dựng đủ | 17.098 | 138 ms | 106–561 ms |
| Dựng 40 dòng | 3.758 | 21,5 ms | 14–36 ms |

Giảm khoảng 84% thời gian của thao tác đo. Hai lượt toàn bộ có độ dao động lớn. Đây là bằng chứng để đầu tư vào virtual scrolling. Cắt cố định 40 dòng làm mất khả năng xem phần còn lại, không được đưa cách thử đó vào sản phẩm. Không suy từ kết quả này ra tốc độ toàn app.

Điểm sửa ở [ui/app.js](../ui/app.js) các hàm viewList, paintTable, paintMetrics, paintGitRows và handler project-search. Mỗi input dựng lại tr, đọc nhiều selector, thay tbody, cập nhật chỉ số, menu và đồng hồ. Khoảng 30 phần tử DOM thêm cho mỗi project trong bộ mẫu. Mỗi project còn tạo sẵn mảng log 1.500 vị trí, kể cả chưa chạy.

### 3.2. AI Studio

Dùng câu SELECT đầu của Studio::snapshot trong [studio_sessions.rs](../src-tauri/src/studio_sessions.rs), schema session, turn, usage, restored và các chỉ mục hiện có. Node 26.13.1, node:sqlite :memory:, mỗi phiên có 20 lượt completed và mỗi lượt có usage. Chuẩn bị câu truy vấn, chạy nóng một lần rồi lấy trung vị 9 lần gọi all(). Đối chứng thêm LIMIT 50 cuối câu SQL.

| Phiên / lượt | Trả toàn danh sách | Trả 50 phiên đầu |
|---|---:|---:|
| 50 / 1.000 | 1,11 ms | 1,08 ms |
| 500 / 10.000 | 12,48 ms | 1,21 ms |
| 2.000 / 40.000 | 53,48 ms | 1,30 ms |

Đây là phép thử tăng quy mô. Không gồm giải mã tiêu đề, đọc lịch sử chat, JSON, IPC, render hay thời gian model. Giới hạn 50 chỉ là đối chứng. Khi triển khai cần con trỏ lấy trang sau, tìm kiếm trên toàn bộ, ghim đúng phiên đang mở, xử lý xóa và tiếp tục lượt đang chạy ngoài trang.

### 3.3. Bộ nhớ và CPU của app đang mở

Mẫu thụ động khoảng 12,26 giây, 12 CPU logic, bản src-tauri/target/release/workspace.exe 1.2.2 khoảng 26,06 MiB. Đếm tiến trình con WebView2 và Tools theo quan hệ cha con. Không tính server dự án, CLI AI hoặc cơ sở dữ liệu bên ngoài.

| Nhóm | Tiến trình | Private Bytes quy đổi MiB |
|---|---:|---:|
| WorkSpace | 1 | 9,6 |
| WebView2 | 6 | 245,8 |
| Tools | 1 | 29,0 |
| Tổng | 8 | 284,4 |

WebView2 chiếm khoảng 86,4% private bytes trong mẫu. Tổng chênh lệch CPU time là 0,266 giây, tương đương khoảng 0,18% công suất CPU toàn máy trong khoảng quan sát. Private bytes là bộ nhớ cam kết riêng, không phải RAM vật lý đang cư trú. Chưa biết chính xác những tab nào đã mở. Một mẫu không chứng minh rò rỉ hay mức nhàn rỗi chuẩn. Không nên dùng thủ thuật ép giảm working set để đạt chỉ tiêu.

### 3.4. Git và khởi tạo

- Chạy 6 lần mỗi lệnh Git cục bộ với đầu ra bỏ qua, gồm thời gian khởi tạo process từ Node. status --porcelain=v2 --branch có --no-optional-locks mất 51–55 ms, rev-parse --show-toplevel 47–87 ms, rev-parse --verify upstream 44–84 ms. Đây là chi phí của từng lệnh trên repo này, không phải thời gian fetch hay số đo trực tiếp của Rust.
- git_summary gọi 2–3 lệnh. checkBranches đã gộp Git root, ưu tiên project hiện tại, có cache và lùi thời gian khi lỗi. Nhưng đang chờ tuần tự 650 ms giữa các root cần kiểm tra. Với 50 root cùng đến hạn, riêng khoảng nghỉ là 31,85 giây nếu quét đủ. Fetch còn chờ thêm 350 ms mỗi root đến hạn và có thể gọi lại summary. Không bỏ mọi giới hạn để chạy 50 lệnh đồng thời.
- [index.html](../ui/index.html) khoảng 78 KB, tham chiếu tĩnh 25 script khoảng 353 KB và 10 CSS khoảng 104 KB, chưa gồm từ điển được chọn. Thấy 26 script trong lượt đầu. Với 5 project, hai lượt sự kiện load kết thúc sau 171 và 213 ms. Chuyển lần đầu Database 81–98 ms, Studio 52–67 ms, API 51–64 ms. Quay lại lần lượt 6–18, 14–45, 15–27 ms. Chỉ hai lượt HTML, có sai số do thăm dò 4 ms, không phải thời gian mở EXE hay chờ dữ liệu thật.
- [tools/performance.test.cjs](../tools/performance.test.cjs) chạy đạt cho lazy load, nhịp lấy mẫu, cài đặt, grid 10.000 dòng, đổi tab, lưu và xung đột ghi chú. Đây là test chức năng. Cần bổ sung ngưỡng thời gian và bộ nhớ trong CI.

## 4. Đánh giá từng nghiệp vụ

P0 là rủi ro ảnh hưởng tác vụ độc lập, dữ liệu hoặc độ phản hồi đã có bằng chứng mạnh. P1 nên làm sau nền đo và các P0. P2 chỉ triển khai sâu nếu kết quả thực tế biện minh được chi phí.

| Khu vực | Bằng chứng trong source và điều nên giữ | Cải tiến đề xuất và ca nghiệm thu |
|---|---|---|
| **P0 Projects / Inspector** | paintTable thay toàn bộ body. Đã có cập nhật riêng CPU và Git. | Dùng danh sách ID đã lọc, cache chuỗi tìm kiếm theo revision, ảo hóa theo viewport, overscan tối đa một màn, cập nhật ô theo ID. Tách dữ liệu chọn khỏi DOM. Thử 500 và 2.000 project, chọn all, chọn ẩn, sắp xếp khi đổi trạng thái, cuộn và mở menu bằng phím. |
| **P0 Run, IIS, Build, Install** | [project_build.rs](../src-tauri/src/project_build.rs) có một ACTIVE toàn cục, kênh log giới hạn 256, hủy theo Job Object trong source mới. WorkSpace chạy và build project là hai vòng đời khác nhau. | Ghi sự kiện queued, spawn, firstOutput, lastOutput, exit, cancel, treeEmpty. Cho xem riêng thời gian xếp hàng, chạy, chờ hủy. Khóa ghi theo đầu ra dùng chung, không chỉ theo project. Đo restore NuGet, compile, copy, post-build, chờ HTTP riêng khi có dữ liệu. Không tự rebuild hoặc kill khi chỉ thấy im lặng. Thử lỗi khóa DLL, tiến trình con, IIS ngoài, hủy rồi chạy lại. |
| **P0 Terminal và process monitor** | [main.rs](../src-tauri/src/main.rs) project_metrics giữ khóa AppState khi lấy TCP và đọc sysinfo. term_write ghi và flush PTY dưới cùng khóa. Đã có đường lấy mẫu theo PID và quét rộng định kỳ. | Tách chủ sở hữu PTY từng phiên và sampler. Registry chỉ giữ handle. Không giữ khóa khi làm I/O. Đăng ký đường dẫn khi thay đổi, không gửi cả map mỗi poll. Chỉ gửi delta theo thế hệ PID và thời điểm tạo. Thử PTY chậm trong lúc Stop, đổi cổng và gõ terminal. |
| **P0 Database** | [database.rs](../src-tauri/src/database.rs) execute lấy pool.0.lock rồi mở kết nối, browse, điều khiển giao dịch và export. Lệnh cancel đi đường riêng. Giới hạn số kết nối không bảo đảm các phiên chạy độc lập. | Một hàng đợi tuần tự cho từng kết nối vật lý, số worker có trần. Chỉ khóa registry để lấy handle. File picker ở ngoài khóa. Giữ cùng kết nối trong transaction. Đảm bảo rollback khi đóng, hiển thị trạng thái không chắc chắn khi mất kết nối lúc commit. Query chậm phiên A không ngăn SELECT 1 hoặc xem schema ở B. |
| **P0 Bộ nhớ dữ liệu** | [explorer.rs](../src-tauri/src/database/drivers/explorer.rs) pg_results gọi simple_query nhận tập kết quả trước khi cắt theo budget 4.000.000. Grid đã ảo hóa, có giải phóng tab không hoạt động. [drivers.rs](../src-tauri/src/database/drivers.rs) đã stream CSV bảng PostgreSQL bằng COPY. | Giới hạn ngay tại driver, trang theo khóa ổn định cho duyệt bảng, chunk có ACK cho SQL tùy ý. Không tự bọc hay chạy lại SQL có side effect. Nếu quá giới hạn, dừng hoặc drain theo giao thức, thông báo phần bị cắt. Kiểm tra từng driver và transaction trước khi cho Cancel. Thử trường lớn, nhiều result set, trả chậm, hủy export và hết ổ đĩa. |
| **P0 AI Studio** | Snapshot liệt kê tất cả phiên bằng nhiều truy vấn con và lấy toàn bộ lượt của phiên hiện tại. studio-chat.js đã có delta 48–240 ms, studio-desk.js vẫn replaceChildren khi render đầy đủ. | Phân trang 50 phiên, tải 30–50 tin mới nhất, giữ anchor khi tải thêm. Tăng giảm tổng token, chi phí theo transaction, giữ null cho dữ liệu thiếu. Kênh delta có sequence và resume, ghép text mỗi frame. Chỉ đồng bộ lại khi hụt sequence. Không tạo lại video Mozzy và WebView bot trên mỗi thay đổi. Kiểm tra chuyển tài khoản, phiên dài, hủy, quay lại sau sleep. |
| **P0 Dữ liệu và cập nhật** | [storage.js](../ui/core/storage.js) đồng bộ 4 khóa với SQLite, khi khác nhau giá trị local có thể ghi lại bản DB. [local_data.rs](../src-tauri/src/local_data.rs) lưu nguyên blob theo khóa. updates.rs kiểm tra ứng dụng bận theo một số nhóm tài nguyên. | SQLite là nguồn chuẩn theo bản ghi và revision. Đưa kiểm tra trước cập nhật về một nơi bao gồm build, transaction, truyền file, ghi chú đang lưu và AI đang chạy. Khóa nhận việc mới lúc đổi EXE. Không tự phát lại lệnh ghi sau crash. Kiểm thử mất điện, sai version, hai cửa sổ ghi đồng thời, khôi phục bản cũ. |
| **P1 Git Manager** | git_roots đã cache và có retry. run_git dùng output, git_sync chờ process, giới hạn tốc độ thấp chưa phải deadline toàn tác vụ. | Cache theo worktree, branch và upstream. Dùng lại root đã biết, gộp đọc ref khi đúng ngữ nghĩa. Tách local khỏi remote, worker local ban đầu 2, remote 1. Chống gọi trùng, đặt deadline, giới hạn đầu ra, ưu tiên repo đang xem. Kiểm tra đổi branch trong lúc fetch, worktree cùng repo, offline, remote chậm và file chưa track. |
| **P1 Khởi động, khay, toolchain** | [app.js](../ui/app.js) init khôi phục dữ liệu, kiểm tra Go tuần tự, sửa .NET trước khi hoàn tất danh sách. doctor chạy nhiều CLI qua output, lịch Git đầu sau checkTools. scheduler.js đã chia nhịp và cache module. | Hiện snapshot đã lưu trước, xác minh lệnh khi cần, hoãn kiểm tra không thiết yếu sau tương tác. Cache toolchain theo PATH và thay đổi tệp, timeout mỗi CLI. Không để Git phụ thuộc doctor. Giữ listener Quick Share nhỏ, tải giao diện PhoneLink khi mở. Khi ra khay chỉ giữ việc người dùng đã yêu cầu. |
| **P1 Ghi chú** | note_window mở index.html cho mỗi cửa sổ ghim dù app.js return sớm. Notes có debounce, bản sao xung đột và từ điển tải theo nhu cầu. | Trang note.html tối thiểu dùng chung editor, theme, i18n. Lưu từng note, chờ xác nhận ghi lúc đóng, revision phát giữa cửa sổ. Kiểm tra 1/5/10 cửa sổ, paste rich text, IME, xung đột, offline, DPI. |
| **P1 PhoneLink / Remote Desktop / Quick Share** | [desktop.js](../ui/features/phonelink/desktop.js) vẽ canvas, JPEG, Data URL, so chuỗi rồi gửi qua IPC. Base64 dài hơn nhị phân khoảng 1/3. phone_desktop.rs giữ frame mới nhất, kiểm tra quyền, chờ 10 ms lúc rỗng. phone_transfer.rs còn I/O cần đo thời gian khóa. | Thử IPC byte trước, bỏ so chuỗi dài, đồng bộ frame theo tín hiệu và bỏ frame hình đã cũ. Tách control khỏi file và video. Thứ tự input, nhả phím, kiểm tra thu hồi quyền và bảo toàn file là bắt buộc. Sau đó mới thử capture và encoder phần cứng native, giữ fallback JPEG. Đo 360p15 tới 1080p60, Auto, LAN, Tailscale direct/relay, khóa màn và thu hồi giữa chừng. |
| **P1 PowerToy** | build.rs đã biên dịch C# trước. powertoy.rs giải nén OCR khi bật cấu hình tương ứng, helper ghi ra temp. Có timer 16/33 ms trong một số công cụ. Đây không phải bằng chứng mọi timer luôn chạy. | Theo dõi thời gian hook, số timer, GDI handle và bộ nhớ sau 100 lần mở/đóng. Chuyển giải nén sang lúc dùng OCR đầu tiên nếu đo được lợi ích, tách OCR/Recorder khỏi hook khi cần. Dọn buffer, bỏ redraw khi bị che, cache theo hash trong vùng riêng có kiểm tra toàn vẹn. |
| **P1 API / OpenAPI** | api.rs tạo Client từng lần, có timeout và giới hạn 5 MiB. api.js parse và format JSON phía UI. request-book.js giữ tối đa 100 history, ghi lại cả bộ. | Tái sử dụng client theo chính sách TLS/proxy và phạm vi tài khoản, không chia sẻ xác thực. Hủy thực, hiển thị raw trước, format ngoài main thread, cây JSON ảo hóa. Giữ lọc dữ liệu nhạy cảm khi lưu. Thử JSON 5 MiB, số lớn, cURL, chuyển môi trường, request chậm. |
| **P1 Tools / Compare / Cleaner** | support.js diff dùng ma trận LCS có trần 6 triệu ô, 10.000 dòng tổng và 2 triệu ký tự. draw dựng từng dòng. project_changes quét tới 10.000 mục. | Cắt prefix/suffix, thử Myers hoặc patience có giới hạn và fallback theo khối. Chạy diff, JSON lớn, sinh class và tính dung lượng ở worker có thể hủy. Ảo hóa hai cột đồng bộ khi wrap, giữ Undo. Cleaner xem trước, xác minh lại danh tính và phạm vi thư mục ngay lúc thao tác. |
| **P1 Ngôn ngữ, theme và truy cập** | Bốn locale, ba bố cục, nhiều token giao diện và component đã có. Một số chuỗi trong Studio và popup vẫn viết trực tiếp. | Dùng khóa dịch có kiểu, CI chặn thiếu khóa và placeholder. Tách style theo module. Component thống nhất focus, keyboard, tooltip, motion, screen reader. Test tiếng Nhật, Trung, Anh, Việt ở 100–200% DPI. |
| **P2 Android / iOS** | Main.java đã tách io, mediaFiles, controls, frames. Transfers có executor riêng. iOS PhoneLink.swift dùng polling và backoff. Hai nền tảng khác API và phạm vi. | Tách vòng đời kết nối khỏi Activity, áp trần queue, chunk và bộ nhớ ảnh, hủy tác vụ lỗi thời. Dùng chung hợp đồng và fixture giao thức, giữ phần quyền và UI native. Test máy thật, mạng yếu, chuyển nền, pin yếu, xoay màn, đổi IP. Chưa đề nghị viết lại mobile cùng desktop. |

## 5. Kiến trúc đích

### 5.1. Một app, các module độc lập

```text
apps/
  desktop/                  Tauri, cửa sổ, quyền, khay, đăng ký lệnh
  web/                      Vite, TypeScript, shell, theme, router
    core/                   IPC, lifecycle, locale, diagnostics
    components/             controls, data-grid, virtual-list, editor adapters
    features/               projects, git, database, studio, notes, tools, api, phone
    entries/                main, note, screen, quick-share
crates/
  contracts/                DTO, phiên bản, mã lỗi, sự kiện, sinh type
  runtime/                  job, hủy, deadline, budget, luồng sự kiện
  platform-windows/         Win32, process tree, PTY, registry, capture
  projects/  git/           nghiệp vụ riêng, phụ thuộc qua interface
  database/  studio/        quản lý phiên, driver và provider
  storage/                  SQLite, DPAPI, migration, backup
  phonelink/  api/          giao thức và dịch vụ mạng
helpers/                    PowerToy, OCR hoặc media khi cần cô lập
mobile/                     Android, iOS, bộ test giao thức dùng chung
tests/                      contract, integration, e2e, perf, release
docs/                       bản đồ module, nhật ký quyết định, runbook
```

Đây là **sơ đồ đích**, không chuyển hết tệp hoặc tạo hết crate ngay. Ban đầu dùng Cargo workspace với shell, contracts, runtime và một nghiệp vụ thí điểm. Tách thêm khi cần biên dịch, kiểm thử hoặc thay thế độc lập. Tránh crate chung gom mọi tiện ích. Mỗi feature có README ngắn về điểm vào, dữ liệu sở hữu, quyền, các lệnh, trạng thái lỗi, cách chạy test. Tiếp tục dùng AGENTS.md và [UI-COMPONENTS.md](UI-COMPONENTS.md) làm cửa vào, cập nhật đăng ký khi triển khai.

| Thành phần | Quyết định | Điều kiện để tiếp tục |
|---|---|---|
| Desktop | Giữ Tauri 2 và WebView2, mặc định một WebView chính. Chỉ tạo cửa sổ riêng cho chức năng cần thiết. | Đo cả cây tiến trình, không chỉ workspace.exe. Nếu sau tối ưu vẫn vượt ngân sách bộ nhớ, so sánh một lát cắt native Windows ngang tính năng. |
| Rust | Cargo workspace, logic độc lập Tauri. Tokio cho I/O async phù hợp, worker chặn có giới hạn cho driver đồng bộ, pool CPU riêng có trần. | Không dùng async chỉ để bọc thao tác blocking. Mỗi job có owner, deadline, trạng thái kết thúc. So thời gian build thực, vì chia crate không mặc định giảm thời gian link. |
| UI | TypeScript strict, Vite nhiều entry, SolidJS thí điểm ở Projects. Giữ CSS variables, CSS Modules và design token hiện có. | So cùng fixture với bản JS đã ảo hóa. Chọn Solid nếu đạt hiệu năng tương đương và giảm độ phức tạp cập nhật, kiểm thử, dọn tài nguyên. Nếu không đạt, dùng TypeScript và DOM hiện tại. Không bắt viết CSS bằng JS. |
| Xem trước | Giữ mở được bằng file://, dùng cùng component và adapter giả lập. Dev có thể dùng Vite HMR. | Phát sinh bản preview tĩnh dùng script thường hoặc bundle tự chứa, đường dẫn tương đối, không phụ thuộc fetch module từ file://. Chưa thay ui/index.html trước khi kiểm tra cả hai đường. |
| IPC | Sinh TypeScript từ DTO Rust và kiểm tra hợp lệ ở biên. Command cho tác vụ hữu hạn, sự kiện theo cửa sổ cho thay đổi, stream có giới hạn cho dữ liệu lớn. | Không mở API thực thi tùy ý. Giữ restrict_commands, giới hạn label, capability, CSP và kiểm tra đường dẫn. CI đối chiếu handler, quyền và DTO. |
| Dữ liệu | SQLite có phiên bản cho cấu hình và trạng thái bền, DB riêng cho Studio, cache có thể tái tạo tách biệt. Giữ DPAPI cho dữ liệu nhạy cảm. | Thử WAL cho kho nhiều đọc, giới hạn thời gian chờ, một writer cho mỗi kho. Kiểm tra checkpoint, backup và restore thật. Không copy thô file DB đang ghi. |
| Cô lập | Process riêng có chọn lọc cho native driver có nguy cơ treo, OCR/encoder hoặc tác vụ ngốn tài nguyên. Không biến mỗi module thành một service thường trú. | Chỉ tách khi đo được lợi ích hoặc cần cách ly lỗi. Mặc định khởi động khi dùng, tự nghỉ khi rảnh. Giữ một bộ cài và một luồng cập nhật. |

### 5.2. Hợp đồng chạy tác vụ

- Mỗi job có jobId, requestId, loại, chủ sở hữu, resourceKey, generation, priority, thời điểm và deadline. UI còn giữ draft và lựa chọn, Rust sở hữu trạng thái thực. Đổi tab chỉ ngừng nhận dữ liệu hiển thị. Chuyển tab không tự hủy build, truyền file hoặc transaction.
- Luồng thông thường là queued → starting → running → succeeded hoặc failed. Hủy đi qua cancelling → cancelled sau khi xác nhận. Khi không biết kết quả dùng uncertain và đối soát, không tự suy ra đã hủy, không chạy lại lệnh ghi. Lưu lịch sử theo ID; phiên mới không nhận kết quả muộn của phiên cũ.
- Ba hàng ưu tiên cho điều khiển tương tác, công việc người dùng và bảo trì. Luôn chừa khả năng hủy và thu hồi quyền. Chống bỏ đói tác vụ nền. Tránh hai queue cùng điều phối một job.
- Khởi điểm thử nghiệm cho máy 12 CPU logic là 1 build nặng, 2 Git local, 1 fetch và 1 scan đĩa. Cấu hình riêng số project được khởi động cùng lúc. Sau đó thử ma trận 1/2/4 worker và chọn điểm cân bằng theo P95 tương tác, bộ nhớ và throughput. Không đặt giới hạn chung cho mọi máy.
- Sự kiện có version, sequence và generation. Kết nối lại nhận snapshot nhỏ rồi phần thay đổi. Metrics có thể chỉ giữ mẫu mới nhất. Log có ring buffer và báo số dòng bỏ qua. PTY, chuỗi UTF-8, file và dữ liệu giao dịch cần giữ thứ tự, có giới hạn bộ đệm và phản hồi khi bên nhận chậm. Không bỏ tùy tiện byte của terminal hay phím key-up.
- Khi mất UI, backend có thể tiếp tục công việc đã được cho phép. Với Remote Desktop, khóa máy, hết quyền hoặc mất tín hiệu theo chính sách hiện có thì dừng chia sẻ và nhả điều khiển. Không tự bật lại chỉ vì WebView được phục hồi.

### 5.3. Vòng đời giao diện và trải nghiệm

1. Mỗi màn có mount → activate → deactivate → dispose. Khởi tạo phải gọi lại an toàn, thử lại sau lỗi phải dọn phần đã tạo. Listener, timer, observer, video, object URL và kênh IPC thuộc một scope có hàm hủy. Sidebar hoặc đổi ngôn ngữ không dựng lại editor.
2. Giữ module JS đã nạp, giải phóng tài nguyên nặng theo thời gian và ngân sách byte. Tab SQL chưa lưu, terminal đang chạy, phiên bot và draft phải có chính sách riêng. Khi phục hồi, trả lại vị trí cuộn, selection, truy vấn, focus và panel. Không tự gửi lại câu SQL, API hoặc prompt.
3. Hiển thị danh sách lưu gần nhất ngay, có mốc cập nhật và trạng thái đang kiểm tra. Nút thay đổi dữ liệu phải xác minh trạng thái mới. Nút chuyển trang phản hồi ngay cả khi DLL, CLI hoặc mạng chưa sẵn sàng.
4. Thêm bảng tác vụ chung có trạng thái, tiến độ khi biết tổng, thời gian chạy, bước cuối có hoạt động, lý do chờ, hủy, retry an toàn và mở log. Ví dụ phân biệt “IIS đã mở cổng”, “Đang chờ HTTP” và “Sẵn sàng”. Không hiện phần trăm giả.
5. Tìm nhanh theo project, lệnh, tab, tệp và chức năng bằng command palette chung. Cho phép quay lại tác vụ đang chạy từ thanh trạng thái. Màn Hiệu năng hiển thị riêng app, WebView, helper, project con và cache, kèm thời điểm đo. Hiện nay performance.js chỉ cộng một phần cache model và tệp settings.
6. Khi thu khay, dừng render và polling trang không cần thiết. Giữ hotkey, terminal, build và các phiên đã được phép. Khi mở lại, chỉ đồng bộ thay đổi một lần, chống trùng sự kiện focus/visibility. Thử giải phóng WebView không còn phiên cần giữ sau thời gian dài, chỉ bật nếu phục hồi đủ trạng thái.

### 5.4. Cách chuyển dữ liệu và phát hành

- Kiểm kê từng khóa và phiên bản dữ liệu. Chụp bản sao có thể phục hồi trước migration. Nhập vào kho tạm, so số lượng, ID, liên kết nhóm, timestamp, định dạng ghi chú và quyền giải mã. Dùng marker phiên bản để chạy lại không nhân đôi dữ liệu.
- Khi SQLite và localStorage khác nhau mà không có revision rõ, giữ cả hai và báo xung đột. Sau chuyển đổi chỉ có một nguồn ghi chính. Không giữ hai bộ ghi đồng thời vô thời hạn. Làm thử với profile giả, không chạm dữ liệu thật để đo.
- Đường lui mỗi đợt gồm cờ tính năng, adapter tương thích, bản build trước và dữ liệu tương thích ngược. Nếu phiên bản cũ không đọc được dữ liệu mới, phải xuất phần thay đổi mới trước khi phục hồi. Không ghi đè dữ liệu sau migration bằng backup cũ.
- Giữ xác minh bản cập nhật, checksum và rollback. Bổ sung kiểm tra trạng thái tất cả job trước swap, chặn job mới trong giai đoạn thay file. Hồ sơ log chẩn đoán chỉ lưu mã loại, ID ngẫu nhiên, thời gian, byte, kết quả và mã lỗi đã lọc. Không lưu lệnh đầy đủ, prompt, token, SQL, file, cookie, clipboard hoặc chuỗi kết nối.
- Release hiện có LTO toàn phần, codegen-units 1, panic abort và có profile preview riêng. Đo build lạnh, sửa một file UI, sửa một hàm Rust, sửa helper C#, kích thước file, RAM khi link và runtime. So thin LTO với cấu hình hiện tại trên cùng máy. Tách vòng lặp dev khỏi đóng gói production. Thử cache helper theo nội dung tệp, compiler và tham số. Không đổi profile release chỉ dựa trên thời gian chờ.
- Xem lại các điểm unwrap trong luồng IPC và worker, nhất là PhoneLink. Với cấu hình abort, không thể dựa vào catch panic để bảo vệ toàn app. Ưu tiên lỗi có thể phục hồi và kịch bản worker dừng đột ngột. Không suy luận mọi unwrap là lỗi.

## 6. Lộ trình triển khai và nghiệm thu

Mỗi đợt bàn giao độc lập bằng cờ tính năng. Nếu thay đổi không đạt đo đối chứng hoặc làm mất chức năng thì giữ đường cũ và ghi lại lý do. Không cần chờ hoàn thành toàn bộ kiến trúc mới có bản dùng được.

| Đợt | Phạm vi | Điều kiện kết thúc |
|---|---|---|
| 0 | Baseline và CI, kịch bản 5/50/200/500/2.000 project, 1/10/50 repo, dữ liệu DB và chat tổng hợp, đo cây process | Chạy được cùng kịch bản trên HTML lẫn EXE, ghi phiên bản, phần cứng, nguồn điện, DPI và dữ liệu đo. Có báo cáo trước/sau và test hành vi. |
| 1 | Projects, virtual list, tách trạng thái chọn và chỉnh từng dòng, log cấp phát khi dùng | 500 project không giật khi gõ hoặc đổi trạng thái. Đúng chọn ẩn, nhiều nhóm, Inspector, Git, bàn phím, đa ngôn ngữ và theme. |
| 2 | Cargo workspace tối thiểu, typed IPC, runtime, tách PTY, Build, Run, Git, doctor và sampler | Hủy được dù stdout lớn. Không lẫn PID, không tắt nhầm phiên ngoài. Repo mất mạng không chặn local khác. Tác vụ hiển thị đúng trong khay và sau khôi phục. |
| 3 | Database theo phiên, kết quả theo đợt, transaction, export và hủy có kiểm chứng | Chạy ma trận theo driver trên dữ liệu thử. Không commit nhầm, không tăng RAM theo toàn bộ kích thước export, không khóa phiên độc lập. |
| 4 | Studio, phân trang, streaming, danh sách ảo, vòng đời bot và Mozzy | 2.000 phiên / 40.000 lượt, tiếp tục đúng phiên sau đổi profile, không nhân listener, không lặp prompt, tổng token và tiền đúng. |
| 5 | Storage, Notes, khởi động, module UI theo route, khay và giới hạn cache | Kiểm thử mất điện, khôi phục phiên, note ghim, dữ liệu xung đột. So bộ nhớ trước và sau 30 lần đổi tab. |
| 6 | API, Compare, Tools, PowerToy, helper và popup | Dữ liệu lớn có tiến độ, hủy, không khóa UI. Kiểm tra hook, OCR, recorder và handle sau 100 vòng. |
| 7 | PhoneLink, Quick Share, Remote Desktop, Android/iOS theo khả năng từng máy | Tối ưu đường truyền byte trước encoder. Đo thực tế theo preset, mạng yếu, pin, drop, bảo toàn file và thu hồi quyền. Không công bố 60 FPS nếu máy chưa đạt. |
| 8 | Chuẩn hóa nốt module, loại adapter cũ, QA và phát hành | Không còn đường ghi cũ, CI đủ lớp, cài mới và nâng cấp có thể quay lui. Kiểm tra bản portable một EXE và Windows sạch. |

### Ngân sách đề xuất để bắt đầu

Các con số dưới đây là mục tiêu kỹ thuật, chưa phải kết quả. Hiệu chỉnh sau đợt 0 trên máy yếu 4 CPU logic/8 GB và máy phát triển. Dùng P50/P95, giá trị xấu nhất, lỗi và số mẫu. Dùng ít nhất 30 lần mở cho từng trạng thái nóng/lạnh, ít nhất 100 tương tác cho mỗi kịch bản, so xen kẽ A/B cùng mức tải. Ghi cả độ trễ khi thao tác thường và khi build/stream đồng thời.

| Chỉ số | Mục tiêu ban đầu |
|---|---|
| EXE đến Projects nhận được thao tác, máy phát triển | P95 mở ấm ≤ 1,5 giây, lạnh ≤ 3 giây. Tách thời gian đến dữ liệu mới nhất. |
| Lọc 500 project | P95 JS và layout ≤ 32 ms, P95 phím đến khung hình ≤ 75 ms. Cuộn 60 Hz nhắm 16,7 ms/frame, đo số frame lỡ. |
| Đổi tab đã mở | P95 phản hồi đầu ≤ 100 ms. Không đợi mạng mới hiện nội dung cũ hợp lệ. |
| Build | UI phản hồi hủy ≤ 100 ms. Cây xử lý mẫu thông thường dừng P95 ≤ 2 giây. Sau 5 giây kiểm tra, báo rõ khi chưa xác nhận. |
| DB | Khi A chạy chậm, B độc lập tăng P95 không quá 100 ms so với B chạy riêng trên fixture local. Export tăng từ 100 MiB lên 1 GiB không làm RAM tăng tuyến tính. |
| AI Studio | Trang tóm tắt 50 phiên trên SQLite thử P95 ≤ 10 ms. Từ delta tới UI P95 ≤ 80 ms khi tab mở. Tách thời gian provider sinh token. |
| CPU và bộ nhớ | CPU tổng cây ứng dụng dưới 0,5% khi rảnh, dưới 0,2% ở khay khi không có job, lấy mẫu 5 phút. Sau làm nóng, lặp 30 vòng và chờ 2 phút, private bytes không tăng quá 10% và không tăng đều qua các vòng. |
| Remote Desktop | Đo P95 capture → encode → gửi → decode → hiển thị, input → phản hồi, tỷ lệ drop, Mbps và pin. Khi không đủ băng thông ưu tiên thao tác, độ mới của frame và tự hạ chất lượng, không tích hàng đợi. |

### Quyết định có viết lại toàn bộ hay không

Chỉ đầu tư prototype thay shell nếu bản đã tối ưu vẫn hụt mục tiêu do phần nền WebView2, đã loại trừ dữ liệu và timer giữ thừa. So một bản native Windows và bản hiện có với cùng Projects, Terminal, Note ghim, DPI, IME và khả năng truy cập. Đo cả khi mở bot web vì khi đó vẫn cần trình duyệt. Chỉ mở rộng bản thay thế khi lợi ích rõ ràng trên máy yếu và giữ được chức năng, nâng cấp, bảo trì. Nếu chỉ một tính năng vượt ngân sách, ưu tiên thay riêng tính năng đó.

**Điểm khởi đầu nên giao ngay** là biến hai phép đo đối chứng Projects và Studio thành test lặp lại, sau đó viết lại bảng Projects trên cùng backend. Đây là cách kiểm chứng kiến trúc mới bằng một chức năng được dùng hằng ngày trước khi nhân rộng.
