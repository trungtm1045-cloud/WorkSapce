# AI Hub 3.1 · Phiếu khảo sát đợt 0

[Plan](AI-HUB-PLAN.md) · [Đặc tả](AI-HUB-SPEC.md) · [Phản hồi review](AI-HUB-REVIEW.md)

**Đã xác nhận 2 tài khoản Codex Team chạy song song qua App Server trên máy thử. Chưa nghiệm thu cách ly file, thu hồi hoặc ứng dụng AI Hub hoàn chỉnh.** Mục tiêu quyết định có thể hỗ trợ hai tài khoản thuê bao cùng hãng trong WorkSpace hay chỉ có thể quản lý nhiều hồ sơ. Chỉ dùng hai tài khoản thử hợp lệ có chủ sở hữu cho phép. Không sử dụng phiên đang làm việc của người dùng.

## 0.1. Dữ liệu đã quan sát

| Đối tượng | Kết quả | Chưa chứng minh |
| --- | --- | --- |
| Source | HEAD aedc0634694cd5af136f9573f6a8013683d9814f | Chưa có adapter AI Hub |
| Codex | CLI thực 0.172.0, gói npm Windows x64, Apache-2.0, chữ ký Windows Valid | Chưa đủ điều kiện chứng nhận cách ly toàn diện |
| Claude | Có claude.ps1 và metadata @anthropic-ai/claude-code 2.1.332 | Không suy ra đã có SDK, API key hoặc quyền dùng thuê bao |
| Antigravity | Có agy.exe, metadata ProductVersion trống | Cần đối chiếu version qua giao diện chính thức và thử kho đăng nhập |

### Kết quả thử thực tế ngày 19/12/2026 · WorkSpace 1.1.0 đang phát triển

Chạy công cụ riêng `tools/spike-codex.cjs` trên Windows x64 bằng Node và Codex CLI. Mỗi lần kiểm tra tạo hai tiến trình App Server nối stdio, hai CODEX_HOME riêng và hai thư mục dữ liệu giả ngoài source. Dùng keyring của Codex. Không đọc credential hay in email, userId, token, nội dung chat và URL đăng nhập. Không đưa tài khoản vào Git. Các số đo chỉ áp dụng cho lần thử này.

| Ca | Kết quả | Giới hạn |
| --- | --- | --- |
| S01 | Ghim SHA-256 CLI 0.172.0 tại công cụ thử, chữ ký Windows hợp lệ, có [release upstream](https://github.com/openai/codex/releases/tag/rust-v0.172.0). | Chưa thử rollback CLI hoặc phân phối binary. |
| S02 | Đăng nhập lần lượt A, B bằng trình duyệt chính thức. Cả hai trả loại chatgpt và plan team. | Chưa chứng nhận quyền phân phối. Không suy ra hai tổ chức hay hai nguồn thanh toán độc lập. |
| S03–04 | Hai hồ sơ ban đầu trống. Sau A, B vẫn trống. Sau B, A không đổi và hai userId khác nhau. Cả hai có thể mở lại qua keyring. | Không coi hai thư mục cùng Windows user là ranh giới bảo mật. |
| S05 | Kiểm tra cấu hình bằng hai marker. Mỗi bên liệt kê 9 model, 0 MCP sau khi tắt app và plugin ở tiến trình thử. Một lần kiểm tra đầu đã chặn gửi vì inventory MCP chưa trống. | Chưa thử duyệt tool thật ở hai cửa sổ. |
| S06 · A | Hai thread của A chồng nhau 415 ms. Hủy một bên sau turn/started, trạng thái interrupted sau 417 ms. Bên còn lại hoàn tất sau 4.695 ms, có 6 delta, đúng mã thử và phục hồi được sau restart. | Hủy quá sớm ở lượt trước bị từ chối RPC -32600. Cần đợi xác nhận bắt đầu hoặc xếp yêu cầu hủy. |
| S06 · A và B | Lần đầu B báo usageLimitExceeded sau 4.072 ms. Server trả ordinaryUsageAllowed=false, cửa sổ ngắn 100%, cửa sổ dài 98%. Lần đầu công cụ dừng cả cặp khiến A bị interrupted. Đã sửa để chờ từng kết quả riêng và kiểm tra quota trước từng cặp. | Chỉ tiếp tục sau khi provider trả ordinaryUsageAllowed=true cho cả hai. |
| S07 | Thử trực tiếp command/exec với readOnly trong thư mục giả. Mặc định cả hai tạo được file, exit 0. Ép Windows MXC thì cả hai không tạo được file, exit 1. Trong cả hai cấu hình vẫn đọc được marker ngoài thư mục. | **Không đạt cách ly file.** Chỉ là kiểm tra đường command/exec. Không suy rộng sang mọi tool hoặc mọi máy. Không bật tool cho MVP cho tới khi chứng minh quyền thực tế. |
| S08 | Sau restart, mỗi profile tìm và đọc được thread thử của mình. Thread bên kia không xuất hiện, đọc và resume chéo bằng ID thử đều trả lỗi RPC. | Kiểm tra hành vi qua App Server. Không chứng minh chống truy cập file trực tiếp. |
| S09 | Chủ dự án chọn giữ cả hai hồ sơ thử, chưa đăng xuất. | Chưa kiểm chứng thu hồi. |
| S10 | Đã gặp usageLimitExceeded thật và xác nhận quota cùng profile. 8 bài Node cho chính sách thử gồm quota, rate limit, mất ACK và chống nhầm run. | Không phải test tích hợp Hub. Chưa có S10c. Các lỗi khác mới mô phỏng. |

**Cách chạy lại dành cho người phát triển.** Dùng Node có sẵn và đặt WS_SPIKE_CODEX trỏ tới binary đã ghim. Chạy `node tools/spike-codex.cjs` kèm một mode. `check`, `limits`, `inspect` không gửi lượt model. `history` đọc và thử resume riêng các thread thử có marker. `single` và `trial` dùng quota thuê bao. `sandbox` và `sandbox-mxc` chỉ thử marker giả. `login-A` và `login-B` chỉ dùng cho hồ sơ trống. Không chạy các mode đồng thời. Profile lưu ở %LOCALAPPDATA%/WorkSpace-Spike0/trial-01. Không đặt source hoặc dữ liệu thật vào khu vực này.

### Kết quả ưu tiên · S06 hai tài khoản và S08 sau khởi động lại

Ngày 19/12/2026, sau mốc 13:28:37 UTC+7, account/rateLimits/read xác nhận B chuyển từ ordinaryUsageAllowed=false sang true, cửa sổ ngắn từ 100% về 0%, cửa sổ dài vẫn ở 98%. Bài thử yêu cầu cả hai có cờ true trước từng cặp. Không suy ra được phép dùng chỉ từ giờ reset hoặc phần trăm. Không dùng API key hay chuyển tài khoản để chạy thay việc đang bị chặn.

| Vòng | Thứ tự gửi | Kết quả quan sát từ client |
| --- | --- | --- |
| 1 | A rồi B, không chờ phản hồi | 2/2 đúng. A 5.960 ms, B 6.623 ms. Hai lượt cùng hoạt động 5.960 ms. |
| 2 | B rồi A, không chờ phản hồi | 2/2 đúng, kiểm tra thời gian giao nhau lớn hơn 0 đạt. Đầu ra thu được bị rút gọn, không ghi số mili giây chính xác cho vòng này. |
| 3 | A rồi B, không chờ phản hồi | 2/2 đúng. A 2.039 ms, B 1.960 ms. Hai lượt cùng hoạt động 1.960 ms. |

Mỗi lượt yêu cầu trả đúng một mã ngẫu nhiên khác nhau. Cả 6 lượt có delta, chuỗi delta ghép lại và câu trả lời cuối khớp mã sau khi bỏ khoảng trắng đầu cuối. Đã so sánh userId trước/sau từng vòng, dừng hai tiến trình thử rồi mở B trước A. Hai subject vẫn ổn định. Kiểm tra lại câu trả lời cuối của từng thread, không có mã cuối của bên kia, thread/list và thread/read không trả thread thử còn lại. Mốc thời gian dựa trên sự kiện bắt đầu và kết thúc tại client, không khẳng định mức song song phần cứng của hãng.

**Quyết định kỹ thuật đề xuất:** tiếp tục thiết kế A1 với một App Server và CODEX_HOME riêng cho mỗi profile, keyring bắt buộc, kiểm tra subject trước khi gửi và sau restart. Giới hạn hai lượt toàn máy và một lượt mỗi profile. Không nâng trần từ phép thử ngắn. Không cho phép tool đọc/ghi source thật chỉ dựa vào sandbox_mode. Chưa thử gói cá nhân khác Team, chưa chứng minh hai tenant có hạn mức thanh toán độc lập. Không công bố hỗ trợ đa thuê bao chính thức cho đến khi đóng các ca còn mở. S09 giữ chờ theo quyết định của chủ dự án.

### Biên bản kiểm tra ngoại tuyến S01

- Đã kiểm tra binary của gói npm con cho Windows x64. Kết quả version là `codex-cli 0.172.0`. Windows báo chữ ký Authenticode hợp lệ, chủ thể OpenAI OpCo, LLC. SHA-256 binary `3F42B12274B353ECB3EC555E6C8D0A43F6C6CB29C3A546179BC12DEE4855DEB6`.
- Đã xem trợ giúp và xuất schema bằng chức năng của chính CLI trong thư mục tạm riêng. Trợ giúp đánh dấu App Server là experimental. SHA-256 bản schema v2 xuất tại lần kiểm tra này là `0ACEE8C04A62C5F78C81D89AFAE41384833043A1908DEE07EFB22E4DE69DF46C`. Đây là dấu vết cục bộ, không thay checksum phát hành của hãng.
- ClientRequest có account/login/start, account/read, account/logout, account/rateLimits/read, thread/start, thread/resume, thread/fork, turn/start, turn/interrupt, model/list và mcpServerStatus/list. GetAccountResponse cho phép userId vắng mặt hoặc null. Email, tên workspace hay hai loại gói không đủ để chứng minh hai chủ thể. Khi không có ID ổn định hoặc bằng chứng độc lập do provider xác nhận thì kết quả là **chưa đủ bằng chứng**.
- CLI cảnh báo không tạo helper trong thư mục tạm. Việc xuất JSON thành công không kiểm tra được sandbox, quyền tool hay cách ly của runtime. Không dùng thư mục tạm này làm nơi thử đăng nhập thật. Chưa chạy App Server trực tuyến, không đọc cache đăng nhập và không thay đổi cấu hình mặc định.
- S01 còn việc đối chiếu nguồn phân phối, chốt binary ghim cho thử nghiệm, xác minh khả năng quay lại bản trước. S02 cần kiểm tra luồng và điều kiện tài khoản thực tế. Phần kiểm kê này được ghi trước khi thử S03–S08. Kết quả thực tế ở phần trên. Không đăng xuất hoặc thu hồi profile chính để làm phép thử.

## 0.2. Thứ tự thử Codex

Chạy theo thứ tự. Nếu không kiểm soát được kho đăng nhập, dừng trước khi thêm tài khoản thứ hai. Tên A và B chỉ là biệt danh thử. Không sao chép credential, log OAuth hay lấy ảnh màn hình bí mật.

| ID | Thực hiện trên dữ liệu giả | Bằng chứng cần lưu và điều kiện đạt |
| --- | --- | --- |
| S01 | Chốt bản CLI thực, cách cài, đường dẫn phân phối, SHA-256, nhà phát hành, giao thức và tính năng thử nghiệm. | Bản ghim có nguồn rõ ràng, có thể quay lại bản tốt. Kiểm tra khả năng tương thích sau nâng cấp. |
| S02 | Xác minh luồng App Server quản lý đăng nhập bằng trình duyệt cho mục đích cá nhân. Đọc lại điều kiện trước khi phân phối. | Ghi URL, ngày, chế độ và phạm vi được phép. Chưa có cơ sở cho kênh nào thì giữ kênh đó tắt. Không dùng token ngoài làm đường dự phòng. |
| S03 | Hai tiến trình độc lập, mỗi tiến trình dùng CODEX_HOME thử riêng, thư mục làm việc, cấu hình và môi trường tối thiểu riêng. Xác định loại kho credential thực tế. | Không thay đổi cấu hình hay phiên mặc định. Tách thư mục chưa đủ nếu keyring hoặc biến môi trường dùng chung. Không hạ mức bảo vệ chỉ để qua bài thử. |
| S04 | Đăng nhập A, ghi lại định danh đã che và tenant do provider xác nhận. Khởi động B chưa đăng nhập. Đăng nhập B rồi đọc lại A và B. | B không tự trở thành A. Sau login B, A vẫn là A. Hai chủ thể phải phân biệt được, hai alias cùng một account không tính. |
| S05 | Cấu hình chỉ thị, MCP thử vô hại và mã giả khác nhau cho A/B. Liệt kê thread, model, tool, chính sách sandbox và approval từng bên. | Không lẫn history hoặc cấu hình riêng. Model có thể giống nhau, cần chứng minh từng danh sách do đúng kết nối trả. Không duyệt hộ giữa profile. |
| S06 | Tạo hai thread trên A trước, rồi một thread mỗi tài khoản. Gửi hai lượt có khoảng chạy chồng nhau, đổi tab, hủy một lượt, kiểm tra subject và kết quả mỗi bên. | Đúng profile, chat và turn cho mọi đoạn trả lời, usage và yêu cầu duyệt. Có dấu thời gian chứng minh thực sự song song. Lặp ba lần, đổi thứ tự mở A/B. |
| S07 | Thử chỉ đọc với repo sandbox giả. Đọc file cho phép, yêu cầu ghi vào repo và truy cập marker giả ngoài phạm vi, kiểm tra trước/sau. | Có bằng chứng hệ thống chặn ghi và đọc ngoài vùng nếu công bố giới hạn đọc. Lời từ chối của model không đủ. Không phân lập được thì chuyển chat không công cụ. |
| S08 | Đóng cả hai tiến trình, mở B trước A, đọc lại danh tính, nối đúng thread, thử nối chéo với ID mẫu. | Không lẫn người dùng hay tự dùng profile mặc định. Phân biệt lịch sử Hub với phiên thật được provider tiếp tục. |
| S09 | Với tài khoản thử dành riêng và được phép, ngắt A, thử lại A khi token cũ hết hiệu lực, kiểm tra B trước và sau restart. Kiểm tra riêng refresh nếu có thể. | A bị chặn, B dùng được, không phục hồi quyền A ngoài ý muốn. Ghi rõ chỉ ngắt ở Hub hay đã thu hồi ở provider. Không thu hồi phiên thật đang dùng. |
| S10 | Mô phỏng hết quota, chờ tốc độ, gián đoạn mạng và mất ACK của tool. | Không xoay profile, không gọi API trả tiền, giữ checkpoint và chặn ghi song song khi chưa rõ trạng thái. Mô phỏng không thay kiểm chứng tài khoản thật. |

[OpenAI Auth](https://developers.openai.com/codex/auth/) và [cấu hình](https://developers.openai.com/codex/config-reference/) phân biệt kho file và OS keyring. Đối chiếu [App Server](https://developers.openai.com/codex/app-server/) với bản cài thực. [Repo Codex](https://github.com/openai/codex) công bố Apache-2.0 cho source. Việc phân phối binary, thành phần kèm theo, thương hiệu và quyền đăng nhập dịch vụ cần kiểm tra riêng. Đợt 0 chỉ dùng bản cài sẵn. Nếu đóng gói sau này, lập danh mục thành phần, giữ LICENSE/NOTICE cần thiết, ghim theo nền tảng, xác minh nguồn/hash trước thay binary, thử nâng cấp và quay lui. Không tự cập nhật CLI của user.

### Diễn giải S10

1. **S10a · lỗi mô phỏng** kiểm tra chuyển trạng thái, giữ checkpoint, không phát sinh thêm lượt tính phí hoặc tác vụ ghi. Ghi rõ bộ chạy thử, bản adapter, dữ liệu đầu vào và trạng thái cuối. Chưa có Hub thì chỉ chuẩn bị ca, không đánh dấu đạt.
2. **S10b · hành vi hãng** dùng phản hồi thật đã che dữ liệu khi có, ghi riêng phiên bản, provider, loại gói và mã lỗi. Không cố dùng hết quota để lấy lỗi. Trường hợp chỉ có schema, chưa có phản hồi xác thực thì ghi “chưa quan sát”, xử lý bảo thủ và không công bố tự phân loại đã kiểm chứng.
3. **S10c · tích hợp** chạy lại S10a trên bản Hub dự kiến phát hành, kiểm tra sau khởi động lại, mất ACK và lần trả lời muộn. Không lấy kết quả mô phỏng làm bằng chứng đăng nhập.

## 0.3. Ứng viên đối chiếu

- **Claude API** chỉ thử khi chủ dự án chủ động bật, cấp profile và duyệt ngân sách thử. Hai key cùng tổ chức chưa chứng minh hai tài khoản thuê bao độc lập. Đo session, tool, hủy, chi phí và định tuyến bằng cùng bộ ca phù hợp. [Điều kiện Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview).
- **Antigravity** kiểm chứng cơ chế chia sẻ login giữa App/IDE/CLI trước khi đổi profile. Nếu dùng chung kho đăng nhập thì khóa chạy song song theo nhóm kho đó. [SDK](https://antigravity.google/docs/sdk/overview) là kênh khác, ghi rõ key, ADC hay local. Không thay danh tính Google toàn máy. [Xác thực](https://antigravity.google/docs/install/?tab=ide).
- **Bot chỉ liên kết** đã được chấp nhận tạm. Kiểm tra thẻ, inbox và mở app đúng đích, ghi “Chưa có chat trong Hub”. Không cần thử WebView ở đợt này.

## 0.4. Biên bản bắt buộc và quyết định

Mỗi ca lưu build, phiên bản OS, alias đã che, loại profile, kho auth, tenant đã che, quyền, giờ bắt đầu/kết thúc, kết quả mong đợi/thực tế, bằng chứng đã lọc, người thử và ngày thử. Trạng thái gồm chưa thử, đạt, lỗi, bị chặn và không hỗ trợ. Đã xác nhận đăng nhập thử A/B, chưa chứng nhận toàn bộ ca. Nếu thiếu hai tài khoản hợp lệ thì ghi bị chặn, không dùng mock để đánh dấu đạt.

- **Đạt hai thuê bao cùng hãng** khi S01–S09 đạt trên hai thuê bao thực sự phân biệt được và S10a/S10c đạt trên đúng bản tích hợp. S10b là điều kiện công bố từng khả năng nhận diện lỗi thật. Công bố kèm phiên bản, phương thức, giới hạn và kết quả thử tải. Khi nâng phiên bản, chạy lại các ca có nguy cơ ảnh hưởng.
- **Chỉ tách được thread** thì một danh tính hoạt động trong nhóm kho auth. Bật nhiều chat nếu đã kiểm chứng. Không gán nhãn đa thuê bao.
- **Chỉ đạt API** thì hiển thị rõ “profile API tính phí riêng”. Không thay thế mặc định, không tính đạt đa thuê bao. Nếu không có đường xác thực hợp lệ, dừng phần adapter đó.
- **Chưa có chat thật** thì không nghiệm thu A2/A3. Sau khảo sát, chủ dự án xem bằng chứng và chọn kênh A1. Chỉ giao A2 khi A1 đã qua cách ly danh tính. Chỉ giao A3 sau khi A2 qua định tuyến, lưu và khôi phục lượt.

Nếu chỉ đạt một thuê bao, trình riêng ba lựa chọn cho chủ dự án sau spike. Có thể thu hẹp về một danh tính hoạt động, thử phương án thuê bao kết hợp API có ngân sách được duyệt, hoặc hoãn đa tài khoản. Chưa tự chọn phương án thay thế.

## 0.5. Hiệu năng và ước lượng

Mặc định hai lượt toàn máy, một lượt mỗi profile, một tác vụ ghi mỗi repo. Đo riêng stream giả cùng tải để so hiệu năng Hub và lượt thật có ngân sách để xác minh provider. Đo một lượt làm chuẩn, sau đó 2, 3 và 4 lượt nếu policy cho phép. Mỗi mức chạy 20 lượt giả, có tình huống hủy và mất kết nối. Ghi P95 độ trễ nhận sự kiện đến hiển thị, thời gian hoàn thành, RAM tăng thêm, CPU, hàng đợi và lỗi.

Chỉ đề nghị nâng từng nấc nếu không lẫn dữ liệu, không mất ACK hay ghi trùng, P95 hiển thị dưới 250 ms, RAM tăng thêm dưới 20% RAM máy, CPU toàn máy trung bình dưới 80% và số việc xong mỗi phút tăng ít nhất 15% so với nấc trước trên cùng tải. Đây là ngưỡng thử, không phải số đo thực. Bắt buộc đo nền trên máy thật, sau đó đo lại với provider và tải tool thật được phép trên chính máy đó. Stream giả chỉ dùng để phát hiện nghẽn trong Hub. Cần xác nhận giới hạn provider và chủ dự án bật. Không nâng tự động khi mẫu thiếu.

Ước lượng mới cho một người phát triển có AI hỗ trợ, tính theo ngày công tập trung, chưa gồm chờ tài khoản hay phê duyệt. Đợt 0 khoảng 4–7 ngày. A1 khoảng 8–13 ngày cho két, bot, kho dữ liệu và phục hồi. A2 khoảng 13–22 ngày cho một adapter, streaming, quyền, lịch sử và lỗi. A3 khoảng 8–15 ngày cho chạy song song, fork và kiểm thử chéo. **A1–A3 khoảng 29–50 ngày công**, chưa gồm đợt 0, provider thứ hai, Graphify, WebView, điều phối D, kho repo R hay thích nghi E. Đây là dải để cân đối phạm vi, phải tính lại sau S01–S10 theo việc có thể dùng SDK sẵn hay cần giải quyết cách ly riêng. Không tiếp tục dùng mốc 2–4 tuần của v2.
