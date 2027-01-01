import Foundation

let now = Date()
let today = PhoneDay.key(now)
let next = PhoneDay.offset(1, from: now)
let tomorrow = PhoneDay.key(next)
precondition(today != tomorrow && PhoneDay.key(next.addingTimeInterval(-1)) == today)

var diary = PhoneDiary()
diary.date = today
diary.waterGoal = 2000
diary.water = 1750
diary.goal = 750
diary.protein = 750
diary.waterAlerts = true
diary.proteinAlerts = true
precondition(diary.due("water", today) && !diary.due("protein", today))
precondition(diary.due("protein", tomorrow))
let token = diary.token
func glass(_ token: String, _ day: String) -> Bool {
    diary.act(token: token, kind: "water", receipt: "glass-1", delivered: day, today: today)
}
precondition(!glass("another-account", today))
precondition(!glass(token, tomorrow))
precondition(glass(token, today))
precondition(!diary.due("water", today) && diary.due("water", tomorrow))
precondition(diary.waterTotal(today) == 2000 && diary.waterTotal(tomorrow) == 0)
diary.imported = 1
diary.water = 2000
precondition(diary.waterTotal(today) == 2000)
diary.water -= 250
precondition(!glass(token, today) && diary.waterTotal(today) == 1750)
diary.configure(names: ["A", "B", "C"])
let first = diary.reminders[0].revision
let second = diary.reminders[1].revision
precondition(diary.mark(first, day: today, taken: true))
precondition(!diary.due(first, today) && diary.due(second, today) && diary.due(first, tomorrow))
diary.configure(names: ["A", "Other"])
precondition(!diary.mark(second, day: today, taken: true))
precondition(!diary.due(first, today))
let saved = try JSONEncoder().encode(diary)
let restored = try JSONDecoder().decode(PhoneDiary.self, from: saved)
precondition(restored.receipts == diary.receipts && restored.reminders[0].takenDay == today)
precondition(JSONSerialization.isValidJSONObject(restored.payload))
diary.configure(names: Array(repeating: "item", count: 10))
precondition(diary.reminders.count == 8)
print("PASS — goals, daily rollover, water receipts, profiles, reminder identities and persistence")

var steps = PhoneStepHistory()
steps.retainWeek(at: now)
steps.resume(at: now)
steps.record(500, for: now)
steps.record(400, for: now)
precondition(steps.days[today] == 500)
steps.paused = true
steps.record(800, for: now)
steps.resume(at: now)
steps.record(80, for: now)
steps.record(80, for: now)
precondition(steps.days[today] == 580)
steps.record(20, for: next)
steps.retainWeek(at: next)
precondition(steps.days.count == 7 && steps.days[tomorrow] == 20 && steps.days[today] == 580)
steps.paused = true
let later = PhoneDay.offset(9, from: now)
steps.retainWeek(at: later)
steps.resume(at: later)
steps.record(15, for: later)
precondition(steps.days[today] == nil && steps.days[PhoneDay.key(later)] == 15)
print("PASS — step snapshots, stale readings, pause, resume, midnight and rolling history")

var alerts = PhoneDiary()
alerts.configure(names: ["Morning"])
alerts.waterAlerts = true
alerts.waterGoal = 2000
alerts.proteinAlerts = true
alerts.goal = 750
alerts.date = today
let morning = PhoneDay.calendar.date(bySettingHour: 7, minute: 10, second: 0, of: now)!
let evening = PhoneDay.calendar.date(bySettingHour: 20, minute: 10, second: 0, of: now)!
let early = alerts.slots(at: morning, limit: 44)
precondition(early.filter { PhoneDay.key($0.fire) == today }.count == 15)
precondition(early.filter { $0.repeating }.count == 1)
let med = alerts.reminders[0].revision
precondition(alerts.mark(med, day: today, taken: true))
alerts.water = 2000
let completed = alerts.slots(at: morning, limit: 44)
precondition(completed.filter { PhoneDay.key($0.fire) == today }.allSatisfy { $0.kind == "protein" })
precondition(completed.filter { PhoneDay.key($0.fire) == tomorrow }.count == 15)
let late = alerts.slots(at: evening, limit: 44)
precondition(late.count == 15 && late.allSatisfy { $0.repeating && PhoneDay.key($0.fire) == tomorrow })
precondition(alerts.slots(at: morning, limit: 5).count == 5)
print("PASS — two-hour reminders, completion suppression, next morning and notification budget")
