# AI Studio · Đợt 2 và 3

Bản thử Windows 1.1.1 · [Thiết kế](AI-STUDIO-DESIGN-V2.1.md) · [Biên bản trước](AI-STUDIO-SPIKE-0.md)

## Đợt 2 · Kết nối và bàn giao

Trong AI Studio → Hội thoại, chọn hồ sơ, bấm ↻ Model để lấy danh sách từ CLI, chọn model rồi tạo phiên. Để mặc định nếu muốn CLI tự chọn. Phiên cũ vẫn gắn với hồ sơ đã tạo. Không thay đăng nhập, không tự chuyển sang API khi chạm hạn mức.

- So sánh mở hai phiên mới, gửi cùng văn bản sau xác nhận. Bàn giao cho chọn từng câu hỏi hoặc phản hồi. Ô cuối cùng chứa gói văn bản sẽ gửi, có thể chỉnh trước khi duyệt. Mặc định không chọn lịch sử. Kiểm tra lại bí mật dù đã có lọc mẫu. Đổi lựa chọn sẽ tạo lại bản xem trước.
- Token, phí tham khảo và độ phủ xuất hiện trong phiên và Điều phối. Giá do người dùng nhập, không đại diện hóa đơn thuê bao. Thiếu usage, giá hoặc chưa xác định cách tính cache thì để trống. Tổng Compare chỉ hiện khi đủ hai giá.
- Đã đọc 9 model từ Codex A và 8 model từ Antigravity ở thời điểm khảo sát. Đã thử ACP chọn lại model hiện tại ở phiên trống và tiếp tục phiên thật. Chưa gọi thử từng model hoặc đảm bảo quyền chạy mọi model liệt kê.
- Hai hồ sơ Codex độc lập đã kiểm chứng. Google dùng một đăng nhập. CLI 1.6.1 chưa xác nhận được cách tách hai kho đăng nhập trong cùng user Windows. [Hướng dẫn xác thực Google](https://antigravity.google/docs/install/?tab=ide) mô tả cơ chế keyring. Không dùng logout để thử B. Chưa đóng tiêu chí hai danh tính Google. Claude Code hiện chỉ kiểm tra kết nối, chưa xác minh chat.

## Đợt 3 · Thử song song

1. Chọn dự án đã thêm trong WorkSpace. Nhập đường dẫn file tương đối từ thư mục dự án, ví dụ src/sum.js. Chọn **Xem file gốc**. Thư mục ngoài Git, file chưa được Git quản lý hoặc đang có thay đổi chỉ xem được. Giới hạn file văn bản UTF-8 thuộc danh sách đuôi cho phép, tối đa 64.000 byte. Không đi qua symlink con, thư mục ẩn hoặc đường dẫn cha.
2. **Tạo hai worktree** tạo hai bản detached HEAD tại cùng commit, tôn trọng thư mục con monorepo. Không sao chép file chưa commit, .env cục bộ hay node_modules. Những file đã commit thuộc bản checkout. Dữ liệu điều phối nằm trong studio-v2/worktrees của ứng dụng. Bản checkout là file thường trên đĩa.
3. Chọn Codex A/B, Codex A + Antigravity hoặc Codex B + Antigravity. Chỉ dùng hồ sơ còn hạn mức. Nhập yêu cầu, xem văn bản sắp gửi cho cả hai, loại bỏ dữ liệu nhạy cảm rồi xác nhận. Trần 32.000 byte gồm cả chỉ dẫn. Chỉ gửi một file đã xem, không cấp terminal cho model. Có thể nhập thủ công và bỏ qua gọi AI. Từ Điều phối có thể hủy từng lượt.
4. Mỗi bên hiện đề xuất toàn bộ file. Kiểm tra mã rồi chọn **Ghi vào worktree** ở từng bên. Xem diff trước khi chạy. Được phép sửa đề xuất bằng tay. Dùng Bản gốc rồi ghi vào worktree nếu muốn khôi phục riêng một bên.
5. Chọn bước chuẩn bị nếu cần, chẳng hạn npm ci --ignore-scripts hoặc dotnet restore. Sau đó chọn cùng lệnh test cho hai bản. Chỉ chạy mã và repo tin cậy. Lệnh chạy bằng quyền Windows hiện tại, có quyền mạng và file. Worktree không phải sandbox. Mỗi lượt chọn hai cổng loopback khác nhau, truyền qua PORT, TEMP và TMP riêng, giới hạn 180 giây. Chương trình phải đọc PORT. Có thể tranh cổng sau khi nhả socket. Không tự bật service. Chỉ giữ log rút gọn và kết quả gần nhất, không gửi log sang AI.
6. **Áp dụng vào dự án** chỉ ghi file đang review, không merge branch hay commit. Nếu file hoặc HEAD đổi, tải lại và xử lý xung đột thủ công. Hoàn tác kiểm tra nội dung và trạng thái staged trước khi ghi. Các file khác không bị ghi. Giữ nguyên cả hai cây làm việc nếu còn thay đổi. Dọn worktree sạch từ chối khi có thay đổi, file untracked, ignored hoặc đang cần giữ dữ liệu hoàn tác. Thư mục tạm và file sinh bởi công cụ có thể còn trên máy.

### Kết quả thử

- Repo mẫu cục bộ hàm cộng sai. Hai worker chạy chồng thời gian, nhận cùng đầu vào. Codex A bắt đầu 1797911670916 và kết thúc 1797911676032 ms Unix. Google bắt đầu 1797911672882 và kết thúc 1797911675423. Một lượt tiếp theo trên cùng phiên Google đổi thành hàm có tên, kết thúc 1797911691959. Tổng cộng 1 lượt A và 2 Google. Không dùng source dự án người dùng.
- Đã đọc mã trả về trước khi thử. Ghi hai phương án vào đúng hai worktree. Cả hai qua node --test ở cổng 58917 và 58918. Lần kiểm tra lại dùng 51632 và 51634. Áp dụng phương án A rồi hoàn tác đạt cả hai lần.
- Kiểm thử Rust trên repo tạm gồm monorepo, ngoài Git, từ chối đường dẫn cha, chặn bản cũ, sửa trước khi áp dụng, sửa sau khi áp dụng, hoàn tác và dọn worktree. Kiểm thử giao diện Chrome với dữ liệu mô phỏng ở 984 và 1664 px gồm chọn model, bỏ nội dung bàn giao, so sánh, xem trước, hủy gửi và hiển thị diff.
- Chưa thử đủ các môi trường npm, .NET, Cargo hay dự án nhiều file thật. Không có cơ chế gộp xung đột tự động. Không coi thử nghiệm trên CLI và Chrome là kiểm tra thủ công toàn bộ giao diện EXE.

Bản cập nhật tiếp theo đã mở rộng nhiều file, xác minh Google resume và chạy thử công cụ. Xem [biên bản đợt 3–4](AI-STUDIO-PHASE-3-4.md).
