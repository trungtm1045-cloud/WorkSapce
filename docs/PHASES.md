# Kế hoạch mở rộng WorkSpace

**Cập nhật 16/12/2026** · Đợt 3 và 4 đã được gỡ. MariaDB, SQLite, ClickHouse và DuckDB đã ngừng hỗ trợ. Các mục bên dưới ghi lại lịch sử triển khai và kiểm thử. IIS Express vẫn chạy từ Projects.

Chỉ triển khai nhóm ưu tiên cao và vừa. Mỗi đợt có kiểm tra độc lập và bản EXE trước khi chuyển sang đợt sau.

| Đợt | Phạm vi | Điều kiện kiểm tra |
| --- | --- | --- |
| 1 | MySQL, MariaDB, SQLite, MongoDB và nhận diện IIS Express | Quét đúng profile, cổng, mở kết nối, đọc cấu trúc, truy vấn, phân trang, xử lý lỗi, kiểm tra bản build |
| 2 | Spring Boot, Python, Angular, Vue, Nuxt, NestJS, Laravel, Flutter, Kotlin | Nhận đúng manifest và runtime, lệnh chạy, port, monorepo, trình quản lý gói |
| 3 | Docker, Compose, IIS và Windows Services | Đối chiếu trạng thái thực tế và log, không tự chạy khi mở app |
| 4 | RabbitMQ, Kafka, MinIO, Elasticsearch, OpenSearch | Duyệt tài nguyên, tìm kiếm và kiểm tra quyền |
| 5 | API Client và Swagger Explorer | Đọc OpenAPI theo project và chạy request theo môi trường |
| 6 | Developer Tools, Log Viewer, Port Manager | Kiểm tra tải CPU/RAM và thao tác sao chép, lọc |
| 7 | Oracle, ClickHouse, DuckDB | Kiểm thử riêng driver và kiểu dữ liệu |

Chưa đưa Cassandra, Neo4j, C/C++ và Ruby vào kế hoạch. Các công cụ hạ tầng chưa được xếp mức ưu tiên như Kubernetes và SSH/SFTP cũng để ngoài phạm vi.

## Đợt 6

Trong menu **Công cụ**, chọn một trong ba tab.

| Tab | Cách sử dụng |
| --- | --- |
| Developer Tools | Chọn định dạng, nhập văn bản và nhấn Ctrl + Enter. Hỗ trợ định dạng hoặc thu gọn JSON, Base64 UTF-8, URL, chuyển đổi Unix và ISO 8601, SHA-256, UUID v4 và loại dòng trùng. Xử lý tại máy, giới hạn 2 triệu ký tự. |
| Log Viewer | Chọn tất cả project, một project hoặc file UTF-8 tối đa 10 MiB. Có lọc theo mức và nội dung, tạm dừng cập nhật, sao chép và xuất file. Mỗi project giữ tối đa 1.500 dòng. Khung xem hiện tối đa 3.000 dòng cuối, bản xuất gồm toàn bộ dòng khớp trong bộ đệm. |
| Port Manager | Lọc theo cổng TCP, PID, tên tiến trình hoặc project. Chọn dòng để điền cổng. Chọn project và bấm Lưu cổng để dùng vào lần chạy tiếp theo nếu lệnh hỗ trợ. Menu chuột phải có thao tác mở localhost, sao chép và dừng project có xác nhận khi xác định được project. |

CPU và RAM trong Port Manager thuộc tiến trình sở hữu cổng. Không cộng nhiều dòng cùng PID. Cổng không có TCP listener vẫn có thể bị Windows dành riêng hoặc bị tiến trình khác chiếm sau khi kiểm tra. Không quét UDP. Chỉ lấy mẫu khi mở tab, làm mới hoặc xác minh trước khi dừng.

Đã kiểm tra trên EXE thử với log mẫu, JSON số lớn, Unicode, URL, ngày giờ, SHA-256 và UUID. Một listener loopback tạm hiển thị đúng cổng và PID. Lưu cổng bị chặn lúc đang bận và thành công sau khi đóng listener. Dữ liệu sao chép và xuất log được đối chiếu qua hàm thử, giữ nguyên clipboard người dùng.

## Đợt 7

Vào **Database → Kết nối mới**, chọn logo và loại kết nối. Kiểm tra kết nối trước khi lưu. Cả ba driver có cây bảng, view, cột, xem DDL và index, lọc, sắp xếp, phân trang và SQL Console. Tính năng đọc cấu trúc phụ thuộc quyền tài khoản.

| Driver | Chuẩn bị và giới hạn |
| --- | --- |
| Oracle | Cài [Instant Client Basic x64](https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html), thêm thư mục chứa oci.dll vào PATH, thoát hẳn WorkSpace rồi mở lại. Nhập Service Name. TCP 1521 dùng trên máy. Máy từ xa cần TCPS và chứng chỉ hợp lệ. Duyệt schema của tài khoản, phân trang yêu cầu Oracle 12c trở lên. **SQL tự commit**. |
| ClickHouse | Dùng [HTTP API](https://clickhouse.com/docs/interfaces/http) với HTTP 8123 trên máy hoặc HTTPS 8443. Nhập database và tài khoản. Không dùng cổng native 9000. WorkSpace yêu cầu JSONCompact, nên bỏ FORMAT tùy chỉnh khỏi SQL. Mỗi yêu cầu HTTP độc lập. Phản hồi tối đa 8 MiB, nên đặt LIMIT. Index hiển thị là data skipping index. |
| DuckDB | Bấm **Cài driver DuckDB** và xác nhận tải [DuckDB 1.4.4 Windows x64](https://github.com/duckdb/duckdb/releases/tag/v1.4.4) từ GitHub. App kiểm tra SHA-256 của ZIP và DLL rồi lưu riêng trong thư mục dữ liệu WorkSpace. Chọn file có sẵn hoặc tạo file mới trên ổ cục bộ hỗ trợ hard link. Không ghi đè file cũ. Tắt truy cập file ngoài từ SQL, cấu hình 2 luồng và memory_limit 512 MB. |

### Kiểm tra đợt 7

- 43 bài Rust mặc định đạt. Trong 5 bài cần môi trường riêng, đã chạy bổ sung duckdb_file với biến WS_DUCK_DLL trỏ tới DLL chính thức. 4 bài còn lại chưa chạy trong đợt này. 4 bài JavaScript OpenAPI đạt.
- DuckDB dùng file tạm có tên tiếng Việt. Đã kiểm tra mở lại, bảng, view, DDL, index, phân trang, lọc, dấu nháy, NULL, BIGINT, DECIMAL, DATE và BOOLEAN. Trên giao diện đã thử cài DLL trong hồ sơ tách biệt và mở dữ liệu thật trong file mẫu.
- ClickHouse dùng server HTTP giả lập để kiểm tra xác thực, tham số, lỗi 403, JSONCompact, số lớn, mảng, Unicode, NULL và hiển thị lưới.
- Oracle đã kiểm tra cấu hình TCPS, tham số SQL, phân trang và hướng dẫn khi thiếu Instant Client. Chưa thử đăng nhập, kiểu dữ liệu hay quyền trên Oracle thật. Chưa xác minh ClickHouse trên server thật.
- Logo Oracle từ [Devicon](https://github.com/devicons/devicon/tree/v2.17.0/icons/oracle). Logo DuckDB và ClickHouse từ [Simple Icons](https://github.com/simple-icons/simple-icons/tree/14.15.0/icons), đã chỉnh màu.

## Đợt 5

### API Client và Swagger Explorer

1. Mở **Projects → Project Inspector → API**, hoặc chuột phải vào project và chọn **API Client và Swagger**. Để gọi API ngoài project, chọn **API Client → Request tự do**.
2. Kiểm tra **Base URL**. Local lấy giao thức và cổng từ project khi có thông tin. Nếu chưa có cổng, app gợi ý localhost:8080. Nút **Theo project** đặt lại cấu hình đang soạn theo cổng hiện tại. Chọn **Lưu cấu hình** để giữ thay đổi sau khi chuyển môi trường.
3. Bấm **Tải** để lấy tài liệu trên cùng máy chủ hoặc **Mở file** để nhập JSON/YAML. Dùng đường dẫn của tài liệu như `/swagger/v1/swagger.json`, `/openapi.json` hoặc `/v3/api-docs`. Nếu server yêu cầu xác thực, nhập Bearer token trong **Auth** trước khi tải.
4. Tìm endpoint theo tag, đường dẫn, method hoặc mô tả. Chọn endpoint để tạo request mẫu. Kiểm tra tham số, header và body trước khi gửi. Có thể dùng **+ Mới** để tự soạn request.
5. Nhấn **Gửi** hoặc **Ctrl + Enter**. GET, HEAD và OPTIONS được gửi trực tiếp ở Local, Dev và Test. POST, PUT, PATCH, DELETE và mọi request từ nút Gửi ở Production đều yêu cầu xác nhận. Hãy kiểm tra máy đích vì request có thể thay đổi dữ liệu thật.
6. Xem mã HTTP, thời gian, số byte, nội dung JSON, Headers hoặc Raw. Chuột phải vào phản hồi để sao chép hoặc lưu. Set-Cookie và các header xác thực trong phản hồi được che.

### Cấu hình theo môi trường

**Môi trường** mở bộ soạn biến JSON. Ví dụ, nhập `{"tenant":"demo","limit":20}`, chọn **Áp dụng** rồi dùng `{{tenant}}` trong header X-Tenant và `{{limit}}` trong giá trị query. Các biến được thay dưới dạng văn bản. Với chuỗi trong JSON, người dùng cần đặt dấu nháy và escape phù hợp.

**Lưu cấu hình** mã hóa Base URL, đường dẫn tài liệu và biến theo tài khoản Windows bằng DPAPI. Cấu hình tách riêng cho từng project và môi trường. Trường Bearer token và phản hồi không được lưu trong cấu hình. Khi đổi môi trường, hãy lưu cấu hình cần giữ trước và nhập lại token. Không đặt bí mật trong URL.

Từ mốc 1.0.5, **Collections** lưu request đã lọc khi người dùng chọn lưu. **Lịch sử** tự giữ tối đa 100 lượt với method, URL bỏ query, thời gian và kết quả. Xem [dữ liệu lưu và cách xuất an toàn](WORKSPACE-1.0.x.md#hỗ-trợ-và-api).

### Giới hạn và kiểm thử

- Hỗ trợ tài liệu [Swagger 2.0](https://spec.openapis.org/oas/v2.0.html) và [OpenAPI 3.x](https://spec.openapis.org/oas/v3.0.4.html). App dùng đường dẫn trong servers hoặc basePath, giữ máy chủ của môi trường đã chọn. Chỉ xử lý tham chiếu nội bộ để tạo body mẫu. Chưa có tải file multipart, OAuth tự động hoặc tải schema ngoài.
- Chỉ dùng HTTP thường trên loopback. Máy từ xa cần HTTPS với chứng chỉ tin cậy. Không tự theo redirect. Giới hạn 30 giây và 5 MiB mỗi tài liệu, request body hoặc response body. Chưa xem được nội dung nhị phân.
- 40 bài Rust đạt, 4 bài cần môi trường riêng bỏ qua. Chạy thêm `node tools/openapi.test.cjs` đạt 4 bài. Bản debug có mã ứng dụng riêng đã được thử với API loopback giả lập, gồm tự điền cổng FastAPI, GET trả 422, POST trả 201, hủy POST, hủy GET Production, đổi môi trường, ẩn cookie, giữ nguyên ID 19 chữ số và mở file YAML. Chưa gọi API nghiệp vụ thật.

## Đợt 4

1. Mở **Dịch vụ → Kết nối mới**, chọn loại và đặt tên. Nhập địa chỉ máy chủ gồm giao thức và cổng. Nhập riêng tài khoản và mật khẩu nếu cần.
2. Chọn **Kiểm tra quyền đọc** để thử đọc trang đầu mà chưa lưu. Kết quả chỉ xác nhận quyền trên tài nguyên vừa thử. Với tài khoản giới hạn, nhập sẵn virtual host, topic, bucket hoặc index.
3. Chọn **Lưu** để lưu trên máy hoặc **Lưu và mở** để đọc ngay. Chọn một dòng để xem JSON, nhấp đúp bucket hoặc index để mở. Dùng ô tìm kiếm rồi nhấn Enter. Chuột phải để sao chép tên hoặc JSON.
4. **Ngắt** xóa kết quả đang xem. **Gỡ** chỉ xóa hồ sơ cục bộ. WorkSpace không duy trì kết nối thường trực hoặc tự truy vấn khi mở app.

| Loại | Ví dụ trên máy | Chức năng và giới hạn |
| --- | --- | --- |
| RabbitMQ | `http://127.0.0.1:15672` | Cần [Management HTTP API](https://www.rabbitmq.com/docs/http-api-reference). Xem queues, exchanges và bindings theo vhost. Không lấy message, không ack, không purge. |
| Kafka | `kafka://127.0.0.1:9092` | Một bootstrap broker. Xem topic, partition, leader, replicas, ISR, broker và controller qua [Metadata v4](https://kafka.apache.org/protocol/). Tắt tự tạo topic. Hỗ trợ TLS qua kafkas và SASL/PLAIN trên TLS. Chưa hỗ trợ SCRAM, mTLS hoặc đọc message. |
| MinIO | `http://127.0.0.1:9000` | Cổng S3 API, access key và secret key, region mặc định us-east-1. Dùng [SigV4](https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html). Xem bucket, tìm object theo tiền tố, 100 object/trang. Chỉ xem metadata. |
| Elasticsearch | `http://127.0.0.1:9200` | Liệt kê index, tình trạng, số document và dung lượng. Mở index để tìm document bằng simple_query_string, 50 kết quả/trang trong giới hạn 10.000. |
| OpenSearch | `https://127.0.0.1:9200` | Cùng luồng duyệt index và tìm document. Cần chứng chỉ được Windows tin cậy và khớp tên host. |

HTTP hỗ trợ Basic Auth cho RabbitMQ và hai dịch vụ tìm kiếm. Chỉ cho phép giao thức thường trên localhost hoặc loopback. Máy từ xa cần TLS. Không theo chuyển hướng HTTP. Mỗi phản hồi tối đa 8 MiB. Khi sửa, có thể để trống mật khẩu để giữ lại nếu chưa đổi loại, máy chủ và tài khoản. Hồ sơ được mã hóa theo tài khoản Windows.

### Kiểm tra đợt 4

- 35 bài Rust đạt, 4 bài cần môi trường riêng bỏ qua. Có kiểm tra DPAPI, đổi địa chỉ không mang theo mật khẩu, phạm vi vhost, lỗi HTTP 401/403/404, truy vấn index, mã hóa tiền tố và token phân trang S3, cờ tắt tự tạo topic Kafka.
- Kiểm tra giao diện bằng bản debug có mã ứng dụng riêng và server giả lập trên loopback. Cả 5 nguồn trả kết quả, kiểm tra 3 chữ ký S3 bằng Node.js độc lập, gỡ hết hồ sơ mẫu. Chưa kiểm tra trên cụm thật, TLS doanh nghiệp hoặc broker SASL thật.

## Đợt 3

Trong **Hạ tầng**, chọn nguồn rồi tìm theo tên, cổng hoặc thông tin chi tiết. Lọc theo trạng thái và chọn một dòng để xem thao tác. Chuột phải trên dòng để mở menu chung. Chuột phải trong khung log để sao chép hoặc lưu file. Log có thể chứa thông tin nội bộ, nên kiểm tra trước khi chia sẻ.

WorkSpace lấy trạng thái khi mở trang, chuyển nguồn, nhấn **Làm mới** và sau thao tác điều khiển. Xem thời điểm lấy mẫu ở góc phải. Khi mở ứng dụng, WorkSpace không khởi động các tài nguyên hoặc quét nền trang này.

| Nguồn | Phạm vi |
| --- | --- |
| Windows Services | Tên hiển thị, tên hệ thống, chế độ khởi động và trạng thái. Lấy tối đa 100 sự kiện khớp trong 1.500 sự kiện gần nhất của Service Control Manager. Chặn dừng khi còn dịch vụ phụ thuộc đang hoạt động. |
| IIS | Website IIS cục bộ, binding, application pool gốc và 200 dòng cuối của file log mới nhất trong W3SVC theo ID. Cần quyền đọc cấu hình và thư mục log. IIS Express vẫn ở Projects. |
| Docker | Cần docker.exe trong PATH và Docker Engine hoạt động. Hiện context, tên, image, trạng thái và cổng. Đọc 200 dòng log gần nhất. Nếu dùng DOCKER_HOST, cần chọn DOCKER_CONTEXT rõ ràng. |
| Compose | Nhóm container hiện có theo nhãn project và service, kể cả container đã dừng. Điều khiển từng container. Chưa tạo stack từ YAML hoặc chạy up/down cho cả nhóm. |

Chạy, dừng và khởi động lại cần xác nhận. Nếu thiếu quyền, WorkSpace hiển thị lý do và giữ nguyên quyền của phiên hiện tại. Khi khởi động lại, nếu bước chạy gặp lỗi, tài nguyên có thể vẫn đang dừng.

### Kết quả kiểm tra đợt 3

- 29 bài Rust đạt, 4 bài cần môi trường riêng bỏ qua. Kiểm tra cú pháp JavaScript đạt.
- Windows Services hiển thị 316 mục, khớp Get-Service tại thời điểm thử. Đã kiểm tra lọc, log thật và hủy xác nhận. Kiểm tra khởi động lại và chặn dịch vụ phụ thuộc bằng đối tượng giả lập.
- IIS trên máy thử thiếu quyền đọc redirection.config. Dùng site giả lập để kiểm tra binding, pool, khởi động lại và lấy đúng 200 dòng cuối từ 220 dòng log mẫu.
- Máy thử thiếu Docker CLI. Dùng CLI giả lập kiểm tra tách nhóm Compose, log stdout/stderr và lệnh điều khiển. Cần kiểm tra thêm với Docker Engine và IIS có đủ quyền.

## Đợt 2

Mở **Projects → Quét** tại thư mục gốc. Kiểm tra nhãn, lệnh và cổng ở Project Inspector trước khi chạy. WorkSpace giữ lệnh tùy chỉnh. Cần cài sẵn runtime và thư viện của dự án.

| Nhóm | Cách chọn lệnh và lưu ý |
| --- | --- |
| Spring Boot và Kotlin | Dựa vào Maven hoặc Gradle, tìm wrapper cả ở thư mục cha. Kotlin chạy bằng Gradle cần task run. |
| FastAPI, Flask và Django | Nhận diện điểm khởi động và ưu tiên môi trường Python của dự án. FastAPI dùng Uvicorn. |
| Angular, Vue, Nuxt và NestJS | Đọc script và cấu hình, hỗ trợ npm, pnpm, Yarn, Bun và Nx có target serve. Quét từ gốc monorepo để tìm ứng dụng lồng sâu. |
| Laravel | Ưu tiên php artisan serve khi cùng thư mục có package.json. |
| Flutter | Mặc định chạy flutter run. Khi chọn cổng, ứng dụng dùng thiết bị web-server. |

Cổng suy ra từ cấu hình tĩnh có thể khác cổng thực khi chương trình tự tính giá trị. Với server gán cứng cổng trong mã, cần sửa ứng dụng để nhận cổng từ môi trường hoặc tham số dòng lệnh.

### Kết quả kiểm tra đợt 2

- 27 bài Rust đạt, 4 bài cần môi trường riêng được bỏ qua. Các tệp JavaScript trong ui đã qua kiểm tra cú pháp.
- EXE release quét đủ 11 dự án mẫu. FastAPI, Flask, Django và Vue/Vite chạy trên cổng mới, trả đúng nội dung HTTP, báo đúng cổng trong WorkSpace và giải phóng cổng sau khi dừng.
- Spring Boot, Kotlin, Laravel, Flutter, Angular, Nuxt và NestJS đã kiểm tra nhận diện, lệnh và cấu hình cổng trên mẫu. Chưa chạy trực tiếp 7 runtime này.

## Kiểm tra đợt 1

| Hạng mục | Kết quả trên máy phát triển |
| --- | --- |
| Rust | 22 bài mặc định đạt. Trong 4 bài cần môi trường riêng, chạy bổ sung 2 bài IIS Express và portable_servers. Không chạy postgres_live và local_services vì có thể trỏ vào dịch vụ sẵn có. |
| IIS Express | Quét profile IISExpress, profile hỗn hợp, .csproj.user và website không có csproj. Website mẫu sử dụng IIS Express thật, kiểm tra tiến trình, cổng và HTTP 200. |
| SQLite 3.50.2 | Chặn đường dẫn không tồn tại. Mở lại file đã có dữ liệu, xác minh bảng, view, index, phân trang, lọc và SELECT trên giao diện. |
| MySQL 8.4.6 và MariaDB 11.4.8 | Server tạm chỉ nghe loopback. Kiểm tra Unicode, NULL, dấu nháy, lọc tham số, phân trang, view, cột, index và DDL. |
| MongoDB 8.0.12 | Đọc collection, danh sách index, filter, projection, sort, giới hạn, pipeline đếm. Từ chối stage ghi $out. |
| Lỗi | Chặn cổng không hợp lệ, host từ xa không TLS, chứng chỉ MySQL tự ký không được tin cậy, schema sai và SQL lỗi. |

### Kiểm tra lại khi nhận bản

1. Mở **Projects → Quét** tại thư mục solution để cập nhật nhãn IIS Express. Với profile hỗn hợp, kiểm tra lệnh Project và port cũ. Với dự án ASP.NET Core phụ thuộc cấu hình Visual Studio, kiểm tra riêng module hosting và bản build của dự án.
2. Vào **Database → Thêm**. Đối với MySQL, MariaDB và MongoDB, chọn đúng loại trước khi nhập host và database. Dùng **Test Connection** rồi **Kết nối**. Nếu server thử trên localhost không bật TLS, chọn **Tắt trên localhost**.
3. Với SQLite, chọn file mẫu hoặc tạo mới, chạy `SELECT 42 AS answer`. Với SQL trên server, mở một bảng, lọc và đổi trang. Với MongoDB, mở một collection rồi chọn **Truy vấn JSON**.
4. Thử đóng tab, đổi kết nối và mở lại. Không nhập dữ liệu thật vào môi trường thử.

Chưa xác minh trên mạng doanh nghiệp, tài khoản thực, MongoDB replica set, TLS với CA riêng hoặc startup của từng ứng dụng ASP.NET Core cụ thể. Xem [giới hạn của driver](CONTRACT.md#driver-đợt-1).
