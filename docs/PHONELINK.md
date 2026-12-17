# PhoneLink trong WorkSpace 1.0.0

[Hướng dẫn sử dụng PhoneLink 1.0.0 theo tính năng](PHONELINK-GUIDE.md)

## 1.0.0 · Phiên trực tiếp và truyền tệp

Thoát WorkSpace từ khay hệ thống trước khi mở EXE mới. Giữ ZIP 0.9.0 để quay lại bản Windows cũ nếu cần. Cài đè APK Personal mã 100 bằng cùng khóa. Chữ ký gói cập nhật không thay thế Authenticode của Windows.

- Khi đang truyền tệp, chọn **Dừng trực tiếp** để ngắt hình, âm thanh và bàn di chuột. Hàng đợi tệp vẫn được giữ. Sau khi kết nối lại, cần cấp lại quyền trực tiếp. Kiểm tra cả trường hợp điện thoại đổi mạng.
- Bảng phiên hiển thị đường kết nối và dung lượng dành cho tệp nhận, gồm cả tệp chưa hoàn tất. Khi ẩn cửa sổ, ứng dụng giảm kiểm tra mạng.
- Quick Share ẩn nội dung khi mất mạng và thử lại sau 1, 2 và 4 giây. Phiên bị từ chối cần ghép lại. Kiểm tra bên nhận trước khi gửi lại tệp vì web không tự gửi lại.
- Android quét sao lưu riêng, có thể hủy khi dừng. Bộ lọc ẩn thêm một số tệp khóa và tên chứa ký tự điều khiển. Khi gửi tiếp, Android kiểm tra vị trí và trạng thái hoàn tất do máy tính trả về.

Trước khi dùng lâu dài, thử với dữ liệu mẫu trên máy thật khi khóa màn hình, đổi Wi-Fi và bật VPN. Đối chiếu SHA-256 sau khi truyền tiếp tệp lớn.

## 0.9.0 · iPhone Companion và Quick Share web

Thoát WorkSpace từ khay hệ thống, giải nén bộ ZIP rồi mở EXE mới. Android có thể cài đè APK Personal mã 90. Bản iOS là [mã nguồn XcodeGen kèm XCTest](../mobile/ios/README.md). Windows chưa chạy được Xcode, chưa có IPA.

| Chức năng | Quick Share Safari | iPhone Companion iOS 16+ |
|---|---|---|
| Kết nối | Camera quét QR tạm, đối chiếu mã và duyệt trên PC | Ghép Android / iPhone, quét trực tiếp hoặc chọn ảnh mã QR ghép ứng dụng. Lưu khóa trên Keychain |
| Đổi địa chỉ | Tạo phiên tạm mới | Mở lại kết nối PC trên card LAN mới, nhập IPv4 và cổng trong **Đổi địa chỉ PC**. Chỉ cập nhật khi xác minh được chứng chỉ đã ghép |
| Gửi tệp | Chọn nhiều tệp, gửi tuần tự, dừng sau tệp hiện tại và gửi tiếp trong trang. Tối đa 50 tệp và tổng 512 MiB mỗi phiên | Từng tệp đến 16 MiB. Gửi từng phần 2 MiB với SHA-256. Giữ nguyên mục để thử lại. Đổi mục sẽ tạo lượt gửi mới |
| Nhận tệp | Tải xuống, sau đó dùng bảng chia sẻ khi trình duyệt hỗ trợ và tệp tối đa 16 MiB | Lưu qua Files, tạm dừng giữa các phần, giữ một tệp nhận dở trong bộ nhớ |
| Văn bản | Web Share khi có hỗ trợ | Sao chép, chia sẻ, lịch sử 12 mục trong phiên, xóa lịch sử khi chuyển nền |
| Chia sẻ màn hình | Không | ReplayKit thử nghiệm trong ứng dụng, chỉ hình và theo quyền PC |

Chưa hỗ trợ đồng bộ thông báo ANCS, điều khiển chuột, VPN và studio trên iPhone. Các phần hướng dẫn 0.8.0 trở về trước mô tả phiên bản lịch sử. Với Safari, thử tệp mẫu trên mạng riêng và giữ nguyên trang trong lúc truyền. Không bỏ qua cảnh báo chứng chỉ khi chưa xác minh PC.

Trên Windows đã kiểm thử giao thức HTTPS bằng máy khách iOS mô phỏng, luồng web trên Chrome, cú pháp Swift, cấu hình XcodeGen và script kiểm tra. Cần chạy `sh check.sh` trên Mac, thử Safari, Keychain, App Group, ReplayKit, ảnh QR và chuyển mạng trên iPhone thật.

## 0.8.0 · Bản gộp Windows và Android

Thoát WorkSpace từ khay hệ thống, giải nén toàn bộ ZIP, mở WorkSpace.exe. Cài đè PhoneLink-0.8.0.apk (Personal, mã 80) hoặc dùng **Kiểm tra cập nhật** trên Android đã ghép. Thử kết nối LAN trước.

### 0.7.1 · Camera và mic

1. Cho phép màn hình trong hồ sơ thiết bị. Trên PC đóng cửa sổ trình chiếu cũ rồi chọn **Mở studio**. Mỗi phiên chỉ có một cửa sổ nhận.
2. Trên Android mở **Camera & mic cho PC**. Chọn camera trước hoặc sau, có hoặc không có mic, hoặc chỉ mic. Nếu hệ thống vừa hỏi quyền, chọn lại nguồn và xác nhận địa chỉ PC.
3. Trên PC chọn **Bật tiếng** để nghe, ưu tiên tai nghe để tránh vọng. Dùng **Lật ảnh**, **Chỉ hình** và Esc để trở lại. Rời ứng dụng Android hoặc chọn **Dừng** để ngắt. Tắt tiếng trên PC chỉ tắt phát tại PC.
4. Ứng dụng truyền JPEG và PCM mono 16 kHz theo phiên. Chưa có driver camera/micro riêng cho Windows. Để đưa hình vào ứng dụng họp, thêm nguồn Window Capture cho cửa sổ PhoneLink · Camera & Mic trong OBS, bật Chỉ hình và chọn Start Virtual Camera. Chọn OBS Virtual Camera ở ứng dụng họp. Xem [hướng dẫn OBS](https://obsproject.com/kb/virtual-camera-guide).
5. Nếu đã cài [VB-CABLE](https://vb-audio.com/Cable/), chọn CABLE Input làm đầu ra trong studio và CABLE Output làm mic trong ứng dụng họp. Nếu WebView không liệt kê thiết bị, chọn đầu ra riêng cho WorkSpace trong bộ trộn âm lượng Windows. Dùng tai nghe cho âm thanh cuộc họp.

### 0.7.2 · Dùng Android làm bàn di chuột PC

- Bật quyền màn hình và điều khiển cho Android đã ghép. Mở bảng PhoneLink trên PC, trên điện thoại chọn **Bàn di chuột PC**. Kiểm tra đúng thiết bị trước khi bấm **Cho phép 5 phút** trên PC. Yêu cầu hết hạn sau 45 giây.
- Vuốt một ngón để di con trỏ, chạm nhanh để nhấp trái, dùng hai nút cuộn. Có thể thao tác trên ứng dụng Windows đang hiển thị. Không truyền màn hình PC, bàn phím hay lệnh hệ thống.
- Bấm **Dừng** ở một trong hai máy. Quyền tự hết sau tối đa 5 phút hoặc khi mất tín hiệu duy trì từ bảng PC quá 5 giây. Thử yêu cầu lại sau khi rời bảng. Tránh thử trên cửa sổ có thao tác quan trọng.

### 0.8.0 · Hai mạng khác nhau qua VPN riêng

1. Ghép Android qua LAN và đối chiếu mã. Đóng phiên nhưng giữ ghép nối. Kết nối PC và Android vào cùng VPN riêng có IPv4 thuộc dải 100.64.0.0/10, ví dụ [Tailscale](https://tailscale.com/docs/concepts/tailscale-ip-addresses).
2. Trên PC bấm **Làm mới**, mở **Qua Internet · VPN riêng**, chọn đúng card VPN rồi **Mở qua VPN**. Kiểm tra tên card vì dải địa chỉ này còn có thể được nhà mạng sử dụng.
3. Trên Android chọn **Đổi địa chỉ PC · USB / Wi-Fi / VPN**, nhập địa chỉ và cổng hiển thị trên PC, bỏ tiền tố https://. Android yêu cầu mạng VPN đang hoạt động. Hai máy cần được phép liên lạc qua VPN. Không chuyển tiếp cổng router.
4. Thử điện thoại dùng dữ liệu di động, PC dùng mạng khác, rồi gửi tệp mẫu. Tắt VPN để kiểm tra mất kết nối. Muốn về LAN, đóng phiên, chọn IPv4 LAN, mở lại kết nối rồi đổi địa chỉ PC trên Android nếu cần.

Chỉ cho phép mở lại hồ sơ Android đã ghép với chứng chỉ đã lưu. PC lắng nghe trên IP đã chọn, không quảng bá mDNS hoặc tự mở lại phiên VPN sau khi thoát. Không có relay Internet tích hợp. Cần thử camera, mic, thao tác con trỏ thật và hai mạng thực tế trên thiết bị đích.

## 0.7.0 · Bản gộp cho Windows và Android

Thoát WorkSpace từ khay hệ thống. Giải nén trọn bộ ZIP, chạy WorkSpace.exe rồi cài đè PhoneLink-0.7.0.apk (Personal, mã 70). Android từ 0.5.5 có thể dùng **Kiểm tra cập nhật** khi đã ghép với PC chạy bộ này.

| Mốc | Cách sử dụng và giới hạn |
|---|---|
| 0.6.1 | Khi cửa sổ PC bị ẩn, khoảng kiểm tra trạng thái tăng từ 1,2 lên 6 giây. Android vẫn nhận sự kiện qua WebSocket. Khi dùng HTTPS dự phòng, kiểm tra mỗi 4 giây lúc rảnh, 9 giây khi tiết kiệm pin, 2 giây khi chia sẻ thư mục và 1 giây khi cho phép điều khiển nhạc. |
| 0.6.2 | Android chọn **Chia sẻ thư mục để duyệt**. Trên PC mở **Quản lý tệp**. Nhập tên để tạo thư mục, chọn một tệp để đổi tên hoặc chuyển tới thư mục cha hay thư mục con trên trang. Xác nhận từng lệnh trên Android. Nhà cung cấp phải hỗ trợ thao tác ghi tương ứng. |
| 0.6.3 | Android chọn **Sao lưu tự động**. Chọn chỉ ảnh hoặc mọi tệp hợp lệ, chọn thư mục rồi xác nhận PC đích. Xem điều kiện bên dưới. |
| 0.6.4 | Dán và gửi văn bản hoặc ảnh hai chiều theo thao tác chủ động. Trên PC mở lịch sử để tìm và ghim tối đa 5 trong 12 mục văn bản của phiên. Xóa lịch sử sẽ xóa cả mục ghim. |
| 0.6.5 | Tích **Điều khiển nhạc và âm lượng từ PC** trên điện thoại. Dùng bảng nhạc trên PC để phát, tạm dừng, chuyển bài, tăng giảm âm lượng. Lệnh hết hạn sau 5 giây. Rời màn hình PhoneLink sẽ tắt điều khiển nhạc. |
| 0.7.0 | Trong cửa sổ trình chiếu, bật **Độ trễ thấp** để đọc khung hình thường xuyên hơn. Có thể tăng tải CPU. Khi được cấp quyền và đã bật chuột, dùng con lăn để vuốt. Esc hoặc mất tiêu điểm ngắt chuột. Chỉ chuyển sang JPEG do nghẽn khi nhiều lần mất đồng bộ xảy ra sát nhau. |

### Khôi phục và sao lưu

Thùng rác là thư mục **PhoneLink Trash** ngay trong thư mục hiện tại. Để khôi phục, mở thư mục này, chọn tệp rồi chuyển lên thư mục cha. Nếu đã có tệp trùng tên, đổi tên trước. Không tự dọn thùng rác.

Sao lưu chỉ gửi từ điện thoại vào thư mục nhận của PC đã ghép. Áp dụng với Wi-Fi đang hoạt động, đang sạc và tắt tiết kiệm pin. Không giới hạn theo tên Wi-Fi. Nếu đã cho phép truyền nền, hàng đợi có thể tiếp tục khi rời giao diện. Khi Android kết thúc tiến trình, cần mở lại PhoneLink. Nút tắt sao lưu và bỏ quyền đọc vẫn có khi mất kết nối.

- Duyệt trực tiếp một thư mục, không đệ quy. Tệp phải có ngày sửa, kích thước lớn hơn 0 và tối đa 512 MiB. Kiểm tra định kỳ 5 phút, tối đa 8 tệp mỗi lượt, tiếp tục sau khi gửi xong.
- Dấu đã gửi dựa trên ghép nối, URI, tên, kích thước và ngày sửa. Giữ dấu khi tắt để tránh gửi lặp. Không phát hiện được tệp bị xóa trên PC hoặc thay đổi giữ nguyên mọi thông tin trên. SHA-256 dùng để xác minh truyền tệp.
- Thử trước với thư mục mẫu. Thử từ chối đổi tên, khôi phục từ thùng rác, rút sạc, chuyển mạng, mở lại ứng dụng, thay đổi tệp, thu hồi quyền và kiểm tra không gửi lại tệp đã nhận. Cần đo CPU, RAM, pin, độ trễ và kiểm tra ứng dụng nhạc trên thiết bị thật.

## 0.6.0 · Thư viện tệp và ảnh Android

Thoát WorkSpace ở khay hệ thống, giải nén toàn bộ ZIP rồi mở WorkSpace.exe. Cài đè PhoneLink-0.6.0.apk (Personal, mã 60) hoặc dùng **Kiểm tra cập nhật** trên Android từ bản 0.5.5 khi đã ghép với PC này. Giữ APK, release.json và release.sig cạnh EXE để dùng chức năng cập nhật.

1. Bật quyền tệp cho thiết bị đã ghép. Mở PhoneLink trên Android, chọn **Chia sẻ thư mục để duyệt**, chọn một thư mục và giữ ứng dụng trên màn hình.
2. Trong **Thư viện điện thoại**, gõ tên rồi nhấn Enter. Tìm trong thư mục hiện tại, không phân biệt hoa thường, giữ dấu tiếng Việt. Có thể chọn ảnh, video, tài liệu hoặc mọi loại. Thư mục con vẫn hiện nếu khớp tên. Bấm vào đường dẫn để quay về cấp trước.
3. Danh sách xếp thư mục trước, sau đó theo tên, ngày sửa, kích thước hoặc loại MIME. Tối đa 5.000 mục khớp đầu tiên, mỗi trang 16 mục. Nếu thấy dấu + hãy nhập tên cụ thể hơn. Dùng **Làm mới** khi tệp thay đổi.
4. Bấm hình thu nhỏ của ảnh hoặc **Xem ảnh**. Dùng phím trái/phải để chuyển ảnh trong trang, bấm ảnh để đổi mức thu phóng, Esc để đóng. Chất lượng phụ thuộc trình cung cấp tệp. Bản xem trước tối đa 960 px, video chỉ có hình đại diện.
5. Bấm tên từng tệp hoặc **Chọn cả trang** (Ctrl+A khi danh sách có tiêu điểm). Chọn **Tải về PC** hoặc **Tải ảnh gốc**, sau đó kiểm tra tên và xác nhận trên Android. Đổi trang hoặc tìm lại sẽ xóa lựa chọn.
6. Thử từ chối gửi, sau đó dừng chia sẻ và kiểm tra PC ẩn danh sách cùng ảnh. Khi dùng Android bản cũ, PC vẫn hỗ trợ tìm trên trang hiện tại.

Cần kiểm tra trên máy thật với thư mục lớn, tệp từ nhà cung cấp đám mây và ảnh xoay dọc. Không cấp thêm quyền truy cập toàn bộ bộ nhớ.

## 0.5.5 · Quyền riêng tư và cập nhật Android

Thoát hẳn WorkSpace từ khay hệ thống. Giải nén trọn bộ ZIP và chạy WorkSpace.exe trong thư mục vừa giải nén. PhoneLink-0.5.5.apk có mã phiên bản 55, ký bằng khóa Personal như bản 0.5.4. Tiêu đề Android lấy phiên bản đang cài.

### Quyền theo từng thiết bị

- Vào **PhoneLink → Quyền riêng tư**. Khi không mở phiên, chọn điện thoại ở **Thiết bị đã ghép**. Khi đang mở phiên, bảng quyền áp dụng cho điện thoại hiện tại.
- Chọn từng quyền văn bản, tệp và thư viện, thông báo, màn hình, điều khiển và cập nhật APK. Tắt màn hình sẽ bỏ chọn điều khiển. Tắt tệp sẽ bỏ chọn cập nhật. iOS không có quyền nhận APK, thông báo Android hoặc điều khiển. Quyền trên PC không thay thế xác nhận chia sẻ của điện thoại.
- **Hoàn tác** bỏ thay đổi chưa lưu. **Lưu quyền** ngắt phiên ngay và tắt tự mở lại cho tới khi kết nối lại. **Ngắt ngay** dừng phiên và giữ hồ sơ. **Thu hồi** xóa ghép nối. Các bản sao đã tải về trước đó vẫn còn trên thiết bị.
- Nhật ký của từng hồ sơ ghi tối đa 20 sự kiện thao tác trên PC, gồm ghép, mở phiên, đóng phiên và thay đổi quyền. Thời điểm mở phiên là lúc PC bắt đầu lắng nghe. Nhật ký không xác nhận điện thoại đang trực tuyến. Không lưu nội dung tin nhắn, ảnh hoặc tên tệp trong nhật ký. Có thể xóa nhật ký riêng. Hồ sơ lưu cục bộ bằng DPAPI.

### Nhận APK từ WorkSpace

1. Trên PC, bật **Tệp và thư viện** cùng **Cập nhật APK** rồi lưu và mở lại kết nối. Quyền cập nhật mặc định tắt.
2. Nếu điện thoại đang chạy 0.5.4 trở xuống, chọn **Gửi APK đã xác minh** trên PC. Trên điện thoại, lưu APK từ hàng đợi rồi mở tệp và xác nhận cài. Có thể cài đè trực tiếp từ APK trong ZIP.
3. Từ 0.5.5, mở PhoneLink trên Android và bấm **Kiểm tra cập nhật**. Điện thoại so sánh với bản do PC đang ghép cung cấp. Khi có bản cao hơn, chọn **Tải và kiểm tra** rồi xác nhận để chuyển tới trình cài đặt Android. Ứng dụng không tự cài. Bản này khai báo thêm quyền REQUEST_INSTALL_PACKAGES. Nếu Android yêu cầu cấp quyền cài đặt cho nguồn này, người dùng quyết định trong cài đặt hệ thống. Khi quay lại, kiểm tra lại bản cập nhật. Nếu chính sách thiết bị chặn, dừng tại đây. Xem [tài liệu Android về yêu cầu cài đặt](https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls()).
4. PC đọc release.json, release.sig và APK cùng thư mục EXE hoặc trong dist/0.5.5-Personal bên cạnh EXE. Chỉ chép EXE sẽ thiếu bộ cập nhật. PC xác minh chữ ký manifest, phiên bản, kích thước và SHA-256. Android kiểm tra lại hash, tên gói, phiên bản và khóa ký với ứng dụng đang cài. Dữ liệu đi qua liên kết ghép đôi HTTPS. Nguồn cập nhật là PC đã ghép, không phải dịch vụ tự tìm APK trên Internet.

### Kiểm tra thiết bị thật

Thử chuyển quyền từng điện thoại, đồng bộ lại sau khi ngắt và từ chối chia sẻ màn hình. Thử cài đè từ 0.5.4, kiểm tra 0.5.5 không tự cài lại cùng phiên bản và xác nhận quy trình cài đặt khi có bản cao hơn. Các bài kiểm thử máy phát triển không thay thế kiểm tra trình cài đặt và chính sách riêng trên điện thoại.

## 0.5.4 · Gửi từ Explorer và khay hệ thống

Thoát hẳn WorkSpace từ khay hệ thống rồi mở WorkSpace.exe 0.5.4. Bản Personal cho Android là PhoneLink-0.5.4.apk (mã 54), cùng khóa ký và quyền với 0.5.3. Thay đổi của mốc này nằm trên Windows.

### Gửi đến PhoneLink

1. Đặt WorkSpace.exe ở vị trí định dùng lâu dài. Trong **PhoneLink → Windows Explorer**, chọn **Bật** và xác nhận. Hai mục được đăng ký cho tệp và thư mục của tài khoản Windows hiện tại. Mặc định ứng dụng không thay đổi menu.
2. Nhấp phải tệp hoặc thư mục trên ổ đĩa cục bộ rồi chọn **Gửi đến PhoneLink**. Nếu cần, mở **Show more options**. WorkSpace mở danh sách **Chờ gửi**, kể cả khi đang ẩn hoặc chưa khởi chạy. Có thể bỏ từng mục hoặc bỏ toàn bộ. Danh sách này lưu trong bộ nhớ cho đến khi thoát ứng dụng.
3. Kết nối Android có quyền tệp hoặc mở QR tạm và duyệt thiết bị. Chọn **Xem lại và gửi**. Kiểm tra tên thiết bị và đường dẫn rồi xác nhận. Thư mục được nén ZIP. Android nhận tối đa 50 mục và 512 MiB mỗi hàng đợi. Trình duyệt nhận từng mục và tệp mới thay thế tệp đang chia sẻ.
4. Nếu di chuyển EXE, mở bản mới và chọn **Sửa đường dẫn**. Trước khi xóa bản portable, chọn **Gỡ** để xóa hai mục của WorkSpace trong Explorer.

### Khay hệ thống

- Nhấp phải biểu tượng WorkSpace và chọn **Quick Share · Mã QR**. Nếu chỉ có một IPv4 nội bộ và chưa có phiên, ứng dụng mở QR 15 phút. Nếu có nhiều địa chỉ, chọn mạng rồi bấm Quick Share. Phiên Android hiện tại được giữ nguyên cho đến khi người dùng đóng.
- **PhoneLink · Gửi tệp…** cho phép chọn nhiều tệp. **PhoneLink · Gửi thư mục…** chọn một thư mục. Cả hai đều chuyển đến danh sách chờ duyệt. Với nhiều tệp, ưu tiên hộp chọn này để tránh giới hạn số mục của Explorer.

### Xác minh 0.5.4

Bản thử Tauri với định danh riêng nhận ba lượt đường dẫn mẫu qua tham số Explorer khi khởi chạy, đang mở và ẩn dưới khay. Đã thử tạo, sửa và gỡ đăng ký trong nhánh Registry tạm, kiểm tra đường dẫn Unicode, trùng lặp và giới hạn 50 mục. Chrome kiểm tra giao diện xác nhận, hủy, QR và quyền tệp với dữ liệu mô phỏng. Chưa bật menu Explorer thật trên tài khoản người dùng hoặc thử trên điện thoại vật lý.

## 0.5.3 · Truyền tệp và khôi phục hàng đợi

Thoát WorkSpace từ khay hệ thống rồi mở WorkSpace.exe 0.5.3. Cài đè PhoneLink-0.5.3.apk Personal (mã 53). APK giữ khóa ký cũ và không thêm quyền Android.

### Gửi và theo dõi

- Trên PC, kết nối Android có quyền tệp. Kéo tệp hoặc thư mục từ Explorer vào bất kỳ trang nào trong cửa sổ chính WorkSpace. Kiểm tra tên máy và danh sách rồi xác nhận. Thư mục được nén ZIP. Nếu phiên đổi trước khi gửi, thả lại tệp. Trên Android, chọn **Lưu** và nơi nhận.
- Trên Android, bật **Tiếp tục truyền khi thu nhỏ** trong hàng đợi và bật **Chạy nền**, cho phép thông báo. Chọn tệp rồi nhấn Home. Thông báo hiển thị tiến độ tệp hiện tại, không hiện tên tệp. **Tạm dừng tệp** dừng hàng đợi sau phần đang xử lý. Mở lại ứng dụng để tiếp tục từng mục hoặc toàn bộ. **Dừng** tắt dịch vụ nền.
- Truyền khi thu nhỏ cần màn hình ứng dụng Android còn tồn tại ở nền. Nếu hệ điều hành hủy ứng dụng hoặc người dùng buộc dừng, mở lại, kết nối đúng PC và chọn **Tiếp tục**. Tệp chưa tạo xong bản tạm hoặc mất quyền ghi có thể cần chọn lại. Android có thể trì hoãn truyền khi ngủ sâu.

### Nối tiếp tệp

- Android gửi lên PC theo phần tối đa 2 MiB. WorkSpace lưu dữ liệu dở dưới dạng tệp `.phonelink-…part` trong thư mục tải về WorkSpace PhoneLink. Tệp tạm chứa dữ liệu gốc, không mã hóa riêng trên ổ đĩa. Khi mở lại, thiết bị phải kết nối đúng hồ sơ và tiếp tục đúng mục trong hàng đợi. PC chỉ đưa tệp vào danh sách đã nhận sau khi kiểm tra SHA-256.
- Dùng **Hủy** trên PC để xóa phần dở đang hiện trong phiên. Phần dở cũ quá 7 ngày từ lần ghi cuối được dọn khi mở lại phiên đã ghép hoặc bắt đầu nhận tệp. Giới hạn bộ nhớ đệm là 50 mục và 512 MiB. Để tiếp tục tải từ PC xuống Android sau khi PC khởi động lại, chia sẻ lại cùng tệp gốc có tên, kích thước và SHA-256 khớp.
- Kiểm thử cục bộ Java ↔ Rust đã dừng máy chủ ở mốc 4 MiB, khởi động lại và truyền tiếp tệp 12 MiB + 321 byte. Đã đối chiếu từng byte và kiểm tra từ chối phần dở bị sửa, tách dữ liệu giữa hai hồ sơ, hủy và chống tạo tệp trùng khi gửi lại xác nhận. Chrome đã thử kéo thả, hủy và xác nhận với phiên nhận. Cần thử trên Android thật với nút Home, thông báo, khóa máy và đổi Wi-Fi.

## Lịch sử 0.5.2

Bản Personal 0.5.2 gộp hai mốc. Thoát WorkSpace từ khay hệ thống, mở EXE mới và cài đè PhoneLink-0.5.2.apk (mã 52) cùng khóa Personal. Không thêm quyền Android. Các mục từ 0.5.0 trở về trước mô tả phiên bản cũ.

## 0.5.1 · Nối lại và chẩn đoán

- Windows kiểm tra IP mỗi 12 giây khi giữ phiên Android đã ghép. Nếu IP cũ biến mất và chỉ còn một IPv4 nội bộ trên cùng card mạng, ứng dụng thử mở lại cổng cũ, cập nhật địa chỉ quảng bá và giữ hàng đợi của phiên. Màn hình đang chia sẻ sẽ dừng. Khi khởi động lại, WorkSpace cũng tìm địa chỉ trên card mạng đã lưu.
- Với cấu hình cũ chưa lưu tên card mạng, mở lại phiên một lần trên IP hợp lệ. Khi chuyển card mạng, có nhiều IP thay thế, cổng bận hoặc mạng chặn mDNS, dùng **Chẩn đoán → Kiểm tra** rồi chọn lại IPv4 và cập nhật địa chỉ trên điện thoại nếu cần. Quick Share tạm và iOS không tự chuyển card.
- Chẩn đoán hiển thị địa chỉ, số lần tự chuyển IP trong phiên, lần liên lạc gần nhất và RTT đồng bộ nếu có. RTT là thời gian khứ hồi của lần đồng bộ trước.
- Android gộp sự kiện mạng trong 1,2 giây khi bật chạy nền. Khi ngoại tuyến, khoảng thử lại tăng dần đến 90 giây ở nền. Máy ngủ chờ ít nhất 15 giây, chế độ tiết kiệm pin chờ ít nhất 30 giây. Khi đang sạc và ngủ, chu kỳ đồng bộ là 45 giây nếu không bật tiết kiệm pin. Hệ điều hành có thể trì hoãn thêm.

## 0.5.2 · Điều khiển HD và tự điều chỉnh chất lượng

1. Mở **PhoneLink → Mở cửa sổ ghim** trên PC. Trên Android chọn **Chia sẻ và điều khiển**, chọn ứng dụng được phép và HD hoặc Full HD. Nếu Android chặn quyền trợ năng, dùng chế độ chỉ xem.
2. Xác nhận chia sẻ và mở ứng dụng đã chọn ở toàn màn hình. Nhấn **Bật chuột** trên PC. Thử chạm, vuốt và Esc. Chuyển sang ứng dụng khác sẽ thu hồi quyền điều khiển. Dùng **Dừng** để dừng cả chia sẻ hình và tiếng.
3. Khi xoay hoặc thay đổi mức chất lượng, kiểm tra hình mới và bật lại chuột. Khi mất đồng bộ, PC đợi khung độc lập mới. Khi máy tính cũ chưa hỗ trợ điều khiển HD, điện thoại dùng JPEG.
4. Mức mục tiêu lần lượt là 30, 22 và 15 FPS. HD có giới hạn cạnh ngắn 720, 540 và 360 px. Full HD tương ứng 1080, 720 và 540 px. Sau 24 mẫu áp lực mạng liên tiếp, ứng dụng có thể giảm một mức. Sau 240 mẫu ổn định, ứng dụng thử nâng lại. Chế độ tiết kiệm pin hạn chế mức cao nhất. FPS thực phụ thuộc nội dung, mạng và bộ mã hóa.

### Kiểm thử

Đã kiểm tra chính sách chọn IP, nhịp kết nối nền, hạ và phục hồi chất lượng, luồng Java ↔ Rust qua TLS, quyền chạm theo khung hình, xoay, thu hồi và JPEG dự phòng. Chrome dùng ảnh tổng hợp. Cần nghiệm thu trên Android thật với DHCP đổi IP, khóa máy, đổi Wi-Fi, MediaCodec, thao tác chạm, độ trễ và mức hao pin.

## 0.5.0 · Xem màn hình HD

1. Thoát WorkSpace từ khay hệ thống, mở WorkSpace.exe 0.5.0 và cài đè PhoneLink-0.5.0.apk Personal (mã 50). Phiên bản này dùng lại khóa Personal và không thêm quyền Android.
2. Trên máy tính, mở cửa sổ ghim màn hình của điện thoại đã ghép đôi. Trên Android chọn **Chia sẻ màn hình**.
3. Chọn **HD** cho lần thử đầu. **Full HD** phù hợp khi mạng và điện thoại đáp ứng được. Chọn **JPEG** nếu cần tương thích. Chọn gửi hình hoặc kèm âm thanh rồi xác nhận yêu cầu của Android.
4. Xoay điện thoại, cuộn một trang và thử một đoạn video không có bảo vệ nội dung. Kiểm tra tên codec, độ phân giải, FPS và tốc độ truyền trên cửa sổ ghim. Dùng **Dừng** trên thông báo Android hoặc đóng cửa sổ nhận để kết thúc.

H.264 có mục tiêu 30 FPS, giữ tỷ lệ màn hình trong giới hạn 1280×720 hoặc 1920×1080, hoán đổi hai chiều khi xoay dọc. Hình tĩnh có thể có FPS thấp. RTT là thời gian gửi và nhận phản hồi của gói trước. Thời gian giải mã và vẽ chỉ tính trên máy tính. Cả hai chỉ số đều không đo toàn bộ độ trễ từ điện thoại đến màn hình PC.

Android đưa hình trực tiếp vào MediaCodec qua Surface. Windows dùng WebCodecs, ưu tiên phần cứng nếu hỗ trợ. Nhãn HW Android chỉ phản ánh bộ mã hóa phía gửi. Khi đường truyền chậm, ứng dụng giảm bitrate. Máy tính giữ tối đa ba gói hình, yêu cầu khung độc lập khi mất đồng bộ. Nếu không thương lượng được H.264 hoặc giải mã lỗi, ứng dụng thử tiếp tục bằng JPEG. Phiên cho phép điều khiển giữ JPEG để kiểm tra quyền chuột theo từng khung. Khóa màn hình hoặc tắt màn hình vẫn dừng chia sẻ.

Để kiểm tra trên máy phát triển, chạy `node tools/phonelink-video.test.cjs` với Chrome và `node tools/phonelink.test.cjs` cho luồng cũ. Bài kiểm thử trình duyệt dùng ảnh tự tạo. Cần thử thiết bị thật để đánh giá MediaCodec, GPU, nhiệt độ và độ trễ trên Wi-Fi.

## 0.4.8 · Ký và phân phối

Bản bàn giao Personal gồm WorkSpace.exe và PhoneLink-0.4.8.apk (mã 48). Thoát WorkSpace từ khay hệ thống rồi mở EXE mới. Cài đè APK bằng cùng khóa thử nghiệm với 0.4.7. Bản này không thêm quyền Android. Kiểm tra [gói có chữ ký](UPDATES.md) trước khi cài. Chưa có chứng thư Authenticode hay bản phân phối qua cửa hàng. Không tắt cơ chế bảo vệ của hệ điều hành nếu thiết bị cảnh báo.

Quy trình Personal kiểm tra tên gói, phiên bản, chứng chỉ Android, chữ ký v2/v3 và căn chỉnh APK. Quy trình Production yêu cầu khóa phát hành Android riêng và chữ ký Windows kèm dấu thời gian. Chỉ bản Personal được build lần này.

## 0.4.7 · Trung tâm thông báo trên Windows

Thoát WorkSpace từ khay hệ thống rồi chạy lại **WorkSpace.exe**. Cài đè **PhoneLink-0.4.7.apk** (mã 47, cùng chứng chỉ thử nghiệm với 0.4.6). Không cần xóa ghép đôi. Bản này dành cho Windows và Android.

### Xem và lọc thông báo

1. Mở PhoneLink trên PC và chọn **Bật nhận**. Trên Android chọn **Bật đồng bộ thông báo**, cấp quyền đọc thông báo rồi vào **Chọn ứng dụng**. Chỉ chọn ứng dụng thực sự cần.
2. PC hiển thị tối đa 30 thông báo đang hoạt động. Có thể tìm theo ứng dụng hay nội dung được phép xem, lọc ứng dụng và chọn **Chưa đọc**. **Đánh dấu đã đọc** áp dụng cho các mục đang lọc. Trạng thái đọc chỉ có trong phiên WorkSpace, không làm mất thông báo hoặc thay đổi trạng thái cuộc trò chuyện trên điện thoại.
3. Mặc định chỉ chia sẻ tên ứng dụng. **Cho phép xem trước** trên Android chỉ áp dụng cho thông báo công khai khi mở khóa. PhoneLink còn lọc số, OTP và một số nội dung nhạy cảm. Bộ lọc có thể bỏ sót, tránh chia sẻ ứng dụng ngân hàng và xác thực.

### Trả lời nhanh

- PC cần quyền **Văn bản** và **Bật nhận**. Để đổi quyền văn bản, đóng phiên và chọn **Tên và quyền**, sau đó kết nối lại.
- Trên Android, bật xem trước rồi chọn **Cho phép trả lời từ PC**. Quyền này mặc định tắt, chỉ dùng khi đang mở PhoneLink. Rời ứng dụng sẽ tắt quyền. Không dùng khi máy khóa, trong màn hình chờ hoặc khi chia sẻ màn hình.
- Nút **Trả lời** trên PC cần kết nối WebSocket TLS, nội dung xem trước được phép hiển thị và một hành động trả lời trực tiếp tương thích của ứng dụng nguồn. Nhập tối đa 500 ký tự và xác nhận trên PC. Thông báo bị ẩn nội dung, yêu cầu xác thực bổ sung hoặc không hỗ trợ nhập văn bản sẽ không có nút này.
- Yêu cầu chờ tối đa 15 giây. PhoneLink đối chiếu lại thông báo, quyền và phiên trước khi chuyển. Một lần chuyển thành công cho ứng dụng Android chưa xác nhận người nhận đã nhận tin. Khi PC báo chưa có xác nhận, hãy kiểm tra ứng dụng nguồn. PhoneLink không tự gửi lại.

### Cảnh báo pin

Trong **Cảnh báo pin trên PC**, bật hoặc tắt riêng cảnh báo pin yếu (còn 20% trở xuống khi không sạc), đầy 100% khi sạc và ngắt sạc. Các lựa chọn lưu trên PC và dùng chung cho các thiết bị. Thông báo xuất hiện trong WorkSpace khi nhận dữ liệu mới, kể cả đang xem trang khác. Cảnh báo có thể trễ theo chu kỳ đồng bộ. Chạy nền Android cần bật riêng.

### Kiểm tra bản 0.4.7

- 48 bài kiểm thử chính đạt, 4 bài phụ thuộc môi trường ngoài bỏ qua. 22 bài tích hợp đạt khi chạy lại, có dùng chung test với bộ chính. Bài Chrome Quick Share lần đầu dừng trước khi duyệt. Đã tăng thời gian chờ khởi động Chrome trong test và thêm kiểm tra bước duyệt.
- Năm nhóm giao diện Chrome đạt. Đã thử qua WebSocket TLS cục bộ với dữ liệu giả, nhận xác nhận, chống gửi trùng, chặn thông báo cũ và ngưỡng pin. Đã mô phỏng thêm 15 trường hợp với các lớp Android giả trên JVM. Không gửi tin nhắn thật.
- Đã đối chiếu 12 tệp giao diện nhúng trong EXE, chữ ký APK v2/v3 và zipalign. Chưa chạy trên điện thoại thật. Cần thử với ứng dụng có hỗ trợ trả lời trực tiếp, thu hồi quyền khi đang soạn và đối chiếu cảnh báo khi rút sạc.

## 0.4.6 · Cài đặt và kiểm tra nhanh

Thoát hẳn WorkSpace từ khay hệ thống rồi chạy **WorkSpace.exe**. Cài đè **PhoneLink-0.4.6.apk** trên Android 8 trở lên. APK dùng cùng khóa ký thử nghiệm với 0.4.3. Không cần gỡ app hoặc xóa ghép đôi. Tính năng mới tập trung vào Windows và Android.

### 0.4.4 · Kết nối và thiết bị

- WorkSpace giữ tối đa 8 cấu hình ghép đôi trong kho DPAPI hiện có. Chỉ một thiết bị có phiên đang mở. Đóng phiên trước khi chọn thiết bị khác, đổi tên, đổi quyền hoặc ghép mới. Khi thu hồi, chỉ khóa của thiết bị đang chọn bị xóa. Danh sách tên Quick Share gần đây độc lập với danh sách thiết bị đã ghép.
- Nếu lần khởi động trước chưa đóng phiên, WorkSpace thử mở lại trên IPv4 đã lưu. Khi mạng chưa sẵn sàng, thử thêm sau các khoảng 3, 10, 30 và 60 giây. Đóng phiên sẽ tắt tự mở lại. Khi IP thay đổi, chọn lại địa chỉ LAN và bấm **Mở lại kết nối**.
- **Chẩn đoán → Kiểm tra** đọc card mạng, IP, trạng thái phản hồi và quyền hiện có. Nếu không thấy điện thoại, kiểm tra mạng LAN, quyền chạy nền và tường lửa. WorkSpace không thay đổi cấu hình mạng.

### 0.4.5 · Clipboard

- Cấp quyền Văn bản khi ghép. Dán, xem lại, gửi rồi sao chép ở thiết bị nhận. Mỗi bên giữ tối đa 12 văn bản đã chia sẻ trong bộ nhớ. Lịch sử xóa riêng ở từng bên. Xóa lịch sử trên PC cũng xóa hai ô văn bản đang chia sẻ. Clipboard hệ thống do mỗi thiết bị quản lý.
- Cấp quyền Tệp để gửi ảnh. PC dùng **Gửi ảnh đã sao chép** để gửi PNG tới hàng đợi. Android chọn **Sao chép ảnh**. Chiều ngược lại, dùng **Gửi ảnh clipboard** trên Android rồi bấm **Sao chép ảnh** cạnh ảnh đã nhận trên PC. Cần ứng dụng nguồn hỗ trợ clipboard ảnh và cấp quyền đọc. Dùng PNG, JPEG hoặc WebP tối đa 12 MiB khi sao chép, ưu tiên ảnh dưới 24 triệu điểm ảnh.
- Chỉ đọc clipboard khi bấm nút. Ảnh đến PC được lưu như tệp nhận thông thường. Ảnh dùng cho clipboard Android có bản tạm riêng trong bộ nhớ đệm. Quên máy tính xóa bản tạm này.

### 0.4.6 · Thư viện và khôi phục truyền tệp

1. Bật quyền tệp cho thiết bị. Trên Android chọn **Chia sẻ thư mục để duyệt**, dùng trình chọn hệ thống và giữ PhoneLink ở phía trước.
2. Trên PC, **Thư viện điện thoại** hiển thị tối đa 16 mục mỗi trang. Dùng **Ảnh và video** để lọc theo loại, tìm theo tên trên trang, mở thư mục con hoặc quay lại. Ảnh thu nhỏ tùy nhà cung cấp tệp và phiên bản Android. Video chỉ có hình đại diện nếu được hỗ trợ.
3. Chọn một hoặc nhiều tệp, bấm **Tải về PC**, xác nhận danh sách trên Android. Theo dõi tiến độ ở hàng đợi. Hệ thống bỏ qua tên ẩn và một số định dạng khóa riêng. Không chọn thư mục chứa bí mật. Rời PhoneLink hoặc nhấn **Dừng chia sẻ thư mục** để dừng duyệt. Các tệp đã xác nhận vẫn thuộc hàng đợi, dùng **Gỡ / Hủy** để hủy.
4. PC gửi ngược lại bằng cách kéo thả hoặc **Chọn nhiều file**. Điện thoại chọn nơi lưu. Không ghi trực tiếp vào thư mục đang duyệt. Giới hạn cũ 50 mục và tổng 512 MiB mỗi chiều trong phiên vẫn áp dụng.
5. Sau khi có bản tạm, Android lưu tiến độ theo từng phần trong vùng riêng, gắn với chứng chỉ PC. Mở lại PhoneLink, kết nối đúng PC rồi chọn **Tiếp tục**. Upload hỏi PC phần đã nhận. Download dùng phần đã lưu và kiểm tra SHA-256 trước khi ghi đích. Tốc độ và thời gian còn lại là ước tính trong lúc truyền.

**Giới hạn khôi phục.** Các mục chưa tạo được bản tạm hoặc đã mất quyền ghi có thể cần chọn lại. Khi PC khởi động lại, phần upload dở trên PC phải gửi lại từ đầu. Với download dở trên Android, chia sẻ lại tệp cùng tên, kích thước và SHA-256 trên PC để nối tiếp. Quên PC hoặc hủy mục sẽ dọn bản tạm tương ứng. Không tự truyền liên tục khi ứng dụng Android ở nền.

### Kiểm thử 0.4.6 ngày 16/12/2026

- Rust đạt 45 bài, bỏ qua 4 bài phụ thuộc dịch vụ ngoài hoặc IIS. Bộ tích hợp đạt 19 bài, có một số bài dùng chung với bộ chính. Năm nhóm giao diện Chrome đạt với dữ liệu mô phỏng.
- Java và Rust giao tiếp qua TLS trên loopback, kiểm tra từ chối trước khi cấp quyền, yêu cầu tải đúng trang, thu hồi thư viện, xác thực lại giữa chừng, SHA-256 và dữ liệu hai chiều 12 MiB + 321 byte. Đã thử quy tắc đối chiếu bản tạm và tệp được chia sẻ lại. Không mô phỏng được toàn bộ vòng đời Android bằng bộ kiểm thử này.
- Đã kiểm tra APK mã 46, chữ ký v2/v3, zipalign và chứng chỉ trùng 0.4.3. Chưa thử trình chọn thư mục, clipboard ảnh, khôi phục sau khi hệ điều hành đóng ứng dụng hoặc đổi giữa hai điện thoại thật.

### Checklist trên thiết bị thật

- Đổi giữa hai điện thoại và thu hồi một thiết bị. Kiểm tra quyền tệp riêng, mất mạng và mở lại Windows trước khi có Wi-Fi.
- Thử dán văn bản và ảnh ở hai chiều, xóa lịch sử, thử một ứng dụng nguồn không cấp quyền clipboard.
- Duyệt thư mục trên 16 mục. Thử từ chối gửi, dừng chia sẻ, chọn nhiều ảnh và kiểm tra file nhận.
- Ngắt kết nối giữa tệp lớn. Mở lại Android rồi thử lại với PC khởi động lại. So sánh SHA-256 và thử chia sẻ tệp trùng tên nhưng khác nội dung.


## Cài bản 0.4.3 trên Windows và Android

Bản này gộp hai đợt 0.4.2 và 0.4.3. Khi tiện, thoát WorkSpace từ khay hệ thống rồi mở lại **WorkSpace.exe**. Cài đè **PhoneLink-0.4.3.apk** (mã 43, cùng khóa ký thử nghiệm với 0.4.1). Kết nối lại PC đã lưu. Nếu chỉ muốn duy trì đồng bộ khi khóa máy, bật **Bật chạy nền** theo hướng dẫn 0.4.1 bên dưới.

## 0.4.2 · Màn hình chờ Android

- Trong PhoneLink đã kết nối, chọn **Hiển thị đồng hồ**. Chạm hai lần hoặc bấm Quay lại để thoát. Đồng hồ, ngày, mức pin và kết nối dịch chuyển nhẹ mỗi phút. Độ sáng mặc định 8%, chỉnh từ 1–30% riêng cho cửa sổ này và khôi phục khi thoát.
- Trong **Ảnh nền và tùy chọn**, dùng nền đen hoặc chọn tối đa 8 ảnh, mỗi ảnh tối đa 12 MiB. Bộ mới thay bộ cũ. Có thể giữ ảnh đầu tiên hoặc đổi sau mỗi 5, 10 hay 30 phút. Ảnh PC gửi nằm trong hàng đợi đến khi người dùng chọn **Dùng làm ảnh nền** trên Android.
- Tự bật sau 30 giây và cho phép PC yêu cầu bật đều mặc định tắt. Quyền PC chỉ áp dụng trong phiên hiện tại. Cần mở PhoneLink, mở khóa máy, không chia sẻ màn hình và không mở hộp thoại. PC không mở khóa hay đánh thức điện thoại.
- Dưới 20% pin khi không cắm sạc, PhoneLink thoát màn hình chờ và chuyển về nền nếu dịch vụ chạy nền đang bật. Khóa máy cũng thoát màn hình chờ. Màn hình chờ giữ màn hình sáng nên khi cần tiết kiệm pin, hãy khóa máy.

## 0.4.3 · Sự kiện và thống kê

- Android dùng WebSocket qua TLS (WSS) với PC đã duyệt và kiểm tra dấu vân tay chứng chỉ. Sự kiện báo khi trạng thái PC thay đổi. Khi đang mở ứng dụng, Android vẫn kiểm tra lại sau 30 giây, hoặc sau 3 giây khi dùng HTTPS dự phòng. Nút yêu cầu bật màn hình chờ trên PC cần WSS và quyền từ Android.
- Thống kê phiên gồm thời gian, số lần đồng bộ, độ trễ phản hồi, số kết nối WSS, dung lượng bản tin trạng thái và chênh lệch pin theo điểm phần trăm. Dung lượng này không gồm toàn bộ lưu lượng truyền tệp hay chia sẻ màn hình. Chênh lệch pin phản ánh cả điện thoại, kể cả khi sạc.
- Đã kiểm thử tự động chính sách pin, kết nối Java ↔ Rust qua TLS trên máy cục bộ, nối lại, phân quyền, thống kê và giao diện với dữ liệu mô phỏng. Chưa đo pin hay kiểm tra vòng đời ứng dụng trên Android thật.

### Kiểm tra sau khi cài

1. Mở màn hình chờ với ảnh, thoát bằng chạm hai lần và kiểm tra độ sáng về mức cũ.
2. Cho PC yêu cầu bật, thử lại sau khi tắt quyền. Kiểm tra ảnh PC gửi chỉ áp dụng khi xác nhận trên điện thoại.
3. Bật chạy nền, khóa điện thoại, đổi Wi-Fi rồi quay lại mạng của PC. Kiểm tra trạng thái kết nối và thời điểm đồng bộ trên WorkSpace. Android có thể trì hoãn đồng bộ khi ngủ sâu.

## 0.4.1 · Duy trì kết nối Android khi tắt màn hình

### Bật và dừng

1. Thoát WorkSpace từ khay hệ thống và mở lại WorkSpace.exe. Cài đè APK cùng phiên bản với WorkSpace lên Android. Bản này giữ khóa ký thử nghiệm cũ và không thay đổi định dạng ghép đôi.
2. Kết nối PC đã lưu. Trong **Đồng bộ với máy tính** chọn **Bật chạy nền** và đồng ý hiển thị thông báo kết nối. Khi thấy thông báo PhoneLink với nút **Dừng**, có thể về màn hình chính hoặc khóa điện thoại.
3. Dùng **Kiểm tra quyền và kết nối** khi Android hạn chế chạy nền hoặc tắt kênh thông báo. Đồng bộ pin không yêu cầu quyền trợ năng hay đọc thông báo. Thông báo build cần quyền văn bản trên PC và bật theo dõi project. Muốn nhận thông báo ứng dụng khác phải cấp riêng trên Android và PC, sau đó chọn ứng dụng.
4. Bấm **Dừng** trên thông báo hoặc **Dừng chạy nền** trong PhoneLink. Nếu app còn mở, đồng bộ khi đang sử dụng app vẫn hoạt động. Quên máy tính sẽ xóa lựa chọn đồng bộ nền. Bản này không tự khởi động sau khi bật nguồn.

### Hoạt động và giới hạn

- Cập nhật qua HTTPS khi có thay đổi và theo chu kỳ. Mặc định 30 giây, khi chạy nền đang sạc 15 giây, khi tắt màn hình 60 giây, khi không sạc và pin còn tối đa 20% hoặc bật tiết kiệm pin 90 giây. Không giữ máy thức. Android có thể trì hoãn khi [Doze](https://developer.android.com/training/monitoring-device-state/doze-standby) hoặc hạn chế nền.
- PC hiển thị Đã kết nối, Đang nghỉ, Chờ nối lại hoặc Ngoại tuyến và thời gian liên lạc gần nhất. Trạng thái Chờ nối lại là ước tính khi thiếu bản cập nhật, không xác nhận điện thoại đang hoạt động. Sau khi dữ liệu quá hạn PC ẩn thông tin cũ. Trạng thái Đang nghỉ phản ánh màn hình tắt hoặc khóa, chưa có giao diện ảnh chờ.
- Khi mất mạng, thử lại sau 3, 6, 12, 24, 48 rồi 90 giây. Thử sớm khi mạng mặc định thay đổi. Tìm PC qua mDNS trong khoảng thời gian giới hạn, kiểm tra chứng chỉ và khóa ghép trước khi lưu địa chỉ mới. Nếu IP PC thay đổi, WorkSpace phải mở phiên trên địa chỉ đang hoạt động. Có thể nhập địa chỉ thủ công nếu mạng chặn mDNS.
- Android có thể tạo lại dịch vụ đã được người dùng bật nếu tiến trình bị thu hồi. Dịch vụ yêu cầu ghép nối đã lưu, thông báo kết nối và sự đồng ý trước đó. Không bảo đảm khôi phục sau khi buộc dừng hoặc máy hết pin. Nút Dừng tắt lựa chọn chạy nền. Không tự phục hồi trình chiếu, âm thanh hay quyền chuột.
- Không chia sẻ nội dung xem trước khi máy nghỉ. Dừng chiếu và điều khiển khi khóa. Tệp, clipboard và nội dung văn bản vẫn thao tác khi mở app. Không cấp thêm quyền tự động và không loại bỏ cảnh báo Play Protect. Nếu bị cảnh báo ứng dụng nguy hiểm, giữ nguyên bảo vệ.

### Kiểm tra 16/12/2026

- 42 bài chính đạt, 4 bỏ qua. 16 bài tích hợp đạt, có bài dùng chung với bộ chính. Năm nhóm giao diện Chrome đạt. Đã kiểm tra logic chu kỳ, điều kiện khôi phục, phản hồi khi ngủ và thức, giới hạn thời gian, khóa cũ, đổi cổng và truyền tệp qua HTTPS loopback. APK versionCode 41, chữ ký v2/v3 cùng chứng chỉ 0.4.0, zipalign đạt. Đã đối chiếu 12 tệp nhúng trong EXE và theme.
- Chưa đo pin, kiểm tra hệ điều hành khôi phục dịch vụ hoặc đổi Wi-Fi trên máy Android thật. Thử khóa 10 phút, kiểm tra tuổi bản cập nhật trên PC, tắt rồi bật lại Wi-Fi và kiểm tra không cần mở ứng dụng. Bấm Dừng và kiểm tra không tự bật lại. Từ chối quyền đọc thông báo và trợ năng, xác nhận pin vẫn cập nhật. Thử từ chối quyền hiện thông báo kết nối và kiểm tra hướng dẫn trong app.


## Đợt 8 · iPhone Companion 0.4.0

### Ma trận tương thích ngày 16/12/2026

| Chức năng | Android 0.4.0 | iPhone Safari | iOS Companion 0.4.0 |
|---|---|---|---|
| Cài đặt | APK đã ký, API 26 trở lên | Mở QR Quick Share | Mã nguồn SwiftUI, iOS 16+, cần Xcode và máy hỗ trợ DataScanner |
| Ghép đôi | QR ứng dụng, tự nối lại | QR tạm tối đa 15 phút | QR ứng dụng, Keychain và ghim chứng chỉ, nối lại cùng IP và cổng |
| Văn bản | Hai chiều | Hai chiều, Web Share nếu có | Hai chiều, nhận trạng thái build khi mở app |
| Tệp | Hàng đợi, chia phần | Một tệp mỗi thao tác | Tối đa 16 MiB mỗi tệp, nhận theo phần và kiểm tra SHA-256 |
| Chia sẻ từ app khác | Android Share Sheet | Chia sẻ tiếp văn bản đã nhận nếu trình duyệt hỗ trợ | Share Extension tạo một bản nháp để duyệt trong PhoneLink |
| Hình, tiếng, điều khiển | Có theo quyền đợt 6–7 | Không | ReplayKit thử nghiệm trong cửa sổ PhoneLink, chỉ hình, tối đa 5 FPS |
| Thông báo | Theo ứng dụng đã cho phép | Không | ANCS mới có công cụ kiểm tra khả năng BLE và dịch vụ, chưa đồng bộ |
| Xác minh | Build, chữ ký, mô phỏng Java ↔ Rust | Chrome mô phỏng giao diện web | Đã phân tích cú pháp Swift và YAML, thử máy khách giả qua HTTPS. Chưa build iOS hoặc thử iPhone thật |

### Thử ngay bằng Quick Share

Trên PC chọn IP cùng mạng với iPhone, tạo **Quick Share · QR 15 phút** và quét bằng Camera để mở Safari. Nếu có cảnh báo chứng chỉ tự ký, chỉ tiếp tục khi xác minh được chứng chỉ. Đối chiếu mã ở hai đầu trước khi duyệt. Giữ trang mở. Tùy trình duyệt, bấm **Chia sẻ văn bản…** để mở bảng chia sẻ của hệ thống.

WorkSpace lưu một ghép nối ứng dụng. Có thể đóng phiên Android rồi dùng Quick Share mà vẫn giữ ghép nối cũ. Muốn chuyển hẳn sang ứng dụng iPhone phải thu hồi thiết bị đã lưu. Chỉ làm vậy khi đã có ứng dụng iOS cài được.

### Bản thử native

- Xem [mã nguồn và cách kiểm tra trên Mac](../mobile/ios/README.md). Bản bàn giao Windows không có IPA. Dùng **Ghép Android / iPhone**, quét trong app và duyệt mã cùng các quyền cần thiết. Nếu PC đổi IP hoặc cổng, quên và ghép lại.
- Bảng chia sẻ iOS lưu một bản nháp trong App Group dùng chung. Mở PhoneLink để xem và xác nhận gửi. Văn bản tối đa 64 KiB. Khi mở lại hoặc trong lúc app chạy, bản nháp quá 15 phút sẽ bị loại. Không đặt tác vụ nền để xóa đúng thời điểm nếu ứng dụng đang đóng.
- Mở cửa sổ ghim trên PC trước khi chọn **Chia sẻ cửa sổ ứng dụng** trên iPhone. Không mở thông tin nhạy cảm lúc trình chiếu. Ứng dụng yêu cầu dừng khi chuyển nền. Cần kiểm tra hành vi thực tế của ReplayKit và quyền hệ thống trên máy thật.
- Chạy `powershell.exe -NoProfile -File tools/phonelink-ancs.ps1` để kiểm tra adapter. Thêm `-DeviceName "Tên iPhone"` chỉ khi đã ghép Bluetooth và muốn kiểm tra dịch vụ của điện thoại đó. Công cụ kiểm tra ANCS và Notification Source, không đăng ký nhận hoặc lấy nội dung thông báo. Windows trên máy phát triển báo có BLE Central. Chưa xác minh được dịch vụ trên iPhone.
- Tham khảo [ReplayKit](https://developer.apple.com/documentation/replaykit/rpscreenrecorder), [Share Extension](https://developer.apple.com/library/archive/documentation/General/Conceptual/ExtensibilityPG/Share.html) và [đặc tả ANCS](https://developer.apple.com/library/archive/documentation/CoreBluetooth/Reference/AppleNotificationCenterServiceSpecification/Specification/Specification.html).

### Kết quả kiểm tra

41 bài chính đạt, 4 bài cần môi trường riêng bỏ qua. 15 bài tích hợp đạt, gồm một số bài dùng chung với bộ chính. Kiểm tra ghép iOS giả, quyền trước duyệt, tệp, văn bản, chặn điều khiển, khung hình và đổi khóa phiên. Năm nhóm Chrome đạt, gồm giao diện iOS và Web Share mô phỏng. Đã kiểm tra chữ ký APK v2/v3, zipalign, phiên bản 40, theme và dữ liệu nhúng trong EXE. Chưa chạy XCTest và chưa đo trên điện thoại thật.


## Đợt 7 · Điều khiển theo phiên và thử đường truyền 0.3.1

### Sử dụng

1. Thoát WorkSpace từ khay hệ thống, mở WorkSpace.exe 0.3.1 và cài đè PhoneLink-0.3.1.apk. Ghép Android hoặc kết nối lại máy đã lưu. Quick Share không dùng được cho điều khiển.
2. Trên PC mở **PhoneLink → Mở cửa sổ ghim**. Nếu chỉ cần xem, chọn **Chia sẻ màn hình** trên Android như đợt 6.
3. Để thử chạm và vuốt, trên điện thoại chọn **Chia sẻ và điều khiển…**. Đọc giải thích và chỉ bật dịch vụ trợ năng **PhoneLink · Chạm và vuốt** nếu đồng ý. Nếu Android hoặc chính sách thiết bị chặn quyền này, dùng chế độ chỉ xem.
4. Quay lại PhoneLink, chọn **Chia sẻ và điều khiển…**, chọn một ứng dụng người dùng và kiểm tra địa chỉ PC. Xác nhận chia sẻ toàn màn hình rồi mở ứng dụng đã chọn ở chế độ toàn màn hình. Không dùng cửa sổ nổi, chia đôi hoặc ứng dụng chứa dữ liệu nhạy cảm.
5. Bấm **Bật chuột** trong cửa sổ PC. Nhấp để chạm, kéo để vuốt. Phím **Esc**, nút **Ngắt chuột** hoặc chuyển tiêu điểm khỏi cửa sổ sẽ ngắt chuột. Sau khi xoay cần bật lại chuột. Bấm **Dừng** để kết thúc cả hình và tiếng.
6. Khi phát hiện đã rời ứng dụng đã chọn, điện thoại thu hồi quyền chuột của phiên. Chia sẻ hình vẫn tiếp tục. Muốn điều khiển lại, dừng phiên và cấp lại. Tắt dịch vụ trong cài đặt trợ năng khi không dùng.

### Phạm vi quyền

- Dịch vụ kiểm tra tên gói qua sự kiện đổi cửa sổ và thực hiện chạm, vuốt. Không yêu cầu truy xuất cây nội dung, không gửi bàn phím hay thao tác hệ thống. Quyền trợ năng do Android quản lý riêng với quyền điều khiển từng phiên.
- Cử chỉ tác động lên tọa độ màn hình. Kiểm tra ứng dụng dựa vào sự kiện Android có thể chậm hoặc không phản ánh lớp phủ. Chỉ thử với ứng dụng và PC tin cậy. Toàn bộ màn hình vẫn có thể hiển thị trên PC kể cả khi ngắt chuột.
- Chỉ cửa sổ ghim đúng phiên có thể gửi cử chỉ. Giữ tối đa một thao tác đang chờ, bỏ khi đổi quyền, xoay, mất hình hoặc chờ quá 350 ms. Android kiểm tra lại quyền, trạng thái khóa và hướng màn hình khi nhận kết quả. Khi ngắt, một cử chỉ đã được Android thực thi có thể chạy hết.

### USB và Wi-Fi

- Dùng chia sẻ mạng qua USB, không cần ADB. Bật USB tethering trên điện thoại nếu thiết bị hỗ trợ. Tính năng này có thể dùng dữ liệu di động.
- Đóng phiên PC, làm mới danh sách card mạng, chọn IPv4 của card mới rồi mở lại phiên Android. Nếu không tự tìm thấy, nhập IP và cổng PC tại **Đổi địa chỉ PC · USB / Wi-Fi** trên điện thoại đã ghép. Ví dụ `192.168.42.2:4000`. Cần đúng chứng chỉ đã ghép. Dùng cách tương tự để quay lại Wi-Fi.
- Để so sánh, chạy cùng ứng dụng trong 60 giây trên mỗi đường truyền với cùng cấu hình âm thanh. Ghi FPS, thời gian gửi, thời gian vẽ và số lần mất kết nối. Thử xoay màn hình, chuyển app, thu hồi quyền và rút cáp. Không tự thay đổi firewall hoặc bật chia sẻ mạng.

### Đã kiểm tra ngày 16/12/2026

- 40 bài chính đạt, 4 bỏ qua. 14 bài tích hợp đạt, gồm một số bài có trong bộ chính. Java và Rust trao đổi cử chỉ mẫu qua HTTPS loopback, kiểm tra chống lặp, hết hạn, đổi ứng dụng, thu hồi và xoay. Năm nhóm giao diện Chrome đạt, gồm nhấp, kéo, bỏ điểm ngoài ảnh, Esc và chọn card mạng giả lập.
- Thử riêng bằng `dotnet run --file tools/PhoneLinkTransport.cs` với .NET 11 trên Windows. Kết nối có sẵn qua loopback, 5 gói làm nóng và 100 gói 64 KiB có xác nhận. TCP/TLS trung vị 0,315 ms, p95 0,604 ms. QUIC trung vị 0,531 ms, p95 0,805 ms. Số liệu không gồm khởi tạo kết nối hoặc dựng hình. Bản cài vẫn dùng HTTPS. QUIC mới có trong công cụ thử.
- APK versionCode 31, cùng chứng chỉ ký với 0.3.0. Chưa có điện thoại thật để xác minh cử chỉ hệ thống, xoay máy và so sánh USB với Wi-Fi trên thiết bị.


## Đợt 6 · Xem màn hình Android 0.3.0

### Cách sử dụng

1. Thoát WorkSpace ở khay hệ thống, mở EXE mới, cài đè PhoneLink-0.3.0.apk và kết nối lại Android đã ghép đôi trên cùng mạng riêng.
2. Trên PC chọn **PhoneLink → Màn hình Android → Mở cửa sổ ghim**. Cửa sổ luôn ở trên cùng, có thể di chuyển và đổi kích thước. Mỗi lần chỉ mở một phiên.
3. Trên điện thoại chọn **Chia sẻ màn hình**. Kiểm tra địa chỉ máy tính, chọn **Chỉ hình ảnh** hoặc **Kèm âm thanh**, rồi xác nhận hộp thoại chia sẻ của Android. Chỉ chọn ứng dụng cần trình chiếu nếu hệ thống hỗ trợ.
4. Âm thanh mặc định tắt trên PC. Nhấn **Bật tiếng** nếu đã cấp quyền trên Android. Android 10 trở lên có tùy chọn âm thanh ứng dụng. Hệ thống có thể gọi quyền này là quyền micro. PhoneLink chỉ dùng AudioPlaybackCapture cho nội dung đa phương tiện và trò chơi cho phép thu âm, không mở nguồn micro. Ứng dụng có thể chặn hình ảnh hoặc âm thanh.
5. Nhấn **Dừng** hoặc đóng cửa sổ PC. Trên Android có thể dừng trong app, từ thông báo dịch vụ khi được phép hiển thị, hoặc từ điều khiển chia sẻ của hệ thống. Muốn xem lại, mở cửa sổ mới và xác nhận lại trên điện thoại.

### Quyền và kỹ thuật

- Chỉ xem, không điều khiển. Quick Share không có quyền xem màn hình. Mỗi phiên cần cửa sổ nhận, khóa thiết bị đã duyệt và mã phiên dùng riêng. Không tự phát lại sau khi mở app.
- PC xóa hình và ngắt tiếng khi dừng. Android dừng khi người dùng thu hồi, khóa hoặc tắt màn hình, đóng tác vụ, quên PC hoặc mất kết nối. Khi mất tín hiệu, cửa sổ xóa hình sau khoảng 1,5 giây và phiên hết hạn sau khoảng 5 giây. Tránh mở nội dung nhạy cảm trong lúc trình chiếu.
- HTTPS ghim chứng chỉ, JPEG cạnh dài tối đa 960 px, mục tiêu tối đa 8 FPS, PCM mono 16 kHz. Không ghi hình hoặc ghi âm thành tệp. PC chỉ giữ gói mới nhất chờ hiển thị. Bản này dùng IPC nhị phân Tauri và Canvas để thử nghiệm, chưa chuyển sang đường dựng hình native Direct3D. Tốc độ phụ thuộc Wi-Fi và chi phí mở kết nối TLS từng khung. Có thể giật tiếng khi mạng chậm.
- Chỉ số **Gửi** là thời gian gửi và nhận xác nhận của gói trước. **Vẽ** gồm giải mã JPEG và đưa hình lên Canvas. Để đo độ trễ thực tế, so sánh đồng hồ mili giây trên điện thoại và hình hiển thị PC trong cùng một ảnh chụp bằng thiết bị thứ ba.

### Kiểm thử ngày 16/12/2026

- 39 bài chính đạt, 4 bỏ qua. 13 bài tích hợp đạt, gồm một số bài dùng chung với bộ chính. Có kiểm tra từ chối khi chưa mở cửa sổ, sai khóa, gói lỗi, mã hết hạn và từ chối gửi sau khi dừng.
- Java gửi 5 gói JPEG 96 × 160 kèm mẫu PCM sang Rust qua HTTPS loopback, trung bình 54 ms/gói. Năm nhóm kiểm thử Chrome đạt, gồm kiểm tra pixel JPEG, xử lý mẫu PCM, dừng, xóa hình và tắt tiếng.
- Công cụ `node tools/phonelink-gpu.cjs` phát hình giả lập 540 × 960 trên Chrome ẩn trong 14 giây. Lần đo này hiển thị 7 FPS và 3 ms vẽ tại lần cập nhật cuối. Giá trị cao nhất giữa các bộ đếm engine của tiến trình GPU Chrome trung bình 1% trên 8 mẫu. Không suy rộng số đo này cho WebView2 hoặc điện thoại thật.
- Cần thử trên máy thật với quyền bị từ chối, chia sẻ một ứng dụng, âm thanh, xoay máy, khóa màn hình, mất Wi-Fi và đóng cửa sổ. Kiểm tra hình không tự hiện lại sau mở khóa và quyền được hỏi lại khi tạo phiên mới.


## Đợt 5 · Chia sẻ từ công cụ phát triển 0.2.4

Thoát WorkSpace từ khay hệ thống, mở WorkSpace.exe mới và cài đè PhoneLink-0.2.4.apk. Kết nối Android đã ghép đôi và bật quyền văn bản hoặc tệp tương ứng. Các thao tác dưới đây dùng phiên Android trực tuyến.

- **Project** · Nhấp phải project → PhoneLink hoặc dùng Project Inspector. Chọn cổng và đường dẫn của project đang chạy, ví dụ /swagger/index.html. Kiểm tra URL rồi gửi. Trên Android chọn **Mở liên kết** và xác nhận. Có thể chọn APK, ZIP hoặc tệp trong thư mục project để thêm vào hàng đợi.
- **Theo dõi build** · Bật riêng cho từng project trong phiên. Chỉ gửi tên và trạng thái chạy, lỗi hoặc kết quả nhận diện từ các dòng log build phổ biến. Android lấy trạng thái mới nhất, có thể bỏ qua sự kiện trung gian. Bật kết nối nền trên điện thoại nếu cần nhận khi rời ứng dụng.
- **API Client** · Gửi URL hoặc nội dung phản hồi. Mở URL trong trình duyệt dùng GET, không phát lại request kèm header và body.
- **Database** · Trong bảng kết quả chọn PhoneLink, phạm vi dòng và định dạng JSON, CSV, TSV hoặc XML.
- **Notes và log** · Dùng menu chuột phải để chia sẻ ghi chú, một dòng log hoặc phần log đã lọc.

### Giới hạn và kiểm tra khi gặp lỗi

- WorkSpace chuyển localhost thành IP LAN của PC và thử cổng từ PC. Nếu điện thoại không mở được, kiểm tra mạng, địa chỉ lắng nghe, firewall và chứng chỉ HTTPS. WorkSpace không thay đổi cấu hình mạng.
- Xem kỹ bản xem trước. Bộ lọc che các trường bí mật thường gặp nhưng có thể bỏ sót. Văn bản sửa được trước khi gửi, tối đa 64 KiB, thay thế nội dung trước. Kiểm tra riêng nội dung tệp và ZIP.
- Khi thử trên máy thật, gửi một URL Swagger, hủy một lần rồi gửi lại, thử một dòng DB giả và bật theo dõi build trước khi chạy project. Kiểm tra cả khi mở Android và khi bật kết nối nền.


## Đợt 4 · Pin, thông báo và chạy nền Android 0.2.3

### Cập nhật từ bản 0.2.2

1. Thoát WorkSpace từ khay Windows và chạy WorkSpace.exe 0.2.3. Cài đè PhoneLink-0.2.3.apk trên Android 8 trở lên. Cùng package và chứng chỉ ký thử nên không cần gỡ APK cũ. Giữ ghép nối cũ. Nếu chưa ghép, xem hướng dẫn đợt 2 bên dưới.
2. Mở PhoneLink hai bên trên cùng mạng nội bộ tin cậy. Khi phiên Android kết nối, thẻ **Điện thoại** trên PC hiển thị mức pin, trạng thái sạc và chế độ hoạt động. Không cần cấp quyền đọc thông báo để xem pin.
3. Để nhận thông báo, trên PC bấm **Bật nhận**. Trên Android chọn **Bật đồng bộ thông báo**, xem mô tả, cấp quyền truy cập thông báo trong cài đặt hệ thống rồi quay lại PhoneLink. Chọn **Chọn ứng dụng**, đánh dấu những ứng dụng muốn chia sẻ và lưu. Mặc định danh sách trống.
4. Để tiếp tục cập nhật khi rời ứng dụng, chọn **Bật chạy nền** trong khi điện thoại đã kết nối. Cho phép PhoneLink hiển thị thông báo nếu hệ thống hỏi. Android hiển thị một thông báo kết nối có nút **Dừng**. Cũng có thể chọn **Dừng chạy nền** trong app. Nếu quyền hiển thị thông báo của PhoneLink bị tắt, kiểm tra trong cài đặt thông báo của Android.
5. Thử nhận thông báo từ ứng dụng đã chọn và một ứng dụng chưa chọn. Gạt bỏ thông báo trên Android để kiểm tra PC cập nhật. Trên Windows, mục PhoneLink hiện tối đa 30 thông báo đang hoạt động. Khi đang xem trang khác, WorkSpace báo có thông báo mới bằng toast chung. Không hiển thị nội dung riêng trong toast.
6. **Tắt nhận** trên PC xóa danh sách và chặn cập nhật thông báo ngay, không đóng phiên file hoặc văn bản. Có thể tắt trên Android, bỏ chọn ứng dụng hoặc thu hồi quyền hệ thống. **Thu hồi ghép nối** vô hiệu hóa khóa Android. Muốn dừng luôn dịch vụ trên điện thoại, bấm Dừng ở thông báo Android.

### Quyền riêng tư và giới hạn

- Quyền truy cập thông báo của Android có phạm vi rộng. Chỉ cấp nếu tin cậy bản cài. Ứng dụng lọc theo danh sách đã chọn trước khi gửi. Quyền hiển thị thông báo của chính PhoneLink và quyền đọc thông báo ứng dụng khác là hai quyền độc lập. Không yêu cầu quyền đọc SMS hoặc danh bạ.
- Giữ mặc định ẩn nội dung nếu có thông tin nhạy cảm. Nếu bật xem trước, chỉ thông báo công khai khi máy mở khóa mới có thể gửi bản xem trước. Bỏ qua thông báo bí mật, thông báo đang diễn ra, dòng tổng hợp nhóm và thông báo từ chính PhoneLink. Lọc các chuỗi chứa chữ số và một số từ khóa nhạy cảm. Không bảo đảm phát hiện mọi bí mật. Không chọn ứng dụng tài chính hoặc xác thực.
- PC chỉ giữ bản cập nhật mới nhất trong RAM, không lưu lịch sử. Chế độ Android trao đổi qua HTTPS với chứng chỉ đã ghép. Phiên trình duyệt Quick Share không có quyền gửi trạng thái. Khi mất bản cập nhật quá 55 giây, thẻ sẽ ẩn dữ liệu cũ. Thay đổi khi ngoại tuyến có thể cần đợi đến lúc kết nối lại hoặc hết thời hạn.
- Trong điều kiện hoạt động bình thường, Android gửi trạng thái khi có thay đổi và cập nhật định kỳ khoảng 30 giây. Không giữ khóa đánh thức CPU, không tự khởi động dịch vụ sau khi khởi động lại điện thoại. Android hoặc chính sách tiết kiệm pin của nhà sản xuất có thể trì hoãn hoặc dừng dịch vụ. Mở app lại sau khi đổi mạng để tìm địa chỉ PC mới. Chạy nền đợt 4 chỉ dành cho trạng thái và thông báo. Hàng đợi file vẫn cần mở ứng dụng.
- Bản APK cài ngoài có thể bị Android giới hạn quyền đọc thông báo. Nếu chưa thể cấp quyền, vẫn dùng được các phần còn lại. Không cần vô hiệu hóa bảo vệ của hệ thống.

### Kiểm thử

- 38 bài chính đạt, 4 bài bỏ qua. 10 bài tích hợp đạt, gồm 2 bài cũng có trong bộ chính. Java và Rust giao tiếp qua HTTPS loopback. Kiểm tra quyền trước duyệt, sai khóa, ghép nối từ phiên bản cũ, bật/tắt thông báo, ẩn OTP, không gửi xem trước khi khóa màn hình, lọc trùng, giới hạn 30 mục, mức pin ngoài dải, hết hạn và truyền file hai chiều sau khi đổi khóa.
- 69 kiểm tra DOM trong Chrome với dữ liệu giả lập ở các chiều rộng 1280, 960 và 420 px. Kiểm tra pin yếu, sạc, chế độ nền, nội dung hiển thị dưới dạng văn bản và xóa khi tắt nhận.
- APK versionCode 23, Android API 26–35 là mức tối thiểu và mức target, chữ ký v2/v3. Chưa kiểm thử trên điện thoại thật. Cần thử quyền hệ thống, gạt thông báo, khóa màn hình, mất Wi-Fi và độ ổn định khi chạy nền. Để đo pin, so sánh hai khoảng chờ cùng thời lượng và điều kiện Wi-Fi, tắt rồi bật chạy nền. Ghi mức pin đầu/cuối, thời gian, mẫu điện thoại và phiên bản Android. Không có số đo thực tế trong bản bàn giao này.


## Đợt 3 · Hàng đợi và chia sẻ Android 0.2.2

### Dùng thử

1. Thoát phiên cũ từ khay Windows. Chạy WorkSpace.exe 0.2.2 và cài đè PhoneLink-0.2.2.apk. Giữ dữ liệu của hai ứng dụng. Nếu đã ghép từ 0.2.1 thì không cần quét lại trừ khi đã thu hồi hoặc cần thay đổi quyền.
2. Kiểm tra quyền **File** và **Văn bản**. Nếu trước đây chỉ cấp quyền văn bản, thu hồi trên PC, quên máy tính trên Android rồi ghép lại và đánh dấu File. Chọn đúng IP LAN của máy tính.
3. Trên PC dùng Chọn nhiều file, Chọn thư mục hoặc thả vào trang PhoneLink. Xác nhận nội dung trước khi chia sẻ. Trên điện thoại bấm Lưu từng mục để chọn nơi lưu. Tệp đã cho phép tải vẫn xuất hiện trên PC cho đến khi gỡ hoặc đóng phiên.
4. Trên Android chọn nhiều file hoặc thư mục. Cũng có thể chọn ảnh, tài liệu hay văn bản trong ứng dụng khác, chọn Chia sẻ → PhoneLink rồi xác nhận. File vào hàng đợi gửi, văn bản vào bản nháp. Bấm Gửi văn bản để gửi bản nháp.
5. Dùng **Tạm dừng**, **Tiếp tục** hoặc **Gỡ / Hủy** trong từng mục trên Android. Có thể hủy phần đang nhận từ phía Windows. Khi mất Wi-Fi, giữ phiên và mở lại PhoneLink sau khi mạng trở về. Nếu mục đang tạm dừng, bấm Tiếp tục.
6. Dùng **Dán từ clipboard** để đọc nội dung vào ô soạn và **Sao chép** để sao chép văn bản nhận được. Không theo dõi clipboard ngầm.

### Cách truyền và giới hạn

- Hàng đợi áp dụng cho hai ứng dụng 0.2.2 với chế độ ghép Android. Quick Share trên trình duyệt vẫn dùng phiên tạm một file. Cập nhật cả hai phía để dùng giao thức truyền nhiều phần.
- Chia tối đa 2 MiB mỗi phần. Android gửi theo thứ tự, kiểm tra lại số byte PC đã nhận sau gián đoạn. Khi tải xuống, Android dùng độ dài phần đã lưu tạm. SHA-256 được kiểm tra trước khi công bố file nhận. PC hiển thị tiến độ cấp dữ liệu, Android hiển thị kết quả kiểm tra cuối.
- Trong một phiên PC nhận tối đa 50 file với tổng dung lượng 512 MiB. Danh sách PC chia sẻ tối đa 50 mục với tổng dung lượng 512 MiB cùng lúc. Android giữ tối đa 50 mục trong hàng đợi, tính cả các mục đã xong chưa dọn. Chia lô nếu nhiều hơn. File PC nhận nằm trong Downloads/WorkSpace PhoneLink với tên riêng và đuôi .download.
- Mỗi thư mục tạo một ZIP giữ đường dẫn tương đối, tối đa 5000 mục, sâu tối đa 32 cấp. Không tự giải nén. Bỏ qua một số thư mục và file nhạy cảm phổ biến như .git, .ssh, node_modules, .env*, *.pem, *.key, *.pfx. Bộ lọc không phát hiện mọi bí mật. Kiểm tra kỹ trước khi chia sẻ.
- Dùng đĩa tạm để giữ dữ liệu nhất quán và hạn chế RAM. Cần đủ dung lượng cho cả bản tạm và bản đầu ra. Nếu Android đã tạo chỗ lưu rồi hủy nhận, ứng dụng quản lý file có thể để lại một file rỗng.
- Tiếp tục trong cùng phiên và khi hàng đợi trên điện thoại còn tồn tại. Chưa khôi phục hàng đợi sau khi ép dừng app, Windows khởi động lại hoặc đóng phiên. Không chạy chuyển file liên tục dưới nền. Hủy khi mất kết nối có thể cần hủy cả phần nhận trên PC hoặc đóng phiên để giải phóng file tạm.


### Kết quả kiểm thử đợt 3

- 38 bài chính đạt, 4 bỏ qua. 8 bài tích hợp đạt, trong đó có 2 ca chung với bộ chính. 55 kiểm tra DOM trên Chrome đạt với dữ liệu giả lập.
- Client Java và máy chủ Rust chạy HTTPS loopback. Dữ liệu 12 MiB + 321 byte truyền hai chiều, làm mới khóa phiên khi gửi được 4 MiB và tải được 2 MiB. Máy nhận giữ đúng offset, đối chiếu SHA-256 và byte đầu ra. Lần đo trên máy phát triển mất 1435 ms chiều gửi lên và 740 ms chiều tải về. Không dùng các số này làm cam kết tốc độ Wi-Fi.
- Bài kiểm thử bắt lỗi sai vị trí, sai SHA-256, quá giới hạn, file rỗng, hủy và gửi lại yêu cầu hoàn tất. Mô phỏng lỗi ghi bằng đường dẫn không thể tạo thư mục. Chưa thử trên ổ đầy thực. Kiểm tra ZIP có cấu trúc con, bỏ file .env.test và private.pem, dữ liệu ổn định khi bản gốc bị sửa.
- APK versionCode 22, cùng chữ ký thử với 0.2.1. Cần test trên Android thật với trình chọn file, menu Chia sẻ, clipboard, chuyển Wi-Fi và kéo thả từ Windows Explorer vào WebView2.

## Đợt 2 · Android Companion 0.2.1

### Cài và ghép nối

1. Thoát WorkSpace ở khay hệ thống rồi chạy WorkSpace.exe 0.2.1. Chọn PhoneLink và địa chỉ IPv4 cùng mạng điện thoại.
2. Chép PhoneLink-0.2.1.apk sang Android 8 trở lên, ví dụ qua USB. Cài bản thử do dự án ký. Nếu Android yêu cầu quyền cài đặt cho ứng dụng quản lý file, chỉ cấp cho nguồn tin cậy và tắt lại sau khi cài.
3. Trên PC bấm **Ghép Android bằng ứng dụng**. Trên Android mở PhoneLink, bấm **Quét mã QR** rồi cấp quyền camera. Dùng mã Android, không dùng QR Quick Share của trình duyệt.
4. So sánh mã 6 số và tên máy, chỉ xác nhận nếu khớp. Mặc định PC cấp quyền văn bản. Bật thêm **File** nếu cần gửi và nhận file. Muốn thay đổi quyền hãy thu hồi và ghép lại.
5. Thử gửi văn bản hai chiều. Với file, chọn file bằng trình chọn hệ thống và chọn vị trí lưu khi tải. Hạn mức nhận từ Android là 50 file, tổng 512 MiB mỗi phiên. Nguồn file phải cung cấp kích thước. Nội dung PC gửi phải được chọn chủ động.
6. Tắt mở ứng dụng Android để thử tự kết nối. Nếu PC vẫn giữ IP và phiên Android đang bật, WorkSpace thử khôi phục khi chạy lại. Khi đổi IP PC, đóng phiên và chọn địa chỉ LAN mới rồi bấm **Mở lại Android**. Điện thoại tìm lại địa chỉ bằng mDNS khi kết nối thất bại. Nếu Wi-Fi chặn multicast, kiểm tra lại mạng.
7. **Đóng phiên** dừng kết nối và tắt tự mở lại, vẫn giữ ghép nối. **Thu hồi** trên PC hủy phiên và xóa thông tin tin cậy. **Quên máy tính** trên điện thoại chỉ xóa cục bộ. Để ghép mới, thực hiện cả hai phía.

### Phạm vi

- Một PC và một điện thoại được tin cậy tại một thời điểm. Hai chế độ Quick Share và Android dùng chung một vị trí phiên. QR ban đầu hết hạn sau 15 phút. Sau khi duyệt Android, phiên tiếp tục đến khi đóng hoặc thu hồi. Khi không thấy điện thoại, trạng thái trở về chờ sau khoảng 12 giây.
- App Android dùng Java native, Views, ZXing 3.5.3 và API hệ thống thay cho dự kiến Kotlin/Compose. Không yêu cầu Google Play Services. Camera chỉ dùng khi mở màn hình quét. Không tự đọc clipboard, không yêu cầu truy cập toàn bộ bộ nhớ.
- QR chứa địa chỉ, mã dùng một lần và SHA-256 chứng chỉ. Android kiểm tra chứng chỉ trong TLS trước khi gửi bí mật. Điện thoại sinh khóa truy cập ngẫu nhiên 256 bit, bảo vệ bằng AES-GCM với khóa Android Keystore. PC chỉ lưu mã băm khóa truy cập cùng chứng chỉ, khóa TLS, IP, cổng, tên, quyền và trạng thái trong android-pair.dpapi bằng Windows DPAPI. Mỗi lần nối lại đổi khóa phiên. Không chia sẻ QR hay file khóa.
- Tự kết nối lại khi app Android đang mở hoặc quay lại foreground. Chưa triển khai dịch vụ nền, đồng bộ thông báo hoặc điều khiển. Hạn chế mạng khách, VPN và Wi-Fi doanh nghiệp có thể ảnh hưởng mDNS. Chưa kiểm chứng trên thiết bị Android thật.

### Build và test

Từ thư mục dự án chạy `./mobile/android/build.ps1 -Jdk <đường-dẫn-JDK>` trong PowerShell. Bản thử build bằng JDK 25 của DataGrip, biên dịch Java 8, aapt2, D8, zipalign và apksigner. Trong `src-tauri/target/phone-sdk` cần giải nén build-tools_r35_windows.zip vào android-15, platform-35_r02.zip vào android-35 và đặt com.google.zxing:core:3.5.3 tại zxing.jar. Bộ test Java dùng thêm org.json:json:20250517 tại json.jar. Khóa ký thử nằm trong .phone-signing, được loại khỏi Git. Giữ khóa để cập nhật APK qua cùng chữ ký. Không dùng khóa thử làm khóa phát hành.

- Chữ ký APK v2/v3 hợp lệ. Package com.modozu.phonelink, versionCode 21, min API 26, target API 35.
- 38 bài test chính đạt và 4 bỏ qua. 6 bài kiểm thử tích hợp đạt, gồm 2 ca trùng bộ chính. Thử Java trên JDK bằng mã Peer.java với địa chỉ kiểm thử giới hạn ở loopback, xác thực chứng chỉ, chặn sai khóa, chặn file khi chỉ duyệt văn bản, DPAPI và nối lại sau thay cổng. Chạy `cargo test --locked --manifest-path src-tauri/Cargo.toml --test phone_browser -- --include-ignored`.
- 41 kiểm tra giao diện với Chrome giả lập dữ liệu đạt. Chưa chạy APK trên thiết bị thật hoặc emulator. Cần thử camera, Android Keystore, thay đổi Wi-Fi, mDNS, file thực và khôi phục Windows.

## Đợt 1 · Quick Share 0.2.0

Tài liệu thiết kế, phạm vi bàn giao và kế hoạch triển khai · 16/12/2026

PhoneLink giúp người dùng Windows chuyển nội dung giữa máy tính và điện thoại cá nhân. Phiên bản 0.2.0 cung cấp **Quick Share** qua trình duyệt, không cần cài app điện thoại, tài khoản hay máy chủ Internet. Danh sách thiết bị là những dịch vụ PhoneLink có thể tìm thấy trong LAN và những tên người dùng chủ động lưu. Ghép nối lâu dài bằng ứng dụng Android thuộc đợt 2.

## Dùng thử trong 2 phút

1. Mở **WorkSpace → PhoneLink**. Kết nối máy tính và điện thoại vào cùng mạng riêng tin cậy. Máy tính có thể dùng Ethernet nếu hai thiết bị liên lạc được qua LAN.
2. Chọn IPv4 nội bộ của máy tính. Nếu có VPN, Docker hoặc nhiều adapter, chọn địa chỉ cùng mạng điện thoại. Bấm **Tạo mã QR**. Windows có thể hỏi quyền nhận kết nối. Chỉ cấp quyền trên mạng riêng tin cậy.
3. Quét QR bằng camera điện thoại. Giữ QR riêng tư. Không gửi ảnh QR cho người khác. Địa chỉ hiện dưới QR chỉ để đối chiếu và không chứa mã vào phiên.
4. Máy tính tạo chứng chỉ HTTPS tự ký mới cho mỗi phiên. Trình duyệt có thể cảnh báo. Mở **Chứng chỉ phiên** trên máy tính và so sánh SHA-256 với chi tiết chứng chỉ trên trình duyệt. Nếu không kiểm chứng được, dừng tại đây. Không cài chứng chỉ gốc hay tắt xác minh hệ thống. Việc đối chiếu mã bước sau không thay thế kiểm tra chứng chỉ.
5. So sánh mã 6 số do trang điện thoại hiển thị với máy tính. Chỉ bấm **Cho phép** khi khớp. Nếu sai, bấm **Từ chối**, tạo phiên khác.
6. Gửi văn bản hoặc chọn file trên máy tính. Điện thoại hiển thị nội dung mới nhất và nút tải. Từ điện thoại có thể gửi file và văn bản ngược lại. Giữ trang điện thoại mở. Nếu tải lại trang, đóng phiên cũ rồi tạo QR mới.
7. Bấm **Đóng phiên** khi xong. Thu nhỏ WorkSpace xuống khay hệ thống vẫn duy trì phiên đến khi hết hạn. Thoát hẳn WorkSpace sẽ dừng máy chủ.

### Giới hạn và lưu trữ

| Hạng mục | 0.2.0 |
|---|---|
| Thời hạn | 15 phút tính từ lúc tạo, gồm cả thời gian chờ duyệt. Một thiết bị mỗi phiên |
| Mạng | IPv4 riêng, cổng TCP tạm do Windows chọn. Không mở cổng Internet, không tự sửa firewall |
| Tìm thiết bị | Quét mDNS theo yêu cầu trong khoảng 3 giây, loại dịch vụ `_phonelink._tcp.local.`. Chỉ hiển thị dịch vụ tương thích, không liệt kê mọi điện thoại trong Wi-Fi |
| File PC gửi | Chia sẻ một file tại một thời điểm, tối đa 512 MiB. Có thể gỡ hoặc thay file. Trình duyệt nhận bằng Blob nên thử file nhỏ trước |
| File điện thoại gửi | Tối đa 50 file, tổng 512 MiB mỗi phiên. Đường dẫn nằm trong thư mục Downloads do Windows cấu hình, dưới `WorkSpace PhoneLink` |
| Tên file nhận | Tiền tố ngẫu nhiên, tên đã lọc, đuôi `.download`. Kiểm tra nguồn và kiểu file trước khi đổi tên. Không tự mở, không ghi đè |
| Văn bản | 64 KiB UTF-8 mỗi lần, lưu nội dung mới nhất theo từng chiều trong phiên. Sao chép thủ công |
| Thiết bị gần đây | Tối đa 12 tên và mốc thời gian lưu cục bộ khi bấm Lưu. Có thể Quên. Tên không đại diện cho danh tính đã xác thực |
| Dữ liệu còn lại | File đã nhận, bản đã tải, tên đã lưu và nội dung đã sao chép vẫn tồn tại sau khi đóng phiên |

Nếu không truy cập được, kiểm tra đúng IP, hai thiết bị có chung mạng, VLAN, chế độ cách ly Wi-Fi khách, quyền mạng riêng của trình duyệt và firewall Windows. Nếu mDNS bị chặn, thử QR trực tiếp. Không chuyển tiếp cổng ra Internet. Trình duyệt không hiển thị chi tiết chứng chỉ có thể chưa phù hợp với cách ghép nối này.

## Kiến trúc và lựa chọn kỹ thuật

- Giữ Tauri 2, Rust và giao diện HTML/CSS/JS của WorkSpace. Dùng chung điều hướng, theme, tray và cơ chế cập nhật. Không khởi động dịch vụ PhoneLink khi mở app.
- `ui/phonelink.js` và `ui/phonelink.css` quản lý giao diện desktop. Chỉ đọc trạng thái định kỳ khi đang ở trang PhoneLink và có phiên. Màn hình nhỏ ưu tiên một cột.
- `src-tauri/src/phonelink.rs` quản lý phiên trong Tauri State. Rust mở listener giới hạn trên IP đã chọn, tối đa 6 kết nối TCP xử lý cùng lúc. Truyền file theo khối 64 KiB, nhận qua file tạm rồi mới công bố file hoàn chỉnh. Đóng phiên hủy quyền truy cập và dừng listener. Không có dịch vụ Windows riêng.
- `src-tauri/src/phone.html` là trang di động tự chứa. Không tải tài nguyên bên thứ ba, không có quyền gọi Tauri. Nội dung được gán qua textContent hoặc value.
- QR có bí mật ngẫu nhiên 128 bit ở phần fragment, trang bỏ fragment khỏi thanh địa chỉ và đổi một lần lấy khóa phiên. Trước khi desktop duyệt, không có quyền tải hoặc tải lên. Kiểm tra Host, Origin khi có, IP thiết bị và khóa. Dịch vụ được tìm bằng mDNS không mặc nhiên được tin cậy.
- Phiên Quick Share chỉ cấp chung quyền gửi và nhận file, văn bản. Không có quyền đọc toàn ổ đĩa, lấy clipboard nền, đọc thông báo, gọi shell hay thao tác database. Không lưu khóa phiên để tự nối lại.
- Chứng chỉ tự ký là hạn chế trải nghiệm của bản trình duyệt. Ưu tiên xác thực khóa công khai trực tiếp từ QR trong app Android. Chưa có đánh giá bảo mật độc lập. Không dùng để chia sẻ bí mật trước khi xác minh danh tính hai bên.

## Lộ trình dự kiến

| Đợt | Phiên bản dự kiến | Phạm vi | Điều kiện nghiệm thu |
|---|---|---|---|
| 1 | 0.2.0 | Giao diện, phiên tạm, mDNS, tên thiết bị, Quick Share | QR một lần, chặn trước khi duyệt, file và text hai chiều, đóng phiên, thử trên điện thoại thật |
| 2 | 0.2.1 | Android Companion native, QR xác thực danh tính hai chiều, khóa Android Keystore và Windows DPAPI, quyền theo tính năng | Ghép một lần, tự nối lại sau đổi IP, thu hồi khóa có hiệu lực, không tự tăng quyền |
| 3 | 0.2.2 | Hàng đợi file và thư mục, kéo thả, Android Share Sheet, hủy và tiếp tục, SHA-256, clipboard chủ động | Ngắt mạng rồi nối lại, file trùng tên, ổ đầy, kiểm tra hash. Đo với file lớn |
| 4 | 0.2.3 | Trạng thái, pin, thông báo Android chọn theo ứng dụng, hoạt động nền | Tắt quyền có tác dụng ngay, ẩn nội dung nhạy cảm, đo pin khi chờ |
| 5 | 0.2.4 | Project, API, Database, Notes, thông báo build | Mở URL test từ LAN, gửi dữ liệu chọn lọc, xem trước, che bí mật, không tự sửa bind và firewall |
| 6 | 0.3.0 | Xem màn hình Android, cửa sổ ghim, âm thanh theo quyền | Người dùng đồng ý từng phiên, dừng tức thì, đo độ trễ và tải GPU, không lưu video mặc định |
| 7 | 0.3.1 | Điều khiển Android theo quyền, thử USB và QUIC | Tách quyền xem và điều khiển, xử lý xoay màn hình, ngắt khi thu hồi, so sánh với Wi-Fi |
| 8 | 0.4.0 | iOS Companion với SwiftUI, Share Extension, thử ReplayKit và ANCS | Xác minh trên iPhone thật và Bluetooth adapter Windows. Công bố ma trận tương thích |

Các mốc sau 0.2.0 là định hướng. Tách thư viện giao thức Rust dùng chung sau khi giao thức đã ổn định. Không bắt buộc viết lại UI bằng WinUI. Giữ video ngoài IPC JavaScript, xem xét Direct3D và Media Foundation sau benchmark.

### Tích hợp dành cho lập trình viên

- Project Inspector cung cấp mở URL hoặc Swagger trên điện thoại khi server lắng nghe LAN. Kiểm tra port, bind và TLS. Không tự mở rộng quyền truy cập.
- Cho phép gửi APK, ZIP và log đã chọn. Loại trừ mặc định .git, .env, khóa riêng, chứng chỉ có khóa và thư mục build không cần thiết.
- API, Database và Notes dùng chung thao tác chia sẻ. Cho xem trước dữ liệu, che token, cookie, thông tin xác thực và chỉ gửi khi người dùng đồng ý.
- Điện thoại có thể gửi ảnh lỗi vào Notes hoặc clipboard. Thông báo build, crash và Git cần đăng ký riêng.

### Hiệu năng và quyền riêng tư

Mục tiêu cần đo trên cùng máy, cùng đường truyền và cùng loại ổ đĩa. So sánh trước và sau khi bật tính năng. Đặt mục tiêu CPU tăng dưới 1% khi kết nối rảnh, RAM tăng dưới 35 MB phía desktop và tốc độ file hữu ích ít nhất 80% đường cơ sở khi đã tối ưu. Đây chưa phải kết quả đo. Theo dõi p50/p95 độ trễ, jitter, mất gói, số frame rơi và nhiệt độ. Khi quá tải ưu tiên input, audio, video, thông báo rồi file. Hạ bitrate, độ phân giải và FPS theo điều kiện. Giới hạn hàng đợi.

AI và kết nối ngoài LAN là nghiên cứu sau các đợt trên. MuseAI chỉ nhận nội dung được chọn. Không truyền ngầm màn hình hoặc thông báo. Chưa giả định server có TURN, UDP hay relay. Chỉ nghiên cứu relay sau khi có kiểm chứng chi phí, băng thông, mã hóa đầu cuối và lựa chọn bật rõ ràng.

## Kiểm thử và bàn giao

- `cargo test --locked --manifest-path src-tauri/Cargo.toml --bin workspace` chạy bộ kiểm thử Rust. Bài Quick Share dùng 127.0.0.1, tin riêng chứng chỉ của phiên thử. Kiểm tra sai khóa, QR lặp, chưa duyệt, Unicode, byte file hai chiều, tên file, giới hạn dung lượng và ngắt phiên.
- `node tools/phonelink.test.cjs` kiểm tra DOM trong Chrome với bridge và mạng giả lập, kích thước 1280, 960 và 420 px.
- `cargo test --locked --manifest-path src-tauri/Cargo.toml --test phone_browser phone_in_chrome -- --ignored` thử trang điện thoại thật trên HTTPS loopback bằng Chrome và Node trên Windows. Chỉ tin khóa công khai của phiên thử trong hồ sơ tạm.
- Cần thử thực địa với Android Chrome và iPhone Safari, khả năng xem chứng chỉ, Wi-Fi doanh nghiệp, mDNS giữa hai máy, sleep/wake, file sát giới hạn, hủy khi đang truyền và quá hạn 15 phút.

### Kết quả trên máy phát triển ngày 16/12/2026

| Kiểm tra | Kết quả |
|---|---|
| Bộ test chính | 38 đạt, 4 bỏ qua theo cấu hình, 0 lỗi |
| Bộ phone_browser chạy với --include-ignored | 5 đạt, gồm 2 ca HTTPS và truyền thiếu byte đã có trong bộ chính |
| Desktop 1280 và 960 px, trang mobile 420 px | 33 xác nhận DOM đạt. Dữ liệu và bridge giả lập |
| Chrome với HTTPS loopback thật | Trang dùng khóa thử và phiên do Rust cấp, hiện đúng file sau khi duyệt. Không dùng điện thoại thật |
| Thu hồi và hết hạn | Đã thử trạng thái bị dừng và thời gian giả lập vượt 900 giây |
| File nhận | Đã so byte hai chiều, tên trùng không ghi đè, tên chứa đường dẫn được lọc, yêu cầu quá giới hạn bị từ chối |
| Kiểm tra đầu vào | Sai Host, Origin, mã truy cập và dùng lại QR đều bị từ chối |

Rustls cảnh báo bộ cung cấp ring hiện dùng chưa hỗ trợ thuật toán hậu lượng tử. Đánh giá chuyển bộ cung cấp trước khi mở rộng phiên lâu dài. Chưa đo hiệu năng trên LAN thực và chưa xác nhận khả năng đọc QR từ camera.
