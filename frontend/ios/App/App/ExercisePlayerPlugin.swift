import Capacitor
import UIKit
import WebKit

// A separate player has no access to the Capacitor bridge, account or workout.
@objc(ExercisePlayerPlugin)
public final class ExercisePlayerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ExercisePlayerPlugin"
    public let jsName = "ExercisePlayer"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)]

    @objc func play(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController, presenter.presentedViewController == nil,
                  let ids = call.getArray("ids") as? [String], let index = call.getInt("index"),
                  ids.indices.contains(index), ids.allSatisfy({ $0.count == 11 && $0.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil })
            else { call.reject("Could not open the video."); return }
            let player = ExercisePlayer()
            player.ids = ids
            player.index = index
            player.finished = { call.resolve(["id": $0]) }
            let navigation = UINavigationController(rootViewController: player)
            navigation.modalPresentationStyle = .fullScreen
            navigation.isToolbarHidden = false
            navigation.overrideUserInterfaceStyle = .dark
            presenter.present(navigation, animated: true)
        }
    }
}

private final class ExercisePlayer: UIViewController {
    var ids: [String] = []
    var index = 0
    var finished: ((String) -> Void)?
    private var player: WKWebView!
    private lazy var back = UIBarButtonItem(title: "Back", style: .plain, target: self, action: #selector(previous))
    private lazy var next = UIBarButtonItem(title: "Next", style: .plain, target: self, action: #selector(advance))

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        player = WKWebView(frame: .zero, configuration: config)
        player.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(player)
        let guide = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            player.topAnchor.constraint(equalTo: guide.topAnchor), player.bottomAnchor.constraint(equalTo: guide.bottomAnchor),
            player.leadingAnchor.constraint(equalTo: guide.leadingAnchor), player.trailingAnchor.constraint(equalTo: guide.trailingAnchor)
        ])
        navigationItem.leftBarButtonItem = UIBarButtonItem(barButtonSystemItem: .close, target: self, action: #selector(close))
        navigationItem.rightBarButtonItem = UIBarButtonItem(title: "YouTube ↗", style: .plain, target: self, action: #selector(external))
        toolbarItems = [back, UIBarButtonItem(barButtonSystemItem: .flexibleSpace, target: nil, action: nil), next]
        play()
    }

    private func play() {
        title = "\(index + 1) / \(ids.count)"
        back.isEnabled = index > 0
        next.isEnabled = index + 1 < ids.count
        var request = URLRequest(url: URL(string: "https://www.youtube-nocookie.com/embed/\(ids[index])?playsinline=1&autoplay=1")!)
        // YouTube requires the iOS app identifier as the player request's HTTPS referrer.
        if let bundle = Bundle.main.bundleIdentifier { request.setValue("https://\(bundle)/", forHTTPHeaderField: "Referer") }
        player.load(request)
    }

    @objc private func previous() { if index > 0 { index -= 1; play() } }
    @objc private func advance() { if index + 1 < ids.count { index += 1; play() } }
    @objc private func close() {
        player.stopLoading()
        player.loadHTMLString("", baseURL: nil)
        finished?(ids[index])
        finished = nil
        dismiss(animated: true)
    }
    @objc private func external() {
        let link = URL(string: "https://www.youtube.com/watch?v=" + ids[index])!
        close()
        UIApplication.shared.open(link)
    }
}
