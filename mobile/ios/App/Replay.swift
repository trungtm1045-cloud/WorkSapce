import ReplayKit
import Combine
import CoreImage
import UIKit

// The app window only. Do not start the PC ticket until ReplayKit delivers a frame.
@MainActor
final class Replay: ObservableObject {
    @Published private(set) var active = false
    @Published var warning = ""
    private var transport: Transport?
    private var ticket: String?
    private var generation = UUID()
    private let recorder = RPScreenRecorder.shared()

    func start(_ pc: Transport) {
        guard !active, recorder.isAvailable else { warning = "ReplayKit chưa sẵn sàng."; return }
        let id = UUID()
        generation = id
        transport = pc
        warning = ""
        active = true
        recorder.isMicrophoneEnabled = false
        recorder.isCameraEnabled = false
        let encoder = Encoder()
        recorder.startCapture(handler: { [weak self] buffer, kind, error in
            if error != nil {
                Task { @MainActor in self?.fail(id) }
                return
            }
            guard kind == .video, let packet = encoder.make(buffer) else { return }
            Task { @MainActor in
                defer { encoder.finish() }
                await self?.push(packet, id)
            }
        }, completionHandler: { [weak self] error in
            Task { @MainActor in
                guard let self else { return }
                if error != nil { self.fail(id) }
                else if !self.active { self.recorder.stopCapture(handler:nil) }
            }
        })
    }

    private func push(_ frame: Data, _ id: UUID) async {
        guard generation == id, active, let pc = transport else { return }
        do {
            if ticket == nil {
                guard let value = try await pc.call("screen/start",pc.pair.secret).ticket else { throw LinkFailure.denied }
                guard generation == id && active else {
                    _ = try? await pc.call("screen/end",value)
                    return
                }
                ticket = value
            }
            guard let ticket else { return }
            _ = try await pc.post("screen/frame",ticket,frame)
        } catch { fail(id) }
    }

    private func fail(_ id: UUID) {
        if generation == id {
            warning = "Đã ngắt. Kiểm tra quyền ReplayKit và mở cửa sổ ghim trên PC."
            stop()
        }
    }
    func stop() {
        guard active else { return }
        active = false
        generation = UUID()
        if recorder.isRecording { recorder.stopCapture(handler:nil) }
        if let pc = transport, let ticket {
            Task { _ = try? await pc.call("screen/end",ticket) }
        }
        ticket = nil
        transport = nil
    }
}

private final class Encoder: @unchecked Sendable {
    private let context = CIContext()
    private let lock = NSLock()
    private var busy = false
    private var last = -1.0

    func finish() {
        lock.lock()
        busy = false
        lock.unlock()
    }
    func make(_ sample: CMSampleBuffer) -> Data? {
        guard let pixel = CMSampleBufferGetImageBuffer(sample) else { return nil }
        let time = ProcessInfo.processInfo.systemUptime
        lock.lock()
        if busy || time - last < 0.2 { lock.unlock(); return nil }
        busy = true
        last = time
        lock.unlock()
        let image = CIImage(cvPixelBuffer:pixel)
        let scale = min(1,960/max(image.extent.width,image.extent.height))
        let small = image.transformed(by:CGAffineTransform(scaleX:scale,y:scale))
        guard let bitmap = context.createCGImage(small,from:small.extent),
              let jpeg = UIImage(cgImage:bitmap).jpegData(compressionQuality:0.6),
              jpeg.count <= 524280 else { finish(); return nil }
        return Data(repeating:0,count:8) + jpeg
    }
}
