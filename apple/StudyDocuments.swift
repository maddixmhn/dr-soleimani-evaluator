
// Added to the app by apple/build.sh. The same two functions as StudyDocuments.java on Android.
class StudyController: CAPBridgeViewController {
    override open func capacitorDidLoad() { bridge?.registerPluginInstance(StudyDocuments()) }
}

@objc(StudyDocuments)
class StudyDocuments: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "StudyDocuments"
    let jsName = "StudyDocuments"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "printPage", returnType: CAPPluginReturnPromise)
    ]
    private var waiting: CAPPluginCall?

    @objc func save(_ call: CAPPluginCall) {
        let name = URL(fileURLWithPath: call.getString("name") ?? "").lastPathComponent
        guard ["pdf", "json", "csv"].contains((name as NSString).pathExtension.lowercased()),
              let data = Data(base64Encoded: call.getString("data") ?? "") else { call.reject("Unsupported document"); return }
        DispatchQueue.main.async {
            guard self.waiting == nil else { call.reject("Another document is open"); return }
            do {
                let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try data.write(to: file, options: .atomic)
                let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
                picker.delegate = self
                self.waiting = call
                self.bridge?.viewController?.present(picker, animated: true)
            } catch { call.reject("Could not save the document") }
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { finish(true) }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(false) }
    private func finish(_ saved: Bool) { waiting?.resolve(["saved": saved]); waiting = nil }

    @objc func printPage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard UIPrintInteractionController.isPrintingAvailable, let page = self.bridge?.webView else { call.reject("Printing unavailable"); return }
            let printer = UIPrintInteractionController.shared
            printer.printFormatter = page.viewPrintFormatter()
            if UIDevice.current.userInterfaceIdiom == .pad {
                printer.present(from: CGRect(x: page.bounds.midX, y: page.bounds.midY, width: 1, height: 1), in: page, animated: true)
            } else { printer.present(animated: true) }
            call.resolve()
        }
    }
}
