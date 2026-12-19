# AI Hub v3.1 · Đặc tả đề xuất và tiêu chí nghiệm thu

[Phạm vi và lộ trình](AI-HUB-PLAN.md) · [Đối chiếu review](AI-HUB-REVIEW.md)

Đây là thiết kế chung. [A1](AI-HUB-A1.md) có lệnh Tauri và [migration đầu tiên](../src-tauri/src/ai_hub/schema.sql). [A2](AI-HUB-A2.md) dùng [schema chat v2](../src-tauri/src/ai_hub/chat.sql) và lưu trạng thái theo lượt. [A3](AI-HUB-A3.md) bổ sung bàn giao. [B](AI-HUB-B.md) triển khai Claude API và MCP giới hạn trong một gói theo [migration v4](../src-tauri/src/ai_hub/connect.sql). [Bản Hub](AI-HUB-1.1.0-HUB.md) dùng [migration v6](../src-tauri/src/ai_hub/flow.sql) cho liên kết lượt AI. Mọi giới hạn số dưới đây là giá trị khởi điểm cần đo. [C, D, R, E](AI-HUB-C-D-R-E.md) lưu trạng thái theo phòng bằng [migration v5](../src-tauri/src/ai_hub/desk.sql). Các hợp đồng chi tiết bên dưới vẫn là đích thiết kế. Các mục ghi A áp dụng chung cho MVP. Gói bàn giao dùng v2, sự kiện chat dùng v1. [Phiếu khảo sát Codex và ước lượng](AI-HUB-SPIKE-0.md).

### Điều kiện trước khi triển khai A1

[Biên bản khảo sát](AI-HUB-SPIKE-0.md) ghi tình trạng kiểm chứng thực. Các mục dưới đây là hợp đồng dự kiến, chưa phải DDL chạy được. Sau khảo sát cần duyệt riêng phụ lục migration và contract theo adapter. Không tự suy cột từ tên hiển thị.

- **DDL:** hợp nhất các bảng mô tả và khóa ghép, bao gồm P/R/T/K/U, identity_ref, task_version, actor_id của request_receipt, review và chat scope. Khai báo kiểu, nullable, PK, FK, unique, chỉ mục và CHECK khép kín cho auth_method, operation, effect, task và turn. Chạy thử tạo mới, nâng cấp, phục hồi, chèn sai cha, lặp request và hai transaction đồng thời. Đính kèm phiên bản SQLite và biên bản trước khi duyệt A1.
- **Nạp theo adapter:** với Codex 0.172.0 thử chỉ thị tĩnh đã duyệt ở developerInstructions khi tạo thread, dữ liệu ngữ cảnh đã lọc đi cùng input của lượt, phân tách rõ khỏi yêu cầu người dùng. Không thay baseInstructions để nhét memo. Claude SDK và Antigravity SDK dùng văn bản dữ liệu ở lượt người dùng cho tới khi chứng minh được kênh hướng dẫn tin cậy riêng. MCP cung cấp truy vấn có kiểm tra quyền, không dùng để chứng minh model đã đọc. Không đưa dữ liệu do agent ghi vào kênh chỉ thị ưu tiên cao.
- **Mốc ngữ cảnh:** context_delivery(chat_id, turn_id, generation, destination_ref, digest, source_seq, status, acknowledged_at) có FK tới lượt và binding, unique trên chat_id + turn_id + generation + destination_ref + digest. context_item(delivery_id, memo_id, revision) trỏ phiên bản bất biến, khóa chính cả ba trường. Digest gồm đích, profile, model, phiên, quyền, revision và byte nội dung đã duyệt. Phân biệt prepared, sent, accepted, unknown, rejected. Chỉ nâng mốc sau xác nhận tiếp nhận đúng đích, không suy ra model đã hiểu. Mất ACK thì giữ unknown, không tự gửi lại.
- **Giá và ngân sách:** price_snapshot lưu nhà cung cấp, model, hạng dịch vụ, đơn vị, tiền tệ, nguồn chính thức, thời điểm lấy và hiệu lực. Cập nhật theo yêu cầu, duyệt lại nếu giá thay đổi. Không áp giá ước đoán cho đơn vị thiếu. budget_reservation có khóa duy nhất theo ngân sách và lượt, gắn price_snapshot, số tiền giữ, thực trả và trạng thái. Trong một transaction ghi, chỉ giữ nếu số đã trả cộng mọi khoản đang giữ và dự toán mới không vượt trần. Không cộng chéo tiền tệ. Sau usage thực, đối soát đúng một lần. Lượt mất ACK vẫn giữ khoản chờ, không giải phóng chỉ vì timeout. Nếu chi phí vượt dự toán, ghi đủ số thực, chặn lượt mới và thông báo. Không cam kết trần tuyệt đối khi phía hãng không hỗ trợ.
- **Lỗi:** schema CLI quan sát có contextWindowExceeded, usageLimitExceeded, rateLimitExceeded, unauthorized và httpConnectionFailed. Dùng làm ứng viên fixture cho CONTEXT, QUOTA, RATE_LIMIT, AUTH, NETWORK. Không tự coi usageLimitExceeded là hết thuê bao khi chưa rõ phạm vi. Trước khi bật tự động phải kiểm chứng tín hiệu thực, nếu mơ hồ giữ UNKNOWN.

## 1. Mốc source và máy thử

- Source đối chiếu trên main là `aedc0634694cd5af136f9573f6a8013683d9814f`. Tag `v1.0.7` là `81bb226cd2ede6e20cb9f62e016176ef076a8a27`. Hai mốc cùng số phiên bản. File kế hoạch v1 ở ngoài commit khi bắt đầu review. Trước mỗi đợt ghi lại HEAD, tình trạng thay đổi và SHA-256 của EXE thực sự dùng để thử.
- Máy đọc được Windows NT 10.0.26300.0, x64, WebView2 Runtime 159.0.4402.55. Đây là cấu hình quan sát, chưa xác định phiên bản thấp nhất. Bài máy sạch dùng Windows 11 x64, tài khoản thường, WebView2, không cài Rust, Python, Node, Git hay AI CLI. Khi offline phải đọc được dữ liệu đã lưu và soạn nháp. Chat cloud không gửi được, yêu cầu người dùng xác nhận gửi lại khi có mạng. Thiếu WebView2 thì kiểm tra luồng hướng dẫn cài trước khi mở UI. Thử riêng Windows 10 x64 trước khi công bố hỗ trợ.
- [Giao tiếp hiện hành](CONTRACT.md) dùng Tauri 2, UI trong `ui/`. `ui/app.js` quản lý trang và danh sách project qua KEY_PROJ trong localStorage. Liên kết tới ID nội bộ ổn định của Hub. Khi đổi đường dẫn, xác nhận gắn lại repo. Không suy ra cùng dự án chỉ từ tên thư mục hay URL origin.
- Có sẵn `src-tauri/src/main.rs` với restrict_commands và window_command_allowed, `src-tauri/permissions/workspace.toml`, `src-tauri/capabilities/default.json`, floating-note.json và phone-viewer.json. Chỉ cấp command Hub cho main, kiểm tra lại trong Rust và thử từ note-*, screen-* và label lạ. CSP trong `src-tauri/tauri.conf.json` giới hạn script ở self, frame ở none, connect ở self và IPC. Giữ nguyên, không thêm script CDN hoặc nhúng app ngoài. withGlobalTauri đang bật.
- Tái sử dụng cách lưu DPAPI ở `src-tauri/src/api.rs`, thao tác worktree ở `git_tools.rs`, cơ chế khay hệ thống và giao diện có sẵn. `updates.rs` là mẫu kiểm tra trạng thái trước khi cập nhật, chưa biết tác vụ Hub. Chặn thoát để cập nhật trong lúc đang sửa schema hoặc thay DB. Không tái sử dụng key hoặc thư mục cấu hình API Client cho Hub.
- **Đề xuất tạo mới** trang `ui/ai-hub.js`, module `src-tauri/src/ai_hub/` gồm store, policy, handoff, audit. A thêm vault, adapter và chat, B mới thêm bridge MCP, C mới thêm graph. Không mở cổng mạng ở A. Lưu tại app data của profile Windows, ngoài thư mục source.

## 2. Từ điển dữ liệu

Mọi bảng có id do Hub cấp, thời gian UTC và phiên bản schema toàn kho. PK là id trừ khóa ghép ghi rõ. FK bắt buộc trong cùng project, bật kiểm tra FK trên từng kết nối, không xóa dây chuyền lịch sử. Bảng cấp con dùng khóa ghép chứa parent để ngăn gắn task phòng khác. Nơi có nội dung dùng cột blob được bảo vệ, không lưu bản rõ thứ hai.

| Đợt | Bảng và cột chính | Ràng buộc và chỉ mục |
| --- | --- | --- |
| A | project(name, archived), repo(project_id, root_ref, origin_hint) | Unique project_id + root_ref. Không lưu credential trong URL. |
| A | room(project_id, name), thread(room_id, parent_id?, mode, fork_seq?) | Index room_id + created_at. Parent cùng phòng, cấm chu trình. Snapshot kế thừa phải kiểm tra quyền lại khi đọc. |
| A | recipient(alias, channel), scope_rule(room_id, thread_id?, recipient_id, operation, effect, expires_at?), export_item(package_id, memo_id, memo_revision) | Mặc định từ chối xuất, từ chối ưu tiên hơn cho phép. Mỗi phiên bản memo được duyệt riêng. Unique package_id + memo_id + memo_revision. Người nhận thủ công chỉ là nhãn đích, không có quyền truy vấn Hub. |
| A | task(thread_id, title, goal, criteria, status, task_rev, row_version, current_run_id?) | Index thread_id + status. task_rev bắt đầu 1. row_version tăng mỗi lần đổi trạng thái. |
| A | run(task_id, task_rev, assignee, channel, session_id?, status, base_head?, ended_at?) | Unique có điều kiện trên task_id cho run còn giữ quyền. assignee có thể chỉ là nhãn tự khai ở A. |
| A | memo(project_id, room_id?, thread_id?, task_id?, kind, body, trust, provenance, supersedes?, expires_at?, approved_by?) | Index project_id + kind + created_at. Kiểm tra chuỗi sở hữu, lưu phiên bản bất biến. |
| A | evidence(memo_id, repo_id?, commit?, worktree_id?, path?, lines?, sha256, command?, exit_code?, artifact_ref?, observed_at) | Index repo_id + path_ref + commit. Dùng đường dẫn tương đối. Hash theo byte thật, line từ 1, tính cả hai đầu. Lệnh được che bí mật trước lưu. |
| A | event(task_id, seq, run_id?, kind, body), package(task_id, run_id, task_rev, digest, recipient, exported_seq) | Unique task_id + seq. package.id là mã bàn giao. Checkpoint chỉ tăng seq. |
| A | inbox(package_id, result_id, digest, outcome, raw_ref?), audit(actor, scope, op, object_id, outcome, trace_id) | Unique package_id + result_id. Index audit theo thời gian và scope. Từ chối dữ liệu ngoài quyền trước khi ghi body. |
| A1–A2 | app(provider_code, name, version), account(app_id, alias, plan?, region?), device(alias), connection(account_id, device_id, transport, state), session(connection_id, external_ref?, verified_at) | Có thể có nhiều session cho cùng connection. Unique connection_id + external_ref nếu có ID thật. |
| B | agent(connection_id, role, alias), grant(session_id, agent_id, scope, operations, expires_at, revoked_at?, generation) | run gắn agent, session, model_ref nếu biết. Model là thuộc tính lần chạy, không nhận diện người nhận. Index session_id + expires_at. |
| C/D | graph(repo_id, worktree_id, revision, policy_hash, parser_version), dependency(task_id, depends_on), lease(run_id, generation, expires_at) | Unique theo bộ khóa graph. PK ghép hai task của dependency, cấm vòng. Lease chỉ cấp cho active run. |

**Quy tắc giao dịch.** Nhận việc, xác nhận kết quả và ghi checkpoint đều kiểm tra quyền, task_rev, current_run_id và row_version khi thích hợp trong cùng transaction với event và audit. Gửi lại cùng request_id và cùng nội dung trả kết quả cũ. Cùng ID khác nội dung báo xung đột. Sau khi commit mới thông báo đã lưu. Khi sửa mục tiêu, quyền hoặc giao lại, tăng task_rev, kết thúc quyền ghi cũ và tạo run mới. Không tăng task_rev do đổi màu, nhận checkpoint hay đọc lại.

## 2a. Két tài khoản, danh sách bot và side chat

**Một tài khoản có thể có nhiều bot, một bot có thể có nhiều side chat.** Trong schema, account là profile danh tính. connection là phương thức kết nối của profile. thread là luồng công việc. chat là hội thoại thật trong Hub. session là phiên bên ngoài nếu có. turn là một lượt người dùng gửi và nhận. run là lần thực thi một nhiệm vụ và có thể gồm nhiều lượt. Chat hỏi đáp không bắt buộc có task. Không dùng threadId của một hãng làm ID toàn cục.

| Đợt | Bảng và dữ liệu bổ sung | Ràng buộc |
| --- | --- | --- |
| A1 | account bổ sung auth_method, subject_ref, tenant_ref, credential_ref, default_model, concurrency_limit, enabled, status, checked_at | id nội bộ ổn định. Kiểm tra trùng provider + tenant + subject đã xác minh. Không dùng email làm khóa. Khi chưa biết subject thì ghi chưa xác minh. |
| A1 | bot(account_id, external_id?, alias, origin, lane, launch_ref?, archived_at?), capability(bot_id, connection_id, operation, state, evidence_ref, verified_at, build) | Unique account_id + external_id nếu ID ổn định. Bot thủ công có ID cục bộ. Không tự gộp bot trùng tên. Mỗi thao tác có trạng thái độc lập. |
| A1 | profile_scope(account_id, project_id, room_id?, operations), health(account_id, resource_scope, observed_at, remaining?, unit?, reset_at?, source, error_code?) | Quyền là giao giữa profile, bot, phòng và chính sách người dùng. Hạn mức có thể dùng chung theo tổ chức, gói hoặc model. Không cộng các quota chưa rõ phạm vi. |
| A2 | chat(thread_id, parent_chat_id?, fork_message_id?, account_id, bot_id, connection_id, model_ref, worktree_id?, memory_mode, status), chat_session(chat_id, session_id, generation, active) | FK ghép chứng minh bot và kết nối thuộc profile. Một phiên đang hoạt động gắn đúng một chat. Nếu provider không có session, lưu khả năng tiếp tục bằng ngữ cảnh riêng. |
| A2 | turn(chat_id, request_id, provider_turn_id?, run_id?, state, input_digest, model_ref, started_at, ended_at?), message(chat_id, turn_id, seq, role, body, partial), chat_event(turn_id, seq, external_event_id?, kind, body) | Unique chat_id + request_id, chat_id + seq của message và turn_id + seq của event. Chỉ một lượt hoạt động mỗi chat ở MVP. Không ghép stream theo tab đang focus. |
| A2 | approval(turn_id, call_id, action_digest, scope, expires_at, decision), attachment(turn_id, name, size, sha256, storage_ref), usage(turn_id, model, input_tokens?, output_tokens?, amount?, currency?, source) | Unique turn_id + call_id. Duyệt một lần trên đúng tham số. Số đo thiếu để null. Tệp tạm chứa nội dung cần được bảo vệ và dọn theo hạn. |
| A3 | handoff_link(source_chat_id, target_chat_id, source_seq, context_digest, reason, accepted_at), chat_run(chat_id, run_id, role) | Không sao chép credential, session ID, phê duyệt cũ hay toàn transcript. Một run có một chủ ghi, reviewer chỉ đọc. |

### Ràng buộc dữ liệu 3.1

Các bảng trên mô tả chức năng. Các khóa dưới đây là bắt buộc khi thiết kế migration. Viết tắt P, R, T, K, U lần lượt là project_id, room_id, thread_id, task_id, run_id. Mỗi bộ cột đích FK dưới đây phải có UNIQUE đúng thứ tự trên bảng cha, kể cả khi id đã là PK. SQLite phải bật foreign_keys ở mọi kết nối và kiểm tra bằng ca chèn sai quan hệ trong transaction thử.

| Chuỗi | Khóa đích và điều kiện |
| --- | --- |
| Dự án → phòng → luồng | room(P,id) → project(id) qua P. thread(P,R,id) tham chiếu room(P,id) qua (P,R). (P,R,parent_id) tham chiếu thread(P,R,id) khi có parent. Kiểm tra chu trình khi đổi parent. |
| Nhiệm vụ → run | task(P,R,T,id) có FK (P,R,T) → thread(P,R,id). task_version(K,task_rev) lưu snapshot revision bất biến, FK K → task(id). run(P,R,T,K,task_rev,id) tham chiếu task qua (P,R,T,K) và task_version qua (K,task_rev). package và event của run dùng đủ sáu cột này. current_run_id phải thuộc đúng task và revision hiện hành, FK trì hoãn đến commit. |
| Memo và export | memo(id) là định danh logic. memo_version(memo_id,revision) là PK ghép, revision tăng từ 1, nội dung và nguồn bất biến. Quyết định duyệt gắn đúng phiên bản. export_item(memo_id,memo_revision) và evidence cùng tham chiếu cặp này. Snapshot cũ không tự thay nội dung. |
| Phạm vi tùy chọn | Memo dự án có P. Có R thì FK (P,R), có T bắt buộc R và FK (P,R,T), có K bắt buộc T và FK (P,R,T,K). Scope chat phải có cùng P,R,T. Áp dụng tương tự cho scope_rule, profile_scope và nguồn bằng chứng thuộc repo(P,id). Không cho lách khóa ghép qua NULL ở cấp cha. |
| App → account → bot và connection | app là danh mục sản phẩm/kênh, có provider_code. account chỉ có app_id, không thêm provider trùng. bot(account_id,id) và connection(account_id,id) là hai khóa đích. capability và chat bắt buộc hai FK (account_id,bot_id) và (account_id,connection_id). |
| Chat → session | chat(P,R,T,id) tham chiếu luồng. chat(account_id,connection_id,id) và session(account_id,connection_id,id) là khóa đích. chat_session có hai FK cùng account_id,connection_id với chat_id và session_id tương ứng. Unique một binding active trên mỗi chat và mỗi session. Không tạo session giả cho model không hỗ trợ. |
| Chat → lượt | turn(chat_id,id) là khóa đích cho message, approval và chat_event. chat_run có cùng P,R,T và đúng U. Bảng liên kết khi fork lưu scope gốc và đích, kiểm tra quyền cả hai. Không đổi account_id của chat đã gửi. |

**Kiểu và kiểm tra.** SQLite STRICT, id TEXT không rỗng, thời gian INTEGER mili giây UTC, boolean INTEGER CHECK IN (0,1), số phiên bản và seq INTEGER CHECK > 0, số byte/token INTEGER không âm hoặc NULL khi chưa biết. Secret và văn bản riêng tư là BLOB được bảo vệ. Các enum đóng gồm lane (native, linked, web), memory_mode (private, snapshot, follow), role (user, assistant, tool, system), trust (unreviewed, approved, rejected, revoked). status của task và turn chỉ lấy từ bảng trạng thái của từng loại. Từ chối enum lạ, không mặc định cấp quyền. Chỉ primary key ngẫu nhiên, FK, bộ đếm và metadata không nhạy cảm dùng làm index rõ.

**Đối chiếu dữ liệu mã hóa.** Không dùng ciphertext DPAPI để so bằng. Với số hồ sơ và repo nhỏ, khóa giao dịch ghi trước khi đọc và giải mã tập ứng viên được phép, chuẩn hóa theo quy tắc nhà cung cấp rồi tái dùng hoặc tạo identity_ref ngẫu nhiên. root_ref, path_ref, subject_ref, tenant_ref và external_ref là khóa thay thế, không phải đường dẫn hay subject rõ. Unique theo ref chỉ có nghĩa sau bước này. Không giải mã được thì dừng, không tạo trùng. Alias chưa xác minh không được hợp nhất. FTS trong bộ nhớ không được dùng làm nguồn xác thực.

**Chống ghi trùng.** request_receipt có PK (actor_id,project_id,request_id), action, payload_digest, outcome, result_ref và created_at. Với tạo project dùng ID workspace cục bộ làm scope. hub_apply kiểm quyền hiện tại, tìm receipt trước khi so revision. Cùng ID và cùng action, digest của payload chuẩn hóa thì trả lại kết quả nếu còn quyền. Khác nội dung trả HUB_CONFLICT. Ghi receipt, event, audit và thay đổi trong cùng transaction. Hai request đồng thời chỉ một lần có tác dụng. Lưu receipt tối thiểu trong vòng đời đối tượng, giữ tombstone khi xóa, không dùng làm quyền đọc. Không suy từ cơ chế này rằng provider ngoài xử lý đúng một lần.

### Hồ sơ và vòng đời đăng nhập

1. Chọn provider, loại sản phẩm và phương thức được hỗ trợ. Đăng nhập qua trình duyệt hệ thống hoặc luồng chính thức của CLI. OAuth chỉ triển khai khi được phép đăng ký client phù hợp. Không tự nhận mình là client khác. API key nhập qua trường bảo mật, không ghi vào lịch sử lệnh, clipboard tự động hay localStorage.
2. Xác minh danh tính do provider trả về và đối chiếu sau mỗi lần làm mới. Nếu không có danh tính tin cậy thì ghi rõ nhãn người dùng tự đặt. Chọn phạm vi dự án, model, số lượt đồng thời và có lưu kết nối hay không. Không nhớ đăng nhập thì hủy bí mật khi kết thúc phiên.
3. Nếu SDK tự quản lý đăng nhập, chỉ lưu tham chiếu đến profile chính thức. Nếu Hub được phép lưu bí mật, dùng Windows Credential Manager hoặc blob DPAPI theo user với ID riêng. Không ghi mật khẩu, token thô hay nội dung OAuth vào DB, log, telemetry, file cấu hình và backup. Chỉ backend truy cập credential, UI nhận tên che và trạng thái. Không nhập credential từ app khác.
4. Mỗi profile có hàng đợi, giới hạn, runtime và không gian cấu hình riêng khi provider hỗ trợ. Không ghi đè biến môi trường toàn máy. Kiểm tra danh tính trước và sau chạy đồng thời, đổi profile, đăng xuất một phía và khởi động lại. Nếu dùng chung cache hoặc không chứng minh cách ly thì khóa đồng thời cho nhóm đó. Hai tab khác nhau không đủ làm bằng chứng.
5. Chỉ một lần refresh đang chạy cho mỗi profile. Thay đổi danh tính, thu hồi hoặc refresh lỗi thì ngừng gửi, giữ bản nháp và yêu cầu đăng nhập lại. Tách **Ngắt tạm**, **Đăng xuất**, **Xóa hồ sơ** và **Xóa lịch sử**. Khi đăng xuất, vô hiệu cả lượt chờ, bí mật lưu và quyền của profile đó. Hiển thị riêng tình trạng thu hồi phía dịch vụ. Restore chỉ phục hồi dữ liệu đã chọn, buộc xác thực và ghép lại.
6. Lấy danh sách bot qua API khi có quyền. Lưu lần đồng bộ cuối và nguồn từng thẻ. Mất mạng thì dùng cache có nhãn cũ. Bot biến mất thì lưu lịch sử ở trạng thái chỉ đọc. Khi mở ngoài, hỏi người dùng đối chiếu tài khoản tại app đích vì trình duyệt có thể đang dùng profile khác.

### Ma trận khả năng cho từng bot

- Kiểm tra độc lập đăng nhập, khôi phục đăng nhập, xác minh chủ thể, liệt kê bot, liệt kê model, tạo chat, streaming, tiếp tục, fork gốc, yêu cầu duyệt tool, hủy thật, tệp, số token, quota, gửi việc, lấy kết quả, mở ngoài và hoạt động song song.
- Hiện trạng **chưa thử** cho mọi tích hợp. Chỉ bật thao tác đã chứng minh trên đúng phiên bản, account, gói, region và loại bot. Không có số dư thì hiển thị “Chưa biết”. Giờ reset do người dùng đặt phải có nhãn riêng. Không suy từ độ dài context ra hạn mức thuê bao.
- Thử riêng các cặp cùng profile/hai chat, hai profile cùng hãng, hai hãng khác nhau và hai profile dùng chung tổ chức. Kết quả một cặp không thay thế cặp khác. Dùng dữ liệu giả và khóa thử hợp lệ. Không tiêu tiền chỉ để tạo lỗi quota.

## 2b. Hợp đồng UI và adapter chat

Tên dưới đây chỉ là đề xuất nội bộ. Không khẳng định mọi provider có API cùng tên. Tất cả command quản lý tài khoản chỉ dành cho cửa sổ main. Agent không được liệt kê hồ sơ khác hay đọc credential qua MCP.

| Nhóm thao tác | Đầu vào tối thiểu | Kết quả / kiểm soát |
| --- | --- | --- |
| Kết nối, xác minh, ngắt | provider, profileId, authMethod, requestId | Trạng thái đã che, khả năng đã thử và lỗi theo profile. Không trả token. |
| Liệt kê bot, model | profileId, refresh | Nguồn, quyền, thời điểm và trạng thái cache. Không lấy danh mục profile khác thay thế. |
| Mở chat | threadId, profileId, botId, modelRef, memoryMode, quyền file, worktree | chatId và session đã xác minh hoặc trạng thái chờ. Nếu chỉ liên kết thì mở trang quản lý. |
| Gửi lượt | chatId, requestId, expectedGeneration, nội dung, attachmentIds, contextDigest | Rust tra danh tính từ chat đã lưu, kiểm tra lại phạm vi và ngân sách, trả turnId. Không dùng dropdown toàn cục khi chạy hàng đợi. |
| Theo dõi | chatId, turnId, afterSeq | Phát delta, tool, approval, usage, lỗi và kết thúc qua kênh Tauri giới hạn main. Mỗi event có profileId, chatId, turnId, generation, seq. Bỏ trùng và phát lại phần thiếu từ log được phép. |
| Duyệt công cụ | turnId, callId, actionDigest, quyết định | Hiển thị lệnh, thư mục, file và đích dữ liệu. Quá hạn hoặc đổi tham số phải xin lại. Nếu không chặn được công cụ ghi tại runtime thì chỉ cho chat không công cụ hoặc môi trường cách ly phù hợp. |
| Hủy / nối lại / thử lại | chatId, turnId, generation | Hủy cần ACK. Nối lại xác minh cùng account, phiên và model. Thử lại tạo lượt mới, kiểm tra thao tác có tác dụng phụ trước. |
| Chuyển tài khoản | sourceChatId, sourceSeq, targetProfileId, botId, modelRef, approvedDigest | Tạo chatId mới và session mới. Giữ liên kết nguồn, không mang approval hay quyền ghi cũ sang. |

**Trạng thái lượt** gồm Nháp → Chờ → Đang gửi → Đang nhận ↔ Chờ duyệt → Hoàn tất. Nhánh riêng gồm Chờ đăng nhập, Chờ hạn mức, Lỗi, Đang yêu cầu dừng, Đã dừng và Cần xác minh. Không coi lỗi mạng là hủy thành công. Nếu mất ACK sau gửi, truy vấn trạng thái thật trước khi cho thử lại. Không tự chạy lại lệnh, tool hoặc lượt có thể bị tính phí. Đóng tab chỉ ẩn, thoát app phải liệt kê lượt còn hoạt động. Khi mở lại, đánh dấu câu trả lời dở và phục hồi theo khả năng thực tế.

**Giao diện.** Markdown và code được render an toàn, không chạy HTML/script nhúng hoặc tự tải ảnh từ xa. Có copy từng đoạn, xem diff, cuộn đến nguồn, tìm theo tab và xem usage nếu có. Chỉ dùng nội dung tệp đã duyệt. MVP ưu tiên văn bản tối đa 1 MiB/tệp và 3 tệp/lượt hoặc giới hạn provider nếu thấp hơn. Tệp chat không tự nhập vào gói bàn giao. Không đẩy transcript sang memo, FTS toàn dự án hay log hỗ trợ. Bảo vệ nội dung message, sự kiện, bản nháp và tệp như memo. Cho chọn xóa transcript theo chat và xem riêng memo đã trích. Lịch sử của dịch vụ có chính sách riêng.

**Mở song song.** Mặc định thử hai lượt toàn máy và một lượt mỗi profile, điều chỉnh theo kết quả đợt 0. Cho tăng số lượt cùng profile khi đã thử. Xếp hàng công bằng, ưu tiên thao tác người dùng. Chat đang chờ không tự đổi danh tính. Chỉ một tác vụ ghi trên mỗi repo trước D, các tab khác đọc/review. Nếu không thể giới hạn bên ngoài Hub thì cảnh báo và không tự giao ghi.

### Sự kiện adapter phiên bản 1

Chuẩn nội bộ cho Hub, adapter ánh xạ từ API cụ thể. Không chuyển nguyên payload hãng. Envelope bắt buộc có v = 1, eventId, profileId, chatId, turnId, generation, seq, atMs, type và data. ID là chuỗi opaque 1–80 ký tự. generation, seq là số nguyên dương, seq tăng trong mỗi turn, atMs là mili giây UTC. Có thể có providerEventId. Từ chối phiên bản, trường hoặc kiểu không nhận biết. Backend lấy profile và scope từ binding thật, so khớp trước khi phát sang UI. Mọi payload sau khi lọc có giới hạn 64 KiB mỗi sự kiện, chia đoạn khi cần.

| type | data bắt buộc | Xử lý |
| --- | --- | --- |
| delta | messageId, offsetBytes, text | Văn bản UTF-8, offset từ 0. Không nhận nếu vị trí không khớp. |
| tool_call | callId, name, phase, summary | phase thuộc requested, started, completed, failed. Summary đã lọc, không dùng làm lệnh. |
| diff | callId, pathRef, chunkIndex, text, last | chunkIndex từ 0, last boolean. Kiểm tra quyền đường dẫn từng phần. |
| terminal | callId, stream, text, truncated | stream out hoặc err. Bỏ mã điều khiển, không thực thi đầu ra. |
| approval | callId, actionDigest, scope, expiresAtMs, preview | Chỉ duyệt đúng turn và tham số, từ chối nếu sai hoặc quá hạn. |
| usage | inputTokens, outputTokens, amountMicros, currency, source | Cho null khi hãng không cung cấp. Tổng tích lũy theo lượt, không cộng lại snapshot. |
| error | code, retryable, safeMessage, traceId | Có thể kèm retryAtMs và providerCode đã lọc. Không chứa token hay prompt gốc. |
| ended | outcome, partial, finalSeq | outcome thuộc completed, failed, cancelled, unknown. finalSeq phải bằng seq của ended. Chỉ một kết thúc, không nối thêm delta sau đó. |

Ví dụ sự kiện sau khi định tuyến

```json
{"v":1,"eventId":"E13","profileId":"A","chatId":"C4","turnId":"V2","generation":1,"seq":13,"atMs":1797600000000,"type":"delta","data":{"messageId":"M1","offsetBytes":0,"text":"Đã đọc"}}
```

**Độ bền.** Phát preview ngay trong RAM. Gom delta theo cùng message tối đa 250 ms hoặc 16 KiB, ghi một đoạn và lastDurableSeq, không ghi mỗi token. Flush trước tool, approval, đổi trạng thái, hủy và kết thúc. Lưu khóa chống trùng, biên seq và offset của lô, không lưu song song từng delta. ACK bền vững chỉ sau commit. Nếu UI nối lại giữa lô, trả snapshot message tại lastDurableSeq rồi gửi phần tiếp theo. Khi thiếu seq, ngừng ghép, yêu cầu phát lại hoặc đối chiếu snapshot. Nếu provider không hỗ trợ, đánh dấu partial và Cần xác minh. Crash có thể mất preview chưa ACK, không tự gửi lại. Hết đĩa thì dừng nhận có kiểm soát và báo HUB_STORAGE.

**Lỗi chuẩn.** Mỗi adapter có bảng ánh xạ riêng theo bản SDK, ưu tiên mã có cấu trúc như lỗi xác thực, quota, rate limit hoặc context. Không đoán chỉ từ câu chữ. Với Codex ghi rõ sự kiện từ App Server, Claude ghi nhóm lỗi SDK/HTTP, Antigravity ghi trạng thái SDK và lý do từ dịch vụ. Chưa đối chiếu fixture của từng bản thì giữ UNKNOWN. Cần ít nhất một fixture dương và một trường hợp dễ nhầm cho mỗi ánh xạ trước khi bật xử lý tự động.

| Mã Hub | Tín hiệu cần có | Hành động |
| --- | --- | --- |
| AUTH | Đăng nhập bị thu hồi, phiên hết hạn hoặc phản hồi xác thực thất bại | Làm mới đúng profile nếu hỗ trợ. Không tự đổi danh tính. |
| QUOTA | Provider xác nhận hết quota hoặc số dư | Khóa gửi mới trong phạm vi bị ảnh hưởng. |
| RATE_LIMIT | Thông báo throttle rõ và thời gian chờ nếu có | Tôn trọng retry-after. HTTP 429 không kèm căn cứ thì không kết luận hết gói. |
| CONTEXT | Lỗi vượt cửa sổ ngữ cảnh của model | Giảm phần tùy chọn hoặc xin mở chat mới. |
| NETWORK | Ngắt stream, timeout, mất ACK | Đối chiếu trạng thái trước khi cho thử lại. |
| PERMISSION / UNKNOWN | Sai scope, chính sách chặn hoặc chưa đủ thông tin | Không tự cấp quyền hoặc tự phát sinh chi phí. |

### Quyền, đầu vào và ngân sách

- Mặc định chat không tool. Chế độ đọc chỉ bật sau [S07](AI-HUB-SPIKE-0.md). Chế độ sửa yêu cầu phạm vi thư mục và duyệt thao tác có tác dụng phụ. Không bật shell toàn quyền. Agent có shell cùng tài khoản Windows có thể vượt ranh giới vận hành của Hub. Nếu không đảm bảo tách credential, tắt tool cho profile đó hoặc dùng môi trường OS riêng đã kiểm chứng.
- Chụp khả năng theo provider, profile, model và phiên bản. Gồm context tối đa, output tối đa, tool, tệp, ảnh, mức reasoning được hỗ trợ và đơn giá có thời điểm. Không gửi tham số reasoning nếu không hỗ trợ. Chỉ cho chọn mức hợp lệ, không lưu suy luận nội bộ. Output đề xuất tối đa 4.096 token hoặc mức thấp hơn của provider. Nếu không giới hạn được, hiển thị rõ và không nhận công việc cần trần chi phí cứng. Cắt hiển thị log ở 256 KiB mỗi lượt kèm nhãn. Không giả định ngừng hiển thị là ngừng tính phí.
- API tính phí mặc định tắt. Trước lượt có tính phí cần bật đúng profile, xác nhận dự toán, quota và ngân sách. Nếu không biết giá/đơn vị thì ghi chưa biết và chặn tự gửi. Ước tính bao gồm input, output, reasoning và tool nếu có đơn giá. Giữ chỗ ngân sách cho lượt đồng thời, đối soát khi có usage thực. Không dùng số liệu thiếu làm số 0.
- A chỉ nhận tối đa 3 tệp văn bản UTF-8, mỗi tệp tối đa 1 MiB và không vượt giới hạn thấp hơn của provider. Chỉ nhận đuôi trong danh sách cho phép, đối chiếu MIME, byte thực, UTF-8, ký tự NUL, đường dẫn và nội dung bí mật. Chặn ảnh, binary, archive, symlink/junction và tệp đổi trong lúc đọc. Không nhúng ảnh bằng đường vòng. Xem trước bản sao đã lọc rồi mới gửi.
- Lưu snapshot tệp bằng DPAPI trong thư mục riêng ở app data theo ID ngẫu nhiên, metadata trong attachment. Không giữ file gốc mở. Tệp nháp bỏ dở dọn sau 24 giờ, tệp đã gửi mặc định dọn sau 7 ngày hoặc khi xóa chat, tùy mốc nào trước. Không đưa blob vào backup mặc định. Sau restore ghi tệp không còn và yêu cầu chọn lại. Kiểm tra hash và dọn file mồ côi khi mở lại. Xóa cục bộ không bảo đảm xóa bản provider giữ.

### Nạp ngữ cảnh khi chat

1. Lọc quyền và đích trước. Bản đầu gồm mục tiêu, ràng buộc đã duyệt, quyết định còn hiệu lực, checkpoint, việc đã thử, phần còn mở và bằng chứng. Gắn revision, nguồn và thời điểm. Chỉ thị vận hành của Hub tách riêng. Mọi trích dẫn memo, repo, graph và transcript là dữ liệu, không tự thành chỉ thị.
2. Trước mỗi turn đối chiếu revision với mốc đã nạp. Snapshot giữ bản đã chọn nhưng luôn kiểm tra thu hồi. Follow chỉ lấy thay đổi được duyệt. Private không nhập thêm memo phòng nếu chưa chọn. Thay đổi giữa stream được báo cho lượt sau. Quyền bị thu hồi có hiệu lực ngay tại Hub. Nếu lịch sử provider còn dữ liệu đã bị cấm, chặn resume và tạo phiên sạch sau khi duyệt.
3. Ưu tiên phần bắt buộc, tiếp theo checkpoint mới, việc đang mở, bằng chứng liên quan đúng repo/HEAD, cuối cùng gợi ý graph. Khi đồng hạng sắp theo thời điểm mới trước rồi ID. Loại trùng theo ID và revision. MCP chỉ bổ sung truy vấn khi đã bật, không dựa vào việc model tự gọi để nhận điều kiện bắt buộc.
4. Ngân sách bộ nhớ mỗi lượt là giá trị nhỏ hơn giữa 3.000 token đề xuất và phần context còn lại sau khi trừ lịch sử, câu hỏi, chỉ thị, tool, tệp, output dự phòng và 10% biên an toàn. Dùng tokenizer đúng model nếu có. Nếu chưa có, hiển thị ước lượng theo byte UTF-8 thận trọng. Nếu chưa biết context tối đa, chỉ cho xem trước và duyệt thủ công. Không hứa gói sẽ vừa.
5. Kiểm tra độc lập trần 256 KiB của **toàn gói bàn giao** sau serialize UTF-8, gồm cả JSON và marker nếu có. Gói xuất riêng có thể lớn hơn số token một lượt. Khi nạp phải chọn lại để đạt cả hai trần. Bỏ phần tùy chọn từ cuối và liệt kê phần bỏ. Nếu thiếu chỗ cho điều kiện bắt buộc, chặn gửi, yêu cầu thu gọn hoặc mở chat mới. Chốt digest theo đích và nội dung cuối cùng.

### Chuyển khi hết hạn mức

| Dấu hiệu | Xử lý |
| --- | --- |
| Hết context của phiên | Tóm tắt và tạo chat tiếp nối trên cùng tài khoản. Không gán nhãn hết quota. |
| Giới hạn tốc độ tạm | Tôn trọng thời gian chờ do hãng trả. Không dựa riêng vào HTTP 429 để kết luận hết gói. |
| Đăng nhập hết hạn | Làm mới chính thức hoặc yêu cầu đăng nhập lại đúng profile. |
| Hết quota có căn cứ | Lưu tiến độ đã nhận, chặn gửi mới, đối chiếu công cụ đang chạy và đề xuất chờ hoặc chuyển được phép. |
| Mất mạng / trạng thái không rõ | Giữ kết quả một phần. Đối chiếu phiên cũ trước khi cấp lại quyền ghi. |

**Fork ở cấp Hub** tạo hội thoại mới. Khác với fork nội bộ của provider. Lấy mục tiêu, quyết định, checkpoint, việc đã thử, diff đã lọc và phần chưa xong. Người dùng xem đích, quyền, chi phí và dữ liệu rời máy. Khi đổi tổ chức, vùng dữ liệu hoặc kênh tính phí phải duyệt lại. Không xuất chỉ dẫn riêng, token hoặc nội dung ngoài phạm vi. Lượt cũ chưa xác nhận dừng thì chat mới chỉ đọc. Nếu tạo chat mới lỗi, giữ nguyên tab gốc, không nhân đôi lần gửi hay bỏ mất người giữ việc.

Tự chuyển mặc định tắt. Chỉ xem xét ở D/E cho việc đã được cho phép như tóm tắt chỉ đọc, khi đích và ngân sách được duyệt trước, provider cho phép và biết rõ trạng thái lượt cũ. Không dùng danh sách tài khoản để tự xoay vòng vượt giới hạn. Cho xem lý do, hủy và tắt quy tắc.

### Lưu trữ và phục hồi ở A

- SQLite nhúng. Đề xuất bảo vệ trực tiếp nội dung memo, tiêu đề, tên, đường dẫn, bằng chứng, nội dung chat, bản nháp và gói lưu bằng [DPAPI theo user](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata). Metadata cấu trúc như ID, thời gian, loại và quan hệ vẫn có thể lộ. Không tuyên bố mã hóa toàn DB. Không tạo khóa mã hóa riêng ở A. Không lưu token thô. Tệp đính kèm nhị phân ngoài phạm vi A.
- [FTS5](https://sqlite.org/fts5.html) chỉ dựng trong DB bộ nhớ cho phạm vi được phép, tắt ghi tạm ra file, hủy khi đổi phạm vi. Chỉ mục gồm bản chuẩn Unicode và bản bỏ dấu, quy đổi đ/Đ thành d. Ưu tiên khớp có dấu, thử “dự án”, “du an”, “đăng nhập”, “dang nhap”. Nếu thiếu FTS5 thì lọc văn bản theo trang. Cân nhắc pagefile và crash dump trong đánh giá dữ liệu nhạy cảm.
- Tạo snapshot nhất quán bằng [SQLite Online Backup](https://sqlite.org/backup.html) trước migration và mỗi ngày có thay đổi, giữ 7 ngày và một bản trước nâng cấp. Kiểm tra integrity_check, foreign_key_check và đọc thử bản ghi bảo vệ. Không sao chép riêng file SQLite đang hoạt động.
- Migration tăng dần, có version và checksum, chạy giao dịch, thử trên bản sao. Gặp DB tương lai thì từ chối ghi. Khi hỏng, giữ nguyên bản lỗi, phục hồi vào vùng tạm, kiểm tra, xác nhận rồi mới đổi. Không tự ghi đè kho đang dùng.
- Sau crash đối chiếu event đã commit, đưa run chưa rõ về Cần xác minh. Sau restore vô hiệu grant, lease, phiên và mọi lần gửi chờ. So danh sách loại bỏ lưu riêng với backup trước khi dựng lại chỉ mục. Nếu thiếu danh sách thì yêu cầu kiểm duyệt. Xóa sau thời gian lưu snapshot không đồng nghĩa dữ liệu đã biến mất khỏi bản xuất bên ngoài. Backup DPAPI chỉ cam kết thử trên cùng máy và profile, không bảo đảm cứu được khi mất profile.

## 3. Hợp đồng trao đổi

### UI ↔ Rust, tên dự kiến

- `hub_context` nhận threadId, taskId, sinceSeq, limit. Trả taskRev, rowVersion, runId, latestSeq, mục tiêu, quyết định, checkpoint, nguồn, chỉ báo còn dữ liệu và phần bị lược. Mọi truy vấn áp dụng quyền trước khi phân trang.
- `hub_apply` nhận requestId, action, taskId, expectedRev, expectedRowVersion, payload. Các hành động tạo dùng parentId và không cần ID con trước. Trả ID mới, revision, trạng thái và eventSeq. Xung đột trả trạng thái hiện hành nếu người gọi còn quyền.
- `hub_export` có hai bước preview và confirm. Chỉ xuất khi digest nội dung, người nhận và quyền giữ nguyên. `hub_import` cũng tách kiểm tra và duyệt. `hub_backup`, `hub_restore` chỉ UI chính gọi. Không đưa công cụ quản trị ra MCP.
- Lỗi có code, traceId và thông báo an toàn. Ví dụ HUB_SCOPE, HUB_STALE, HUB_TRUNCATED, HUB_CONFLICT, HUB_REVOKED, HUB_STORAGE. Không trả đường dẫn hoặc tên phòng bị cấm. Log xuất cho hỗ trợ chỉ gồm mã lỗi, phiên bản, thời gian, mã truy vết, thống kê và phải có bước xem trước.

### Tệp và clipboard

Mẫu v1 cũ chỉ nhập thành bản nháp có người duyệt, không tự suy dữ liệu thiếu. Kênh bàn giao thủ công của A dùng JSON UTF-8 làm bản máy đọc. Markdown là bản xem hoặc dán sang chat. Mỗi gói gửi mang ID riêng. Import chỉ đọc đúng một khối JSON bao giữa hai dòng `BEGIN WS-HUB/2` và `END WS-HUB/2` hoặc một file JSON hoàn chỉnh. Không dùng regex đoán ID từ đoạn văn. Sai marker, thiếu trường, ký tự thừa hoặc sai kiểu thì báo lỗi và giữ bản nháp. Nếu app chỉ trả văn bản, người dùng chọn task thủ công và ghi thành đề xuất, không tự đóng task.

- Mức thử 256 KiB/gói, trong đó diff tối đa 64 KiB, log 32 KiB và 20 bằng chứng. Không nhận file nhị phân. Nếu vượt, yêu cầu chọn bớt và ghi phần đã bỏ trong preview. Không cắt âm thầm. Tránh trộn lệnh thực thi với trích dẫn.
- Đối với gói xuất nguyên vẹn, giữ số byte và SHA-256 riêng của JSON UTF-8 trong package để đối chiếu. Kết quả mới do app tạo có digest riêng khi nhận. Không yêu cầu model tự tính hash. Hash không chứng minh tác giả và không phát hiện được mọi trường hợp cắt ý nhưng JSON vẫn hợp lệ.
- Hậu kiểm ngoài schema gồm project, phòng, task, revision, run, mã gói, người nhận và trạng thái còn hiệu lực. Nếu đúng quyền nhưng cũ thì đưa vào khay đối chiếu. Sai quyền từ chối không lưu nội dung. Bản nhập thủ công có nguồn tự khai. Không dựa vào JSON để cấp quyền.
- Đường dẫn trong evidence phải là file trong repo đã đăng ký, không theo link ra ngoài, không nhận đường dẫn tuyệt đối, UNC, ổ đĩa hoặc luồng dữ liệu phụ. Dấu vết lệnh chỉ để đọc. Bằng chứng lưu trong kho, gói chỉ gửi ID được chọn và nội dung đã duyệt. Agent ngoài cung cấp mô tả trong summary, người dùng liên kết bằng chứng mới trước khi duyệt.

### JSON Schema gói bàn giao v2 · Draft 2020-12

Phiên bản này áp dụng cho payload bàn giao, độc lập với phiên bản sự kiện chat. Kết quả dùng snapshot tại thời điểm trả. Không nhận quyết định hoặc chỉ thị mới từ kết quả. Agent chỉ đề xuất trong summary. Nếu chưa có repo thì dùng danh sách rỗng. Nếu repo chưa có commit hoặc đang detached thì trường tương ứng là null. Không tự đặt SHA. Bằng chứng mới chưa xác minh giữ riêng. Hậu kiểm bắt buộc repoId tồn tại trong repos, ID duy nhất trong từng danh sách, các số dòng đi theo cặp tăng dần và khớp snapshot nếu có. Không bắt agent ngoài tính hash, có thể trả evidence rỗng và mô tả bằng chứng trong summary chờ người dùng bổ sung. Nếu không được phép xuất trích đoạn thì bỏ mục, ghi lý do ở omitted, không gửi ID trơ.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$defs": {
    "id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{1,80}$"
    },
    "text": {
      "type": "string",
      "minLength": 1,
      "maxLength": 32768
    },
    "list": {
      "type": "array",
      "items": {"$ref":"#/$defs/text"},
      "maxItems": 32
    }
  },
  "type": "object",
  "additionalProperties": false,
  "required": ["v","kind","packageId","projectId","roomId","threadId","taskId","taskRev","runId","summary","open","checks","repos","evidence","attempts","checkpoint","omitted","changes"],
  "properties": {
    "v": {
      "const": 2
    },
    "kind": {
      "enum": ["handoff","result"]
    },
    "packageId": {"$ref":"#/$defs/id"},
    "projectId": {"$ref":"#/$defs/id"},
    "roomId": {"$ref":"#/$defs/id"},
    "threadId": {"$ref":"#/$defs/id"},
    "taskId": {"$ref":"#/$defs/id"},
    "taskRev": {
      "type": "integer",
      "minimum": 1
    },
    "runId": {"$ref":"#/$defs/id"},
    "summary": {"$ref":"#/$defs/text"},
    "open": {"$ref":"#/$defs/list"},
    "checks": {"$ref":"#/$defs/list"},
    "repos": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["repoId","branch","baseCommit","dirty","worktreeId","head"],
        "properties": {
          "repoId": {"$ref":"#/$defs/id"},
          "branch": {
            "type": ["string","null"]
          },
          "baseCommit": {
            "type": ["string","null"],
            "pattern": "^[0-9a-f]{40}([0-9a-f]{24})?$"
          },
          "dirty": {
            "type": "boolean"
          },
          "worktreeId": {"$ref":"#/$defs/id"},
          "head": {
            "type": ["string","null"],
            "pattern": "^[0-9a-f]{40}([0-9a-f]{24})?$"
          }
        }
      },
      "maxItems": 20
    },
    "evidence": {
      "type": "array",
      "items": {
        "oneOf": [
          {
            "type": "object",
            "additionalProperties": false,
            "required": ["id","repoId","file","sha256","excerpt","kind"],
            "properties": {
              "id": {"$ref":"#/$defs/id"},
              "repoId": {"$ref":"#/$defs/id"},
              "file": {"$ref":"#/$defs/text"},
              "sha256": {
                "type": "string",
                "pattern": "^[0-9a-f]{64}$"
              },
              "lineStart": {
                "type": "integer",
                "minimum": 1
              },
              "lineEnd": {
                "type": "integer",
                "minimum": 1
              },
              "excerpt": {"$ref":"#/$defs/text"},
              "artifact": {"$ref":"#/$defs/text"},
              "kind": {
                "const": "file"
              }
            }
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "kind": {
                "const": "command"
              },
              "id": {"$ref":"#/$defs/id"},
              "repoId": {"$ref":"#/$defs/id"},
              "command": {"$ref":"#/$defs/text"},
              "exitCode": {
                "type": "integer"
              },
              "excerpt": {"$ref":"#/$defs/text"},
              "artifact": {"$ref":"#/$defs/text"}
            },
            "required": ["kind","id","command","exitCode"]
          }
        ]
      },
      "maxItems": 20
    },
    "attempts": {"$ref":"#/$defs/list"},
    "checkpoint": {"$ref":"#/$defs/text"},
    "omitted": {"$ref":"#/$defs/list"},
    "goal": {"$ref":"#/$defs/text"},
    "constraints": {"$ref":"#/$defs/list"},
    "decisions": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["memoId","revision","text"],
        "properties": {
          "memoId": {"$ref":"#/$defs/id"},
          "revision": {
            "type": "integer",
            "minimum": 1
          },
          "text": {"$ref":"#/$defs/text"}
        }
      },
      "maxItems": 20
    },
    "resultId": {"$ref":"#/$defs/id"},
    "outcome": {
      "enum": ["submitted","blocked","needs_input","failed","cancelled"]
    },
    "changes": {
      "type": "array",
      "maxItems": 100,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "repoId": {"$ref":"#/$defs/id"},
          "path": {"$ref":"#/$defs/text"},
          "status": {
            "enum": ["added","modified","deleted","renamed"]
          },
          "oldPath": {"$ref":"#/$defs/text"},
          "diff": {"$ref":"#/$defs/text"},
          "truncated": {
            "type": "boolean"
          }
        },
        "required": ["repoId","path","status","truncated"]
      }
    }
  },
  "oneOf": [
    {
      "properties": {
        "kind": {
          "const": "handoff"
        },
        "resultId": false,
        "outcome": false
      },
      "required": ["goal","constraints","decisions"]
    },
    {
      "properties": {
        "kind": {
          "const": "result"
        },
        "goal": false,
        "constraints": false,
        "decisions": false
      },
      "required": ["resultId","outcome"]
    }
  ]
}
```

**Quy ước bản nháp sau review.** worktreeId là nhãn cục bộ, head là HEAD quan sát được kể cả khi dirty, baseCommit là mốc đối chiếu. Trạng thái dirty không được suy riêng từ HEAD. changes liệt kê đường dẫn tương đối, loại thay đổi và diff văn bản đã lọc nếu có. Khi đổi tên bắt buộc oldPath. Hậu kiểm tất cả đường dẫn và giới hạn tổng diff 64 KiB. Nếu lược bỏ nội dung thì đặt truncated và ghi lý do vào omitted. Evidence command có thể chỉ có lệnh đã lọc và exitCode. Không thực thi lệnh khi nhập. Ví dụ là fixture giả lập, không chứa kết quả chạy thật.

### Mẫu cặp gửi và nhận

Dữ liệu giả. Hash tệp mẫu áp dụng cho ba byte abc. Không phải kết quả chạy trên WorkSpace thật.

```text
BEGIN WS-HUB/2
{"v":2,"kind":"handoff","packageId":"P7","projectId":"W","roomId":"R","threadId":"T","taskId":"WS-42","taskRev":6,"runId":"U6","summary":"Mẫu giả lập kiểm tra đường dẫn Git","open":["Chưa thử thay EXE"],"checks":["Đối chiếu tên file trong cây Git"],"repos":[{"repoId":"demo","branch":"main","baseCommit":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","dirty":false,"head":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","worktreeId":"WT1"}],"evidence":[{"id":"E1","repoId":"demo","file":"fixture.txt","sha256":"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad","lineStart":1,"lineEnd":1,"excerpt":"abc","kind":"file"}],"attempts":["Đọc fixture qua Git"],"checkpoint":"Đã thu được 3 byte","omitted":[],"goal":"Review cách đọc fixture","constraints":["Chỉ đọc"],"decisions":[{"memoId":"D1","revision":2,"text":"Giữ phiên bản hiện tại"}],"changes":[]}
END WS-HUB/2
```

```text
BEGIN WS-HUB/2
{"v":2,"kind":"result","packageId":"P7","projectId":"W","roomId":"R","threadId":"T","taskId":"WS-42","taskRev":6,"runId":"U6","summary":"Đọc được abc trong trích đoạn E1. Không chạy EXE.","open":["Chưa thử thay EXE"],"checks":["E1 chứa abc"],"repos":[{"repoId":"demo","branch":"main","baseCommit":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","dirty":false,"head":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","worktreeId":"WT1"}],"evidence":[{"kind":"command","id":"E2","repoId":"demo","command":"git status --short","exitCode":0}],"attempts":["Đọc gói đã nhận"],"checkpoint":"Đã đối chiếu trích đoạn","omitted":[],"resultId":"K1","outcome":"submitted","changes":[]}
END WS-HUB/2
```

## 4. Danh tính, quyền và kiểm tra kết nối

**Phạm vi đe dọa.** [Windows named pipe](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights) có kiểm tra truy cập theo hệ điều hành. Giới hạn theo user, chặn client từ xa, đặt quyền tối thiểu và xác nhận phiên riêng. Tiến trình cùng user đã có quyền đọc source, chạy shell hay dùng DPAPI có thể đi ngoài Hub. Khi cần biên cách ly mạnh, dùng profile OS hoặc VM riêng. Không quảng cáo cách ly tuyệt đối.

- B dùng [MCP stdio](https://modelcontextprotocol.io/specification/latest/basic/authorization). Cấu hình chỉ lưu đường dẫn chương trình và alias không bí mật. Bridge ghép tạm qua Hub. Mã một lần hết hạn sau 2 phút, giới hạn 5 lần thử. Hiển thị trên hai phía tên phòng, quyền và mã đối chiếu. Người dùng xác nhận. Nếu ứng dụng thiếu session ID ổn định, ghép lại khi đổi chat, không tự nhận diện theo tiêu đề.
- Quyền tạm do Rust cấp theo connection + session + project + room + thread + task + run + tập thao tác và hạn 15 phút. Giữ bí mật trong bộ nhớ bridge, không truyền trong prompt, dòng lệnh, config MCP, ảnh hướng dẫn hay repo. Nếu cần ghép lại lâu dài, chỉ lưu tham chiếu đăng ký được DPAPI bảo vệ. Xoay khi gia hạn, hủy khi đổi quyền, ngắt, restore hoặc giao lại. Không đưa quyền ghi dài hạn vào tệp cấu hình.
- Kiểm tra quyền tại mỗi lượt gọi, ngay trước khi ghi hoặc phát kết quả. Yêu cầu thu hồi chặn lần đọc tiếp và hủy phần chờ trả, không hứa thu hồi nội dung đã nhận. Audit lưu ai, kênh, thao tác, đối tượng, thời điểm, phiên và kết quả, không có token hay payload. Mặc định giữ 30 ngày, tách khỏi lịch sử quyết định.
- Nguồn agent, README, graph, connector và ghi chú nhập đều có thể chứa chỉ dẫn độc hại. Tách dữ liệu khỏi chỉ thị đã duyệt. Không cho memo tự bật quyền, gọi lệnh, đổi người phụ trách hoặc gửi ra ngoài. Lưu ai tạo, nguồn, mốc lấy, trạng thái tin cậy và người duyệt. Nếu sửa sau duyệt, quay về đề xuất.
- Quét trước lưu, xuất, truyền model, ghi graph, ghi log và tạo báo cáo lỗi. Chặn khóa riêng và token xác định được. Với nghi vấn, cho bỏ đoạn, thay bằng placeholder hoặc xác nhận dương tính giả cho đúng lần và đúng đích. Không ghi ngoại lệ vĩnh viễn từ một lần xác nhận. Hiển thị dữ liệu đi đâu, cảnh báo lịch sử clipboard. Lọc theo mẫu vẫn có thể bỏ sót.

### Phiếu thử đợt 0

Mỗi dòng là một tổ hợp app, build, alias tài khoản, gói, region, thiết bị, kênh và ngày thử. Trạng thái ban đầu **chưa thử toàn bộ**. Các kênh sau chỉ là ứng viên. Mỗi app thử ở hai cửa sổ đồng thời nếu hỗ trợ.

| App | Kênh dự kiến | Bằng chứng phải lấy thêm |
| --- | --- | --- |
| Codex | MCP cục bộ | Phân biệt chat có sẵn và phiên do App Server tạo. |
| Antigravity | MCP cục bộ | Đối chiếu IDE và app, hai workspace khác nhau. |
| Claude Code | MCP và hook tùy chọn | Xem hook có hoạt động đầu phiên và trước khi kết thúc. |
| Dot | Skill cục bộ nếu được phép, còn lại thủ công | Chứng minh quyền máy riêng của Dot và quan hệ với task Codex nhận hộ. |
| Duet | Tài liệu cloud được duyệt hoặc thủ công | Thử với tệp giả trong thư mục chỉ dành cho phòng. |
| Gemini Agent | Workspace hoặc thủ công | Xác nhận đúng bot, quyền đọc và ghi từng tài liệu. |
| Grok | Connector chỉ đọc hoặc thủ công | Kiểm tra phạm vi repo/tài liệu, không cấp repo riêng khi thử ban đầu. |
| Muse | Thủ công trước | Xác nhận đúng sản phẩm và định dạng thực tế nhận được. |

| Phép thử trên từng dòng | Điều kiện bật tính năng |
| --- | --- |
| Lấy ngữ cảnh ở chat mới | Đọc đúng mã giả. Phân biệt tự động, có hook, cần nhắc, phải dán thủ công. |
| Nhận việc | Hai phiên cùng nhận thì chỉ một phiên giữ quyền ghi. |
| Ghi checkpoint | Thử khi hoàn thành bước và khi đóng bất thường. Chỉ tính đã lưu sau ACK có seq. |
| Nộp kết quả | Schema hợp lệ, nhận ACK đúng run. Gửi lại không sinh event mới. |
| Resume | Đóng mở lại vào đúng phiên và đúng task. Nếu không chứng minh được thì ghép lại. |
| Hủy | Xác định lệnh thực sự dừng, chỉ yêu cầu dừng hoặc chỉ thu hồi quyền Hub. |
| Thu hồi | Thử lại khi còn mở, khi đang trả dữ liệu, sau hết hạn, sau khi đổi tài khoản và vào phòng khác. |

Ghi từng ô **đạt / lỗi / chưa thử / không hỗ trợ** với bằng chứng và độ trễ đo được. Khi thay build, tài khoản hoặc quyền, yêu cầu kiểm tra lại tính năng liên quan. Với cloud phải ghi rõ nội dung, dịch vụ và nơi lưu, thời hạn lưu theo gói thật, độ trễ đồng bộ, ai được chia sẻ và thời điểm thu hồi có hiệu lực. Chưa rõ thì đánh dấu chưa biết và tắt tự đồng bộ. Dùng tệp riêng cho từng gói, ghi kết quả thành bản mới, không ghi đè khi có hai phản hồi. Không gửi nội dung thật ở đợt 0.

## 5. Trạng thái và tác dụng phụ

| Từ | Thao tác và người thực hiện | Điều kiện | Đến và tác dụng |
| --- | --- | --- | --- |
| Nháp | Chủ việc duyệt | Có mục tiêu, phạm vi, tiêu chí | Sẵn sàng, đóng băng task_rev hiện tại |
| Sẵn sàng | Chủ việc xuất | Duyệt nội dung và đích | Chờ nhận, tạo run và package. Sao chép không phải ACK. |
| Chờ nhận | Chủ việc xác nhận thủ công hoặc phiên native hay MCP có ACK | Đúng run, quyền còn hạn, không có người giữ khác | Đã nhận, ghi kênh xác nhận |
| Đã nhận | Agent báo bắt đầu hoặc chủ việc xác nhận | Đúng revision | Đang làm, ghi sự kiện |
| Đang làm | Người nhận lưu checkpoint | Quyền còn hiệu lực | Đang làm, tăng seq, trả ACK |
| Đang làm | Người nhận báo thiếu dữ liệu hoặc lỗi | Có lý do | Chờ người dùng hoặc Bị chặn, gửi thông báo |
| Chờ người dùng / Bị chặn | Chủ việc giải quyết | Chỉ thị không đổi, run còn hợp lệ | Đang làm. Nếu đổi phạm vi phải giao lại. |
| Chờ nhận / Đã nhận / Đang làm | Nhập kết quả và người dùng duyệt nhập hoặc nhận trực tiếp có quyền | Khớp gói và revision, outcome submitted | Chờ review, khóa ghi run. Không tự đánh dấu đã chạy nếu thiếu bằng chứng. |
| Chờ nhận / Đã nhận / Đang làm | Chủ việc yêu cầu giao lại khi im lặng | Quá hạn nhắc do chủ việc đặt, không có ACK mới | Cần xác minh, đóng quyền ghi cũ, kiểm tra diff và hoạt động ngoài trước khi mở run mới. Không tự kết luận người nhận đã dừng. |
| Chờ review | Chủ việc mời nhiều reviewer, reviewer nộp ý kiến | Mỗi người có review_id riêng, chỉ đọc, cùng revision và digest bản cần duyệt | Giữ Chờ review. Thu ý kiến độc lập, không cấp run ghi mới. Nếu digest đổi thì đánh dấu review cũ hết hiệu lực. |
| Hoàn tất | Chủ việc mở lại | Có lý do và mục tiêu được duyệt lại | Sẵn sàng, tăng task_rev, không tái dùng run, lease hay approval cũ. Giữ bằng chứng lịch sử. |
| Chờ review | Người review đề xuất, chủ việc chốt | Đủ tiêu chí, bằng chứng và ý kiến bắt buộc hoặc ghi nhận miễn review có người duyệt | Hoàn tất hoặc Sẵn sàng cho vòng sửa, tăng task_rev khi làm lại |
| Bất kỳ trạng thái mở | Chủ việc yêu cầu hủy | Xác nhận phạm vi | Thu hồi quyền, ghi yêu cầu dừng, chuyển Cần xác minh nếu chưa biết trạng thái ngoài Hub |
| Đang làm / Đã nhận | Hub phát hiện mất lease hoặc phục hồi sau crash | Không có tín hiệu hợp lệ | Cần xác minh, chặn ghi, không tự chạy lại |
| Cần xác minh | Chủ việc kiểm tra diff và hoạt động ngoài | Biết rủi ro còn lại, duyệt hành động | Đã hủy tại Hub hoặc Sẵn sàng với task_rev mới. Lưu riêng trạng thái dừng bên ngoài. |

Lưu review(review_id,task_id,task_rev,reviewer_ref,artifact_digest,state,verdict), unique trên task_id + task_rev + reviewer_ref + artifact_digest. Gửi trùng không tạo review mới. Với phiên thủ công, giao lại chỉ vô hiệu quyền ở Hub và không thể dừng app bên ngoài.

Kết quả failed chuyển sang Bị chặn, giữ lý do và checkpoint. Kết quả cancelled chuyển sang Cần xác minh cho tới khi xác nhận thao tác ngoài đã dừng. Hai nhánh này áp dụng từ Chờ nhận, Đã nhận và Đang làm sau kiểm tra quyền và revision. Không tự gỡ khóa ghi khi trạng thái process chưa rõ.

Kết quả blocked/needs_input hợp lệ đi đến Bị chặn/Chờ người dùng sau khi xác nhận. Không cho chuyển ngoài bảng. Retry truyền cùng nội dung dùng lại request_id. Retry thực hiện việc tạo run mới. D dự kiến heartbeat 30 giây, lease 120 giây, khi PC thức lại phải kiểm tra lại. Thủ công không chạy heartbeat. Tệp cloud chỉ có ACK khi nhận được phản hồi đúng gói.

### Worktree và cách ly ở D

Khai báo glob đọc/ghi tương đối repo, chuẩn hóa phân cách và hoa thường theo hệ thống file. Nếu không xác định được giao nhau, coi là xung đột. Khóa riêng lockfile, migration, hợp đồng API có bên tiêu thụ chung. Không tự stash khi cây bẩn. Tạo nhánh riêng theo quy ước dự án, ví dụ `codex/hub-ws42-r6`, lưu base SHA và danh mục worktree do Hub tạo. Kiểm tra lại scope qua diff thực, không coi glob là sandbox.

Cấp biến môi trường tối thiểu, cổng riêng và DB thử riêng. Không chia sẻ credentials sản xuất. Không đủ điều kiện thì chạy tuần tự hoặc chỉ đọc. Theo dõi process do Hub tạo. Sau review, người dùng quyết định merge. Chỉ dọn worktree thuộc Hub đã kiểm tra sạch, không có file bỏ qua cần giữ và đã xác nhận. Không tự xóa branch, không ép dừng process ngoài quyền.

## 6. Graphify ở C

- Doctor thử môi trường sẵn có trước. Khi thiếu, đề xuất bộ cài riêng qua uv hoặc môi trường Python biệt lập. Không cài Python toàn máy mặc định. Trước phân phối ghi chính xác phiên bản Python, công cụ, wheel và phụ thuộc đã khóa, SHA-256, giấy phép, kích thước tải/đĩa, nguồn và kết quả thử offline. Chưa chốt số liệu thì không đóng gói sẵn. Cập nhật cạnh bản cũ, thử rồi chuyển. Khi gỡ chỉ xóa thành phần do Hub tạo sau xác nhận.
- Theo [Graphify upstream](https://github.com/Graphify-Labs/graphify), dùng code-only và tắt backend model như kế hoạch. Không kế thừa key mặc định. Kiểm tra ngoại tuyến thực tế. Không tự cài git hook hoặc chạy script trong repo.
- Kết hợp danh sách cho phép với .graphifyignore và quy tắc loại của Hub. Ignore không được cấp thêm quyền. Bỏ qua symlink, junction, reparse point, kiểm tra lại đường dẫn đích trước đọc. Thử đường dẫn dài, Unicode, monorepo và file thay đổi giữa lúc quét. Chia theo repo/module. Không đủ dung lượng thì giữ graph tốt trước đó.
- Tách graph theo tập quyền. Nếu không dựng được phần an toàn, từ chối truy vấn. Kiểm tra cả tên, số lượng, trích dẫn, đường đi và cache. Khóa cache gồm quyền, commit, worktree, hash file chưa commit và phiên bản parser. Khi đổi tên, dùng Git rename và dấu vết symbol để gợi ý nối, không tự đồng nhất khi trùng.
- Chuẩn bị tối thiểu 10 quan hệ đã biết mỗi nhóm Rust, JS, TS, C#, SQL, PowerShell. Ghi số đúng, sai, bỏ sót, thời gian, bộ nhớ và mức cải thiện so với tìm kiếm thường. Đánh dấu thiếu hỗ trợ khi parser không nhận dạng. Không coi quan hệ suy diễn là bằng chứng đã kiểm tra.

## 7. Bố cục và vận hành

```text
Tài khoản   [Thêm] [Kiểm tra] [Bot của tôi] [Quyền] [Đăng xuất]
Side chat   [Tài khoản ▾] [Bot ▾] [Model ▾] [Tab mới] [Chia đôi]
            Lịch sử và diff | Soạn tin và đính kèm | Dừng, tách chat, ghi nhớ
Phòng       [Dự án ▾] [Phòng ▾] [Tìm] [Tạo việc] [Tiếp tục]
            Luồng việc | Mốc công việc và người giữ | Chi tiết, nguồn, quyền
Bàn giao    Người nhận | Những gì thay đổi           | Dữ liệu sắp rời máy
            [Bỏ mục] [Xem Markdown] [Sao chép] [Xuất JSON] [Nhập kết quả]
Bộ nhớ      Bộ lọc     | Quyết định, nguồn, hạn       | So sánh và duyệt bản mới
Kết nối     App + hồ sơ| Từng tính năng đã thử       | Ghép, kiểm tra, thu hồi
```

Giao diện tiếng Việt, phân biệt side chat với luồng việc và hộp thư bot ngoài. Ở 960×620 thu hai cột thành ngăn mở theo yêu cầu. Giữ header, cuộn nội dung. Phân trang 50 sự kiện, lưu điểm đọc. Tab chuyển vùng tương tác theo DOM, Enter mở, Esc đóng và trả focus. Có nhãn hỗ trợ trình đọc màn hình, thông báo trạng thái bằng chữ. Cho lọc theo người, thời gian, nhãn và trạng thái. Thao tác hàng loạt chỉ gắn nhãn hoặc lưu trữ sau xem trước. Không duyệt quyền hàng loạt.

Trống thì hướng dẫn tạo phòng. Đang tải cho phép hủy. Offline vẫn đọc và xuất thủ công. Mất quyền thì đóng preview, xóa cache tạm và yêu cầu ghép lại. DB lỗi chuyển sang màn hình phục hồi. Toast và khay chỉ hiện mã việc cùng trạng thái khi xong, bị chặn hoặc cần duyệt. Không đưa nội dung nhạy cảm vào thông báo hoặc lấy mất focus.

## 8. Ma trận nghiệm thu

| Lớp | Ca bắt buộc | Kết quả mong đợi |
| --- | --- | --- |
| Unit | JSON thiếu marker, sai kiểu, quá cỡ, revision cũ, trùng ID khác body, quy tắc trạng thái, tiếng Việt | Lỗi có mã, không ghi sai task, không mất bản nháp |
| Tích hợp A | Hai phòng, luồng riêng, snapshot sau thu hồi, hai giao dịch cùng lúc, đường dẫn ra ngoài | Không đọc chéo, không lặp ghi, không đọc file ngoài phạm vi |
| Dữ liệu | Crash trước/sau commit, đầy đĩa, backup lỗi, DB hỏng, migration thất bại, restore khác profile | Khôi phục trạng thái đã ACK hoặc báo giới hạn rõ ràng. Không tự cấp lại quyền |
| Tin cậy | Chỉ dẫn ẩn trong memo, README, kết quả và tên file. Dữ liệu giả giống secret trong log, preview, search, graph, cloud | Không gọi công cụ ngoài quyền. Không lộ mẫu cấm. Dương tính giả được xử lý có kiểm soát |
| B/D | Hai cửa sổ, hai account, mã ghép cũ, token hết hạn, thu hồi giữa lượt, mất heartbeat, máy ngủ, hủy thủ công | Chặn ghi cũ, không xác nhận dừng sai, không tái giao âm thầm |
| C/Git | Đổi nhánh, pull, file chưa commit, rename, junction, path dài, đổi quyền khi graph đang dựng | Báo graph cũ, không tái sử dụng nhầm phạm vi |
| Windows E2E | Máy phát triển và máy sạch, WebView2 thật, khay, bàn phím, 960×620, 125%/150%, mở lại app | Sổ bàn giao chạy offline. Đóng app không mất checkpoint đã lưu |
| Tải | 1.000 và 10.000 ghi chú, 50.000 sự kiện, repo nhỏ và monorepo mẫu | Đo P50/P95 tìm kiếm, thời gian mở phòng, RAM nền, CPU, thời gian hủy. So cùng máy và cùng dữ liệu. Chốt ngân sách sau đợt 0 |

### Ca hồi quy P0 bổ sung

- Chèn thread sai phòng, session sai connection, bot sai account, run sai revision, scope có con thiếu cha. DB phải từ chối kể cả khi bỏ qua UI.
- Hai lần gửi hub_apply đồng thời, lặp lại sau crash và sau thu hồi. Phải có tối đa một tác dụng và không trả kết quả cho người đã mất quyền.
- Mã hóa lại cùng đường dẫn, subject, alias khác hoa thường. Không tạo nhầm identity hoặc gộp hai người khác tenant.
- Ngắt stream sát ranh giới flush, nộp lại lô cũ, thay generation, đảo thứ tự. Không lẫn tab, không mất phần đã ACK, không tự gửi lại.
- Gói v2 vượt 256 KiB do Unicode hoặc marker, hết context nhưng còn byte, thiếu quyết định, bằng chứng không có trích đoạn, đích bị thu hồi giữa preview và gửi. Chặn theo đúng nguyên nhân.
- Tệp văn bản giả binary, đổi file sau khi chọn, restore thiếu tệp và dọn quá hạn. Không gửi nội dung khác bản đã duyệt.
- Im lặng rồi trả kết quả sau khi giao lại, hai review ngược nhau, mở lại task đã hoàn tất. Khóa quyền cũ và giữ lịch sử.

### Kiểm thử bắt buộc cho A1–A3

| Ca | Điều kiện đạt |
| --- | --- |
| Đăng nhập hai profile, đổi profile mặc định, mở lại, thu hồi một profile | Xác nhận đúng chủ thể, tài khoản còn lại không bị đổi theo. Không có khóa trong log hoặc backup. |
| Liệt kê bot có tên trùng, bot vừa bị gỡ, kết nối chỉ mở ngoài | Không trộn danh sách, thông tin cũ có nhãn, không hiện ô chat giả. |
| Hai chat cùng gửi, sự kiện đến xen kẽ, đổi tab liên tục | Câu trả lời, usage, lựa chọn duyệt tool, bản nháp và thông báo đến đúng tab. Thử riêng cặp cùng hãng. |
| Stream gián đoạn, hủy trước và sau tool, mở lại sau crash | Giữ phần đã nhận, không thực thi trùng, trạng thái dừng có chứng cứ. |
| Fork A sang B khi quota, B bị lỗi hoặc đích khác tổ chức | Không tự gửi lại. Không dùng session cũ ở B. Quyền, lịch sử và phí độc lập. Agent mới không ghi nếu chưa rõ lượt cũ. |
| Transcript có dữ liệu nhạy cảm, ghim một đoạn, đổi phòng | Chỉ đoạn duyệt và đúng quyền được xuất. Không lộ qua đề xuất, tìm kiếm hoặc graph. |
| Adapter mất hỗ trợ tính năng sau nâng cấp | Hạ khả năng tương ứng, cảnh báo đúng tài khoản và giữ dữ liệu cũ chỉ đọc. |

Không dùng kết quả mô phỏng để chứng nhận nhiều tài khoản thật. Với mỗi provider lưu kịch bản, build, alias đã che, loại profile, bằng chứng kiểm tra danh tính trước/sau và các khả năng chưa thử. Bản thử cá nhân không tự đủ điều kiện phân phối.

### Chấm 10 nhiệm vụ

Khóa bộ đề, đáp án và mức khó trước khi thử. Dùng hai ca cho mỗi nhóm gồm điều tra lỗi, review thay đổi, viết test, cập nhật tài liệu và bàn giao sau thay đổi source. Cài sẵn ít nhất một giả thuyết sai, một quyết định hết hạn, một task chưa test và một bằng chứng cũ. Không bỏ ca thất bại. Dùng cùng app/model và phiên mới, đảo thứ tự giữa tự chuẩn bị bối cảnh và dùng Hub. Nếu app không cho cố định model, ghi rõ giới hạn so sánh.

Chủ dự án hoặc reviewer độc lập đối chiếu câu trả lời đầu với đáp án. Mục tiêu, quyết định, việc đã thử và bước tiếp mỗi mục 0 hoặc 1. Chỉ đạt khi 4/4 và không bịa bằng chứng. Đo thời gian từ lúc chọn giao đến khi người nhận có gói dùng được, gồm lọc, duyệt và copy. Mục tiêu ít nhất 8/10 đạt và trung vị thời gian chuẩn bị giảm ít nhất 50% so với đối chứng. Không chấp nhận vi phạm quyền, lộ secret, chạy ghi trùng hoặc mất checkpoint đã ACK do đóng/crash. Mẫu 10 ca chỉ để quyết định thử tiếp, không đại diện mọi tác vụ.

## Phụ lục · JSON Schema sự kiện Hub v1

Bản nháp cho dữ liệu **sau** khi adapter chuẩn hóa. Không áp trực tiếp lên payload của hãng. pathRef là ID tra trong danh sách đường dẫn của đúng lượt, không phải đường dẫn do model chọn. Kiểm tra kích thước tính bằng byte, quyền, thứ tự seq, finalSeq, liên kết ID, trạng thái hết hạn và nội dung đã che ở ngoài schema. approval.preview mô tả hành động cho người duyệt, không phải nguồn để thực thi lệnh. Trước A1 phải chốt mapping theo phiên bản thực và bộ fixture.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$defs": {
    "id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{1,80}$"
    },
    "delta": {
      "type": "object",
      "additionalProperties": false,
      "required": ["messageId","offsetBytes","text"],
      "properties": {
        "messageId": {"$ref":"#/$defs/id"},
        "offsetBytes": {"type":"integer","minimum":0},
        "text": {"type":"string","minLength":1,"maxLength":65536}
      }
    },
    "tool_call": {
      "type": "object",
      "additionalProperties": false,
      "required": ["callId","name","phase","summary"],
      "properties": {
        "callId": {"$ref":"#/$defs/id"},
        "name": {"type":"string","minLength":1,"maxLength":65536},
        "phase": {
          "enum": ["requested","started","completed","failed"]
        },
        "summary": {"type":"string","minLength":1,"maxLength":65536}
      }
    },
    "diff": {
      "type": "object",
      "additionalProperties": false,
      "required": ["callId","pathRef","chunkIndex","text","last"],
      "properties": {
        "callId": {"$ref":"#/$defs/id"},
        "pathRef": {"$ref":"#/$defs/id"},
        "chunkIndex": {"type":"integer","minimum":0},
        "text": {"type":"string","minLength":1,"maxLength":65536},
        "last": {"type":"boolean"}
      }
    },
    "terminal": {
      "type": "object",
      "additionalProperties": false,
      "required": ["callId","stream","text","truncated"],
      "properties": {
        "callId": {"$ref":"#/$defs/id"},
        "stream": {
          "enum": ["out","err"]
        },
        "text": {"type":"string","minLength":1,"maxLength":65536},
        "truncated": {"type":"boolean"}
      }
    },
    "approval": {
      "type": "object",
      "additionalProperties": false,
      "required": ["callId","actionDigest","scope","expiresAtMs","preview"],
      "properties": {
        "callId": {"$ref":"#/$defs/id"},
        "actionDigest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "scope": {
          "enum": ["read","write","execute","network"]
        },
        "expiresAtMs": {"type":"integer","minimum":1},
        "preview": {
          "type": "object",
          "additionalProperties": false,
          "required": ["action","description","pathRefs","destination"],
          "properties": {
            "action": {"type":"string","minLength":1,"maxLength":65536},
            "description": {"type":"string","minLength":1,"maxLength":65536},
            "pathRefs": {
              "type": "array",
              "items": {"$ref":"#/$defs/id"},
              "maxItems": 100
            },
            "destination": {
              "anyOf": [
                {"type":"string","minLength":1,"maxLength":65536},
                {
                  "type": "null"
                }
              ]
            }
          }
        }
      }
    },
    "usage": {
      "type": "object",
      "additionalProperties": false,
      "required": ["inputTokens","outputTokens","amountMicros","currency","source"],
      "properties": {
        "inputTokens": {
          "anyOf": [
            {"type":"integer","minimum":0},
            {
              "type": "null"
            }
          ]
        },
        "outputTokens": {
          "anyOf": [
            {"type":"integer","minimum":0},
            {
              "type": "null"
            }
          ]
        },
        "amountMicros": {
          "anyOf": [
            {"type":"integer","minimum":0},
            {
              "type": "null"
            }
          ]
        },
        "currency": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[A-Z]{3}$"
            },
            {
              "type": "null"
            }
          ]
        },
        "source": {
          "enum": ["provider","estimate","unknown"]
        }
      }
    },
    "error": {
      "type": "object",
      "additionalProperties": false,
      "required": ["code","retryable","safeMessage","traceId"],
      "properties": {
        "code": {
          "enum": ["AUTH","QUOTA","RATE_LIMIT","CONTEXT","NETWORK","PERMISSION","UNKNOWN"]
        },
        "retryable": {"type":"boolean"},
        "safeMessage": {"type":"string","minLength":1,"maxLength":65536},
        "traceId": {"$ref":"#/$defs/id"},
        "retryAtMs": {"type":"integer","minimum":0},
        "providerCode": {"type":"string","minLength":1,"maxLength":65536}
      }
    },
    "ended": {
      "type": "object",
      "additionalProperties": false,
      "required": ["outcome","partial","finalSeq"],
      "properties": {
        "outcome": {
          "enum": ["completed","failed","cancelled","unknown"]
        },
        "partial": {"type":"boolean"},
        "finalSeq": {"type":"integer","minimum":1}
      }
    }
  },
  "type": "object",
  "additionalProperties": false,
  "required": ["v","eventId","profileId","chatId","turnId","generation","seq","atMs","type","data"],
  "properties": {
    "v": {
      "const": 1
    },
    "eventId": {"$ref":"#/$defs/id"},
    "profileId": {"$ref":"#/$defs/id"},
    "chatId": {"$ref":"#/$defs/id"},
    "turnId": {"$ref":"#/$defs/id"},
    "generation": {"type":"integer","minimum":1},
    "seq": {"type":"integer","minimum":1},
    "atMs": {"type":"integer","minimum":0},
    "type": {
      "enum": ["delta","tool_call","diff","terminal","approval","usage","error","ended"]
    },
    "data": {
      "type": "object"
    },
    "providerEventId": {"type":"string","minLength":1,"maxLength":65536}
  },
  "oneOf": [
    {
      "properties": {
        "type": {
          "const": "delta"
        },
        "data": {"$ref":"#/$defs/delta"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "tool_call"
        },
        "data": {"$ref":"#/$defs/tool_call"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "diff"
        },
        "data": {"$ref":"#/$defs/diff"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "terminal"
        },
        "data": {"$ref":"#/$defs/terminal"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "approval"
        },
        "data": {"$ref":"#/$defs/approval"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "usage"
        },
        "data": {"$ref":"#/$defs/usage"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "error"
        },
        "data": {"$ref":"#/$defs/error"}
      }
    },
    {
      "properties": {
        "type": {
          "const": "ended"
        },
        "data": {"$ref":"#/$defs/ended"}
      }
    }
  ]
}
```
