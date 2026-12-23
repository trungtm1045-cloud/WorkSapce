# AI Studio trong WorkSpace 1.1.1

## Giao diện hiện hành

AI Studio dùng toàn bộ vùng nội dung và lấy bảng màu từ WorkSpace. Nút bốn góc cạnh nút mở bảng bên phải mở AI Studio toàn cửa sổ. Nhấn Esc để thoát. Nút phóng to ở thanh tab chỉ phóng to file hoặc trang Web. Trang bên ngoài tự quyết định màu nội dung.

Các tài liệu và prototype trước đây là bản tham khảo lịch sử. Đã bỏ giao diện cũ, so sánh, bàn giao, thử song song, thư viện dùng chung, điều phối, công cụ bot, MCP, chấm repo, tác vụ theo lịch và xuất/nhập gói cũ. Không xóa cơ sở dữ liệu cũ. Bản mới không tự chạy lịch cũ. Nếu dùng lại EXE cũ, bộ lập lịch của bản đó vẫn có thể chạy.

## Bắt đầu

- **New chat** mở phiên độc lập với thư mục. “Ẩn danh” ở đây chỉ có nghĩa là không gắn project. WorkSpace vẫn lưu lịch sử trên máy.
- Nhấn **+** cạnh Projects để chọn thư mục hoặc lấy từ Project Manager. Dùng **+** trên từng dòng để tạo hội thoại con. Liên kết thư mục và tên hiển thị lưu riêng trên máy, chưa đi kèm bản xuất lịch sử.
- Chọn **+** ở khung soạn để xem file UTF-8 tối đa 2 MB. Bôi đen phần muốn gửi rồi chọn chèn. Nếu không chọn đoạn nào, thao tác này chèn cả file trong giới hạn 8.000 ký tự. Kiểm tra khóa, mật khẩu và dữ liệu riêng trước khi gửi.
- Nút bên phải tiêu đề mở file hoặc web. Nhập URL đầy đủ hoặc localhost kèm cổng. Nội dung web không tự chuyển vào chat. Khi chuyển tab, trang có thể tải lại, nên lưu nội dung đang nhập trước.

## Hồ sơ và chi phí

- Mở menu tài khoản, chọn **Thêm tài khoản**, chọn Codex, Anti hoặc Claude và hoàn thành đăng nhập trên trình duyệt. Dùng đúng CLI đã cài trên Windows. WorkSpace không yêu cầu nhập mật khẩu vào khung chat.
- Tên tự động theo từng hãng từ A đến Z. Nhấn chuột phải vào tên đang dùng hoặc một dòng trong danh sách rồi chọn **Đổi tên**. Thao tác này chỉ thay đổi nhãn trên máy. Claude hỗ trợ lưu kết nối và đổi tên, chưa có chat hoặc danh sách model trong Studio.
- Codex A/B và Anti A giữ nguyên đường dẫn đăng nhập cũ. Codex dùng keyring và CODEX_HOME riêng. Anti B–Z và Claude A–Z dùng thư mục cấu hình theo hồ sơ. Nhiều hồ sơ có thể đăng nhập cùng một danh tính. Hạn mức phụ thuộc tài khoản thực tế.
- Trước khi chuyển đổi cấu trúc bảng phiên cũ, ứng dụng tạo bản sao SQLite `before-studio-profiles.sqlite` trong thư mục dữ liệu studio-v2. Bản này có thể chứa lịch sử trước khi xóa. Tránh mở lại EXE cũ với kho dữ liệu đã có hồ sơ mới.
- Đổi tài khoản vẫn giữ nguyên side chat, project, bản nháp, lịch sử và tab đang mở. Mỗi tài khoản dùng luồng riêng phía nhà cung cấp. Khi quay lại tài khoản cũ trong cùng chat, ứng dụng khôi phục luồng, model và mức suy luận của tài khoản đó.
- Rê chuột vào vòng hạn mức cạnh tài khoản để xem phần còn lại trong 5 giờ và 1 tuần. Nhấn vào vòng để xem thời gian còn lại và mốc đặt lại theo giờ địa phương. Nếu CLI báo chu kỳ khác, giao diện hiển thị riêng. Khi có nhiều nhóm cùng chu kỳ, vòng dùng nhóm còn ít nhất. Với hai hạn mức, cung ngắn phía trên là 5 giờ, cung dài phía dưới là 1 tuần. Một chu kỳ dùng cả vòng.
- Mỗi lượt hiển thị token đầu vào (in) và đầu ra (out). Khi mở Studio, ứng dụng tải bảng giá công khai từ [Models.dev](https://models.dev/) nếu cache đã quá 24 giờ. Chỉ tải danh mục, không gửi câu hỏi hoặc thông tin tài khoản. Đơn giá API theo triệu token được dùng để ước tính USD, có xét cache và ngưỡng ngữ cảnh khi có dữ liệu. Giá đã ghi cho lượt trước được giữ nguyên. Tổng và trung bình chỉ tính các lượt định giá được. Dấu — cho biết thiếu dữ liệu hoặc ID model không khớp. Ước tính này không thể hiện khoản bị trừ khỏi thuê bao.

## Memo và đổi tài khoản

1. Bấm tiêu đề cuộc trò chuyện → **Memo của chat**. Ghim tối đa 4.000 ký tự như mục tiêu, tệp đang sửa hoặc quyết định cần giữ. Memo được gửi kèm mọi câu hỏi của chat này cho tới khi xóa nội dung và lưu lại. Các chat khác kể cả trong cùng project không nhận memo.
2. Chọn tài khoản ở góc trái. Nếu có memo hoặc lượt cần bàn giao, kiểm tra bản xem trước. WorkSpace lấy các lượt hoàn tất từ lần gần nhất tài khoản đích tham gia. Giới hạn 12 lượt gần đây và khoảng 8.000 ký tự. Tin dài có thể bị rút gọn. Kiểm tra và sửa nội dung trước khi chuyển vì bộ lọc không nhận biết hết dữ liệu nhạy cảm.
3. Nhấn **Chuyển tài khoản**. Thao tác này kiểm tra danh tính và chuyển hồ sơ, chưa gửi câu hỏi. Bấm **Memo · Chờ gửi** để xem hoặc chỉnh phần chờ gửi. Lượt gửi tiếp theo bao gồm memo ghim và ngữ cảnh được duyệt. Phần chờ gửi được xóa sau khi có phản hồi thành công. Nếu đổi tài khoản lần nữa trước khi gửi, ứng dụng lập lại phần bàn giao theo tài khoản mới.
4. Khi quay lại tài khoản cũ, các nội dung đã gửi trước đây vẫn có thể còn trong luồng của nhà cung cấp. Xóa memo chỉ ảnh hưởng các lượt gửi sau. Nội dung bổ sung có thể làm tăng số token đầu vào.
5. Cần hoàn tất, hủy hoặc xử lý các lượt đang chờ trước khi chuyển. Hồ sơ đã liên kết mà đổi danh tính sẽ bị từ chối. Chuyển tài khoản chỉ khả dụng với Codex và Anti.

Memo và phần chờ gửi được bảo vệ bằng Windows DPAPI trong SQLite. Xóa chat cũng xóa memo, thông tin liên kết và ngữ cảnh chờ gửi của chat đó khỏi các bảng đang dùng.

## Quản lý chat và project

- Chuột phải vào chat để đổi tên hoặc xóa. Có thể thao tác từ tiêu đề phiên hiện tại. Xác nhận xóa sẽ xóa bản ghi cục bộ và dữ liệu sử dụng liên quan. Hãy hủy lượt đang chạy hoặc xếp hàng trước. Việc này không xóa dữ liệu phía nhà cung cấp, nhật ký CLI hay bản sao lưu.
- Chuột phải vào project để đổi tên, chọn 1 trong 24 biểu tượng và 8 màu, ghim hoặc gỡ. Ghim project khác sẽ thay ghim hiện tại. Gỡ project chỉ bỏ liên kết trong Studio, giữ file và chuyển chat về Gần đây.
- Rê chuột vào tên dài để xem chữ chạy và chú thích bên phải.

## Model và mức suy luận

Danh sách model được tải theo hồ sơ ở lần mở đầu tiên khi có kết nối và lưu cục bộ. Nếu chưa có dữ liệu, ứng dụng thử lại ở lần mở tiếp theo. Trong **Cài đặt → Tự cập nhật model AI Studio**, bật công tắc để kiểm tra lại cả danh sách đã có mỗi lần mở ứng dụng. Mặc định tắt. Nút ↻ trong bộ chọn tải lại riêng hồ sơ hiện tại. Nếu cập nhật thất bại, danh sách cũ được giữ lại.

Chọn model rồi kéo thanh mức suy luận nếu nhà cung cấp trả nhiều mức tương thích. Nhấn **Áp dụng** để dùng trong cuộc trò chuyện đang mở. Chỉ có một nút chọn model. Thanh mức hiển thị trong menu, màu xanh chạy tới tâm nút trượt. Kéo tự do, thả để chọn mức gần nhất hoặc dùng phím mũi tên. Anti gộp các biến thể có hậu tố mức của cùng một model vào một dòng và gửi ID gốc ứng với mức đã chọn. Không giả định model nào cũng có thanh mức.

## Giới hạn

Chat chỉ gửi văn bản. Auto approve và Full action chưa cấp quyền thực thi. Enter gửi, Shift+Enter xuống dòng. Có thể đổi sang Ctrl+Enter trong menu tiêu đề.


## Grok Build và DeepSeek Harness (native)

AI Studio nhận diện ứng dụng/CLI được cài cục bộ, không hiện trạng thái đăng nhập hoặc hạn mức giả. Khi chọn mở, ứng dụng chạy client chính hãng trong thư mục dữ liệu riêng, không tự gửi prompt, không cài đặt hay đọc credential. Chưa hỗ trợ chat thống nhất, model picker, quota hoặc bàn giao context cho hai hãng này.

- Grok Build: [hướng dẫn cài đặt](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/01-getting-started.md). Mở CLI, đăng nhập OAuth trình duyệt nếu client yêu cầu. WorkSpace dùng GROK_HOME riêng để tránh đổi session Grok đang có.
- DeepSeek Harness: [bản cài chính hãng](https://github.com/deepseek-ai/deepseek-harness/releases). Ưu tiên app desktop; nếu chỉ có CLI, mở Harness bằng profile web cục bộ. Điền API key trong client chính hãng nếu được yêu cầu; các lượt gọi model có thể tính phí.

Cả hai hỗ trợ ACP (`grok agent stdio`, `dsh --profile acp`), nhưng cần adapter có xác minh danh tính, từ chối quyền mặc định, cấu hình giới hạn tool và kiểm thử trên tài khoản được cho phép trước khi gắn với luồng chat Studio.

## Nhận diện nhà cung cấp

WorkSpace là ứng dụng độc lập, không thuộc các nhà cung cấp AI và không tuyên bố được tài trợ hoặc bảo trợ. Tên sản phẩm chỉ nhận diện client tương ứng. Biểu tượng ứng dụng được lấy từ client đã cài trên chính máy Windows người sử dụng; không nhúng hình nhái, không tải URL logo khi chạy. Nếu chưa cài hoặc không lấy được icon, giao diện hiện nhãn chữ trung tính. Quyền đối với nhãn hiệu và icon thuộc các chủ sở hữu tương ứng. Khi phát hành công khai, kiểm tra quy định và xin phép nếu cần: [OpenAI](https://openai.com/brand/), [Google](https://about.google/brand-resource-center/guidance/), [DeepSeek](https://github.com/deepseek-ai/awesome-deepseek-integration/blob/main/docs/_logo%20svg/guidelines.md), [Anthropic](https://www.anthropic.com/legal), [xAI](https://x.ai/).

## Bot Chat (hồ sơ trình duyệt)

Đặt tên và thêm nhiều hồ sơ Bot Chat riêng. Dot, Claude Duet, Gemini Spark và Meta Muse được mở bằng cửa sổ Chrome hoặc Edge thông thường, tại địa chỉ chính hãng. Spark cần chọn Agent trong Gemini. Mỗi ID hồ sơ và hãng có thư mục dữ liệu trình duyệt riêng dưới dữ liệu ứng dụng cục bộ. Hai hồ sơ khác nhau không tự dùng chung phiên đăng nhập; đăng nhập ở trình duyệt do người dùng thực hiện. WorkSpace không đọc cookie, token, mật khẩu, lịch sử hay nội dung chat. Xóa tên hồ sơ trong giao diện chỉ bỏ liên kết, **không xóa dữ liệu trình duyệt**. Cần quản lý dữ liệu này trên máy nếu không dùng nữa.

Grok Bot là ứng dụng khác Grok chat. Nếu có Bot ID phù hợp và giao thức chính hãng đã đăng ký, WorkSpace mở URL deep link tạo bản nháp trống, không tự gửi. Nếu không, mở [trang thiết lập Grok Bot](https://grok.com/product/bot). Native app quản lý tài khoản riêng: phải chọn đúng tài khoản thủ công, không đảm bảo tách nhiều tài khoản. Bot Chat không đưa nội dung vào luồng chat SQLite/CLI của Studio, không báo quota hoặc tự gửi prompt.

## Logo hãng AI

Studio hiển thị icon chính hãng trích từ ứng dụng đã cài khi có thể. Khi Claude, DeepSeek hoặc Grok chưa có icon app, owner có thể đặt PNG logo cá nhân đã có quyền sử dụng vào `%LOCALAPPDATA%\com.modozu.workspace\provider-icons\claude.png`, `deepseek.png`, `grok.png` (chính xác tên này; launcher dựa trên thư mục app local của Tauri tại runtime). File PNG tối đa 256 KiB, mỗi chiều từ 1 đến 512 pixel, không symlink/reparse point; hình sai chuẩn bị bỏ qua. Không tải icon từ mạng tự động, không kèm logo bên thứ ba trong Git hay bộ cài. Logo là nhãn nhận diện hãng, không xác nhận quan hệ hợp tác; các quyền đối với nhãn hiệu thuộc chủ sở hữu tương ứng. Chỉ dùng artwork có nguồn hợp lệ và không phân phối bản cá nhân nếu chưa được phép.