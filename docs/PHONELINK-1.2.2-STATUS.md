# PhoneLink 1.2.2 • Đợt 0–6

[Thiết kế và lộ trình](PHONELINK-REMOTE-DESKTOP.md) · [Prototype](PHONELINK-PREVIEW.html)

Bản thử 1.2.2, Android versionCode 122. Xem **Đợt 6** ở cuối trang để biết kết quả đóng gói và đo hiệu năng mới nhất. Các mục bên dưới ghi lại tình trạng tại thời điểm từng đợt. Nghiệm thu thực địa vẫn mở.

## Đợt 0

- Windows Graphics Capture báo hỗ trợ, có mfplat.dll. GPU Intel(R) Graphics, driver 32.0.101.7088. Chưa xác nhận encode phần cứng.
- WebCodecs H.264 với dữ liệu nhân tạo giải mã đủ 150 khung qua năm cấu hình. Thử số khung và kích thước, không đo FPS duy trì. Dùng H.264 làm ứng viên, JPEG dự phòng. Chưa chốt transport trước khi đo trên hai mạng.
- Tailscale báo Windows đang chạy và một Android online. Trước đổi mạng, ping Direct 4/4, 61, 120, 126, 53 ms. Sau khi người dùng chuyển điện thoại sang 4G/5G, ping qua DERP(sin) 8/8, 133, 112, 271, 118, 118, 120, 132, 129 ms. Trung vị 124,5 ms. Đây là Tailscale ping, chưa đo được thông lượng hoặc độ trễ truyền ảnh PhoneLink. Chưa xác nhận firewall cho TCP ứng dụng, capture trên WebView2 thật hay giải mã MediaCodec trên Android.

## Đợt 1

- PC hiển thị trạng thái, tên thiết bị, IP và cổng, HTTPS/WSS, RTT khi có. Phân biệt card theo tên Tailscale với các IP khác trong 100.64.0.0/10. Đây là dấu hiệu, không chứng minh đăng nhập hoặc Direct/Relay. Vẫn yêu cầu chọn card và mở phiên thủ công.
- Nhớ IP/cổng VPN theo hồ sơ trong kho Windows hiện có. Khi mở lại ưu tiên cổng VPN cũ trên cùng IP, nếu bận thì xem cổng thực tế. Giữ cấu hình LAN.
- Android giữ địa chỉ LAN và VPN trong Vault của PC đã ghép. Không nhập lại nếu endpoint cũ còn đúng. Thiết bị nâng cấp chỉ có một địa chỉ cũ, cần xác minh địa chỉ còn thiếu lần đầu.
- Không tự tìm LAN khi đang dùng VPN. Lỗi kết nối VPN có tối đa 5 lần thử lại mỗi chu kỳ ở từng luồng. Nền chờ đổi mạng hoặc trở lại ứng dụng. Khi đang mở có thể chọn lại địa chỉ. Lỗi xác minh chứng chỉ dừng chu kỳ. Không tự mở phiên điều khiển.

## Đợt 2 • Remote Desktop chỉ xem

1. Bật quyền Màn hình cho thiết bị Android đã ghép. Khi đang kết nối, chọn Remote Desktop trên Android, chọn mức chất lượng rồi nhấn Xem màn hình PC.
2. Trên PC giữ trang PhoneLink mở. Kiểm tra tên thiết bị và chọn màn hình hoặc cửa sổ trong trình chọn WebView2. Yêu cầu chờ tối đa 45 giây, quyền xem tối đa 5 phút. Từ chối hoặc dừng ở PC hay Android. Không lưu quyền, không điều khiển chuột hoặc truyền âm thanh.
3. Dùng hai ngón tay phóng to, kéo để di chuyển, Xoay để xem ngang, Vừa để đặt lại, Mức để đổi cấu hình. PC cũng có bộ chọn. Số FPS Android hiển thị là nhịp giải mã mẫu, không phải cam kết tốc độ.
4. Dùng getDisplayMedia trên PC, JPEG qua một kết nối HTTPS có ghim chứng chỉ. Android đọc khung có tiền tố độ dài, tối đa 2 MiB và 1920 × 1080. PC lưu khung mới nhất. H.264 phần cứng chưa triển khai. Tự động dùng 360p/15 khi RTT đồng bộ trên 100 ms, còn lại 720p/30. Mức đặt là trần, không phóng lớn nguồn có kích thước thấp hơn.
5. Kết thúc khi rời PhoneLink, thu hồi phiên, Android chuyển nền hoặc desktop Windows không còn là desktop tương tác thông thường. Cần nghiệm thu các điều kiện này trên thiết bị thật. Phiên chỉ xem không tái sử dụng quyền bàn di chuột.


## Đợt 3 • Điều khiển có mặt tại PC

1. Bật quyền Màn hình và Điều khiển trong hồ sơ Android đã ghép. Trên PC chọn chia sẻ **toàn màn hình**. Nếu chỉ chia sẻ cửa sổ, WebView2 không trả loại nguồn hoặc thiếu quyền thì chỉ xem được. Client đợt 2 vẫn dùng giao thức xem cũ.
2. Trên Android bấm **Xin điều khiển**. PC có 30 giây để đối chiếu thiết bị, màn hình và bấm **Cho phép chuột và bàn phím**. Với nhiều màn hình trùng độ phân giải, PC phải chọn đúng tên và vị trí. Không tự ghép theo độ phân giải nếu có nhiều lựa chọn. Đây là xác nhận thủ công, WebView2 không chứng minh được tên màn hình đích. Nếu không khớp kích thước, dừng và chọn lại.
3. Chạm để nhấp trái, giữ từ 500 ms rồi thả để nhấp phải, vuốt để kéo thả. Kéo được gửi thành một thao tác hoàn chỉnh lúc nhấc tay. Hai ngón để cuộn, chụm để zoom. Nút Chạm chuyển qua Touchpad (di con trỏ cục bộ và gửi lúc nhấc tay) và Kéo ảnh (pan cục bộ).
4. Bấm **Gõ** để gửi một dòng Unicode tối đa 512 ký tự vào cửa sổ đang có focus. Phím hỗ trợ gồm Enter, Esc, Tab, Backspace, phím mũi tên, Ctrl+A/C/V/Z/S, Shift+Tab, Alt+Tab. Ctrl+V sử dụng clipboard Windows. Không hỗ trợ giữ phím vô thời hạn hay phím Win. Thao tác lên cửa sổ WorkSpace bị chặn để bảo vệ bước duyệt.
5. **Trả quyền** trên Android hoặc **Dừng điều khiển** trên PC để quay về chỉ xem. **Đổi màn** kết thúc phiên cũ, gửi yêu cầu xem mới và yêu cầu PC chọn lại. Muốn điều khiển phải xin lại. Thời hạn không vượt quá phiên xem 5 phút.
6. Luồng view2 gửi trạng thái và số khung. Rust kiểm tra quyền, thiết bị, phiên, màn hình, thứ tự, tuổi khung dưới 1,2 giây và focus cho bàn phím. Android không xếp hàng dài thao tác. Không tự phát lại lệnh chưa xác nhận. Nhập liệu Windows sử dụng SendInput, không nâng quyền hay điều khiển màn hình khóa/UAC. Quyền điều khiển cả màn hình có ảnh hưởng đến ứng dụng và dữ liệu trên PC, chỉ duyệt điện thoại tin cậy.

## Kiểm thử

- PASS tools/phonelink.test.cjs với dữ liệu giả lập, gồm thay/mất card, PC 1280/960, Screen, Studio, Developer, Quick Share VI/EN.
- PASS tools/i18n.test.cjs và tools/phonelink-presets.test.cjs.
- PASS tools/phonelink-video.test.cjs sau khi sửa máy chủ fixture để trả cả tài nguyên ngôn ngữ và CSS. Bài này kiểm tra trình xem trên Chrome, không thay thế Android.
- PASS kiểm tra Java với Android API 35 và RouteTest bằng JVM trong thư mục tạm. Không tạo DEX/APK. Có cảnh báo Java 8 và API deprecated.
- PASS Get-WorkspaceVersion, git diff --check, cú pháp JS và parse Rust. PASS cargo check --tests --locked --offline với profile preview, còn cảnh báo rustls. Chưa chạy cargo test hoặc đóng gói EXE/APK.

- PASS tools/phonelink-view.test.cjs với canvas tự tạo thay cho trình chọn thật, kiểm tra phê duyệt, JPEG, 360p → 720p, dừng và từ chối. RouteTest kiểm tra thêm heartbeat, kích thước, header JPEG, dữ liệu cắt ngắn.

## Nghiệm thu tiếp

1. Tailscale đã kết nối. Kiểm tra ghép PhoneLink Android qua LAN, đóng phiên giữ hồ sơ.
2. Chọn Tailscale trên PC, mở phiên VPN, chuyển Android sang dữ liệu di động, chọn Kết nối PC, nhập IPv4:cổng. Xác nhận RTT và tệp mẫu hai chiều. Ghi Direct/Relay từ Tailscale nếu có.
3. Tắt VPN rồi bật lại, thử quá thời gian chờ, kiểm tra không chuyển LAN ngầm. Chuyển lại LAN thủ công, kiểm tra đúng IP và quyền. Thử đổi hồ sơ, sai chứng chỉ và cổng bận trên thiết bị thử.
4. Sau khi được phép build, chạy test Rust và kiểm tra EXE/APK mới. Bản cũ chỉ kiểm chứng được đường mạng. Chọn cửa sổ mẫu trên WebView2, thử 30 phút qua nhiều lượt cấp quyền 5 phút và đồng thời truyền tệp. Kiểm tra mất mạng, khóa Windows, thu xuống khay, đổi chất lượng và giới hạn RAM. Đo thực tế trước khi chốt nghiệm thu.

### Đợt 3

- RouteTest JVM qua 2.178 phép ánh xạ tọa độ mô phỏng, kiểm tra ngoài ảnh, header view2, kích thước và dữ liệu hỏng. Đây không phải 2.178 thao tác trên Windows thật.
- Chrome với màn hình mẫu qua chọn giữa hai đích cùng độ phân giải, duyệt, trả quyền và từ chối, kiểm tra bản dịch và hồi quy PhoneLink.
- Chưa build, chưa chạy cargo test, chưa phát input thật. Khi nghiệm thu cần thử Notepad với “Mã phòng ban”, hai màn hình có DPI khác nhau và tọa độ âm, chuyển focus khi đang gửi, khóa màn hình, rút mạng lúc kéo hoặc dùng phím tắt, thu hồi rồi xin lại quyền. Kiểm tra không còn động tác cũ, không kẹt phím, không chọn nhầm màn hình.

## Đợt 4 · Truy cập khi vắng mặt

Đã triển khai ở source 1.2.2 (Android 122). Chưa nghiệm thu trên thiết bị thật. Chỉ phát hành chế độ duyệt từng phiên nếu chưa qua các bài kiểm tra quyền.

1. Khi còn ở PC, kết nối Android đã ghép, bật quyền Màn hình. Muốn điều khiển phải bật thêm quyền điều khiển. Dùng đúng phiên mạng sẽ dùng lúc rời PC. Đóng hoặc tạo lại phiên PC sẽ mất quyền tạm.
2. Trên Android 11 trở lên có sinh trắc học mạnh, chọn **Chuẩn bị truy cập khi vắng mặt**. Nhập 10 ký tự trên Android vào trang PhoneLink của PC trong 2 phút. Mã đối chiếu khóa công khai của thiết bị có thể lặp lại. Mã này không thay thế xác minh khi kết nối.
3. Chọn 15, 30 hoặc 60 phút. Mặc định chỉ xem. Nếu cho phép chuột và bàn phím, chọn đúng màn hình đích và chia sẻ toàn màn hình đó. Khi hai màn hình cùng độ phân giải, cần đối chiếu vị trí thủ công.
4. Giữ PC mở khóa, không ngủ, trang PhoneLink vẫn hiển thị. Không để PC mở khóa ở nơi người khác có thể tiếp cận. Không có dịch vụ mở khóa hay tự khởi động lại quyền. Khay hiện ON khi chờ, LIVE khi có luồng. Khi chờ, nguồn chia sẻ còn mở nhưng track bị tắt và không gửi khung hình.
5. Mỗi lần bấm **Xác minh và kết nối**, Android dùng khóa Android Keystore với xác thực sinh trắc học mạnh để ký yêu cầu một lần (40 giây). Mỗi phiên xem tối đa 5 phút và không gia hạn quyền ban đầu. Dừng xem trên Android vẫn giữ quyền tạm. Muốn kết thúc hẳn, chọn thu hồi trên Android, PC hoặc menu khay.
6. PC dừng điều khiển sẽ hạ xuống chỉ xem cho thời gian còn lại. Rời trang, thu xuống khay, khóa PC, quyền không còn hợp lệ, hết giờ hoặc mất nhịp 5 giây sẽ thu hồi. Nhật ký phiên ghi cấp quyền, kết quả kiểm tra chữ ký và thu hồi, không chứa ảnh, phím hay mã xác nhận. Không bảo đảm lịch sử tồn tại sau khi đóng phiên.

### Nghiệm thu còn lại

- Thử hai thiết bị thật trên Wi-Fi và 4G/5G qua Tailscale. Kiểm tra WebView2 cho phép chọn đúng nguồn, chờ và bật lại track. Xem xét độ trễ khi đổi mạng.
- Hủy sinh trắc học, thêm vân tay mới, thử khóa khác, thử lại chữ ký cũ, hết thời gian và thay thiết bị. Xác nhận không nhận hình hay điều khiển. Kiểm tra khi mất kết nối trước và sau xác thực.
- Trong khi kéo chuột, thử khóa Windows, UAC, rút quyền, thu khay, ẩn trang, đổi màn hình, kết thúc Android. Không kẹt phím, không tự nối lại quyền điều khiển. Kiểm tra giới hạn 5 phút và 15/30/60 phút, chỉ báo khay, nhật ký và quên thiết bị.
- Kiểm tra tự động hiện có gồm Chrome với nguồn canvas và IPC giả lập, JVM kiểm tra định dạng yêu cầu và khóa công khai, cargo check --tests. Test Rust về chữ ký hết hạn, sai phiên, phát lại và hạ quyền mới được kiểm tra biên dịch, chưa thực thi.

## Đợt 5 · Quản lý project từ Android

Source 1.2.2, Android 122. Mặc định danh sách chia sẻ rỗng. Không thay đổi quyền truy cập khi vắng mặt của đợt 4.

1. Ghép Android và kết nối LAN hoặc VPN. Trên PC mở PhoneLink → Quản lý project từ xa. Chọn đúng tên và đường dẫn rồi bấm Chia sẻ. Tối đa 12 project. Tên project sẽ xuất hiện trên điện thoại.
2. Android hiển thị trạng thái, phiên ngoài, số file thay đổi và số commit chậm/đi trước từ Git cục bộ. Cập nhật Git khi chia sẻ và khoảng mỗi phút, dùng kết quả fetch sẵn có. Không có dữ liệu hiện dấu gạch hoặc thông báo chưa rõ.
3. Mỗi project có tối đa 10 sự kiện gần nhất gồm thời gian, mức log và nhãn cố định cho lỗi cổng, kết nối, build, lắng nghe hoặc thoát. Nội dung khác bị ẩn. Không gửi dòng gốc, URL, tên nhánh, đường dẫn, biến môi trường hay lệnh chạy.
4. Để nhận yêu cầu, tích Cho phép yêu cầu thao tác riêng cho từng project. Chọn Chạy, Dừng hoặc Khởi động lại trên Android rồi xác nhận. Trên PC kiểm tra tên, đường dẫn, thao tác và duyệt trong 30 giây. Chỉ một yêu cầu chờ tại một thời điểm. Duyệt là chấp nhận thực hiện, theo dõi trạng thái project để biết kết quả.
5. Phiên ngoài chỉ được xem. Đang build, đang chuyển trạng thái hoặc chạy nhóm sẽ chặn yêu cầu. Restart chỉ chạy tiếp sau khi nhận xác nhận dừng thành công. Không tự gửi lại khi mất mạng. Không có shell từ xa. Quyền đợt 4 không thay thế phê duyệt project trên PC.
6. Thu hồi từng project, đổi thiết bị, rời trang, ẩn cửa sổ hoặc đổi cấu hình project sẽ dừng chia sẻ. Bản chụp phía Rust hết hiệu lực sau 6 giây thiếu cập nhật. Android cập nhật theo chu kỳ lấy trạng thái. Thu hồi không tự dừng tiến trình đang chạy.

### Kiểm tra và giới hạn

- Chrome với dữ liệu giả lập kiểm tra lọc log, quyền mặc định, từ chối, duyệt hai lần, phiên ngoài, restart thành công/thất bại, thay lệnh giữa chừng, đổi thiết bị và rời trang. Đã kiểm tra hồi quy PhoneLink, trình xem và bản dịch.
- Java kiểm tra kiểu với Android SDK 35 và chạy RouteTest hiện có. Rust cargo check gồm mã kiểm thử. Chưa chạy cargo test, chưa tạo EXE/APK.
- Nghiệm thu thật sau build với project mẫu trên LAN và Tailscale 4G. Kiểm tra từ chối, hết 30 giây, thu khay, mất mạng sau khi gửi, mất quyền giữa lúc restart, log chứa dữ liệu riêng và hai project trùng tên. Không dùng project production để thử.

## Đợt 6 · Điều tiết luồng và bản thử

### Cách theo dõi

- PC hiển thị mức yêu cầu và các bộ đếm riêng gồm FPS, Mbps JPEG ghi thành công vào kết nối và số khung bị thay thế khi chờ gửi. Số khung bỏ tính trong khoảng lấy mẫu gần nhất. Không tính header, TLS và VPN vào Mbps.
- Android hiển thị kích thước ảnh, tốc độ giải mã đưa lên giao diện, Mbps JPEG nhận được và khung bỏ khi giao diện bận. Dùng lại bộ đệm JPEG trong một phiên, tối đa 2 MiB, kiểm tra độ dài và biên JPEG trước khi giải mã. Chỉ cho phép một lần cập nhật ảnh chờ trên UI.
- Tự động bắt đầu ở 720p30 hoặc 360p15 khi RTT trên 100 ms. Giảm mức khi đường ghi bận, vượt ngân sách dữ liệu hoặc có nhiều khung bị thay thế. Cần bốn mẫu tốt liên tiếp mới tăng một mức. Nếu chưa có RTT, không tự tăng mức.
- Năm mức thủ công giữ trần độ phân giải và tốc độ yêu cầu. Điều chỉnh chất lượng JPEG và giãn nhịp theo ngân sách mềm 2/5/9/15/24 Mbps tương ứng. Không bảo đảm mức FPS hoặc bitrate cố định. Khi liên tiếp nhận ảnh giống nhau, giảm về khoảng 5 FPS, tiếp tục cập nhật dấu khung cho điều khiển.
- Chưa truyền âm thanh hệ thống PC → Android. Không cấp thêm quyền micro. Hồi quy âm thanh hướng Android → PC không chứng minh chiều ngược lại. AVC chỉ được thử trên dữ liệu giả lập. Phiên PC → Android dùng JPEG qua HTTPS.

### Kết quả tự động

- Intel Core 7 150U, 12 luồng logic. Chrome headless tắt GPU, nguồn canvas 1280 × 720, mức 30 FPS, IPC giả lập. Trong lúc Cargo đang build, đo 5,2 FPS / 1,97 Mbps khi tĩnh và 20,7 FPS / 8,00 Mbps khi thay đổi. 77 mẫu gọi canvas.toBlob có p50 13,6 ms, p95 36 ms. Đây là thời gian tạo JPEG, chưa đo độ trễ đầu vào đến hình phản hồi. Không suy ra FPS trên 4G từ phép thử này.
- tools/phonelink-budget.test.cjs kiểm tra 300 khoảng điều chỉnh giả lập, hạ mức, giữ ổn định rồi tăng, giảm nhịp khi ảnh tĩnh và giải phóng nguồn. Kiểm tra riêng 5 cấu hình AVC trong Chrome chỉ xác nhận số khung giải mã.
- cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --profile preview --bin workspace --test phone_browser -j 3. Binary workspace 92 đạt, 8 bỏ qua. phone_browser 43 đạt, 4 bỏ qua. Có test dùng chung. Còn cảnh báo rustls.
- JVM RouteTest đạt, gồm tái sử dụng bộ đệm sau khung lớn, heartbeat, khung ngắn hỏng và 2.178 trường hợp tọa độ. ACL 56 lệnh đạt. Hồi quy Chrome kiểm tra màn hình, project, Quick Share, Studio, kết nối, bản dịch.
- Chưa đo pin, nhiệt, GPU, CPU / RAM hai đầu khi truyền thật, jitter, độ trễ điều khiển qua Tailscale và chuyển Wi-Fi sang 4G. Cần so sánh trên cùng nội dung, độ sáng, tuyến mạng và thời lượng. Thử từng mức trong tối đa 5 phút mỗi phiên, ghi cả số liệu PC và Android. Chưa xác nhận 1080p60 trên máy thật.

### Trước khi phát hành

Bản này dành để kiểm thử cá nhân. Thử chế độ duyệt từng phiên trước. Chưa bật truy cập khi vắng mặt mặc định. Chỉ thử quyền này trên PC đang được giám sát cho đến khi hoàn thành checklist đợt 4. Khi quay về bản cũ, dừng chia sẻ và thoát qua khay trước khi thay EXE. Giữ bản sao dữ liệu trước khi đổi APK vì Android có thể yêu cầu gỡ ứng dụng khi hạ versionCode và thao tác đó xóa dữ liệu ghép máy.
