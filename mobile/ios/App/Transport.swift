import Foundation
import Security
import CryptoKit

extension Data {
    var hex: String { map { String(format:"%02x", $0) }.joined() }
    var sha: String { Data(SHA256.hash(data:self)).hex }
}

struct Pair: Codable {
    let address: String
    let fingerprint: String
    let secret: String

    static func parse(_ qr: String) throws -> (Pair, String) {
        let parts = qr.components(separatedBy: "|")
        guard parts.count == 4, parts[0] == "PL1", parts[2].utf8.count == 64, parts[3].utf8.count == 32,
              parts[2].range(of:"^[A-F0-9]{64}$", options:.regularExpression) != nil,
              parts[3].range(of:"^[a-f0-9]{32}$", options:.regularExpression) != nil else { throw LinkFailure.invalid }
        try validate(parts[1])
        var bytes = [UInt8](repeating:0, count:32)
        guard SecRandomCopyBytes(kSecRandomDefault,32,&bytes) == errSecSuccess else { throw LinkFailure.store }
        return (Pair(address:parts[1],fingerprint:parts[2].lowercased(),secret:Data(bytes).hex),parts[3])
    }

    static func validate(_ address:String) throws {
        let host = address.components(separatedBy:":")
        guard host.count == 2, let port = UInt16(host[1]), port > 0, String(port) == host[1] else { throw LinkFailure.invalid }
        let ip = host[0].components(separatedBy:".").compactMap { UInt8($0) }
        guard ip.count == 4, ip.map({ String($0) }).joined(separator:".") == host[0],
              ip[0] == 10 || (ip[0] == 192 && ip[1] == 168) || (ip[0] == 172 && (16...31).contains(ip[1])) else { throw LinkFailure.invalid }
    }
    func moving(to address:String) throws -> Pair {
        try Self.validate(address)
        return Pair(address:address, fingerprint:fingerprint, secret:secret)
    }
    private static var query: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword, kSecAttrService as String:"PhoneLink", kSecAttrAccount as String:"paired-pc"]
    }
    static func load() throws -> Pair? {
        var q = query
        q[kSecReturnData as String] = true
        var value: CFTypeRef?
        let result = SecItemCopyMatching(q as CFDictionary, &value)
        if result == errSecItemNotFound { return nil }
        guard result == errSecSuccess, let data = value as? Data else { throw LinkFailure.store }
        let pair = try JSONDecoder().decode(Pair.self, from:data)
        try validate(pair.address)
        return pair
    }
    static func remove() throws {
        let result = SecItemDelete(query as CFDictionary)
        if result != errSecSuccess && result != errSecItemNotFound { throw LinkFailure.store }
    }
    func updateAddress() throws {
        guard let existing = try Self.load(), existing.secret == secret,
              existing.fingerprint == fingerprint else { throw LinkFailure.store }
        try Self.validate(address)
        let data = try JSONEncoder().encode(self)
        let attrs = [kSecValueData as String:data]
        guard SecItemUpdate(Self.query as CFDictionary,attrs as CFDictionary) == errSecSuccess else { throw LinkFailure.store }
    }
    func save() throws {
        var q = Self.query
        q[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        q[kSecValueData as String] = try JSONEncoder().encode(self)
        if SecItemAdd(q as CFDictionary,nil) != errSecSuccess { throw LinkFailure.store }
    }
}

private final class Pin: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    let fingerprint: String
    init(_ pin: String) { fingerprint = pin }
    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        let space = challenge.protectionSpace
        guard space.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = space.serverTrust, let chain = SecTrustCopyCertificateChain(trust) as? [SecCertificate],
              let leaf = chain.first, (SecCertificateCopyData(leaf) as Data).sha == fingerprint else {
            completionHandler(.cancelAuthenticationChallenge,nil); return
        }
        completionHandler(.useCredential,URLCredential(trust:trust))
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

struct Offer: Decodable, Identifiable {
    let id, name, sha: String
    let size: Int
}
struct Response: Decodable {
    let code, key, text, ticket: String?
    let approved, allowText, allowFiles, allowScreen: Bool?
    let offset: Int?
    let done: Bool?
    let offers: [Offer]?
    struct Event: Decodable { let text: String }
    let event: Event?
}

final class Transport: @unchecked Sendable {
    let pair: Pair
    private let session: URLSession
    init(_ pair: Pair) {
        self.pair = pair
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.httpShouldSetCookies = false
        config.timeoutIntervalForRequest = 8
        config.timeoutIntervalForResource = 45
        session = URLSession(configuration:config,delegate:Pin(pair.fingerprint),delegateQueue:nil)
    }
    func close() { session.invalidateAndCancel() }

    func post(_ path:String, _ auth:String, _ data:Data = Data(), _ headers:[String:String] = [:]) async throws -> Data {
        try Task.checkCancellation()
        guard let url = URL(string:"https://\(pair.address)/\(path)") else { throw LinkFailure.invalid }
        var req = URLRequest(url:url)
        req.httpMethod = "POST"
        req.httpBody = data
        req.setValue(auth,forHTTPHeaderField:"X-Phone")
        req.setValue(String(data.count),forHTTPHeaderField:"Content-Length")
        req.setValue("identity",forHTTPHeaderField:"Accept-Encoding")
        for (name,value) in headers { req.setValue(value,forHTTPHeaderField:name) }
        let (bytes, raw) = try await session.data(for:req)
        guard let response = raw as? HTTPURLResponse, response.statusCode == 200 else { throw LinkFailure.denied }
        return bytes
    }
    func call(_ path:String,_ auth:String) async throws -> Response {
        let headers = path == "join" ? ["X-Device":pair.secret,"X-Model":"iPhone","X-Platform":"ios"] : [:]
        let bytes = try await post(path,auth,Data(),headers)
        return try JSONDecoder().decode(Response.self,from:bytes)
    }
    func send(_ draft:Draft,_ key:String, progress: @MainActor @Sendable (Int) -> Bool) async throws {
        if let name = draft.name {
            let encoded = name.addingPercentEncoding(withAllowedCharacters:.alphanumerics) ?? "file"
            let sha = draft.data.sha
            let total = draft.data.count
            let headers = ["X-Id":draft.transferID,"X-Name":encoded,"X-Total":String(total),"X-Sha":sha,"X-Offset":"0"]
            let receipt = try await post("check",key,Data(),headers)
            var offset = try Self.checkedOffset(receipt,total:total)
            guard await progress(offset) || offset == total else { throw LinkFailure.paused }
            while offset < total {
                try Task.checkCancellation()
                let end = min(offset+2*1024*1024,total)
                var part = headers
                part["X-Offset"] = String(offset)
                let result = try await post("push",key,draft.data.subdata(in:offset..<end),part)
                offset = try Self.checkedOffset(result,total:total)
                guard offset == end else { throw LinkFailure.integrity }
                guard await progress(offset) || offset == total else { throw LinkFailure.paused }
            }
        } else { _ = try await post("text",key,draft.data) }
    }
    static func checkedOffset(_ receipt:Data,total:Int) throws -> Int {
        let response = try JSONDecoder().decode(Response.self,from:receipt)
        guard let offset = response.offset, offset >= 0, offset <= total,
              response.done == (offset == total) else { throw LinkFailure.integrity }
        return offset
    }
    func fetch(_ file:Offer,_ key:String, partial:Data, progress: @MainActor @Sendable (Data) -> Bool) async throws -> Data {
        guard file.size >= 0, file.size <= Draft.limit else { throw LinkFailure.size }
        guard partial.count <= file.size else { throw LinkFailure.integrity }
        var bytes = partial
        while bytes.count < file.size {
            let chunk = try await post("pull",key,Data(),["X-Id":file.id,"X-Offset":String(bytes.count)])
            guard chunk.count == min(2*1024*1024,file.size-bytes.count) else { throw LinkFailure.integrity }
            bytes.append(chunk)
            guard await progress(bytes) || bytes.count == file.size else { throw LinkFailure.paused }
        }
        guard bytes.sha == file.sha else { throw LinkFailure.integrity }
        return bytes
    }
}
