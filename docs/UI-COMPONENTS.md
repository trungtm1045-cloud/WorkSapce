# WorkSpace 1.2.1 · Bản đồ UI và cách dùng chung

## Tra cứu theo nhiệm vụ

Mảng `Appearance.accents` trong `ui/appearance.js` cung cấp các lựa chọn màu dùng chung cho giao diện và Desktop. Mỗi dòng gồm mã, nhãn, màu trên nền tối và màu trên nền sáng. Mục đầu tiên theo theme. Giữ thứ tự tương thích với chỉ số màu Desktop đã lưu.

| Phạm vi | Nguồn chính | Điểm tích hợp |
|---|---|---|
| Khởi tạo, trang, project, terminal | ui/app.js, ui/index.html | init, showPage, paintTable, openTerminal |
| Nạp mã và nhịp lấy mẫu | ui/core/scheduler.js | loadFeature, WorkScheduler.delay |
| IPC | ui/core/ipc.js | createIPC nhận hàm demo, bridge và trạng thái sẵn sàng |
| Lưu trữ | ui/core/storage.js, src-tauri/src/local_data.rs | createStorage, persistLocal, restoreLocal |
| Sự kiện | ui/core/events.js | WorkEvents.on trả về hàm hủy, WorkEvents.emit |
| Bản dịch | ui/core/locale.js, ui/core/i18n.js, ui/locales | wsT, wsError, workspace-language |
| Project, hiệu năng | ui/features/projects | project-tools.js, performance.js |
| Git | ui/features/git/git-tools.js, ui/app.js | checkBranches, paintGitRows |
| Database | ui/features/database, ui/components/data-grid.js | createExplorer, createDbTools, DbResults.attach |
| AI Studio | ui/features/studio | setupStudioChat, setupStudioDesk, setupStudioWeb |
| Notes | ui/features/notes | queueSave, save, select, UI.datePicker |
| PhoneLink | ui/features/phonelink, ui/screen.html | sự kiện khay và chia sẻ vẫn chạy từ lúc khởi tạo |
| PowerToy | ui/features/powertoy, src-tauri/src/power*.cs | config qua powertoy.rs, build.rs biên dịch entry |
| Desktop | ui/features/desktop, src-tauri/src/desktop_lab.rs, desktop_lab.cs, desktop_dock.cs, desktop_panels.cs, desktop_glass.cs, desktop_taskbar.cs | setupDesktop, navigate, desktop_lab (bar, settings, status, stop). [Thanh nổi ba khối](DESKTOP-PREVIEW.md), phím Win + số riêng khi mở thanh |
| Màn hình khác | ui/api.js, ui/utilities.js, ui/support.js | tải bởi ensureFeature trong app.js |

## Registry component

Đây là nguồn đối chiếu khi AI thêm màn hình. Nếu thấy thiếu một biến thể, thêm option vào hàm chung và test trường hợp cũ trước khi tạo thêm component.

| Tên | API | Quy ước |
|---|---|---|
| Button, IconButton | UI.button(label, onClick, {primary,icon}) | icon lấy từ icon(name) nội bộ, luôn có nhãn truy cập |
| Windows Start | `icon("windowsStart")` | Nút mở danh sách ứng dụng của Desktop |
| Khung trang | ui/components/workspace.css | Dùng .page > .page-head với h1 chỉ chứa tên bên trái và .actions bên phải. API và Studio dùng chung --ws-bar-height, --ws-title, --ws-gutter. Dùng --ws-gap cho khoảng cách và --ws-field cho chiều cao điều khiển. |
| Thu gọn thanh bên | UI.sidebar(button,panel,beforeOpen?) | Đặt nút cuối hàng đầu trong panel, cha của panel có position relative. Khi thu gọn, nút chuyển thành vùng mở 6px dọc mép trái. Dùng components/sidebar.css trong cả Shadow DOM. Hàm trả về set(open). |
| Select | UI.select(select, [[value,label]], selected) | Dùng giá trị ổn định, dịch label |
| Chọn có tìm kiếm | UI.searchable(input, getRows, getLabel) | Ghép ô tìm với danh sách option, trả hàm lọc. Lớp này chỉ xử lý lọc |
| Dialog | createModal($,text) trong components/modal.js | Dùng ask chung từ app, các hộp thoại xếp hàng |
| Confirm | UI.confirm(ask,title,body) | Promise boolean, hủy mặc định |
| Popover | UI.popover(anchor, content) | Dùng button và phần tử đã ở DOM, trình duyệt quản lý Esc |
| Tooltip | UI.tooltip(el,label) | Tooltip title gốc |
| Context Menu | ContextMenu.bind(el, handler), ContextMenu.open | components/context-menu.js, trả danh sách action |
| Toast | createToast($,icon), toast(message,bad,action?) · action = {label,run} | components/toast.js, textContent, tự đóng sau 5 giây |
| Scrollbar | ui/app.css, src-tauri/src/powerscroll.cs | Web dùng dialog, role=dialog, menu, popover. WinForms dùng SlimViewport |
| Data Grid | DbResults.attach(table,columns,rows,cut,options) | Cần thead, tbody, vùng cuộn và thanh công cụ ex-*. Hiện gắn với Explorer, chưa phải grid độc lập cho mọi trang |
| Tabs | UI.tabs(buttons,active,key) | Đồng bộ class và aria-selected. Chủ trang quản lý panel và focus |
| Split Panel | UI.split(panel,handle,resize) | Callback nhận PointerEvent và DOMRect. Chủ trang quyết định min/max và lưu kích thước |
| Loading, Empty | UI.state(element,message,loading) | Cập nhật aria-busy và nội dung text |
| Date Picker | UI.datePicker({$,date,iso,save,updateDate,closeOptions,showOptions,picker}) | Xem notes.js. Truyền lookup ánh xạ id theo markup lịch ghi chú, mỗi instance có month riêng |

### Ví dụ

```js
const button = UI.button(wsT("Lưu"), async () => {
  if (!await UI.confirm(ask, wsT("Lưu"), wsT("Đồng ý"))) return;
  await persist();
}, {primary:true});
const close = UI.button(wsT("Đóng"), dismiss, {icon:icon("x")});
UI.select(select, [["dev","DEV"],["test","TEST"]], "dev");
const filter = UI.searchable(search, () => list.children);
UI.state(status, wsT("Đang tải…"), true);
```

### Khai báo tính năng mới

1. Đặt factory trong ui/features/<feature> và đưa file phụ thuộc vào manifest của core/scheduler.js theo thứ tự tải. Không thêm script nặng vào index.html.
2. Trong app.js đăng ký hàm setup một lần trong ensureFeature, thêm route vào showPage, kiểm tra navSeq sau await. Khi chuyển đi, hủy timer, observer và request không còn dùng. Giữ nội dung chưa lưu.
3. Dùng wsT cho chuỗi sinh động và đăng ký từ điển. Không dịch dữ liệu người dùng. Bổ sung nhãn native trong cấu hình C# hoặc locale_share.rs nếu cần.
4. Ghi API, nơi sử dụng, giới hạn và ví dụ vào bảng trên. Thêm ca thử vào tools. Khi di chuyển file, cập nhật index, trang phụ, manifest, đường dẫn trong test.

### Kiểm tra

```powershell
node tools/performance.test.cjs
node tools/i18n.test.cjs
node tools/project-groups.test.cjs
node tools/project-restart.test.cjs
node tools/window-acl.test.cjs --generated
cargo test --profile preview --manifest-path src-tauri/Cargo.toml --bin workspace
cargo build --profile preview --manifest-path src-tauri/Cargo.toml --bin workspace
```

Cần Chrome cho bài thử giao diện và .NET Framework 64-bit csc.exe cho helper Windows. Build Preview khác Release ở tối ưu và cache incremental. Bản thử không tự xuất bản hay cập nhật tag.
