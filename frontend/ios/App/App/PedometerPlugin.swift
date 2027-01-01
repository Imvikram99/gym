import Capacitor
import CoreMotion
import UIKit

@objc(PedometerPlugin)
public final class PedometerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PedometerPlugin"
    public let jsName = "Pedometer"
    public let pluginMethods: [CAPPluginMethod] = ["autoStart", "begin", "pauseCounting", "setGoal", "status", "openSettings"]
        .map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private let sensor = CMPedometer()
    private static let key = "ppl.motion.history"
    private var history = UserDefaults.standard.data(forKey: PedometerPlugin.key)
        .flatMap { try? JSONDecoder().decode(PhoneStepHistory.self, from: $0) } ?? PhoneStepHistory()
    private var generation = 0
    private var running = false
    private var problem = ""
    private var requested = false

    public override func load() {
        super.load()
        for event in [UIApplication.didBecomeActiveNotification, UIApplication.significantTimeChangeNotification,
                      Notification.Name.NSCalendarDayChanged] {
            NotificationCenter.default.addObserver(self, selector: #selector(refresh), name: event, object: nil)
        }
    }

    private var denied: Bool {
        let status = CMPedometer.authorizationStatus()
        return status == .denied || status == .restricted
    }

    private var state: [String: Any] {
        ["supported": CMPedometer.isStepCountingAvailable(), "started": history.start != nil,
         "running": running && !denied, "starting": false, "problem": denied ? "permission" : problem,
         "days": history.days, "today": PhoneDay.key(Date()), "goal": history.goal]
    }

    private func publish() {
        UserDefaults.standard.set(try? JSONEncoder().encode(history), forKey: Self.key)
        notifyListeners("change", data: state)
    }

    @objc private func refresh() {
        guard requested else { return }
        generation += 1
        sensor.stopUpdates()
        running = false
        let now = Date()
        history.retainWeek(at: now)
        guard !history.paused, !denied, CMPedometer.isStepCountingAvailable() else { publish(); return }
        history.resume(at: now)
        guard let start = history.start else { return }
        let version = generation
        let today = PhoneDay.calendar.startOfDay(for: now)
        running = true
        problem = ""
        // Core Motion supplies an absolute count for each interval, including time suspended.
        // Never add it to a previously queried count for the same interval.
        sensor.startUpdates(from: max(start, today)) { [weak self] data, error in
            DispatchQueue.main.async {
                guard let self = self, self.generation == version else { return }
                if PhoneDay.key(Date()) != PhoneDay.key(today) { self.refresh(); return }
                if let count = data?.numberOfSteps.intValue {
                    self.history.record(count, for: today)
                    self.running = true
                    self.problem = ""
                } else if error != nil {
                    self.running = false
                    self.problem = self.denied ? "permission" : "sensor"
                }
                self.publish()
            }
        }
        for index in 0...6 {
            let day = PhoneDay.offset(-index, from: now)
            let from = max(start, day)
            let end = min(now, PhoneDay.offset(1, from: day))
            guard from < end else { continue }
            sensor.queryPedometerData(from: from, to: end) { [weak self] data, _ in
                DispatchQueue.main.async {
                    guard let self = self, self.generation == version, let count = data?.numberOfSteps.intValue else { return }
                    self.history.record(count, for: day)
                    self.publish()
                }
            }
        }
        publish()
    }

    @objc func autoStart(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.requested = true; self.refresh(); call.resolve(self.state) }
    }

    @objc func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.requested = true
            if !self.denied { self.history.resume(at: Date()) }
            self.refresh()
            call.resolve(self.state)
        }
    }

    @objc func pauseCounting(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.history.paused = true
            self.refresh()
            call.resolve(self.state)
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.state) }
    }

    @objc func setGoal(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let goal = call.getInt("goal"), (1...100000).contains(goal) else { call.reject("Invalid goal"); return }
            self.history.goal = goal
            self.publish()
            call.resolve(self.state)
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!); call.resolve() }
    }
}
