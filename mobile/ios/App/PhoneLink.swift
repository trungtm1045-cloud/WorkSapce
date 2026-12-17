import SwiftUI
import PhotosUI
import VisionKit
import AVFoundation
import UniformTypeIdentifiers

@main
struct PhoneLinkApp: App {
    var body: some Scene { WindowGroup { Home() } }
}

struct Download: FileDocument {
    static var readableContentTypes: [UTType] { [.data] }
    let bytes: Data
    init(_ bytes:Data) { self.bytes = bytes }
    init(configuration:ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw LinkFailure.integrity }
        bytes = data
    }
    func fileWrapper(configuration:WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents:bytes)
    }
}

@MainActor
final class PhoneModel: ObservableObject {
    @Published var pc: Transport?
    @Published var snapshot: Response?
    @Published var code = ""
    @Published var message = ""
    @Published var draft: Draft?
    @Published var busy = false
    @Published var progress: Double?
    @Published var transferTitle = ""
    @Published var pausing = false
    private var partial = Data()
    private var partialID = ""
    func clearPartial() { partial = Data(); partialID = "" }
    @Published var history: [String] = []
    @Published var picked: Draft?
    @Published var moving = false
    private var lastIncoming = ""
    private var failures = 0
    var pollingDelay: UInt64 { snapshot != nil ? 4 : UInt64(1 << min(4,failures)) }
    func remember(_ value:String) {
        guard !value.isEmpty else { return }
        history.removeAll { $0 == value }
        history.insert(value,at:0)
        history = Array(history.prefix(12))
    }
    @Published var file: Download?
    @Published var filename = ""
    @Published var exporting = false
    private var key = ""
    private var saved = false
    private var connecting = false
    let replay = Replay()

    func restore() {
        do {
            if pc == nil, let pair = try Pair.load() {
                saved = true
                pc = Transport(pair)
            }
            draft = try Draft.load()
        } catch { message = error.localizedDescription }
    }

    func join(_ qr:String) async {
        guard pc == nil, !connecting else { return }
        connecting = true
        defer { connecting = false }
        do {
            let (pair,token) = try Pair.parse(qr)
            let client = Transport(pair)
            let result = try await client.call("join",token)
            guard let code = result.code, let key = result.key else { throw LinkFailure.invalid }
            self.code = code
            self.key = key
            self.pc = client
            message = ""
        } catch { message = error.localizedDescription }
    }

    func poll() async {
        if let item = draft, Date().timeIntervalSince(item.created) >= 900 {
            try? item.discard()
            draft = nil
        }
        guard let client = pc, !connecting, !moving, !busy else { return }
        connecting = true
        defer { connecting = false }
        do {
            if key.isEmpty {
                guard saved, let fresh = try await client.call("resume",client.pair.secret).key, pc === client else { return }
                key = fresh
            }
            let state = try await client.call("state",key)
            guard pc === client, !Task.isCancelled, !moving else { return }
            if state.approved == true {
                if !saved { try client.pair.save(); saved = true }
                code = ""
                snapshot = state
                failures = 0
                if state.allowFiles != true {
                    clearPartial()
                    picked = nil
                } else if !(state.offers ?? []).contains(where:{ $0.id == partialID }) {
                    clearPartial()
                }
                if state.allowScreen == false && replay.active { replay.stop() }
                if state.allowText == true {
                    let incoming = state.text ?? ""
                    if incoming != lastIncoming { remember(incoming); lastIncoming = incoming }
                } else { history.removeAll(); lastIncoming = "" }
                if message == LinkFailure.network.rawValue { message = "" }
            }
        } catch {
            guard pc === client, !Task.isCancelled else { return }
            replay.stop()
            snapshot = nil
            failures = min(4,failures+1)
            if saved { key = "" }
            message = (error as? LinkFailure) == .store ? LinkFailure.store.rawValue : LinkFailure.network.rawValue
        }
    }

    func changeAddress(_ value:String) async {
        guard let original = pc, saved, !moving, !busy else { return }
        moving = true
        defer { moving = false }
        replay.stop()
        do {
            let pair = try original.pair.moving(to:value.trimmingCharacters(in:.whitespacesAndNewlines))
            let candidate = Transport(pair)
            var committed = false
            defer { if !committed { candidate.close() } }
            guard let fresh = try await candidate.call("resume",pair.secret).key else { throw LinkFailure.denied }
            let status = try await candidate.call("state",fresh)
            guard pc === original, status.approved == true else { throw LinkFailure.denied }
            try pair.updateAddress()
            committed = true
            original.close()
            pc = candidate
            key = fresh
            snapshot = status
            failures = 0
            history.removeAll()
            lastIncoming = ""
            message = "Đã xác minh PC và cập nhật địa chỉ."
        } catch {
            if pc === original { message = "Chưa đổi địa chỉ. Kiểm tra IP, cổng và chứng chỉ của PC đã ghép." }
        }
    }

    func forget() {
        history.removeAll()
        lastIncoming = ""
        picked = nil
        clearPartial()
        failures = 0
        replay.stop()
        pc?.close()
        pc = nil
        key = ""
        snapshot = nil
        file = nil
        saved = false
        code = ""
        do {
            try Pair.remove()
            message = "Đã quên PC. Thu hồi thiết bị trong WorkSpace trước khi ghép lại."
        } catch { message = error.localizedDescription }
    }

    func send(_ item:Draft) async {
        guard let pc, !busy, !moving else { return }
        busy = true
        defer { busy = false; progress = nil; pausing = false }
        do {
            let allowed = item.name == nil ? snapshot?.allowText : snapshot?.allowFiles
            guard allowed == true else { throw LinkFailure.denied }
            if draft?.created == item.created, Date().timeIntervalSince(item.created) >= 900 {
                try item.discard()
                draft = nil
                throw LinkFailure.denied
            }
            transferTitle = item.name ?? "Văn bản"
            progress = 0
            try await pc.send(item,key) { [weak self] bytes in
                guard let self else { return false }
                self.progress = Double(bytes) / Double(item.data.count)
                return !self.pausing
            }
            guard self.pc === pc else { return }
            message = "Đã gửi đến PC."
            if item.name == nil { remember(String(decoding:item.data,as:UTF8.self)) }
            if picked?.created == item.created { picked = nil }
            if draft?.created == item.created { try item.discard(); draft = nil }
        } catch { message = error.localizedDescription }
    }

    func fetch(_ offer:Offer) async {
        guard let pc, !busy, !moving else { return }
        busy = true
        defer { busy = false; progress = nil; pausing = false }
        do {
            guard snapshot?.allowFiles == true else { throw LinkFailure.denied }
            transferTitle = offer.name
            if partialID != offer.id { clearPartial(); partialID = offer.id }
            progress = Double(partial.count) / Double(max(1,offer.size))
            let bytes = try await pc.fetch(offer,key,partial:partial) { [weak self] received in
                guard let self else { return false }
                self.partial = received
                self.progress = Double(received.count) / Double(max(1,offer.size))
                return !self.pausing
            }
            clearPartial()
            guard self.pc === pc else { return }
            file = Download(bytes)
            filename = (offer.name as NSString).lastPathComponent
            exporting = true
            message = ""
        } catch {
            if (error as? LinkFailure) == .integrity { clearPartial() }
            message = error.localizedDescription
        }
    }
}

struct Home: View {
    @StateObject private var model = PhoneModel()
    @Environment(\.scenePhase) private var phase
    @State private var scanning = false
    @State private var choosing = false
    @State private var forgetting = false
    @State private var text = ""
    @State private var newAddress = ""
    @State private var editingAddress = false
    @State private var qrPhoto: PhotosPickerItem?
    private var version: String { Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "1.0.0" }

    var body: some View {
        NavigationStack {
            List {
                Section("WorkSpace   /   " + version) {
                    if let client = model.pc {
                        Label(client.pair.address,systemImage:"desktopcomputer")
                        if !model.code.isEmpty {
                            Text(model.code).font(.largeTitle.monospacedDigit())
                            Text("So khớp mã trước khi cho phép trên PC.")
                        } else {
                            Label(model.snapshot == nil ? "Đang kết nối…" : "Đã kết nối",systemImage:model.snapshot == nil ? "wifi.exclamationmark" : "checkmark.circle.fill")
                            Button("Đổi địa chỉ PC") {
                                newAddress = client.pair.address
                                editingAddress = true
                            }.disabled(model.busy || model.moving)
                        }
                        Button("Quên máy tính",role:.destructive) { forgetting = true }.disabled(model.busy || model.moving)
                    } else {
                        Text("Trong WorkSpace, chọn PhoneLink → Ghép Android / iPhone.")
                        PhotosPicker(selection:$qrPhoto,matching:.images) {
                            Label("Đọc QR từ ảnh",systemImage:"photo")
                        }
                        Button("Quét QR ghép đôi") {
                            Task {
                                guard DataScannerViewController.isSupported,
                                      await AVCaptureDevice.requestAccess(for:.video),
                                      DataScannerViewController.isAvailable else {
                                    model.message = "Camera không khả dụng. Có thể dùng Quick Share trong Safari."
                                    return
                                }
                                scanning = true
                            }
                        }
                    }
                    if model.moving { ProgressView("Đang xác minh PC…") }
                    if let fraction = model.progress {
                        ProgressView(value:fraction) { Text(model.transferTitle).lineLimit(1) }
                        Text(fraction,format:.percent.precision(.fractionLength(0))).font(.caption)
                        Button(model.pausing ? "Đang tạm dừng…" : "Tạm dừng sau phần này") { model.pausing = true }.disabled(model.pausing)
                    }
                    if !model.message.isEmpty { Text(model.message).font(.footnote).foregroundStyle(.secondary) }
                }
                if let item = model.draft {
                    Section("Từ bảng Chia sẻ") {
                        Text(item.name ?? String(decoding:item.data,as:UTF8.self)).lineLimit(6)
                        Text("\(item.data.count) byte")
                        Button("Gửi bản nháp tới PC") { Task { await model.send(item) } }
                            .disabled(model.busy || model.snapshot == nil || Date().timeIntervalSince(item.created) >= 900)
                        Button("Bỏ bản nháp",role:.destructive) {
                            do { try item.discard(); model.draft = nil } catch { model.message = error.localizedDescription }
                        }
                    }
                }
                if let state = model.snapshot {
                    if state.allowText == true {
                        Section("Văn bản") {
                            if let event = state.event { Text(event.text).font(.caption) }
                            if let incoming = state.text, !incoming.isEmpty {
                                Text(incoming).textSelection(.enabled)
                                ShareLink(item:incoming)
                                Button("Sao chép") { UIPasteboard.general.string = incoming }
                            }
                            if !model.history.isEmpty {
                                DisclosureGroup("Lịch sử trong phiên") {
                                    ForEach(model.history,id:\.self) { value in
                                        Button { text = value } label: { Text(value).lineLimit(2) }
                                    }
                                    Button("Xóa lịch sử",role:.destructive) { model.history.removeAll() }
                                }
                            }
                            TextField("Nhập văn bản",text:$text,axis:.vertical)
                            Button("Gửi tới PC") {
                                Task {
                                    do { let draft = try Draft(Data(text.utf8)); await model.send(draft) }
                                    catch { model.message = error.localizedDescription }
                                }
                            }.disabled(text.isEmpty || model.busy)
                        }
                    }
                    if state.allowFiles == true {
                        Section("Tệp · Tối đa 16 MiB") {
                            Button("Chọn tệp để gửi") { choosing = true }
                            if let selected = model.picked {
                                Button("Gửi " + (selected.name ?? "") + " · \(selected.data.count) byte") {
                                    Task { await model.send(selected) }
                                }
                            }
                            ForEach(state.offers ?? []) { offer in
                                Button("Lưu " + offer.name + " · \(offer.size) byte") {
                                    Task { await model.fetch(offer) }
                                }.disabled(offer.size > Draft.limit)
                            }
                        }.disabled(model.busy)
                    }
                    if let pc = model.pc, state.allowScreen != false { ReplayPanel(replay:model.replay,pc:pc) }
                }
            }
            .navigationTitle("PhoneLink")
            .confirmationDialog("Quên ghép nối trên iPhone?",isPresented:$forgetting) {
                Button("Quên máy tính",role:.destructive) { model.forget(); text = "" }
            }
            .alert("Đổi địa chỉ PC",isPresented:$editingAddress) {
                TextField("192.168.1.2:4020",text:$newAddress)
                    .keyboardType(.numbersAndPunctuation)
                Button("Xác minh") { Task { await model.changeAddress(newAddress) } }
                Button("Hủy",role:.cancel) {}
            } message: {
                Text("Nhập IP:cổng trong WorkSpace. Chỉ lưu sau khi xác minh đúng PC đã ghép.")
            }
            .task(id:qrPhoto) {
                guard let photo = qrPhoto else { return }
                defer { if qrPhoto == photo { qrPhoto = nil } }
                do {
                    guard let data = try await photo.loadTransferable(type:Data.self) else { throw LinkFailure.invalid }
                    let qr = try await PairingImage.read(data)
                    try Task.checkCancellation()
                    await model.join(qr)
                } catch { if !Task.isCancelled { model.message = "Không đọc được QR ghép đôi trong ảnh." } }
            }
            .sheet(isPresented:$scanning) {
                Scanner(found:{ qr in scanning = false; Task { await model.join(qr) } },
                        failed:{ scanning = false; model.message = "Không thể mở camera." })
            }
            .fileImporter(isPresented:$choosing,allowedContentTypes:[.data]) { result in
                do {
                    let url = try result.get()
                    let access = url.startAccessingSecurityScopedResource()
                    defer { if access { url.stopAccessingSecurityScopedResource() } }
                    guard let size = try url.resourceValues(forKeys:[.fileSizeKey]).fileSize, size <= Draft.limit else { throw LinkFailure.size }
                    model.picked = try Draft(Data(contentsOf:url),name:url.lastPathComponent)
                } catch { model.message = error.localizedDescription }
            }
            .fileExporter(isPresented:$model.exporting,document:model.file,contentType:.data,defaultFilename:model.filename) { result in
                if case .failure(let error) = result { model.message = error.localizedDescription }
                model.file = nil
            }
            .task(id:phase) {
                guard phase == .active else {
                    if phase == .background { if model.busy { model.pausing = true }; model.replay.stop(); model.snapshot = nil; model.history.removeAll() }
                    return
                }
                model.restore()
                while !Task.isCancelled {
                    await model.poll()
                    try? await Task.sleep(nanoseconds:model.pollingDelay * 1_000_000_000)
                }
            }
        }
    }
}

struct ReplayPanel: View {
    @ObservedObject var replay: Replay
    let pc: Transport
    var body: some View {
        Section("ReplayKit · Thử nghiệm") {
            Text("Chỉ chia sẻ hình trong PhoneLink, gồm cả nội dung hiển thị. Mở cửa sổ ghim trên PC trước.")
            if replay.active {
                Button("Dừng chia sẻ",role:.destructive) { replay.stop() }
            } else {
                Button("Chia sẻ cửa sổ ứng dụng") { replay.start(pc) }
            }
            if !replay.warning.isEmpty { Text(replay.warning) }
        }
    }
}
