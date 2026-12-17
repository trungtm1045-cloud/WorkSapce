import Foundation
import CryptoKit

enum LinkFailure: String, LocalizedError {
    case paused = "Đã tạm dừng. Chọn lại mục đang chuyển để tiếp tục."
    case invalid = "Mã ghép không hợp lệ. Dùng QR ghép ứng dụng trên máy tính."
    case network = "Không kết nối được PC. Kiểm tra mạng và phiên ghép."
    case denied = "PC đã từ chối thao tác. Kiểm tra quyền hoặc ghép lại."
    case size = "Giới hạn 64 KiB văn bản hoặc 16 MiB mỗi tệp."
    case integrity = "Dữ liệu không khớp. Hãy thử lại."
    case store = "Không thể truy cập vùng lưu bảo mật."
    var errorDescription: String? { rawValue }
}

struct Draft: Codable {
    static let limit = 16 * 1024 * 1024
    let name: String?
    let data: Data
    let created: Date
    private let jobID: UUID?

    init(_ bytes: Data, name: String? = nil) throws {
        guard !bytes.isEmpty, bytes.count <= (name == nil ? 65536 : Self.limit) else { throw LinkFailure.size }
        self.name = name
        data = bytes
        created = Date()
        jobID = UUID()
    }

    var transferID: String {
        if let id = jobID { return id.uuidString.replacingOccurrences(of:"-",with:"").lowercased() }
        // An older handoff has no UUID. Derive a stable job id for retries of that draft.
        let identity = String(created.timeIntervalSinceReferenceDate.bitPattern) + "|" + (name ?? "")
        return SHA256.hash(data:Data(identity.utf8)).prefix(16).map { String(format:"%02x",$0) }.joined()
    }

    static func location() throws -> URL {
        guard let key = Bundle.main.object(forInfoDictionaryKey: "PhoneLinkGroup") as? String,
              let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: key)
        else { throw LinkFailure.store }
        return folder.appendingPathComponent("handoff.bin")
    }

    func save() throws {
        let encoder = PropertyListEncoder()
        encoder.outputFormat = .binary
        var url = try Self.location()
        try encoder.encode(self).write(to: url, options: [.atomic, .completeFileProtection])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
    }

    static func load() throws -> Draft? {
        let url = try location()
        guard FileManager.default.fileExists(atPath: url.path) else { return nil }
        let draft = try PropertyListDecoder().decode(Self.self, from: Data(contentsOf: url))
        guard Date().timeIntervalSince(draft.created) < 900 else {
            try FileManager.default.removeItem(at: url)
            return nil
        }
        return draft
    }

    func discard() throws {
        if try Self.load()?.created == created { try FileManager.default.removeItem(at: Self.location()) }
    }
}
