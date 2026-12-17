import UIKit
import UniformTypeIdentifiers

final class ShareViewController: UIViewController {
    private let info = UILabel()
    private var draft: Draft?
    private let save = UIButton(type: .system)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        info.numberOfLines = 5
        info.text = "Đang chuẩn bị…"
        save.setTitle("Lưu thay bản nháp cũ", for: .normal)
        save.isEnabled = false
        save.addTarget(self, action: #selector(commit), for: .touchUpInside)
        let cancel = UIButton(type: .system)
        cancel.setTitle("Hủy", for: .normal)
        cancel.addTarget(self, action: #selector(close), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [info,save,cancel])
        stack.axis = .vertical
        stack.spacing = 14
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
            stack.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])
        let providers = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
        guard providers.count == 1, let provider = providers.first else { info.text = "Chỉ chọn một mục."; return }
        if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) &&
            !provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { item, _ in
                let text = (item as? URL).flatMap { $0.isFileURL ? nil : $0.absoluteString }
                self.presentDraft(text.flatMap { try? Draft(Data($0.utf8)) })
            }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { item, _ in
                let bytes = (item as? String).map { Data($0.utf8) } ?? (item as? Data)
                self.presentDraft(bytes.flatMap { try? Draft($0) })
            }
        } else if let type = provider.registeredTypeIdentifiers.first(where: { $0 != UTType.fileURL.identifier }) {
            provider.loadFileRepresentation(forTypeIdentifier: type) { url, _ in
                guard let url, let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
                      size <= Draft.limit else { self.presentDraft(nil); return }
                self.presentDraft(try? Draft(Data(contentsOf: url), name: url.lastPathComponent))
            }
        } else { presentDraft(nil) }
    }

    private func presentDraft(_ item: Draft?) {
        DispatchQueue.main.async {
            self.draft = item
            self.save.isEnabled = item != nil
            if let item {
                self.info.text = (item.name ?? "Văn bản") + " · " + String(item.data.count) + " byte\nMở PhoneLink trong 15 phút để xem lại và gửi."
            } else { self.info.text = "Không đọc được mục hoặc vượt giới hạn 64 KiB văn bản / 16 MiB tệp." }
        }
    }
    @objc private func close() { extensionContext?.cancelRequest(withError: CocoaError(.userCancelled)) }
    @objc private func commit() {
        do {
            guard let draft else { return }
            try draft.save()
            extensionContext?.completeRequest(returningItems:nil, completionHandler:nil)
        } catch { info.text = error.localizedDescription }
    }
}
