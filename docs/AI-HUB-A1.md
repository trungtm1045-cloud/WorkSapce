# AI Hub A1 trên WorkSpace 1.1.0

A1 quản lý tài khoản và dữ liệu dùng chung trên một máy Windows. Bản này chưa có chat, quyền chạy công cụ, API tính phí, điều phối, Graphify hoặc tự gửi memo. Xem [kế hoạch](AI-HUB-PLAN.md) và [kết quả Spike 0](AI-HUB-SPIKE-0.md).

## Dùng thử

1. Mở **AI Hub** trong menu hoặc chọn **AI Hub** trên Project Inspector. Lần đầu mở Hub trong mỗi lần chạy app, các hồ sơ Codex đang bật được kiểm tra lần lượt ở nền. Không chạy kiểm tra khi chỉ mở Projects.
2. A và B dùng lại hai thư mục của Spike 0 dưới `%LOCALAPPDATA%\WorkSpace-Spike0\trial-01`. Giữ nguyên cả thư mục này, bao gồm `home-A`, `home-B`, `fake-A` và `fake-B`. Không cần nhập token. Chọn **Kiểm tra** để cập nhật một hồ sơ. Phần trăm hiển thị lượng đã dùng do Codex báo tại thời điểm kiểm tra, chưa cộng gộp giữa các cửa sổ.
3. Chọn **+ Codex** để đặt tên và đăng nhập trong trình duyệt cho hồ sơ mới. Kiểm tra tài khoản đang chọn ở trình duyệt trước khi xác nhận. Mỗi hồ sơ mới có thư mục riêng. Nếu đóng trình duyệt giữa chừng, chờ tối đa 5 phút rồi chọn **Kết nối Codex**. Luồng đăng nhập mới bị chặn cho A và B. Hub chỉ kiểm tra hai hồ sơ này.
4. Đặt hồ sơ mặc định, chọn model, thêm hoặc ghim bot. **+ Hồ sơ ngoài** tạo thẻ thủ công cho Dot, Duet, Gemini, Grok, Muse hoặc trợ lý khác. Thẻ ngoài chưa xác minh tài khoản với hãng. Inbox và bàn giao thuộc A3.
5. Chọn một dự án đã thêm, tạo phòng, soạn **Memo chung** và bấm **Lưu memo**. Bản nháp chỉ nằm trong bộ nhớ đến khi đóng ứng dụng. Mỗi lần lưu tạo một phiên bản mới, tối đa 65.536 byte UTF-8. Có thể dùng một phiên bản trước làm nháp. Nếu bản đang sửa đã cũ, Hub từ chối ghi đè.
6. Tích bot được đọc memo trong từng phòng. Mặc định chưa cấp quyền. A1 chỉ lưu lựa chọn, chưa cung cấp kênh đọc cho agent. **Gỡ** xóa thẻ bot và các quyền liên quan. **Ngắt liên kết** tắt hồ sơ và thu quyền của tất cả bot thuộc hồ sơ trong Hub. Cả hai thao tác đều giữ đăng nhập Codex.
7. **Sao lưu** tạo bản thủ công. Khi có thay đổi đầu tiên mỗi ngày UTC, Hub tạo bản tự động và dọn bản ngày cũ hơn cửa sổ 7 ngày. Bản thủ công và bản trước khôi phục được giữ riêng. **Khôi phục** thay nội dung kho, bỏ nháp, tắt tất cả hồ sơ, xóa quyền và bỏ mặc định. Sau đó liên kết lại và cấp quyền theo nhu cầu.

## Giới hạn và cách lưu

- [Adapter Codex](../src-tauri/src/ai_hub/codex.rs) dùng App Server qua stdio. Hiện ghim SHA-256 của Codex CLI 0.172.0 Windows x64 cài qua npm theo đường dẫn đã thử. Nếu thay bản hoặc vị trí phải kiểm chứng lại. Không tự đổi sang API. Không đọc token, không sao chép keyring và không gọi logout. Tài khoản khác với danh tính đã ghim hoặc trùng hồ sơ khác sẽ bị chặn.
- [Kho A1](../src-tauri/src/ai_hub/mod.rs) nằm trong thư mục dữ liệu cục bộ của ứng dụng dưới `ai-hub/hub.sqlite`. [Schema v1](../src-tauri/src/ai_hub/schema.sql) chạy trong giao dịch và kiểm tra checksum. Chỉ cửa sổ chính gọi được lệnh `ai_hub`. ID dự án dùng lại ID theo đường dẫn của Projects. Chuyển thư mục dự án chưa tự chuyển phòng.
- DPAPI theo user Windows bảo vệ tên, nội dung memo, danh tính và dữ liệu trạng thái. ID, quan hệ, model, thời gian, cờ quyền và mã kiểm tra yêu cầu vẫn là metadata có thể đọc được. Không lưu thông tin đăng nhập vào SQLite. Tránh ghi khóa hay mật khẩu vào memo.
- [Snapshot](../src-tauri/src/ai_hub/snapshots.rs) dùng SQLite Online Backup, kiểm tra toàn vẹn, khóa ngoại và giải mã trước khi áp dụng. Chỉ phục hồi trên cùng máy và user Windows, từ danh sách bản sao cục bộ. Không chứa keyring hoặc thư mục Codex. Cần kho hiện tại còn mở được để tạo bản dự phòng trước khi thay thế. Chưa có công cụ cứu kho chính bị hỏng hoặc chuyển máy.
- [Giao diện](../ui/ai-hub.js) và [CSS](../ui/ai-hub.css) dùng theme hiện tại. Bản demo trình duyệt không dùng tài khoản thật.

## Kiểm chứng

| Bài thử | Kết quả |
| --- | --- |
| Rust binary workspace, SQLite 3.50.2 | 76 đạt, 0 lỗi, 9 bỏ qua trong lượt mặc định |
| Kho tạm | Chặn nhầm danh tính, bảo vệ đăng nhập A/B, ngắt A giả lập vẫn giữ B, từ chối schema tương lai, chặn grant sai cha, ghi trùng và xung đột, sao lưu và khôi phục không cấp lại quyền |
| App Server thật, bài riêng | Đọc A → B → A → B qua kho tạm mở lại từng lần. Hai danh tính riêng, danh sách model và hai cửa sổ hạn mức mỗi tài khoản. Không gửi prompt |
| Chrome headless | Projects, Inspector và Hub đạt tại 982 × 624 và 1662 × 954. Phần Hub dùng dữ liệu kiểm thử cho giao diện |
| Chính sách Spike 0 | 8 ca mô phỏng đạt. Không dùng để suy ra quota thực |

Chưa thử đăng nhập tài khoản thứ ba qua UI, chưa nghiệm thu EXE WebView2. S09 đăng xuất thật vẫn hoãn theo yêu cầu giữ hai tài khoản. Chưa công bố hỗ trợ đa thuê bao cho mọi máy. Phần DDL của chat, task, bàn giao, hợp đồng stream và kiểm soát chi phí cần hoàn thiện khi triển khai A2–A3.

### Chạy lại trên Windows có toolchain

```powershell
cargo test --offline --manifest-path src-tauri/Cargo.toml --bin workspace
node tools/project-scan.test.cjs
node tools/spike-policy.test.cjs
```

Chỉ chạy bài sau bằng user có hai hồ sơ Spike 0 và đồng ý đọc metadata từ Codex.

```powershell
cargo test --offline --manifest-path src-tauri/Cargo.toml --bin workspace ai_hub::tests::real_profiles -- --ignored --nocapture
```
