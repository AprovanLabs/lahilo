import AVFoundation
import Capacitor
import SwiftUI
import UIKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        LahiloViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

class LahiloViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LahiloPlugin())
        webView?.allowsLinkPreview = false
        webView?.scrollView.bounces = false
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.environment["LAHILO_AUTOMATION"] == "1", let webView {
            AutomationHook.start(webView)
        }
        #endif
    }
}

/// Native speech, file export, durable storage, and system bar styling.
@objc(LahiloPlugin)
public class LahiloPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "LahiloPlugin"
    public let jsName = "Lahilo"
    public let pluginMethods: [CAPPluginMethod] = [
        "voices", "speak", "stopSpeaking", "exportFile", "loadState", "saveState", "setTheme",
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private let synth = AVSpeechSynthesizer()
    private var pending: [ObjectIdentifier: CAPPluginCall] = [:]
    private let io = DispatchQueue(label: "app.aprovan.lahilo.state")

    private var stateURL: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("lahilo-state.json")
    }

    override public func load() {
        synth.delegate = self
    }

    // MARK: Speech

    private func voice(for locale: String) -> AVSpeechSynthesisVoice? {
        let prefix = String(locale.prefix(2))
        let candidates = AVSpeechSynthesisVoice.speechVoices().filter { v in
            guard v.language.hasPrefix(prefix) else { return false }
            if #available(iOS 17.0, *) {
                return !v.voiceTraits.contains(.isNoveltyVoice) && !v.voiceTraits.contains(.isPersonalVoice)
            }
            return !v.identifier.contains("speech.synthesis.voice")
        }
        let score = { (v: AVSpeechSynthesisVoice) -> Int in
            (v.language == locale ? 10 : 0) + v.quality.rawValue
                + (v.identifier.contains("eloquence") ? -20 : 0)
        }
        return candidates.max { score($0) < score($1) } ?? AVSpeechSynthesisVoice(language: locale)
    }

    @objc func voices(_ call: CAPPluginCall) {
        let langs = ["es-ES", "en-US", "fr-FR"].filter { voice(for: $0) != nil }.map { String($0.prefix(2)) }
        call.resolve(["languages": langs])
    }

    @objc func speak(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let locale = call.getString("locale") ?? "en-US"
        let rate = call.getFloat("rate") ?? 1
        DispatchQueue.main.async {
            self.cancelSpeech()
            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
            try? session.setActive(true)
            let utterance = AVSpeechUtterance(string: text)
            utterance.voice = self.voice(for: locale)
            // AVSpeech's scale is not linear; scale gently around the default.
            let scaled = AVSpeechUtteranceDefaultSpeechRate * (1 + (rate - 1) * 0.6)
            utterance.rate = min(max(scaled, AVSpeechUtteranceMinimumSpeechRate), AVSpeechUtteranceMaximumSpeechRate)
            self.pending[ObjectIdentifier(utterance)] = call
            self.synth.speak(utterance)
        }
    }

    @objc func stopSpeaking(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.cancelSpeech()
            self.releaseAudioSoon()
            call.resolve()
        }
    }

    private func cancelSpeech() {
        let calls = pending.values
        pending.removeAll()
        synth.stopSpeaking(at: .immediate)
        calls.forEach { $0.resolve(["done": false]) }
    }

    private func finish(_ utterance: AVSpeechUtterance, done: Bool) {
        DispatchQueue.main.async {
            guard let call = self.pending.removeValue(forKey: ObjectIdentifier(utterance)) else { return }
            call.resolve(["done": done])
            self.releaseAudioSoon()
        }
    }

    /// Keep the session between consecutive passages, then let other audio resume.
    private func releaseAudioSoon() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
            guard self.pending.isEmpty else { return }
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        finish(utterance, done: true)
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        finish(utterance, done: false)
    }

    // MARK: Export

    @objc func exportFile(_ call: CAPPluginCall) {
        let name = (call.getString("name") ?? "lahilo.json").replacingOccurrences(of: "/", with: "-")
        let data = Data((call.getString("data") ?? "").utf8)
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("exports", isDirectory: true)
        let url = dir.appendingPathComponent(name)
        do {
            try? FileManager.default.removeItem(at: dir)
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try data.write(to: url, options: .atomic)
        } catch {
            call.reject("Could not write the file", nil, error)
            return
        }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else {
                call.reject("No window to present from")
                return
            }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let pop = sheet.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.midY, width: 1, height: 1)
                pop.permittedArrowDirections = []
            }
            sheet.completionWithItemsHandler = { _, completed, _, _ in
                call.resolve(["saved": completed])
            }
            vc.present(sheet, animated: true)
        }
    }

    // MARK: Storage

    @objc func loadState(_ call: CAPPluginCall) {
        io.async {
            if let value = try? String(contentsOf: self.stateURL, encoding: .utf8) {
                call.resolve(["value": value])
            } else {
                call.resolve([:])
            }
        }
    }

    @objc func saveState(_ call: CAPPluginCall) {
        let value = call.getString("value")
        io.async {
            do {
                if let value {
                    try Data(value.utf8).write(to: self.stateURL, options: .atomic)
                } else if FileManager.default.fileExists(atPath: self.stateURL.path) {
                    try FileManager.default.removeItem(at: self.stateURL)
                }
                call.resolve()
            } catch {
                call.reject("Could not save", nil, error)
            }
        }
    }

    // MARK: Theme

    @objc func setTheme(_ call: CAPPluginCall) {
        let dark = call.getBool("dark") ?? false
        DispatchQueue.main.async {
            let bg = dark
                ? UIColor(red: 0x16 / 255, green: 0x15 / 255, blue: 0x1b / 255, alpha: 1)
                : UIColor(red: 0xfb / 255, green: 0xfa / 255, blue: 0xf6 / 255, alpha: 1)
            self.bridge?.statusBarStyle = dark ? .lightContent : .darkContent
            self.bridge?.viewController?.view.window?.overrideUserInterfaceStyle = dark ? .dark : .light
            self.bridge?.webView?.backgroundColor = bg
            self.bridge?.webView?.scrollView.backgroundColor = bg
            call.resolve()
        }
    }
}

#if DEBUG && targetEnvironment(simulator)
import WebKit

/// Lets mobile/scripts/device.mjs drive the web view in debug simulator builds only.
enum AutomationHook {
    static var timer: Timer?

    static func start(_ webView: WKWebView) {
        let dir = FileManager.default.temporaryDirectory
        let input = dir.appendingPathComponent("automation-in.js")
        let output = dir.appendingPathComponent("automation-out.json")
        timer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
            guard let js = try? String(contentsOf: input, encoding: .utf8) else { return }
            try? FileManager.default.removeItem(at: input)
            webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
                let body: [String: Any]
                switch result {
                case .success(let value): body = ["value": value]
                case .failure(let error): body = ["error": String(describing: error)]
                }
                let data = (try? JSONSerialization.data(withJSONObject: body)) ?? Data("{\"error\":\"unserializable\"}".utf8)
                try? data.write(to: output, options: .atomic)
            }
        }
    }
}
#endif
