# Cập nhật WorkSpace Windows portable

**Đang dùng bản cũ và gặp lỗi thiếu release.json khi lên 1.0.7?** Tag cập nhật đã được sửa. Mở **Settings → Kiểm tra cập nhật** để lấy lại commit mới. Sau khi lưu công việc và đóng các phiên bên dưới, chọn **Cập nhật và mở lại**. Không cần gỡ app, xóa cấu hình hay cài lại APK.

[Thông tin bàn giao và mã băm 1.0.7](RELEASE-1.0.7.md) · [Bản tải trên GitHub](https://github.com/trungtm1045-cloud/WorkSapce/releases/tag/v1.0.7)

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
2. Lưu bản nháp SQL và ghi chú, đóng phiên PhoneLink, đóng terminal, ngắt kết nối Database và dừng các project do WorkSpace khởi chạy. Phiên ngoài được giữ nguyên.
3. Chọn **Cập nhật ngay** rồi xác nhận **Cập nhật và mở lại**. App tải bản mới, xác minh và thay EXE tại chỗ. Thư mục chứa EXE cần có quyền ghi.
4. Xem phiên bản trên thanh tiêu đề cửa sổ WorkSpace. Nếu không khởi tạo được tiến trình mới, app thử khôi phục EXE cũ. Khi cập nhật từ bản đã có bộ theo dõi, tiến trình cũ chờ thêm tối đa 25 giây sau khi đóng giao diện. Nếu tiến trình mới thoát với mã lỗi trong thời gian này và mã băm hai file vẫn đúng, ứng dụng thử khôi phục rồi mở EXE cũ. Nếu cần quay lại thủ công, đóng WorkSpace, giữ bản lỗi ở tên khác rồi đổi `WorkSpace.exe.previous` thành `WorkSpace.exe`.

Bản 0.1.0 cần được thay EXE thủ công một lần. Chỉ có tag source như `v0.1.0` hoặc tạo GitHub Release thông thường sẽ chưa kích hoạt thông báo.

## Ký và đóng gói từ 0.4.8

**Personal** dành cho máy đang dùng khóa Android thử nghiệm. **Production** yêu cầu chứng thư Authenticode hợp lệ có dấu thời gian và khóa Android phát hành riêng. Cả hai dùng chữ ký RSA-3072/SHA-256 cho tệp `release.json`. Chữ ký này phục vụ trình cập nhật của WorkSpace. Windows và Android vẫn áp dụng chính sách cài đặt của hệ điều hành.

### Kiểm tra bản nhận

Giải nén ZIP vào thư mục riêng. Dùng PowerShell 7.4 trở lên và bản source tin cậy, chạy lệnh sau từ thư mục gốc.

```powershell
./tools/verify-release.ps1 -Folder ./dist/1.0.7-Personal -Version 1.0.7
```

Lệnh xác minh chữ ký theo khóa công khai của dự án, phiên bản, kích thước và SHA-256 của EXE và APK. Thư mục này cần đủ 5 tệp gồm EXE, APK, `release.json`, `release.sig` và `SHA256`. Khóa công khai nằm tại `src-tauri/release-public.der`. SHA-256 của khóa khởi tạo là `11E14588A3A3DFBB1773B4760C0781B2E2785DB08D94500F6A9A32C86CA0F337`. Đối chiếu khóa từ nguồn đã tin cậy khi cài lần đầu.

### Quy trình Personal trên máy build

Dùng môi trường build Windows đã cấu hình Rust/MSVC và Android SDK của dự án. Đồng bộ phiên bản trong Cargo.toml, Cargo.lock, tauri.conf.json, tiêu đề HTML, app.js và AndroidManifest.xml. Tăng versionCode mỗi lần phát hành APK.

```powershell
./build-release.ps1
./mobile/android/build.ps1 -Profile Personal
./tools/package-release.ps1 -Profile Personal
./tools/release.test.ps1
./tools/publish-portable.ps1
```

- Gói ZIP và thư mục tương ứng nằm trong `dist`. Script không ghi đè một phiên bản đã đóng gói. Dùng `-OutputDirectory` khác để thử lại cùng phiên bản. Gói chỉ lấy 5 tệp theo danh sách cố định.
- APK Personal dùng alias `phone`, khóa và mật khẩu DPAPI sẵn có trong `.phone-signing`. Khi thiếu khóa hoặc sai dấu vân tay, build thất bại. APK cùng chứng chỉ với bản 0.4.7. Chứng chỉ này là khóa thử nghiệm.
- Khóa ký bản cập nhật được mã hóa bằng DPAPI theo tài khoản Windows tại `%LOCALAPPDATA%\WorkSpace-Signing\portable.dpapi`. Giữ phương án sao lưu và phục hồi khóa trên tài khoản có thể giải mã trước khi đổi máy hay cài lại Windows. Không đưa khóa bí mật, mật khẩu hoặc keystore lên Git. Script `init-release-key.ps1` chỉ khởi tạo lần đầu. Không chạy lại để thay khóa đã ghim. Mất khóa cần quy trình chuyển khóa hoặc cài bản mới thủ công từ nguồn tin cậy.
- Kiểm thử `release.test.ps1` xác minh APK bằng Android SDK, giải nén ZIP vào thư mục thử trong target, sửa lần lượt từng bản sao và kiểm tra từ chối. Không thay tệp bàn giao.

### Quy trình Production

Dùng chứng thư Code Signing Windows có khóa riêng trong kho Windows, máy chủ dấu thời gian của nhà cung cấp, keystore Android, alias và tệp mật khẩu đã mã hóa qua `ConvertFrom-SecureString` bằng tài khoản build. Thay các biến bằng thông tin phát hành thật. Dùng chứng chỉ Android khác có thể khiến thiết bị không nhận cài đè bản Personal. Cần lập kế hoạch chuyển kênh trước khi phân phối.

```powershell
./build-release.ps1 -Profile Production -SigningThumbprint $thumb -TimestampServer $tsa
./mobile/android/build.ps1 -Profile Production -Keystore $keystore -Alias $alias -PasswordFile $dpapi -ExpectedSigner $androidSha256
./tools/package-release.ps1 -Profile Production -WindowsThumbprint $thumb -AndroidSigner $androidSha256
./tools/release.test.ps1 -Profile Production
./tools/publish-portable.ps1 -Profile Production
```

### Phát hành và cập nhật

Lệnh publish mặc định chạy thử tại máy. Chỉ dùng thêm `-Push` khi đã quyết định phát hành. Hai cấu hình dùng chung không gian tag. Chỉ phát hành một cấu hình cho mỗi phiên bản. Script tạo commit riêng gồm 5 tệp đã xác minh, đẩy tag nhẹ `portable-vX.Y.Z`, không thay main. Máy nhận cập nhật tự động chỉ thay EXE Windows. Cài APK riêng trên Android.

Từ 0.4.8, trình cập nhật kiểm tra tag và commit đã thông báo, chữ ký của manifest, định danh ứng dụng, phiên bản, tên, kích thước và SHA-256 của EXE trước khi thay tệp. Bản trước 0.4.8 chỉ kiểm tra theo cơ chế cũ, nên xác minh thủ công lần nâng cấp đầu. Bảo vệ quyền tạo và sửa tag. Chỉ tag source hoặc GitHub Release thông thường sẽ không kích hoạt cập nhật.

Nếu không truy cập được kho, thử `git ls-remote --tags https://github.com/trungtm1045-cloud/WorkSapce.git "refs/tags/portable-v*"` và kiểm tra quyền Git. Nếu kiểm tra chữ ký thất bại, giữ bản hiện tại và kiểm tra lại nguồn phát hành. Cơ chế này chỉ dành cho Windows portable.

## Xử lý lỗi cập nhật

| Hiện tượng | Cách xử lý |
| --- | --- |
| Không thấy bản mới | Kiểm tra phiên bản trên tiêu đề, Git trong PATH và quyền đọc repo. App chỉ chọn tag portable ổn định cao hơn phiên bản hiện tại, bỏ qua prerelease và build metadata. |
| Bản phát hành hoặc tag đã thay đổi | Chọn **Kiểm tra cập nhật** lần nữa. Thao tác cài kiểm tra cả version và commit. Không dùng lại thông báo cũ. |
| Thiếu hoặc sai tệp release.json | Nếu kiểm tra lại vẫn lỗi, đối chiếu tên tệp và kích thước bằng quy trình dưới. Có thể do Git không đọc được object, tệp rỗng, vượt 8.192 byte hoặc số byte đọc được sai. Đây là bước trước khi phân tích JSON. |
| Chữ ký, phiên bản hoặc SHA-256 không khớp | Dừng cài đặt, giữ EXE hiện tại. Không tự sửa manifest hoặc bỏ bước xác minh. Báo cho người phát hành kèm phiên bản, commit và thông báo lỗi. |
| App báo đang bận | Đợi tác vụ build xong. Đóng PhoneLink, terminal, kết nối DB và project do app chạy. Ẩn cửa sổ xuống khay vẫn giữ các phiên. |
| Không thay được EXE | Kiểm tra quyền ghi, vị trí file thực sự đang chạy và file bị khóa. Nếu cần cài thủ công, làm theo mục tiếp theo. |

### Cài thủ công khi không thể cập nhật tại chỗ

1. Tải gói Personal từ bản phát hành đã tin cậy. Giải nén riêng. Kiểm tra bằng `verify-release.ps1` như trên. Nếu chỉ đối chiếu mã băm, lấy giá trị từ tài liệu bàn giao tin cậy và hiểu rằng so sánh hash riêng lẻ không kiểm tra chữ ký.
2. Lưu công việc, dừng các phiên và chọn **Thoát WorkSpace** từ khay hệ thống. Đợi tiến trình thoát hẳn. Sao lưu EXE cũ ở vị trí riêng, giữ nguyên dữ liệu người dùng.
3. Đặt EXE đã xác minh vào thư mục đang sử dụng, mở đúng file đó, kiểm tra tiêu đề và một project đã lưu. Nếu lỗi, thoát hẳn rồi phục hồi bản sao lưu. APK được cài riêng.

## Sự cố tên tệp trong portable-v1.0.7

Trên Windows, pipeline văn bản PowerShell chuyển danh sách sang `git mktree` với CRLF. Git giữ ký tự CR cuối tên trong cả năm mục. Vì vậy, `git ls-tree -l FETCH_HEAD` hiển thị `"release.json\r"` và `git cat-file -s FETCH_HEAD:release.json` thất bại. Kiểm tra ZIP hoặc thư mục trước khi tạo cây Git không phát hiện được lỗi này.

Tag cập nhật được sửa một lần có phê duyệt, với điều kiện commit cũ vẫn khớp. Git xác nhận cả năm tệp chỉ đổi tên. Không thay tag source, GitHub Release hay chữ ký. Xem [commit trước và sau](RELEASE-1.0.7.md). Quy trình phát hành thông thường giữ nguyên các tag đã công bố.

Script sửa sau phát hành dùng `git update-index --cacheinfo` theo từng tên và `git write-tree`. Sau khi tạo tag cục bộ, script so sánh object ID của từng đường dẫn trong tag với blob gốc. Khi chuẩn bị bản mới, dùng script đã sửa thay vì bản trong tag source 1.0.7.

### Kiểm tra độc lập sau khi đẩy tag

Chạy từ thư mục gốc bằng PowerShell 7.4 trở lên để giữ nguyên byte khi chuyển đầu ra Git vào file. Đoạn dưới chỉ đọc GitHub, lưu dữ liệu vào thư mục tạm mới và không khởi chạy EXE. Đối chiếu commit với hồ sơ phát hành. Khi kiểm tra phiên bản khác, thay cả hai giá trị đầu.

```powershell
$version = '1.0.7'
$expected = 'b84a1dbbba02a3cbffbea0277485ad320d54d2ea'
$source = 'https://github.com/trungtm1045-cloud/WorkSapce.git'
$temp = Join-Path ([IO.Path]::GetTempPath()) ("ws-verify-" + [guid]::NewGuid())
$repo = Join-Path $temp 'repo.git'
$pkg = Join-Path $temp 'package'
New-Item -ItemType Directory -Path $pkg -ErrorAction Stop | Out-Null
git init --bare --quiet $repo
if ($LASTEXITCODE) { throw 'Git init failed' }
git -C $repo fetch --quiet --depth=1 --no-tags --no-recurse-submodules $source "refs/tags/portable-v$version"
if ($LASTEXITCODE) { throw 'Git fetch failed' }
$commit = git -C $repo rev-parse FETCH_HEAD
if ($LASTEXITCODE -or $commit -cne $expected) { throw 'Unexpected commit' }
git -C $repo ls-tree -l FETCH_HEAD
$names = @(git -C $repo ls-tree --name-only FETCH_HEAD)
if ($LASTEXITCODE -or $names.Count -ne 5) { throw 'Unexpected tree' }
foreach ($name in 'release.json','release.sig','SHA256','WorkSpace.exe',"PhoneLink-$version.apk") {
    if ($names -cnotcontains $name) { throw "Missing $name" }
    $size = git -C $repo cat-file -s "FETCH_HEAD:$name"
    if ($LASTEXITCODE -or [long]$size -le 0) { throw "Invalid size for $name" }
    $file = Join-Path $pkg $name
    git -C $repo cat-file blob "FETCH_HEAD:$name" > $file
    if ($LASTEXITCODE -or (Get-Item -LiteralPath $file).Length -ne [long]$size) { throw "Invalid blob $name" }
}
./tools/verify-release.ps1 -Folder $pkg -Version $version
Write-Output $temp
```

Chỉ chấp nhận khi lệnh xác minh báo thành công. Đối chiếu kích thước, SHA-256 và kênh ký với hồ sơ. Dọn thư mục tạm vừa in sau khi kiểm tra. Bước này xác minh nội dung nhận qua Git. Để nghiệm thu đầy đủ, thử nâng cấp từ phiên bản cũ trên máy thử và kiểm tra mở lại.
