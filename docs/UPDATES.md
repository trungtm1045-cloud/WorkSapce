# Cập nhật WorkSpace Windows portable

## Giấy phép và chữ ký số

Xem [MIT](../LICENSE) trong repo hoặc **Settings → Giấy phép MIT**. EXE chứa toàn văn giấy phép. Muốn ký EXE trước khi đóng gói, dùng chứng thư Code Signing có khóa riêng trong kho chứng thư Windows. Thay giá trị mẫu bằng thumbprint và URL cấp dấu thời gian của nhà cung cấp.

```powershell
./build-release.ps1 -SigningThumbprint '<thumbprint>' -TimestampServer '<timestamp-url>'
Get-AuthenticodeSignature ./WorkSpace.exe
```

Script kiểm tra chữ ký trước khi sao chép EXE. Khi bỏ tham số, script không thêm chữ ký. [Microsoft SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) vẫn có thể cảnh báo với file mới đã ký.

Từ bản 0.1.1, máy cần có Git trong PATH và tài khoản Git có quyền đọc [WorkSapce](https://github.com/trungtm1045-cloud/WorkSapce). WorkSpace dùng trình quản lý thông tin đăng nhập của Git trên máy. App tắt hộp thoại đăng nhập cho kiểm tra nền.

## Cập nhật trên máy dùng app

1. Mở **Settings → Kiểm tra cập nhật** hoặc chờ thông báo. WorkSpace kiểm tra sau 5 giây từ khi mở và lặp lại mỗi 6 giờ.
2. Lưu bản nháp SQL và ghi chú, đóng terminal, ngắt kết nối Database và dừng các project do WorkSpace khởi chạy. Phiên ngoài được giữ nguyên.
3. Chọn **Cập nhật ngay** rồi xác nhận **Cập nhật và mở lại**. App tải bản mới, xác minh và thay EXE tại chỗ. Thư mục chứa EXE cần có quyền ghi.
4. Xem phiên bản trên thanh tiêu đề cửa sổ WorkSpace. Nếu không khởi tạo được tiến trình mới, app thử khôi phục EXE cũ. Nếu app mới đã mở rồi bị lỗi, đóng WorkSpace, đổi tên file mới và đổi `WorkSpace.exe.previous` thành `WorkSpace.exe` để quay lại.

Bản 0.1.0 cần được thay EXE thủ công một lần. Chỉ có tag source như `v0.1.0` hoặc tạo GitHub Release thông thường sẽ chưa kích hoạt thông báo.

## Phát hành dành cho người quản lý repo

1. Đồng bộ phiên bản ổn định dạng x.y.z trong Cargo.toml, Cargo.lock, tauri.conf.json, tiêu đề HTML và bản preview trong app.js. Build và kiểm thử source đã duyệt trên Windows x64.
2. Chạy hai lệnh sau tại thư mục gốc. Lệnh thứ hai kiểm tra phiên bản EXE và đóng gói thử tại máy.

```powershell
./build-release.ps1
./tools/publish-portable.ps1
```

3. Khi đã sẵn sàng phát hành, chạy lệnh sau bằng tài khoản có quyền đẩy tag.

```powershell
./tools/publish-portable.ps1 -Push
```

Script tạo một commit độc lập chứa `WorkSpace.exe` và `SHA256`, đẩy duy nhất tag nhẹ `portable-vX.Y.Z` vào repo. Nhánh main và chỉ mục làm việc giữ nguyên. Mỗi phiên bản dùng một tag mới. File EXE sẽ chiếm dung lượng kho Git ngay cả khi nằm ngoài main.

## Kiểm tra và giới hạn

- Khi Settings báo lỗi truy cập, chạy `git ls-remote --tags https://github.com/trungtm1045-cloud/WorkSapce.git "refs/tags/portable-v*"` từ terminal. Đăng nhập Git nếu cần. Lệnh thành công nhưng không có dòng kết quả nghĩa là chưa phát hành tag portable.
- WorkSpace chọn phiên bản ổn định cao nhất, bỏ qua prerelease, kiểm tra lại mã commit đã thông báo, kích thước và SHA-256 của file trước khi cài.
- Nguồn tin cậy là repo GitHub và quyền tạo tag. SHA-256 kiểm tra tính toàn vẹn của file trong gói, không xác thực độc lập nhà phát hành. Nên giới hạn quyền tạo, sửa và xóa tag `portable-v*` cho tài khoản phát hành.
- Cơ chế này dành cho EXE portable Windows. Không dùng để thay bộ cài NSIS hoặc nâng quyền Windows.
