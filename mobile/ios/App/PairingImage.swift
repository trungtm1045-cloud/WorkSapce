import Foundation
import ImageIO
import Vision

enum PairingImage {
    // PhotosPicker hands over only the selected image. Never save or upload it.
    static func read(_ data: Data) async throws -> String {
        guard data.count <= 24 * 1024 * 1024,
              let input = CGImageSourceCreateWithData(data as CFData,nil) else { throw LinkFailure.invalid }
        let options: [CFString:Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways:true,
            kCGImageSourceCreateThumbnailWithTransform:true,
            kCGImageSourceThumbnailMaxPixelSize:2048
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(input,0,options as CFDictionary) else {
            throw LinkFailure.invalid
        }
        let request = VNDetectBarcodesRequest()
        request.symbologies = [.qr]
        try VNImageRequestHandler(cgImage:image,options:[:]).perform([request])
        let codes = (request.results ?? []).compactMap { $0.payloadStringValue }.filter { $0.hasPrefix("PL1|") }
        guard codes.count == 1 else { throw LinkFailure.invalid }
        return codes[0]
    }
}
