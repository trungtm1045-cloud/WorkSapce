# Desktop · Bản thử riêng trên Windows 11

## Mở thử

- Chạy [desktop-check.exe](../src-tauri/target/desktop-check.exe) để thử trực tiếp. Đây là bản độc lập tiếng Việt dùng cùng mã cửa sổ với Desktop trong WorkSpace. Đóng cửa sổ chính của bản thử sẽ thoát toàn bộ.
- Mở [ui/index.html](../ui/index.html), chọn Desktop để xem giao diện quản lý và mô phỏng bật/tắt. Trang HTML không điều khiển Windows.
- Sau khi build WorkSpace, mục Desktop nằm dưới PhoneLink theo thứ tự mặc định. Người dùng đã sắp xếp menu có thể thấy mục này ở cuối. Các bảng mặc định đóng. Đổi tab vẫn giữ bảng đã mở. Chọn Đóng tất cả hoặc thoát hẳn WorkSpace để dừng.
- Chỉ lưu lựa chọn theme, vị trí và màn hình của bản tích hợp ở khóa workspace.desktop.lab.v1. Bản thử độc lập không lưu cấu hình. Không cài dịch vụ, không bắt phím Win hoặc Alt+Tab.

## Thay thanh tác vụ Windows

1. Bật **Thay thanh tác vụ Windows** rồi bấm **Áp dụng**. Mặc định tắt ở mỗi lần mở ứng dụng. Chỉ thanh Explorer của màn hình được chọn bị ẩn. Khi chạy riêng, bảng quản lý tự ẩn sau khi thay thành công.
2. Bấm chuột phải trên thanh nổi để mở lại Desktop Preview hoặc khôi phục thanh Windows. Bấm **Ctrl+Alt+F10** hoặc dấu **×** cũng đóng thanh nổi và khôi phục. Bỏ chọn rồi áp dụng nếu muốn giữ cả hai thanh.
3. Khi không thể đăng ký phím khôi phục hoặc khởi chạy tiến trình dự phòng, Desktop giữ thanh Windows. Nếu tiến trình chính dừng đột ngột, tiến trình dự phòng nhận biết đường ống đóng và yêu cầu Explorer hiện lại. Nếu cả hai cùng bị tắt và thanh Windows mất, mở Task Manager bằng Ctrl+Shift+Esc rồi khởi động lại Windows Explorer.

Chế độ này chỉ thay giao diện tạm thời. Không sửa cấu hình tự ẩn của Windows hoặc thay shell. Khi xác định được cạnh thanh Explorer, Desktop mở rộng vùng làm việc trên màn hình đã chọn và điều chỉnh cửa sổ phóng to theo phần diện tích vừa giải phóng. Các cửa sổ thường và cửa sổ chia ô được giữ nguyên. Thanh kính nằm trên nội dung. Biểu tượng khay của ứng dụng khác chưa được đưa vào thanh mới. Cần khôi phục thanh Windows để dùng khay gốc.

Đã kiểm tra trên màn hình chính với thanh Explorer ban đầu đang hiện. Cả đóng bình thường và dừng đột ngột riêng tiến trình thử đều trả thanh Windows về trạng thái hiện. Chưa kiểm tra với nhiều DPI đồng thời và khi Explorer tự khởi động lại.

## Giao diện Desktop

Thanh nổi chia ba cụm theo cách tổ chức của [Smooth](https://github.com/fursonek/smooth/tree/f8599a8). Bên trái mở Start và Home. Ở giữa là icon các cửa sổ, số lượng tùy theo chiều rộng màn hình và DPI. Bên phải có Window Switcher, Quick Settings, đồng hồ mở Notification Center và nút đóng thanh. Nếu không có cửa sổ phù hợp, cụm giữa mở App Preview.

Thanh nổi và Dynamic Island trên Windows 11 dùng Windows.UI.Composition với HostBackdropBrush để làm mờ nội dung phía sau. Lớp kính trung tính lấy màu từ nội dung phía sau, thêm viền sáng mảnh và điểm phản chiếu theo chuột. Nếu khởi tạo compositor lỗi, ứng dụng dùng nền gần đặc. Hiệu ứng phụ thuộc cài đặt trong suốt của Windows. Trang HTML dùng CSS để mô phỏng.

Các bảng Desktop dùng kiểu cửa sổ tiện ích để tránh xuất hiện trong Alt+Tab. Thu nhỏ bản độc lập để đưa xuống khay. Bấm biểu tượng khay để mở lại, chuột phải để bật hoặc tắt thanh nổi hay thoát.

## Thử từng bảng

- **Màu nhấn** có 10 lựa chọn. Chọn màu rồi bấm **Áp dụng**. Theo theme giữ kính trung tính. Các màu còn lại phủ nhẹ trên kính. Phản chiếu theo cả hai trục trong từng cụm kính. Các nút điều khiển không hiện tooltip chữ.
- **Tin chưa đọc** được kiểm tra trước khi ẩn thanh Windows. Desktop giữ tham chiếu trợ năng của các nút đã tìm thấy để đọc tiếp khi Explorer ẩn. Số tăng làm sáng riêng icon. Bấm vào app tắt vòng sáng, giữ số chưa đọc. Desktop kiểm tra lại sau khoảng 400 ms và định kỳ 1,8 giây. Số còn lại do app cung cấp, không tự trừ theo lần bấm. Nếu mất nguồn, số cuối có thể cũ đến khi nguồn khả dụng hoặc mở lại thanh.
- **Thông báo ứng dụng** dùng số công khai từ nút taskbar Windows 11 hoặc tiền tố số trong tiêu đề cửa sổ. Hiện tối đa 99+. Khi ứng dụng chỉ yêu cầu chú ý qua Windows, Desktop chỉ hiện vòng sáng quanh icon. Không truy cập nội dung cuộc trò chuyện. Nếu Explorer không cung cấp số hoặc tên không khớp, Desktop có thể không hiển thị số.

| Bảng | Thao tác và phạm vi |
|---|---|
| Floating Taskbar | Rê chuột khoảng 420 ms để xem thumbnail và tiêu đề. Bấm để chuyển cửa sổ, bấm cửa sổ hiện hành để thu nhỏ. Dùng Window Switcher khi vượt số icon hiển thị. |
| Dynamic Island | Đồng hồ và sự kiện Desktop gần nhất. Bấm để mở Home Panel. |
| Home Panel | Mở nhanh các tiện ích. |
| Start Menu | Tìm các shortcut .lnk trong hai thư mục Programs của Start, chọn và Enter để mở thật. Chưa quét ứng dụng Store không có shortcut. |
| Window Switcher | Tìm theo tiêu đề, chọn bằng phím mũi tên và Enter. Hoạt động riêng với Alt+Tab per monitor. |
| Quick Settings | Nút âm lượng tác động Windows. Các nút có mũi tên mở trang Settings tương ứng. |
| System Monitor | CPU, RAM lấy mẫu mỗi 1,5 giây. Dung lượng ổ đĩa cố định lấy lúc mở bảng. |
| AI Usage | Nhập tỷ lệ còn lại 5 giờ và 7 ngày rồi bấm Áp dụng. Số liệu thử, không đọc tài khoản hay quota thật. |
| Media Controller | Phát, tạm dừng, chuyển bài qua lệnh media Windows. Cần ứng dụng phát có hỗ trợ. |
| Clipboard | Chỉ khi bấm Thêm mới lấy văn bản. Giữ tối đa 20 mục trong RAM, bấm Sao chép sẽ thay clipboard hệ thống. Đóng bảng để xóa danh sách. Không thử với mật khẩu. |
| App Preview | Chọn cửa sổ để xem thumbnail DWM. Nội dung được bảo vệ có thể trống. |
| Multi Monitor | Chọn màn hình để chuyển các bảng đang mở. Trong WorkSpace có tùy chọn đích cho lần sau. |
| Theme | Xem bảng màu. Chọn sáng hoặc tối ở cửa sổ quản lý và bấm Áp dụng. Clipboard đang mở giữ nội dung. |
| Notification Center | 50 sự kiện mở và đóng gần nhất của riêng Desktop trong tiến trình hiện tại. Không đọc thông báo Windows. |

Các cửa sổ chạy trên cùng một helper Desktop tách khỏi PowerToy, AI Studio và PhoneLink. Mỗi bảng bật tắt riêng. Các bảng nổi nằm trên ứng dụng khác. Dùng Esc khi bảng có focus, nút đóng hoặc Đóng tất cả. Áp dụng cấu hình sẽ mở lại các bảng đang chạy, trừ Clipboard.

## Kiểm tra từ thư mục gốc

```powershell
./tools/desktop.test.ps1
node tools/desktop.test.cjs
cargo check --release --locked --manifest-path src-tauri/Cargo.toml
node tools/window-acl.test.cjs --generated
```

PowerShell biên dịch lại desktop-check.exe trong thư mục build rồi chạy chế độ ẩn. Bài này kiểm tra mở, đóng, áp dụng và thoát. Không điều khiển cửa sổ người dùng, phát nhạc, đọc clipboard hay đo chất lượng render. Kiểm tra Chrome dùng trang mô phỏng và bốn ngôn ngữ. Cần thử thủ công thêm với màn hình khác DPI, tay chuyển app, phím media và clipboard thực tế.
