# PowerToy trong WorkSpace

Bản thử 1.2.1. Mở **Phím tắt và trạng thái** để xem nhanh các tổ hợp phím và OCR. Menu khay **Bật / tắt PowerToy** tạm dừng hoặc khôi phục bộ công cụ đã bật. Phần kiểm tra trùng chỉ đối chiếu các phím do WorkSpace quản lý.

Khi build, build.rs ghép helper C# và biên dịch bằng .NET Framework 64-bit, sau đó nhúng Tools.exe vào WorkSpace.exe. Chỉ khi có công cụ bật, WorkSpace mới tạo tiến trình từ thư mục tạm. Helper có 8 giây để báo sẵn sàng. Dữ liệu ngôn ngữ được giải nén lúc bật Text Extractor. DLL và engine Tesseract nạp khi nhận diện. Trạng thái OCR phản ánh lần dùng gần nhất, không đo độ chính xác của từng ngôn ngữ.
 Vào **Hỗ trợ → PowerToy**, bấm thẻ để đặt phím tắt và bật công tắc. Các phím tắt đã tùy chỉnh của tiện ích còn dùng được giữ nguyên. Sáu mục đã bỏ là Clipboard Manager, Window Layout, Quick Preview, Localhost Manager, File Watcher và Quick Translate.

## Làm việc với màn hình

- **Alt+Tab per monitor** cho phép nhấp **×** trên một thẻ hoặc nhấn X khi thẻ được chọn để yêu cầu đóng cửa sổ. Ứng dụng đích có thể hỏi lưu, hủy đóng hoặc ẩn xuống khay hệ thống.

- **Find My Mouse** dùng lớp phủ trong suốt trên màn hình chứa con trỏ. Nội dung bên dưới vẫn chuyển động. Nhấp chuột để vòng sáng lan ra rồi biến mất, hoặc nhấn Esc để đóng ngay.
- **Crop & Lock** lấy cửa sổ tại tâm vùng chọn. Hãy chọn vùng nằm trong một cửa sổ. Vùng ghim giữ tọa độ tương đối với góc cửa sổ và thu phóng theo kích thước khung xem. Có thể di chuyển hoặc che cửa sổ nguồn. Khi thu nhỏ nguồn, khung xem tạm dừng. Đóng nguồn sẽ đóng khung. Vùng ghim không bám một thành phần bên trong trang khi cuộn. Nội dung được bảo vệ có thể trống.
- **Screen Zoom** có mức 2×, 3×, 4×, 6×, 8×, 12× và 16×. Thay đổi trên thanh công cụ có hiệu lực trong cửa sổ hiện tại. Đổi mặc định ở thẻ Screen Zoom. Khi con trỏ ở trong cửa sổ zoom, hình dừng để thao tác. **Làm nét** tăng tương phản tại biên và hiển thị điểm ảnh rõ. Với vùng nguồn lớn hơn 500.000 điểm ảnh, ứng dụng bỏ bước tăng tương phản để giới hạn CPU.
- **Text Extractor** nhận diện tiếng Việt và Anh cục bộ bằng Tesseract trên Windows x64. Nếu không tải được thư viện hoặc không tìm thấy chữ, ứng dụng thử Windows OCR với ngôn ngữ đã cài. Kết quả **không tự ghi clipboard**. Nhấn Ctrl+C để sao chép toàn bộ, hoặc bôi đen rồi Ctrl+C để sao chép một phần. Nút **Sao chép** luôn lấy toàn bộ. Khi thành công, cửa sổ báo **Đã sao chép**. Kiểm tra kỹ dấu, chữ hoa và số trên ảnh mờ.
- **Screen Recorder** hiển thị thời gian, định dạng, kích thước và FPS đã đặt. Nhấn **Dừng** hoặc bấm lại phím tắt để hoàn tất. GIF dùng bộ ghi tích hợp. MP4 cần FFmpeg trong PATH.

## Nhập văn bản và đổi tên

- **Smart Paste** cần văn bản đã sao chép. Đặt con trỏ trong ứng dụng đích rồi dùng phím tắt. Khi nhận diện JSON hoặc XML, tùy chọn căn dòng xuất hiện trên cùng. Plain text giữ nguyên. Các tùy chọn còn lại gồm Base64, chuỗi escape, chuỗi SQL và URL. Nhấp một dòng hoặc Enter để chèn, nhấn Esc hoặc bấm ra ngoài để hủy. Giới hạn đầu vào 65.536 ký tự. Chèn trực tiếp có thể không hoạt động với ứng dụng chạy quyền cao hơn, terminal hoặc trình soạn thảo không nhận ký tự Unicode mô phỏng.
- **Quick Snippets** có sẵn lệnh Git, npm, .NET, Docker và Windows. Lọc theo từ khóa hoặc nội dung. Ví dụ, `gst` tương ứng `git status -sb`, `npd` tương ứng `npm run dev` và `dnr` tương ứng `dotnet run`. Danh sách 17 mẫu được thêm một lần, ưu tiên từ khóa cá nhân đã lưu. Có thể chỉnh hoặc xóa từng dòng và bật **Từ khóa + Tab** trong cài đặt. Mẫu cá nhân dùng định dạng `từ_khóa=nội dung`. Trong Smart Paste và Quick Snippets, mỗi lần bấm ↑ hoặc ↓ chuyển một mục. Nhấn Enter để chèn. Cả hai tiện ích chèn văn bản không ghi vào clipboard.
- **Bulk Rename** nhận kéo thả nhiều tệp và thư mục. **+ Thư mục** đổi tên chính thư mục đã chọn. **+ Nội dung thư mục** lấy các tệp và thư mục con trực tiếp. Không chọn đồng thời thư mục cha và các mục con của nó. Kiểm tra danh sách xem trước rồi xác nhận. Khi gặp lỗi, ứng dụng thử hoàn tác lần lượt những mục đã đổi.

## Có thể dùng Mouse Without Borders chỉ với WorkSpace không?

Có thể phát triển riêng cho hai máy Windows chạy WorkSpace. Hiện nút vẫn mở Microsoft PowerToys. Mã trong `src-tauri/src/phone_pad.rs` đã kiểm tra quyền điều khiển, thời hạn phiên và thứ tự sự kiện trước khi di chuyển, nhấp hoặc cuộn chuột. Phần này nhận lệnh từ điện thoại. WorkSpace còn thiếu ứng dụng gửi sự kiện từ PC và sơ đồ vị trí các màn hình giữa hai PC.

Đề xuất thử trước với hai máy cùng LAN. Hai bên xác nhận ghép cặp và quyền dùng chuột theo phiên, có chỉ báo đang điều khiển và phím ngắt cục bộ. Khi mất mạng hoặc khóa máy, dừng chuyển tiếp và nhả các nút đang giữ. Kiểm tra màn hình có DPI khác nhau, kéo thả trong máy đích, đổi hướng qua mép màn hình và kết nối lại. Tách quyền bàn phím, clipboard và truyền tệp sang các bước sau. Không mặc định cấp bất kỳ quyền nào qua phiên PhoneLink đang dùng.

## Kiểm tra

- `powershell.exe -NoProfile -Sta -File tools/powertoy.test.ps1 -Picker -Ocr` kiểm tra riêng OCR Việt–Anh, nút đóng cửa sổ, phím chọn, thanh cuộn và hành vi copy trên dữ liệu mẫu.

- `node tools/powertoy.test.cjs` kiểm tra danh sách, mức zoom và ánh xạ phím tắt trong Chrome.
- `powershell.exe -NoProfile -Sta -File tools/powertoy.test.ps1 -Windows -Ocr` kiểm tra helper bằng Windows PowerShell. Lệnh này mở các cửa sổ thử tự đóng và cần desktop tương tác cùng Windows OCR. Không thao tác bàn phím trong khi chạy.
