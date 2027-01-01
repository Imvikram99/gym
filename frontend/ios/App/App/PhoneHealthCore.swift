import Foundation

enum PhoneDay {
    static var calendar: Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = .autoupdatingCurrent
        return cal
    }

    static func key(_ date: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    static func offset(_ days: Int, from date: Date) -> Date {
        calendar.date(byAdding: .day, value: days, to: calendar.startOfDay(for: date))!
    }
}

struct PhoneReminder: Codable {
    var name = ""
    var revision = UUID().uuidString
    var takenDay = ""

    var payload: [String: String] { ["name": name, "revision": revision, "takenDay": takenDay] }
}

struct PhoneDiary: Codable {
    // Notification metadata uses a random ID rather than the user's account identifier.
    var token = UUID().uuidString
    var reminders = [PhoneReminder()]
    var waterAlerts = false
    var proteinAlerts = false
    var date = ""
    var protein = 0
    var goal = 0
    var water = 0
    var waterGoal = 0
    var rda = ""
    var imported = 0
    var glasses: [String: Int] = [:]
    var receipts: Set<String> = []

    mutating func configure(names: [String]) {
        reminders = names.prefix(8).enumerated().map { index, value in
            let name = String(value.trimmingCharacters(in: .whitespacesAndNewlines).prefix(64))
            if reminders.indices.contains(index), reminders[index].name == name { return reminders[index] }
            return PhoneReminder(name: name)
        }
    }

    mutating func mark(_ revision: String, day: String, taken: Bool) -> Bool {
        guard let i = reminders.firstIndex(where: { !$0.name.isEmpty && $0.revision == revision }) else { return false }
        reminders[i].takenDay = taken ? day : ""
        return true
    }

    func waterTotal(_ day: String) -> Int {
        let same = date == day
        return (same ? water : 0) + max(0, (glasses[day] ?? 0) - (same ? imported : 0)) * 250
    }

    func due(_ kind: String, _ day: String) -> Bool {
        if kind == "water" { return waterAlerts && waterGoal > waterTotal(day) }
        if kind == "protein" { return proteinAlerts && goal > (date == day ? protein : 0) }
        return reminders.contains { !$0.name.isEmpty && $0.revision == kind && $0.takenDay != day }
    }

    mutating func act(token: String, kind: String, receipt: String, delivered: String, today: String) -> Bool {
        guard token == self.token, delivered == today, due(kind, today), kind != "protein" else { return false }
        receipts = receipts.filter { $0.hasPrefix(today + "/") }
        guard receipts.insert(today + "/" + receipt).inserted else { return false }
        if kind == "water" { glasses[today, default: 0] += 1; return true }
        return mark(kind, day: today, taken: true)
    }

    // The web diary acknowledges these monotonically increasing counters even after an undo.
    var payload: [String: Any] {
        var data: [String: Any] = reminders[0].payload
        data["extras"] = reminders.dropFirst().map(\.payload)
        data["waterAlerts"] = waterAlerts
        data["proteinAlerts"] = proteinAlerts
        data["glasses"] = glasses
        return data
    }
}

struct PhoneStepHistory: Codable {
    var goal = 8000
    var paused = false
    var start: Date?
    var baseline = 0
    var days: [String: Int] = [:]

    mutating func resume(at now: Date) {
        guard paused || start == nil else { return }
        baseline = paused ? days[PhoneDay.key(now), default: 0] : 0
        start = paused ? now : PhoneDay.calendar.startOfDay(for: now)
        paused = false
    }

    mutating func retainWeek(at now: Date) {
        let keys = Set((0...6).map { PhoneDay.key(PhoneDay.offset(-$0, from: now)) })
        days = days.filter { keys.contains($0.key) }
        for key in keys where days[key] == nil { days[key] = 0 }
    }

    mutating func record(_ count: Int, for day: Date) {
        guard !paused, let start = start, PhoneDay.offset(1, from: day) > start else { return }
        let key = PhoneDay.key(day)
        let total = (key == PhoneDay.key(start) ? baseline : 0) + count
        days[key] = max(days[key, default: 0], total)
    }
}

struct PhoneAlertSlot {
    let kind: String
    let fire: Date
    let repeating: Bool
}

extension PhoneDiary {
    // A repeating time that has passed starts tomorrow. For times still ahead use
    // dated requests, so reaching a goal suppresses today's alerts without cancelling
    // tomorrow's. Rebuild the window on every open, action and background refresh.
    func slots(at now: Date, limit: Int) -> [PhoneAlertSlot] {
        let calendar = PhoneDay.calendar
        var slots: [PhoneAlertSlot] = []
        let today = PhoneDay.key(now)
        let reminders = self.reminders.filter { !$0.name.isEmpty }.map(\.revision)
        for offset in 0...2 {
            let day = PhoneDay.offset(offset, from: now)
            let key = PhoneDay.key(day)
            for hour in stride(from: 8, through: 20, by: 2) {
                guard let fire = calendar.date(bySettingHour: hour, minute: 0, second: 0, of: day),
                      fire > now else { continue }
                let kinds = (hour == 8 ? reminders : []) + ["water", "protein"]
                for kind in kinds where due(kind, key) {
                    let passed = calendar.component(.hour, from: now) >= hour
                    let everyDay = passed || (kind != "water" && kind != "protein" && due(kind, today))
                    if everyDay && offset != (passed ? 1 : 0) { continue }
                    guard slots.count < limit else { return slots }
                    slots.append(PhoneAlertSlot(kind: kind, fire: fire, repeating: everyDay))
                }
            }
        }
        return slots
    }
}
