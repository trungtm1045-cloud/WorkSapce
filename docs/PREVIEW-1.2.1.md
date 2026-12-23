# WorkSpace 1.2.1 · Bản thử tối ưu hiệu năng

EXE Windows ở thư mục gốc. SHA-256 `7584F30ED492889D3020E9F319B8BCA2C42DFAA971343A605DC01C95587477EA`. Đây là bản build profile preview, chưa phát hành. Không có thay đổi APK.

## Cài đặt → Hiệu năng

- Chọn **Nhịp cập nhật CPU / RAM → Tự động**. Cài mới dùng tự động. Cấu hình cũ giữ chu kỳ cố định đã lưu để người dùng chủ động đổi.
- Khi đang khởi động, tự động lấy mẫu sau 750 ms. Khi chạy trên Projects, nhịp cân bằng 2 giây, tiết kiệm 5 giây, hiệu năng cao 1 giây. Trang khác 6–10 giây. Không có project chạy thì nghỉ 20–30 giây giữa hai lượt.
- Khi có hoạt động, backend thường dò toàn bộ tiến trình khoảng 12 giây một lần, các lượt xen giữa cập nhật PID đã biết và tiến trình con. Trong lúc khởi động có thể dò nhanh hơn. Khi hoàn toàn rảnh, phát hiện phiên ngoài ở lần lấy mẫu tiếp theo. Khi trở lại từ khay, cập nhật ngay. Dừng polling khi thu xuống khay mặc định bật.
- Git ưu tiên dòng đang xem và project đang chạy. Cache đường dẫn gốc 5 phút, kết quả âm 1 phút. Kiểm tra trạng thái local theo chu kỳ phút, fetch đặt riêng từ 1–30 phút hoặc tắt. Lỗi mạng tăng thời gian chờ tới 30 phút. Fetch thủ công vẫn khả dụng.
- Đặt số project khởi động đồng thời, giảm hiệu ứng và nạp tính năng theo nhu cầu. SQL Editor, terminal và Studio được lưu trong phiên sau khi nạp. Bật cập nhật model khi mở app có thể nạp Studio sớm.
- Sau 10 phút không dùng, kết quả của tab SQL không hoạt động có thể được giải phóng. Câu lệnh giữ lại, kết quả cần chạy lại thủ công. Không tự thực thi lại SQL.
- Dọn dẹp chỉ xóa cache danh mục model ở localStorage và file tạm sao lưu của kho tùy chọn. Không xóa lịch sử, ghi chú, backup, phiên hay cache WebView2 toàn hệ thống.

## Projects, ghi chú và dữ liệu

- Gán một project vào nhiều nhóm hoặc bật luôn hiện. Khi dòng đã chọn bị ẩn bởi bộ lọc, xác nhận thao tác với toàn bộ hoặc chỉ phần hiển thị.
- Ghi chú lưu sau 400 ms và lưu sớm khi chuyển ghi chú, mất focus hoặc ẩn trang. Nếu phát hiện revision khác khi lưu thì tạo bản xung đột. Đây là kiểm tra lạc quan, chưa bảo đảm xử lý đồng thời tuyệt đối giữa nhiều cửa sổ.
- preferences.sqlite trong thư mục settings của app local data lưu bản sao mã hóa DPAPI của projects, prefs, notes và PowerToy. Khi khóa localStorage bị thiếu, ứng dụng thử khôi phục từ SQLite. Giá trị đang tồn tại ở localStorage có ưu tiên để tương thích. Không xóa dữ liệu cũ khi nâng cấp.
- previous.sqlite là snapshot luân phiên khi ghi sau khoảng 24 giờ. Không tự thay DB hỏng bằng snapshot. Bản sao phụ thuộc tài khoản Windows tương ứng. Chưa hỗ trợ phục hồi sang máy khác qua màn hình Settings.

## Database

| Phạm vi | Cách dùng và giới hạn |
|---|---|
| Bảng kết quả | Trên 150 dòng, chỉ dựng phần nhìn thấy và vùng đệm. Ctrl+A chọn trên toàn bộ dữ liệu đã tải sau lọc |
| Phân trang | Áp dụng khi duyệt bảng trên server. SQL tự nhập dùng giới hạn kết quả có sẵn. Không tự sửa câu SQL |
| Lịch sử, chỉ đọc | Tìm trong 50 câu gần nhất. Khóa chỉ đọc của Explorer chặn thực thi SQL tự do, plan và sửa ô. Khuyến nghị dùng thêm quyền chỉ đọc trên server |
| Kết nối | Tái sử dụng phiên live, tối đa 12 phiên lưu đồng thời. Không tự thu hồi phiên đang dùng. PostgreSQL bật TCP keepalive sau 60 giây. Chưa có pool tự điều phối cho mọi driver |
| Màu môi trường | Gán DEV, TEST hoặc PROD cho kết nối. Màu chỉ giúp nhận diện, không thay đổi quyền |
| Hủy lệnh | PostgreSQL và SQL Server có luồng hủy query sẵn có. Chưa mở rộng cho mọi driver |
| Giao dịch | PostgreSQL có BEGIN, COMMIT, ROLLBACK dùng chung cho tab SQL trên cùng kết nối. Không trộn với câu điều khiển transaction gõ tay. Kết thúc giao dịch trước khi đổi kết nối. Sửa ô qua giao diện bị chặn khi đang dùng giao dịch này |
| CSV ↓ | PostgreSQL xuất toàn bộ bảng theo luồng COPY sang file tạm cạnh file đích. Chỉ thay file khi ghi thành công. Không áp dụng filter, không loại cột, kiểm tra dữ liệu trước khi mở bằng bảng tính. Trong lúc xuất thao tác database khác có thể phải chờ |
| Xuất kết quả đã tải | Copy, CSV, TSV, JSON, XML từ kết quả trên máy vẫn dùng bộ nhớ. Chưa hỗ trợ streaming mọi định dạng |

## Kiểm chứng

- Kiểm tra cú pháp 39 file JS của ứng dụng. Rust 83 đạt, 8 bỏ qua. ACL 55 lệnh. Có cảnh báo rustls cũ trong PhoneLink.
- Chrome với dữ liệu mẫu kiểm tra tải theo nhu cầu, bộ nhớ đệm script, lưới 10.000 dòng, xung đột ghi chú, đổi ngôn ngữ qua 10 trang, thao tác nhóm và bố cục. Studio 9 theme × 3 menu × 2 kích thước × 4 ngôn ngữ.
- 25 ca PowerToy qua PowerShell gồm OCR Việt, chọn một dòng, đóng popup, clipboard và thanh cuộn. Helper biên dịch sẵn khởi động được khi mở EXE trên Windows.
- So sánh lượng JS tham chiếu ban đầu trong index với cấu hình tiếng Việt. Trước 2.018.337 byte. Sau khoảng 322 KB gồm bộ ngôn ngữ và script chọn ngôn ngữ. Không dùng số này để suy ra mức giảm RAM hoặc thời gian mở.
- Chưa nghiệm thu giao dịch, hủy lệnh, export trên server thật, chạy dài hạn hay trên máy Windows sạch. Cần kiểm thử với database dùng riêng cho thử nghiệm trước khi dùng tính năng ghi. Chưa benchmark tốc độ khởi động nhiều lần.

Xem thêm [PowerToy](POWERTOY.md) và [quy ước UI](UI-COMPONENTS.md).
