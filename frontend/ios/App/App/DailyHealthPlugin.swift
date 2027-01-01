import BackgroundTasks
import Capacitor
import UIKit
import UserNotifications

@objc(DailyHealthPlugin)
public final class DailyHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DailyHealthPlugin"
    public let jsName = "DailyHealth"
    public let pluginMethods: [CAPPluginMethod] = ["sync", "configure", "taken", "settings", "testIntake"]
        .map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private let service = PhoneAlerts.shared

    public override func load() {
        super.load()
        service.bridge = self
        service.install()
    }

    @objc func sync(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let owner = call.getString("owner") ?? ""
            self.service.owner = owner
            if !owner.isEmpty {
                var diary = self.service.profile
                diary.date = call.getString("date") ?? ""
                diary.water = call.getInt("water") ?? 0
                diary.waterGoal = call.getInt("waterGoal") ?? 0
                diary.protein = call.getInt("protein") ?? 0
                diary.goal = call.getInt("goal") ?? 0
                diary.imported = call.getInt("imported") ?? 0
                diary.rda = call.getString("rda") ?? ""
                self.service.profile = diary
            }
            self.service.save(call)
        }
    }

    @objc func configure(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.service.matches(call) else { return }
            var diary = self.service.profile
            let extras = call.getArray("extras") as? [String] ?? diary.reminders.dropFirst().map(\.name)
            diary.configure(names: [call.getString("name") ?? ""] + extras)
            diary.waterAlerts = call.getBool("waterAlerts") ?? false
            diary.proteinAlerts = call.getBool("proteinAlerts") ?? false
            self.service.profile = diary
            if diary.waterAlerts || diary.proteinAlerts || diary.reminders.contains(where: { !$0.name.isEmpty }) {
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in
                    DispatchQueue.main.async {
                        if self.service.matches(call) { self.service.save(call) }
                    }
                }
            } else { self.service.save(call) }
        }
    }

    @objc func taken(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let today = PhoneDay.key(Date())
            guard call.getString("date") == today, !self.service.owner.isEmpty,
                  self.service.profile.mark(call.getString("revision") ?? "", day: today, taken: call.getBool("taken") == true)
            else { call.reject("This reminder changed. Check today’s reminder again."); return }
            self.service.save(call)
        }
    }

    @objc func settings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let url = URL(string: UIApplication.openNotificationSettingsURLString)!
            UIApplication.shared.open(url, options: [:]) { success in
                if success { call.resolve() } else { call.reject("Open Settings → Notifications → Gym PPL.") }
            }
        }
    }

    @objc func testIntake(_ call: CAPPluginCall) {
        DispatchQueue.main.async { if self.service.matches(call) { self.service.test(call) } }
    }
}

// The system can deliver an action before the Capacitor page exists. Keep its receipt
// and the corresponding increment in one durable snapshot, independent of the bridge.
final class PhoneAlerts: NSObject, UNUserNotificationCenterDelegate {
    static let shared = PhoneAlerts()
    private let center = UNUserNotificationCenter.current()
    private let prefix = "ppl.daily."
    private let taskID = "com.imvikram99.gym.diary"
    private weak var previous: UNUserNotificationCenterDelegate?
    private var pendingOpen = false
    weak var bridge: DailyHealthPlugin? {
        didSet { if pendingOpen { openDiary() } }
    }
    private func openDiary() {
        guard let bridge = bridge else { pendingOpen = true; return }
        pendingOpen = false
        bridge.notifyListeners("openNutrition", data: [:], retainUntilConsumed: true)
    }
    private struct Store: Codable {
        var owner = ""
        var profiles: [String: PhoneDiary] = [:]
    }
    private let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("daily-health.json")
    private lazy var store: Store = {
        guard let data = try? Data(contentsOf: file), let value = try? JSONDecoder().decode(Store.self, from: data)
        else { return Store() }
        return value
    }()
    var owner: String {
        get { store.owner }
        set { store.owner = newValue }
    }
    var profile: PhoneDiary {
        get { store.profiles[owner] ?? PhoneDiary() }
        set { store.profiles[owner] = newValue }
    }

    func matches(_ call: CAPPluginCall) -> Bool {
        guard !owner.isEmpty, call.getString("owner") == owner else { call.reject("Refresh your profile."); return false }
        return true
    }

    func start() {
        install()
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskID, using: .main) { [weak self] task in
            guard let self = self else { task.setTaskCompleted(success: false); return }
            self.refresh { task.setTaskCompleted(success: true) }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(timeChanged),
            name: UIApplication.significantTimeChangeNotification, object: nil)
    }

    @objc private func timeChanged() { refresh() }

    func install() {
        if center.delegate !== self { previous = center.delegate; center.delegate = self }
        center.getNotificationCategories { categories in
            var result = categories
            for (kind, label) in [("water", "+250 ml"), ("taken", "Mark taken")] {
                let id = "ppl." + kind
                let action = UNNotificationAction(identifier: id, title: label, options: [.authenticationRequired])
                result.update(with: UNNotificationCategory(identifier: id, actions: [action], intentIdentifiers: [], options: []))
            }
            self.center.setNotificationCategories(result)
        }
    }

    func save(_ call: CAPPluginCall? = nil, completion: @escaping () -> Void = {}) {
        do {
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONEncoder().encode(store).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            var url = file
            var options = URLResourceValues()
            options.isExcludedFromBackup = true
            try? url.setResourceValues(options)
        } catch {
            call?.reject("Could not save phone reminders.")
            completion()
            return
        }
        refresh(completion)
        let active = owner
        center.getNotificationSettings { settings in
            DispatchQueue.main.async {
                guard active == self.owner else { call?.reject("Profile changed."); return }
                var data = self.profile.payload
                let permission = [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus)
                let allowed = permission && (settings.alertSetting == .enabled || settings.notificationCenterSetting == .enabled)
                data["owner"] = active
                data["permission"] = permission
                for key in ["allowed", "waterAllowed", "proteinAllowed"] { data[key] = allowed }
                call?.resolve(data)
                self.bridge?.notifyListeners("change", data: data)
            }
        }
    }

    private func content(_ kind: String, day: String) -> UNMutableNotificationContent {
        let diary = profile
        let item = UNMutableNotificationContent()
        item.userInfo = ["token": diary.token, "kind": kind]
        item.threadIdentifier = prefix + kind
        item.sound = .default
        if kind == "water" {
            item.title = "Water · \(diary.waterTotal(day)) / \(diary.waterGoal) ml"
            item.body = "Drink a glass of water. Hold this notification to log 250 ml."
            item.categoryIdentifier = "ppl.water"
        } else if kind == "protein" {
            let grams = Double(day == diary.date ? diary.protein : 0) / 10
            item.title = String(format: "Protein · %g / %g g", grams, Double(diary.goal) / 10)
            item.body = day == diary.date ? diary.rda : "Check today’s protein and daily nutrients."
        } else {
            item.title = diary.reminders.first { $0.revision == kind }?.name ?? "Daily reminder"
            item.body = "Hold this notification to mark taken."
            item.categoryIdentifier = "ppl.taken"
        }
        return item
    }

    private var generation = 0
    private func refresh(_ done: @escaping () -> Void = {}) {
        generation += 1
        let version = generation
        let now = Date()
        let today = PhoneDay.key(now)
        let diary = profile
        let enabled = !owner.isEmpty && (diary.waterAlerts || diary.proteinAlerts || diary.reminders.contains { !$0.name.isEmpty })
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: taskID)
        if enabled {
            let task = BGAppRefreshTaskRequest(identifier: taskID)
            let evening = PhoneDay.calendar.date(bySettingHour: 20, minute: 5, second: 0, of: now)!
            task.earliestBeginDate = evening > now ? evening : PhoneDay.calendar.date(byAdding: .day, value: 1, to: evening)
            try? BGTaskScheduler.shared.submit(task)
        }
        center.getDeliveredNotifications { items in
            DispatchQueue.main.async {
                guard self.generation == version else { return }
                self.center.removeDeliveredNotifications(withIdentifiers: items.compactMap { item in
                    let info = item.request.content.userInfo
                    guard item.request.identifier.hasPrefix(self.prefix) else { return nil }
                    let kind = info["kind"] as? String ?? ""
                    if !enabled || info["token"] as? String != diary.token || PhoneDay.key(item.date) != today || !diary.due(kind, today) {
                        return item.request.identifier
                    }
                    return nil
                })
            }
        }
        center.getPendingNotificationRequests { pending in
            DispatchQueue.main.async {
                guard self.generation == version else { done(); return }
                let own = pending.map(\.identifier).filter { $0.hasPrefix(self.prefix) }
                self.center.removePendingNotificationRequests(withIdentifiers: own)
                guard enabled else { done(); return }
                // Leave room for existing gym, rest timer and workout alerts. Plan by local
                // calendar day so crossing midnight and daylight saving never carry over a goal.
                let limit = min(44, max(0, 60 - (pending.count - own.count)))
                let group = DispatchGroup()
                for slot in diary.slots(at: now, limit: limit) {
                    let key = PhoneDay.key(slot.fire)
                    let fields: Set<Calendar.Component> = slot.repeating ? [.hour, .minute] : [.year, .month, .day, .hour, .minute]
                    let parts = PhoneDay.calendar.dateComponents(fields, from: slot.fire)
                    let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: slot.repeating)
                    let id = self.prefix + key + "." + String(parts.hour!) + "." + slot.kind
                    let request = UNNotificationRequest(identifier: id, content: self.content(slot.kind, day: key), trigger: trigger)
                    group.enter()
                    self.center.add(request) { _ in group.leave() }
                }
                group.notify(queue: .main, execute: done)
            }
        }
    }

    func test(_ call: CAPPluginCall) {
        let id = prefix + UUID().uuidString + "."
        let day = PhoneDay.key(Date())
        for kind in ["water", "protein"] where profile.due(kind, day) {
            center.add(UNNotificationRequest(identifier: id + kind, content: content(kind, day: day), trigger: nil))
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
            self.center.getDeliveredNotifications { items in
                let ids = Set(items.map { $0.request.identifier })
                call.resolve(["water": ids.contains(id + "water"), "protein": ids.contains(id + "protein")])
            }
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        if notification.request.identifier.hasPrefix("ppl.") { done([.banner, .list, .sound]); return }
        if let previous = previous {
            previous.userNotificationCenter?(center, willPresent: notification, withCompletionHandler: done)
        } else { done([]) }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        let item = response.notification
        guard item.request.identifier.hasPrefix(prefix) else {
            if let previous = previous {
                previous.userNotificationCenter?(center, didReceive: response, withCompletionHandler: done)
            } else { done() }
            return
        }
        DispatchQueue.main.async {
            let info = item.request.content.userInfo
            guard !self.owner.isEmpty, let token = info["token"] as? String, token == self.profile.token,
                  let kind = info["kind"] as? String else { done(); return }
            if response.actionIdentifier == UNNotificationDefaultActionIdentifier {
                self.openDiary()
                done()
                return
            }
            let expected = kind == "water" ? "ppl.water" : "ppl.taken"
            guard response.actionIdentifier == expected,
                  self.profile.act(token: token, kind: kind, receipt: item.request.identifier,
                                   delivered: PhoneDay.key(item.date), today: PhoneDay.key(Date())) else { done(); return }
            self.save(completion: done)
        }
    }
}
