# Bàn giao WorkSpace 1.0.7

[GitHub Release](https://github.com/trungtm1045-cloud/WorkSapce/releases/tag/v1.0.7) · [Thay đổi](../CHANGELOG.md) · [Cách dùng](WORKSPACE-1.0.x.md) · [Cập nhật và khôi phục](UPDATES.md)

**Kênh Personal.** Đã xác minh gói tải lại từ GitHub sau khi sửa tên file. Chưa nghiệm thu bước thay EXE và mở lại trên máy đang chạy bản cũ. Bản Windows không có chữ ký Authenticode. Manifest có chữ ký riêng mà WorkSpace kiểm tra.

## Nhận diện bản bàn giao

| Thành phần | Giá trị |
| --- | --- |
| Source `v1.0.7` | `81bb226cd2ede6e20cb9f62e016176ef076a8a27` |
| Cập nhật `portable-v1.0.7` sau sửa | `b84a1dbbba02a3cbffbea0277485ad320d54d2ea` |
| Commit cập nhật lỗi đã thay | `70f6cfe701d276cf05f61c412977d63316b6835a` |
| Windows | `com.modozu.workspace` · 14.883.840 byte |
| Android | `com.modozu.phonelink` · 1.0.7 · versionCode 107 · 369.167 byte |
| SHA-256 chứng chỉ Android Personal | `718BE5583CCE13F012A8CC7CBCF7133081072001EFD7636545F6FD6E72E5DD7B` |

### SHA-256 của tệp bàn giao

| Tệp | SHA-256 |
| --- | --- |
| WorkSpace.exe | `F8D9EFF215FCA8E41A18225BA4858034C75F6194F91008E971ED0699EB6CCB69` |
| PhoneLink-1.0.7.apk | `E07ADBE29395B631893C7BA15A6EAF98B81737C3EA96C9153A38CBB8C79BE52C` |
| release.json | `68060E80E29C0A864E9D62F114359CEDA9774393C92A08CEDB080B009B7F8CC9` |
| release.sig | `0EA46D98F877A163A2909BF34AE61EAF812FCC2BBC5B58754A2914B1A3475E95` |
| SHA256 | `B05F958461908820D72686CC32EFE4187F58B1DD1661F47D424A47FCE3FA0314` |
| WorkSpace-PhoneLink-1.0.7-Personal.zip | `4BFF9985C76036B2369F74BF4887F61E37B8F986770CE8464F4A047D66051DD8` |
| WorkSpace-source-1.0.7.zip | `AB965781A8788CAB618EBF07076582157FF0667C583CF8DCFD83F80503CA8EF9` |

Mã ZIP áp dụng cho hai tệp đóng gói trong `dist`, không dùng để so với ZIP tự sinh từ GitHub. Tệp `SHA256` chứa mã của EXE. Bảng trên ghi cả mã của chính tệp `SHA256`. Tài liệu bổ sung và sửa script sau phát hành nằm ngoài tag source và ZIP source đã chốt.

## Bằng chứng kiểm thử

Kết quả dưới đây tổng hợp các lượt chạy khi phát hành. Không tính các lần chạy lại là bài kiểm thử mới.

| Phạm vi | Kết quả và giới hạn |
| --- | --- |
| Rust | Lượt mặc định đạt 72, bỏ qua 8 theo cấu hình. Hai bài trong nhóm bỏ qua đã chạy riêng và đạt trên máy có MSBuild và IIS Express (`msbuild_smoke`, `iis_express_site`). Sáu bài còn lại chưa được tính đạt trong lượt này. |
| Node | 12 bài đạt trong `tools/workspace-107.test.cjs` và `tools/openapi.test.cjs`. |
| Git và HTTP | Kho Git tạm cho commit, diff, stash, worktree, conflict và blame. HTTP thử trên loopback. |
| Giao diện | Chrome headless dùng dữ liệu demo ở 984×625 và 1664×955. Đã kiểm tra preview cài gói, sơ đồ, Inspector, Cron, so sánh, cURL và lưu collection. Sáu nhóm kiểm thử UI PhoneLink đạt. |
| Cập nhật sau sửa | Tái hiện lỗi đọc `FETCH_HEAD:release.json`. Git xác nhận 5 lần đổi tên giống nội dung 100%. Tải lại vào kho trống, đọc được 5 blob, kiểm tra kích thước, chữ ký manifest và SHA-256 đạt. |

### Chạy lại trên Windows

Dùng máy phát triển có Rust/MSVC, Node, Git và PowerShell 7.4 trở lên. Chạy từ thư mục gốc. Kiểm tra `node --version` trước. Nếu NVM chưa chọn phiên bản, dùng đường dẫn đầy đủ tới Node đang cài. Hai bài cuối cần đúng công cụ Windows tương ứng. Không chạy hàng loạt mọi bài bị bỏ qua vì một số bài yêu cầu dịch vụ thật.

```powershell
node --test tools/workspace-107.test.cjs tools/openapi.test.cjs
cargo test --manifest-path src-tauri/Cargo.toml --bin workspace
cargo test --manifest-path src-tauri/Cargo.toml --bin workspace msbuild_smoke -- --ignored
cargo test --manifest-path src-tauri/Cargo.toml --bin workspace iis_express_site -- --ignored
```

## Nghiệm thu còn mở

- [ ] Từ máy chạy 1.0.0, lưu dữ liệu, đóng phiên theo [quy trình](UPDATES.md), kiểm tra lại và cập nhật. Xác nhận app mở lại đúng một phiên, tiêu đề 1.0.7, SHA-256 EXE đúng và project, cài đặt vẫn còn.
- [ ] Trên máy thử riêng, kiểm tra khi thiếu quyền ghi hoặc gói bị thay đổi thì EXE cũ vẫn dùng được. Thử khôi phục bằng bản sao lưu khi app đã thoát hẳn.
- [ ] Trên WebView2, thử cài package trong bản sao project tin cậy, hủy tác vụ, xem mã thoát và kiểm tra thay đổi lock file.
- [ ] Thử chạy chuỗi dịch vụ thật với một endpoint chậm, một nhánh độc lập và một vòng phụ thuộc. Kiểm tra màn hình phân biệt Running và Ready.
- [ ] Dùng các kho thử có remote để kiểm tra Pull và chuyển nhánh nhiều kho, trong đó một kho còn thay đổi. Đối chiếu kết quả từng kho.
- [ ] Thử lưu collection, đổi môi trường, mở lại app, kiểm tra dữ liệu tách biệt và lịch sử không chứa query, header, body. Dùng giá trị giả cho dữ liệu nhạy cảm.
- [ ] Nếu phân phối APK, cài đè trên Android dùng cùng chứng chỉ và kiểm tra ghép nối. Không suy ra khả năng chạy trên điện thoại thật từ kiểm thử Chrome.
