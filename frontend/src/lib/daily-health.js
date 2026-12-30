import { platformNow } from './platform-now.js'
import { DEFAULT_WATER_GOAL, loadDiary, localDay, reference, sumDay } from './food-log.js'

let bridge
async function plugin() {
  if (platformNow() !== 'android') return null
  if (!bridge) {
    const { registerPlugin, Capacitor } = await import('@capacitor/core')
    if (!Capacitor.isPluginAvailable('DailyHealth')) throw new Error('Update Gym PPL to use Android daily notifications.')
    bridge ??= registerPlugin('DailyHealth')
  }
  return bridge
}

// Send only today's totals and goals. The native layer owns completion so a
// WebView coming back from sleep can never overwrite a tap in the shade.
export function dailyTotals(owner, diary, date = localDay()) {
  if (!owner || diary.unavailable) return { owner: '', date }
  const { group, activity, custom, days, water } = diary
  return {
    owner: String(owner), date,
    protein: Math.round(sumDay(days[date] || []).protein * 10),
    goal: Math.round((custom.protein || reference(group, activity).protein) * 10),
    water: (water[date] || []).reduce((total, amount) => total + amount, 0),
    waterGoal: custom.water || DEFAULT_WATER_GOAL,
  }
}

function webState(owner) {
  return { owner: String(owner), waterAlerts: false, proteinAlerts: false, name: '', takenDay: '', revision: '',
    ...JSON.parse(localStorage.getItem('gym_daily_v1_' + owner) || '{}') }
}

export async function syncHealth(owner, diary) {
  const native = await plugin()
  if (!native) return webState(owner)
  return native.sync(dailyTotals(owner, diary || loadDiary('gym_food_diary_v1_' + owner)))
}

export async function listenHealth(callback) {
  const native = await plugin()
  return native?.addListener('change', callback)
}

export async function configureHealth(owner, name, waterAlerts, proteinAlerts) {
  const native = await plugin()
  if (native) return native.configure({ owner: String(owner), name, waterAlerts, proteinAlerts })
  const current = webState(owner)
  const data = { ...current, name, waterAlerts, proteinAlerts }
  if (name !== current.name) {
    data.takenDay = ''
    data.revision = String(Number(current.revision || 0) + 1)
  }
  localStorage.setItem('gym_daily_v1_' + owner, JSON.stringify(data))
  return data
}

export async function setTaken(state, taken, date) {
  const native = await plugin()
  if (native) return native.taken({ revision: state.revision, taken, date })
  const data = webState(state.owner)
  if (!data.name || data.revision !== state.revision || date !== localDay())
    throw new Error('This reminder changed. Check today’s reminder again.')
  data.takenDay = taken ? date : ''
  localStorage.setItem('gym_daily_v1_' + state.owner, JSON.stringify(data))
  return data
}

export async function notificationSettings() {
  const native = await plugin()
  return native?.settings()
}
