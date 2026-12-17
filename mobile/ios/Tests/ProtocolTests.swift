import XCTest
import CoreImage
import UIKit
@testable import PhoneLink

final class ProtocolTests: XCTestCase {
    private let pin = String(repeating:"A",count:64)
    private let token = String(repeating:"a", count:32)

    func testPair() throws {
        let input = "PL1|192.168.1.10:4040|" + pin + "|" + token
        let (first,join) = try Pair.parse(input)
        let (second,_) = try Pair.parse(input)
        XCTAssertEqual(first.address,"192.168.1.10:4040")
        XCTAssertEqual(first.fingerprint,pin.lowercased())
        XCTAssertEqual(first.secret.count,64)
        XCTAssertNotEqual(first.secret,second.secret)
        XCTAssertEqual(token,join)
    }
    func testRejectAddresses() {
        for address in ["127.0.0.1:80","172.32.1.1:443","10.1.1.1:0","10.0.0.1:65536","192.168.1.1@192.168.1.2:443","8.8.8.8:443"] {
            XCTAssertThrowsError(try Pair.parse("PL1|" + address + "|" + pin + "|" + token))
        }
        XCTAssertThrowsError(try Pair.parse("https://192.168.1.2:443/#" + token))
        XCTAssertThrowsError(try Pair.parse("PL1|10.0.0.1:80|BAD|" + token))
    }
    @MainActor
    func testHistoryBoundedAndDeduplicated() {
        let model = PhoneModel()
        for n in 0..<20 { model.remember(String(n)) }
        model.remember("13")
        XCTAssertEqual(model.history.count,12)
        XCTAssertEqual(model.history.first,"13")
        XCTAssertEqual(model.history.filter { $0 == "13" }.count,1)
    }

    func testPhotoQR() async throws {
        let code = "PL1|192.168.1.20:4000|" + pin + "|" + token
        let filter = try XCTUnwrap(CIFilter(name:"CIQRCodeGenerator"))
        filter.setValue(Data(code.utf8),forKey:"inputMessage")
        let qr = try XCTUnwrap(filter.outputImage)
        let backdrop = CIImage(color:CIColor(red:1,green:1,blue:1)).cropped(to:qr.extent.insetBy(dx:-6,dy:-6))
        let image = qr.composited(over:backdrop).transformed(by:CGAffineTransform(scaleX:8,y:8))
        let bitmap = try XCTUnwrap(CIContext().createCGImage(image,from:image.extent))
        let bytes = try XCTUnwrap(UIImage(cgImage:bitmap).pngData())
        let result = try await PairingImage.read(bytes)
        XCTAssertEqual(result,code)
    }
    func testMovingPreservesIdentity() throws {
        let pair = try Pair.parse("PL1|10.0.0.1:5000|" + pin + "|" + token).0
        let new = try pair.moving(to:"172.16.0.2:53000")
        XCTAssertEqual(new.fingerprint,pair.fingerprint)
        XCTAssertEqual(new.secret,pair.secret)
        XCTAssertEqual(new.address,"172.16.0.2:53000")
        for bad in ["10.0.0.1:080","172.32.0.1:443","example.com:443","10.0.0.1:0","10.0.0.1:443/path"] {
            XCTAssertThrowsError(try pair.moving(to:bad))
        }
    }
    func testReceiptBounds() throws {
        let receipt = Data(#"{"offset":3,"done":true}"#.utf8)
        XCTAssertEqual(try Transport.checkedOffset(receipt,total:3),3)
        for invalid in [#"{"offset":4,"done":true}"#,#"{"offset":-1,"done":false}"#,
                        #"{"offset":3,"done":false}"#,#"{"offset":1,"done":true}"#,"{}"] {
            XCTAssertThrowsError(try Transport.checkedOffset(Data(invalid.utf8),total:3))
        }
    }
    func testStableIdentity() throws {
        let item = try Draft(Data("file".utf8),name:"résumé.txt")
        let saved = try PropertyListEncoder().encode(item)
        let restored = try PropertyListDecoder().decode(Draft.self,from:saved)
        XCTAssertEqual(item.transferID.count,32)
        XCTAssertEqual(item.transferID,restored.transferID)
        XCTAssertNotEqual(item.transferID,try Draft(item.data,name:item.name).transferID)
    }
    func testLimitsAndHash() throws {
        XCTAssertThrowsError(try Draft(Data()))
        XCTAssertThrowsError(try Draft(Data(count:65537)))
        XCTAssertThrowsError(try Draft(Data(count:Draft.limit+1),name:"large"))
        XCTAssertEqual(try Draft(Data(count:65536)).data.count,65536)
        XCTAssertEqual(Data("abc".utf8).sha,"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    }
}
