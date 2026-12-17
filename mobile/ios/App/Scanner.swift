import SwiftUI
import VisionKit
import Vision
import AVFoundation

struct Scanner: UIViewControllerRepresentable {
    var found: (String) -> Void
    var failed: () -> Void

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let callback: (String) -> Void
        var finished = false
        init(_ callback: @escaping (String)->Void) { self.callback = callback }
        func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
            for item in addedItems {
                if case .barcode(let code) = item, let value = code.payloadStringValue, !finished {
                    finished = true
                    dataScanner.stopScanning()
                    callback(value)
                    return
                }
            }
        }
    }
    func makeCoordinator() -> Coordinator { Coordinator(found) }
    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scan = DataScannerViewController(recognizedDataTypes:[.barcode(symbologies:[.qr])],recognizesMultipleItems:false)
        scan.delegate = context.coordinator
        DispatchQueue.main.async {
            do { try scan.startScanning() } catch { failed() }
        }
        return scan
    }
    func updateUIViewController(_ view:DataScannerViewController,context:Context) {}
    static func dismantleUIViewController(_ view:DataScannerViewController,coordinator:Coordinator) { view.stopScanning() }
}
