# PhoneLink 1.0.0 — Hướng dẫn sử dụng trong WorkSpace

**Windows · Android Personal mã 100 · Quick Share web · iPhone thử nghiệm**

PhoneLink kết nối một điện thoại với WorkSpace để trao đổi dữ liệu và sử dụng một số chức năng của điện thoại từ máy tính. PC mở phiên trên địa chỉ mạng anh chọn. Điện thoại kết nối tới địa chỉ đó. Mỗi lần chỉ có một phiên hoạt động.

[Ghép nối](#ghep) · [Mạng](#mang) · [Chia sẻ](#gui) · [Thư viện](#tep) · [Chạy nền](#nen) · [Thông báo](#bao) · [Điều khiển](#live) · [Lập trình](#dev) · [Quyền](#quyen) · [Xử lý lỗi](#loi) · [Kiểm thử](#test)

## Chọn cách kết nối

| Nhu cầu | Quick Share trên trình duyệt | Ứng dụng Android | Ứng dụng iPhone thử nghiệm |
|---|---|---|---|
| Dùng ngay, không cài ứng dụng | Chrome hoặc Safari | Cần APK | Cần tự build trên Mac |
| Thời gian | 15 phút từ lúc tạo QR, kể cả chờ duyệt | Lưu ghép nối | Lưu ghép nối trong Keychain |
| Văn bản và tệp | Gửi hai chiều, từng tệp | Nhiều tệp, ZIP, hàng đợi, truyền tiếp | Từng tệp tối đa 16 MiB |
| Duyệt thư mục, sao lưu | — | Có, theo thư mục được cấp | — |
| Pin, thông báo, nhạc, chạy nền | — | Có | — |
| Xem hình | — | Màn hình hoặc camera | Chỉ cửa sổ PhoneLink qua ReplayKit |
| Điều khiển hai chiều, mic, VPN riêng | — | Có, cần cấp quyền | — |

Dấu **—** chỉ chức năng chưa hỗ trợ trong chế độ đó. Với iPhone dùng ngay, chọn Quick Share. Bản native mới có [mã nguồn và hướng dẫn Xcode](../mobile/ios/README.md), chưa có IPA được kiểm thử trên máy thật.

<a id="ghep"></a>
## 1. Cài đặt và ghép nối lần đầu

Thoát WorkSpace cũ từ khay hệ thống. Giải nén toàn bộ **WorkSpace-PhoneLink-1.0.0-Personal.zip** vào cùng thư mục và chạy **WorkSpace.exe**. Giữ các tệp chữ ký và APK cạnh EXE để dùng chức năng cập nhật điện thoại.

Khi thay bộ 1.0.0 bằng bản cùng số phiên bản, thoát WorkSpace từ khay hệ thống và giải nén vào thư mục mới. Cài trực tiếp APK đi kèm trên Android. Trình cập nhật so sánh phiên bản nên có thể báo đã mới nhất. Đối chiếu SHA-256 trong release.json để nhận diện đúng bộ.

### Gửi nhanh bằng QR

1. Kết nối hai máy vào cùng mạng riêng. Mở **PhoneLink** trên PC, chọn IPv4 của card mạng đang dùng.
2. Chọn **Quick Share · QR 15 phút**. Dùng camera điện thoại quét QR rồi mở trang trong trình duyệt. Nếu gặp cảnh báo chứng chỉ, chỉ tiếp tục khi xác minh được đúng PC. Nếu không xác minh được, đóng trang.
3. So mã trên hai màn hình. Chỉ duyệt trên PC khi mã khớp. Giữ trang mở trong lúc truyền.
4. Gửi thử một dòng văn bản, sao chép ở máy nhận rồi gửi thử một ảnh theo chiều ngược lại. Chọn **Đóng phiên** khi xong.

QR chứa thông tin truy cập. Tránh chụp hoặc gửi QR qua nhóm chat. Danh sách thiết bị gần đây chỉ giúp nhận diện tên và thời gian. Lần dùng web tiếp theo cần quét lại.

### Ghép thiết bị để dùng hằng ngày

1. Cài **PhoneLink-1.0.0.apk** trên Android. Bản Personal cùng khóa có thể cài đè. Nếu hệ thống chặn cài đặt, kiểm tra nguồn và chữ ký trước khi xử lý tiếp.
2. Trên PC chọn **＋ Ghép Android / iPhone**. Trong ứng dụng Android chọn **Quét mã QR**. Với bản iPhone thử nghiệm có thể quét trực tiếp hoặc chọn ảnh QR ghép trong Photos.
3. Kiểm tra mã ở cả hai đầu rồi duyệt trên PC. QR ban đầu có hạn 15 phút. Sau khi duyệt, kiểm tra tên thiết bị và trạng thái kết nối. Trên Android, thử xem mức pin trên PC.
4. Lần sau chọn đúng hồ sơ trong **Thiết bị đã ghép**. WorkSpace nhớ tối đa 8 hồ sơ và có thể mở lại phiên LAN khi khởi động. Đóng phiên trước khi đổi thiết bị hoặc dùng QR tạm. Trong **Tên và quyền**, chọn **Tự kết nối LAN khi mở WorkSpace** rồi **Lưu thay đổi**. Đóng phiên tạm thời hoặc chuyển VPN vẫn giữ lựa chọn này.

<a id="mang"></a>
## 2. Chọn mạng và kiểm tra đường truyền

| Tình huống | Thao tác |
|---|---|
| Wi-Fi hoặc Ethernet | Hai máy cần liên lạc được với nhau. Chọn IP PC thuộc mạng điện thoại truy cập được. **Tìm thiết bị** dùng mDNS để tìm dịch vụ trong LAN. |
| Đổi IP hoặc Wi-Fi | Trên PC chọn **Làm mới**, mở phiên trên IP mới. Trên điện thoại chọn **Đổi địa chỉ PC**, nhập IP và cổng đang hiển thị. |
| Cáp USB Android | Bật **Chia sẻ mạng qua USB**, làm mới danh sách card trên PC, chọn IPv4 mới rồi mở lại phiên. Nếu điện thoại chưa tìm thấy PC, nhập địa chỉ thủ công. |
| Hai mạng khác nhau | Ghép Android qua LAN trước. Đóng phiên, giữ hồ sơ và kết nối hai máy vào cùng VPN riêng. Trên PC chọn **Qua Internet · VPN riêng → Mở qua VPN**. Trên Android chọn **Đổi địa chỉ PC · USB / Wi-Fi / VPN**, nhập IP:cổng, bỏ tiền tố https://. |

VPN yêu cầu card phù hợp dải 100.64.0.0/10. Kiểm tra tên card vì nhà mạng cũng có thể dùng dải này. Phiên VPN cần mở lại thủ công, không quảng bá mDNS. PhoneLink chưa có máy chủ chuyển tiếp Internet. Không cần mở cổng trên router.

Trong **Chẩn đoán → Kiểm tra**, đối chiếu IP, cổng, trạng thái và thời điểm liên lạc cuối. Khi thấy PC đã mở phiên, hãy kiểm tra thêm điện thoại có trực tuyến hay chưa.

<a id="gui"></a>
## 3. Văn bản, ảnh và tệp

### Clipboard và liên kết

- Trên PC nhập văn bản hoặc **Dán từ clipboard**, kiểm tra nội dung rồi chọn **Gửi văn bản**. Trên Android dùng **Sao chép** hoặc **Mở liên kết**. Để gửi ngược lại, dán và xác nhận gửi trên Android.
- Với ảnh đã sao chép, chọn **Gửi ảnh đã sao chép** trên PC hoặc **Gửi ảnh clipboard** trên Android. Kiểm tra nội dung trước khi gửi, nhất là ảnh chụp màn hình.
- **Lịch sử văn bản trong phiên** giữ tối đa 12 mục. PC cho tìm kiếm, bấm để sao chép và ghim tối đa 5 mục. Xóa lịch sử sẽ xóa cả mục ghim và văn bản đang chia sẻ. **Gỡ văn bản** dùng để ngừng chia sẻ nội dung hiện tại.
- Trên iPhone thử nghiệm, bảng chia sẻ tạo bản nháp. Mở PhoneLink để kiểm tra và xác nhận gửi. Bản nháp quá 15 phút bị loại khi ứng dụng kiểm tra lại.

### Gửi từ Windows

Chọn **Chọn file** hoặc **Chọn thư mục**, hoặc kéo thả vào vùng gửi. Xem lại danh sách trước khi điện thoại tải. Trên Android chọn **Lưu file** và vị trí đích. **Gỡ file** dừng cung cấp mục đó. Bản đã tải vẫn còn ở máy nhận.

Để gửi từ Explorer, bật **Windows Explorer** trong PhoneLink. Bấm phải tệp hoặc thư mục → **Gửi đến PhoneLink**. Nếu thiếu mục này trên Windows 11, mở **Show more options**. Menu khay hệ thống cũng cho mở QR hoặc chọn nhiều tệp.

### Gửi từ Android

Chọn **Chọn nhiều file gửi đến PC** hoặc **Gửi thư mục dưới dạng ZIP**. ZIP gồm cả thư mục con. Từ ứng dụng khác, dùng menu Chia sẻ của Android → PhoneLink → **Đưa vào hàng đợi / bản nháp**. Kiểm tra đúng PC đích trước khi gửi.

Android dành tối đa 512 MiB cho cache truyền tệp và kiểm tra phần trống dự phòng 16 MiB. Chọn tài liệu mới, trống trên nhà cung cấp hỗ trợ đọc ghi và báo kích thước. Nếu nhà cung cấp không báo kích thước, ứng dụng thử xác định độ dài bằng cách tìm cuối tệp. Nếu chưa xác minh được tệp rỗng hoặc đích có sẵn dữ liệu, dùng **Chọn lại nơi lưu** trên mục tải đã tạm dừng và chọn tài liệu mới trong Downloads. Hàng đợi giữ dữ liệu đã tải.

Tệp nhận trên PC nằm trong **Downloads → WorkSpace PhoneLink** theo cấu hình Downloads của Windows. Kiểm tra tên và nguồn trước khi mở tệp có đuôi .download.

### Hạn mức và truyền tiếp

| Phạm vi | Giới hạn và cách xử lý |
|---|---|
| PC nhận | Tối đa 50 tệp và tổng 512 MiB mỗi phiên. Dung lượng đã dành cho tệp dở cũng được tính. |
| PC chia sẻ cho Android | Tối đa 50 mục, tổng 512 MiB cùng lúc. Gỡ mục cũ để gửi lô tiếp theo. |
| Hàng đợi Android | 50 mục, tính cả mục hoàn tất chưa dọn. Dọn mục đã xong trước khi thêm. |
| Truyền từng phần | Mỗi phần tối đa 2 MiB. Android kiểm tra số byte PC xác nhận. Tệp hoàn tất được đối chiếu SHA-256. |
| iPhone native | Tối đa 16 MiB mỗi tệp. Bấm lại nút gửi hoặc lưu trên chính mục đang dở. Tệp nhận dở chỉ giữ trong bộ nhớ. |

Khi mạng rớt, giữ tệp nguồn và mục hàng đợi, kết nối lại đúng hồ sơ rồi tiếp tục mục cũ. Tệp tạm .phonelink-…part trên PC chứa dữ liệu gốc chưa mã hóa riêng trên đĩa. Tránh sửa hoặc đổi tên khi cần truyền tiếp.

Quick Share web ẩn nội dung khi mất mạng và thử nối lại sau 1, 2 và 4 giây. Nếu vẫn mất kết nối, chọn **Thử kết nối lại**. Khi gửi tiếp trong cùng phiên và giữ nguyên lựa chọn, trang dùng lại mã gửi để PC nhận biết tệp đã nhận. Chọn lại tệp hoặc tạo phiên mới sẽ tạo mã khác. Kiểm tra máy nhận trước khi gửi lại để tránh trùng. Nếu phiên bị thu hồi hoặc hết hạn, tạo QR mới.

<a id="tep"></a>
## 4. Thư viện, quản lý tệp và sao lưu Android

**Duyệt theo yêu cầu.** Trên Android chọn **Chia sẻ thư mục để duyệt** và cấp quyền cho thư mục cần dùng. Trên PC mở **Thư viện điện thoại → Làm mới**. Tìm trong thư mục hiện tại, lọc ảnh, video hoặc tài liệu, sắp xếp theo tên, thời gian, kích thước hoặc loại. **Chọn cả trang** chỉ chọn trang hiện tại. Dùng **Xem ảnh** để xem trước, **Tải ảnh gốc** để lấy bản gốc hoặc **Tải về PC** cho các mục đã chọn.

**Thay đổi tệp.** Trong **Quản lý tệp**, chọn tạo thư mục, đổi tên, di chuyển hoặc đưa vào thùng rác. Xác nhận từng lệnh trên Android. Khả năng ghi phụ thuộc ứng dụng cung cấp thư mục. Một số tên ẩn, khóa riêng và tệp chứng chỉ bị lọc.

**Khôi phục.** Mở **PhoneLink Trash** trong thư mục đã thao tác, chọn tệp rồi chuyển lên thư mục cha. Nếu tên đã tồn tại, đổi tên trước. Thùng rác này không tự dọn.

**Sao lưu tự động một chiều từ Android sang PC**

Ứng dụng ghi nhớ các tệp đã sao lưu theo PC và thư mục. Chuyển sang chế độ chỉ ảnh vẫn giữ lịch sử của tài liệu đã sao lưu. Tệp được sửa đổi sẽ được sao lưu lại.

1. Chọn **Sao lưu tự động**, chọn chỉ ảnh hoặc mọi tệp hợp lệ. Chọn thư mục và xác nhận đúng PC nhận.
2. Kết nối Wi-Fi được Android xác định là không tính phí, tắt VPN, cắm sạc và tắt chế độ tiết kiệm pin. Chọn **Kiểm tra sao lưu ngay** và kiểm tra tệp mẫu trên PC.
3. PhoneLink quét riêng các tệp mới hoặc thay đổi nằm trực tiếp trong thư mục đã chọn. Thư mục con không được quét. Điều kiện trên áp dụng cho mọi tên mạng. Khi PC tắt quyền tệp, ứng dụng giữ thư mục và tạm dừng sao lưu. Một tệp lỗi có thể được xử lý riêng trong hàng đợi.
4. Muốn ngừng, dùng **Dừng sao lưu tự động** trên Android và bỏ quyền đọc khi không còn dùng. Bản đã nhận trên PC vẫn còn.

<a id="nen"></a>
## 5. Chạy nền, màn hình chờ và pin

| Muốn làm gì | Cách dùng |
|---|---|
| Thu gọn WorkSpace | Giữ ứng dụng trong khay hệ thống. Khi cửa sổ ẩn, PC giảm tần suất kiểm tra. Thoát hẳn WorkSpace sẽ ngắt dịch vụ. |
| Khóa màn hình Android | Khi đã kết nối, chọn **Bật chạy nền**, cho phép hiển thị thông báo. Kiểm tra thông báo kết nối trước khi khóa. Có thể dừng từ thông báo hoặc trong ứng dụng. |
| Tiếp tục truyền tệp khi rời ứng dụng | Bật tùy chọn truyền nền và kiểm tra hàng đợi. Nếu Android kết thúc tiến trình, mở lại PhoneLink để nối lại. |
| Dùng điện thoại làm màn hình chờ | Trên PC chọn **Màn hình chờ → Gửi ảnh nền** hoặc **Bật màn hình chờ**. Xác nhận trên điện thoại nếu được hỏi. Chế độ này vẫn dùng màn hình và tiêu thụ pin. |
| Theo dõi pin | Xem mức pin, trạng thái sạc và hoạt động tại thẻ **Điện thoại**. Trong **Cảnh báo pin trên PC**, bật riêng pin yếu ≤ 20% khi không sạc, đầy 100% khi sạc hoặc ngắt sạc. |

Cảnh báo pin dùng chung thiết lập trên PC và có thể trễ theo chu kỳ cập nhật. Chạy nền không duy trì quyền trình chiếu khi khóa máy. Điện thoại tắt nguồn hoặc PC ngủ sẽ làm gián đoạn kết nối.

<a id="bao"></a>
## 6. Thông báo, trả lời nhanh và nhạc

1. Cho phép **Thông báo** trong hồ sơ trên PC, mở lại phiên rồi chọn **Bật nhận**.
2. Trên Android chọn **Bật đồng bộ thông báo**, cấp quyền truy cập thông báo của hệ thống rồi vào **Chọn ứng dụng**. Danh sách ban đầu trống. Nên thử với một ứng dụng ít thông tin nhạy cảm trước.
3. Trên PC tìm hoặc lọc thông báo, xem **Chưa đọc** và **Đánh dấu đã đọc**. Xem trước nội dung cần được bật riêng.
4. Muốn trả lời, bật **Cho phép trả lời từ PC** trên Android và giữ PhoneLink ở phía trước. Trên PC chọn **Trả lời**, kiểm tra người nhận và nội dung tối đa 500 ký tự rồi xác nhận gửi. Nếu chưa rõ kết quả, kiểm tra ứng dụng nguồn trước khi gửi lại.

Trả lời cần WebSocket bảo mật và thông báo có hành động trả lời tương thích. Tính năng bị giới hạn khi khóa máy, ở màn hình chờ, đang trình chiếu hoặc nội dung bị ẩn. Rời PhoneLink sẽ tắt quyền trả lời.

Để điều khiển nhạc, bật **Điều khiển nhạc và âm lượng từ PC** trên Android. Dùng các nút bài trước, phát/tạm dừng, bài sau và âm lượng trên PC. Lệnh hết hạn sau 5 giây. Khi rời giao diện PhoneLink, cần bật lại quyền này.

<a id="live"></a>
## 7. Trình chiếu, điều khiển và camera

### Xem Android trên Windows

1. Bật quyền **Màn hình** trong hồ sơ. Mở lại kết nối, chọn **Mở cửa sổ ghim** trên PC.
2. Trên Android chọn **Chia sẻ màn hình**, chọn phạm vi và xác nhận hộp thoại hệ thống. Ưu tiên chia sẻ một ứng dụng nếu chỉ cần trình diễn ứng dụng đó.
3. Dùng HD khi đường truyền ổn định. PhoneLink hỗ trợ H.264 và JPEG dự phòng. Đối chiếu FPS, độ trễ và thời gian giải mã khi hình giật. **Độ trễ thấp** có thể tăng tải CPU.
4. Chọn **Dừng chia sẻ** trên Android hoặc **Dừng trực tiếp** trên PC. Khi kết nối lại cần cấp lại quyền trực tiếp.

### Chọn đúng chiều điều khiển

| Chiều | Các bước |
|---|---|
| PC thao tác trên Android | Cho phép **Điều khiển** trong hồ sơ. Trên Android chọn **Chia sẻ và điều khiển…**, đọc yêu cầu Trợ năng và xác nhận phiên. Bật chuột trong cửa sổ trình chiếu. Dùng con lăn để vuốt. Esc hoặc mất tiêu điểm sẽ ngắt chuột. |
| Android làm bàn di chuột PC | Bật quyền **Màn hình** và **Điều khiển**. Trên Android chọn **Bàn di chuột PC**. Đối chiếu tên máy rồi chọn **Cho phép 5 phút** trên PC. Từ chối nếu yêu cầu xuất hiện ngoài dự kiến. |

Nếu Android chặn quyền Trợ năng, vẫn có thể dùng chế độ chỉ xem khi hệ thống cho phép. Kiểm tra nguồn cài và chính sách thiết bị. Không tắt cơ chế bảo vệ của hệ điều hành để cấp quyền.

### Camera và mic cho PC

Đóng cửa sổ trình chiếu cũ, chọn **Mở studio** trên PC. Android chọn **Camera & mic cho PC**, chọn camera trước, sau, có hoặc không kèm mic, hoặc chỉ mic. Sau khi cấp quyền hệ thống có thể cần chọn lại nguồn và xác nhận PC.

- PC có **Bật tiếng**, **Lật ảnh**, **Chỉ hình** và Esc để quay lại. Nên dùng tai nghe để tránh vọng.
- Tắt tiếng trên PC chỉ ngừng phát tại PC. Muốn ngừng thu, chọn **Dừng** hoặc rời ứng dụng Android.
- Studio nhận hình JPEG và âm thanh PCM mono 16 kHz. Mỗi phiên có một cửa sổ nhận. Để đưa hình vào phần mềm họp, có thể dùng Window Capture và Virtual Camera của OBS. PhoneLink chưa cài driver webcam hay mic ảo riêng.

**Dừng trực tiếp** ngắt trình chiếu, studio và bàn di chuột, vẫn giữ kết nối cùng hàng đợi tệp. Khi muốn ngừng mọi trao đổi, chọn **Đóng phiên**.

<a id="dev"></a>
## 8. Gửi từ các công cụ của WorkSpace

Dùng Android đã ghép và trực tuyến. Kiểm tra quyền văn bản hoặc tệp tương ứng trước khi gửi.

| Vị trí | Nội dung và cách dùng |
|---|---|
| Project Inspector hoặc chuột phải project → PhoneLink | Chọn cổng và đường dẫn, ví dụ /swagger/index.html. Kiểm tra URL rồi gửi. Có thể chọn APK, ZIP hoặc tệp trong project. |
| Theo dõi build | Bật cho từng project trong phiên. Android nhận tên và trạng thái mới nhất, có thể bỏ qua sự kiện trung gian. |
| API Client → PhoneLink | Gửi URL hoặc phản hồi. Mặc định bỏ query. Đánh dấu từng tham số cần giữ trong bản xem trước. Mở URL trên điện thoại sẽ dùng GET. Header, body và phương thức gốc không được phát lại. |
| Database → bảng kết quả → PhoneLink | Kiểm tra phạm vi dòng, chọn che cột hash nếu cần và chọn JSON, CSV, TSV hoặc XML trước khi gửi. |
| Ghi chú và log | Dùng menu chuột phải để gửi ghi chú, một dòng log hoặc phần đã lọc. |

**Ví dụ kiểm tra Swagger.** Nếu PC mở được localhost:7019, hãy kiểm tra dịch vụ có lắng nghe trên địa chỉ LAN và cổng đó hay không. Trên điện thoại, localhost trỏ về điện thoại. Dùng đúng IP PC, giao thức và đường dẫn thực tế. Chứng chỉ HTTPS của dự án được kiểm tra độc lập với phiên PhoneLink. Loại bỏ token, mật khẩu và dữ liệu cá nhân khỏi URL, phản hồi hoặc log trước khi gửi.

<a id="quyen"></a>
## 9. Quyền riêng tư, ngắt kết nối và cập nhật

Trong hồ sơ thiết bị, đặt tên dễ nhận diện và chỉ bật các nhóm cần dùng gồm văn bản, tệp và thư viện, thông báo, màn hình, điều khiển và cập nhật APK. Điện thoại vẫn cần cấp các quyền hệ thống tương ứng.

| Thao tác | Kết quả |
|---|---|
| Hoàn tác | Bỏ thay đổi quyền chưa lưu. |
| Lưu quyền | Ngắt phiên hiện tại. Chọn **Mở lại kết nối** để tiếp tục với quyền mới. Khi quyền tệp bị tắt, hàng đợi đang có được tạm dừng. Mở lại quyền rồi chọn **Tiếp tục**. Nếu tải từ PC, chia sẻ lại đúng tệp gốc khi ứng dụng yêu cầu. |
| Ngắt ngay hoặc Đóng phiên | Dừng phiên, giữ hồ sơ để mở lại. |
| Thu hồi | Xóa ghép nối phía PC. Trên Android chọn **Quên máy tính** nếu muốn dọn cả hai đầu. |
| Xóa nhật ký | Xóa lịch sử thao tác của hồ sơ. Các bản sao tệp đã tải vẫn tồn tại. |

PC bảo vệ hồ sơ bằng Windows DPAPI. Nhật ký giữ tối đa 20 sự kiện mỗi hồ sơ. Thời điểm mở phiên cho biết lúc PC bắt đầu lắng nghe. Để xác nhận thiết bị đang kết nối, xem trạng thái trực tuyến và lần liên lạc cuối. Khi thất lạc điện thoại, thu hồi đúng hồ sơ trên PC và kiểm tra dữ liệu đã chia sẻ.

**Cập nhật Android từ PC.** Dùng bộ ZIP đầy đủ, mở đúng hồ sơ và bật quyền cập nhật APK. Dùng **Kiểm tra cập nhật** trên điện thoại hoặc **Gửi APK đã xác minh** trên PC. Kiểm tra phiên bản và xác nhận cài đặt trên Android. Nếu sai khóa ký, dừng cài và kiểm tra lại gói. Hướng dẫn xác minh nằm trong [tài liệu cập nhật](UPDATES.md). Bản Personal 1.0.0 đã ký APK và thông tin phát hành. EXE chưa có chữ ký Authenticode.

<a id="loi"></a>
## 10. Tra cứu lỗi nhanh

| Triệu chứng | Kiểm tra theo thứ tự |
|---|---|
| Quét QR nhưng không ghép được | Phân biệt QR web và QR ứng dụng. Tạo lại nếu quá 15 phút. Kiểm tra đúng card mạng và mã xác nhận. |
| PC đang chờ, điện thoại không thấy máy | Kiểm tra hai máy có liên lạc được qua Wi-Fi khách hay mạng công ty. Thử nhập IP và cổng bằng tay. Kiểm tra quyền mạng riêng của WorkSpace trong Windows Firewall. |
| Đã ghép nhưng không tự kết nối | Chọn đúng hồ sơ → Mở lại kết nối. Kiểm tra IP sau khi đổi Wi-Fi. Phiên VPN cần mở thủ công. |
| Mất kết nối khi khóa màn hình | Kiểm tra thông báo chạy nền, chính sách pin của máy và trạng thái ngủ của PC. Mở lại ứng dụng nếu Android đã kết thúc tiến trình. |
| Tệp dừng giữa chừng | Kiểm tra hạn mức, dung lượng trống, quyền đọc nguồn, hồ sơ và mục hàng đợi ban đầu. Nếu kiểm tra SHA-256 lỗi, giữ bản gốc và gửi lại từ nguồn đã xác minh. |
| Không thấy ảnh hoặc không đổi tên được | Kiểm tra thư mục đang chia sẻ, bộ lọc, trang hiện tại, quyền ghi và xác nhận đang chờ trên điện thoại. |
| Sao lưu không chạy | Kiểm tra đúng PC, Wi-Fi không tính phí, VPN đã tắt, nguồn sạc, chế độ tiết kiệm pin, tệp có nằm ngay trong thư mục đã chọn và có thay đổi hay chưa. |
| Có pin nhưng thiếu thông báo | Kiểm tra Bật nhận trên PC, quyền truy cập thông báo Android và danh sách ứng dụng được chọn. |
| Không có nút Trả lời | Kiểm tra xem trước, quyền trả lời, trạng thái khóa máy, kết nối WebSocket và ứng dụng nguồn có hỗ trợ trả lời trực tiếp. |
| Xem được nhưng không điều khiển | Kiểm tra quyền hồ sơ, Trợ năng, xác nhận phiên mới, tiêu điểm cửa sổ và chế độ chuột. |
| Màn hình đen hoặc giật | Kiểm tra nguồn đang chia sẻ, trạng thái khóa máy và nội dung được hệ thống bảo vệ. Thử giảm chất lượng hoặc tắt độ trễ thấp. |
| Camera không lên hoặc không có tiếng | Đóng cửa sổ nhận cũ, kiểm tra quyền camera và mic, chọn lại nguồn, kiểm tra Bật tiếng và đầu ra âm thanh. |
| Không gửi được APK | Kiểm tra quyền cập nhật và sự hiện diện của APK, release.json, release.sig cùng bộ bên cạnh EXE. |

<a id="test"></a>
## 11. Checklist nghiệm thu trên thiết bị thật

Dùng dữ liệu mẫu và một thư mục thử riêng. Ghi lại phiên bản Android, model, loại mạng, thời điểm lỗi và bước tái hiện. Che mã QR, mã ghép, nội dung thông báo và thông tin riêng trước khi chia sẻ ảnh lỗi.

- [ ] Ghép Android, khởi động lại WorkSpace, mở lại đúng hồ sơ. Thử QR web riêng và kiểm tra phiên cũ bị từ chối sau khi đóng.
- [ ] Gửi văn bản, ảnh và tệp cả hai chiều. Ngắt Wi-Fi giữa tệp lớn, nối lại và so SHA-256 ở hai đầu.
- [ ] Di chuyển tệp mẫu vào PhoneLink Trash rồi khôi phục. Kiểm tra sao lưu không lấy tệp trong thư mục con.
- [ ] Khóa máy, mở khóa, đổi mạng, thử USB và VPN. Kiểm tra chạy nền, mức pin và khả năng phục hồi.
- [ ] Chỉ cho phép một ứng dụng gửi thông báo. Tắt xem trước và kiểm tra PC không còn hiện nội dung mới.
- [ ] Thử xoay màn hình, camera, mic và hai chiều điều khiển. Bấm Dừng trực tiếp khi đang truyền tệp. Kiểm tra hình, tiếng và điều khiển dừng trong khi hàng đợi vẫn còn.
- [ ] Thu hồi hồ sơ thử và xác nhận thiết bị không thể dùng khóa cũ để kết nối lại.

Các bài kiểm thử cục bộ của 1.0.0 đã bao gồm giao diện Chrome, video mô phỏng, Java và Rust qua HTTPS, khôi phục truyền tệp và xác minh gói. Checklist trên dành cho thử nghiệm thực địa. Chưa xác nhận trên Android, iPhone và VPN thật trong đợt build này.

## 12. Tài liệu và mã nguồn

- [Lịch sử phiên bản, kiến trúc và kết quả kiểm thử](PHONELINK.md) — các mục cũ mô tả phạm vi tại thời điểm phát hành.
- [Cập nhật và xác minh bản phát hành](UPDATES.md) · [iPhone và Xcode](../mobile/ios/README.md)
- [Giao diện Windows](../ui/phonelink.js) · [Máy chủ và phiên](../src-tauri/src/phonelink.rs) · [Truyền tệp](../src-tauri/src/phone_transfer.rs) · [Quick Share web](../src-tauri/src/phone.html)
- [Android](../mobile/android/Main.java) · [Kiểm thử giao thức](../mobile/android/ProtocolTest.java) · [Kiểm thử tích hợp](../src-tauri/tests/phone_browser.rs)
