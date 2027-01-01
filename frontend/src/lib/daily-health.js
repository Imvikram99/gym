import { platformNow } from './platform-now.js'
import { DEFAULT_WATER_GOAL, labels, loadDiary, localDay, reference, sumDay } from './food-log.js'

// App startup, the Nutrition page and the native event listener can connect at once.
// Share one registration and let Retry reconnect if the first load failed.
let bridge
async function plugin() {
  if (!platformNow()) return { native: null }
  bridge ??= import('@capacitor/core').then(({ registerPlugin, Capacitor }) => {
    if (!Capacitor.isPluginAvailable('DailyHealth')) throw new Error('Update Gym PPL to use daily notifications.')
    // The Capacitor proxy also fabricates a .then method. Resolving a promise
    // with the bare proxy calls DailyHealth.then() and never settles.
    return { native: registerPlugin('DailyHealth') }
  }).catch(error => {
    bridge = undefined
    throw error
  })
  return bridge
}

// Send only today's totals and goals. The native layer owns completion so a
// WebView coming back from sleep can never overwrite a tap in the shade.
export function dailyTotals(owner, diary, date = localDay()) {
  if (!owner || diary.unavailable) return { owner: '', date }
  const { group, activity, custom, days, water } = diary
  const total = sumDay(days[date] || [])
  const ref = reference(group, activity)
  const rda = Object.entries(labels).map(([key, label]) => label + ' ' + Math.round(100 * total[key] / ref[key]) + '%')
  return {
    owner: String(owner), date,
    rda: rda.slice(0, 3).join(' · ') + '\n' + rda.slice(3, 5).join(' · ') + '\n' + rda.slice(5).join(' · '),
    protein: Math.round(total.protein * 10),
    goal: Math.round((custom.protein || ref.protein) * 10),
    water: (water[date] || []).reduce((total, amount) => total + amount, 0),
    ...(diary.glasses?.[date] ? { imported: diary.glasses[date] } : {}),
    waterGoal: custom.water || DEFAULT_WATER_GOAL,
  }
}

function webState(owner) {
  return { owner: String(owner), waterAlerts: false, proteinAlerts: false, name: '', takenDay: '', revision: '',
    ...JSON.parse(localStorage.getItem('gym_daily_v1_' + owner) || '{}') }
}

export async function syncHealth(owner, diary) {
  const { native } = await plugin()
  if (!native) return webState(owner)
  return native.sync(dailyTotals(owner, diary || loadDiary('gym_food_diary_v1_' + owner)))
}

export async function listenNutritionOpen(callback) {
  const { native } = await plugin()
  return native?.addListener('openNutrition', callback)
}

export async function listenHealth(callback) {
  const { native } = await plugin()
  return native?.addListener('change', callback)
}

export async function configureHealth(owner, name, waterAlerts, proteinAlerts, extras) {
  const { native } = await plugin()
  if (native) return native.configure({ owner: String(owner), name, waterAlerts, proteinAlerts, ...(extras ? { extras } : {}) })
  const current = webState(owner)
  const data = { ...current, name, waterAlerts, proteinAlerts }
  if (extras) data.extras = extras.map((name, index) => {
    const existing = current.extras?.[index]
    return existing?.name === name ? existing : { name, revision: crypto.randomUUID(), takenDay: '' }
  })
  if (name !== current.name) {
    data.takenDay = ''
    data.revision = String(Number(current.revision || 0) + 1)
  }
  localStorage.setItem('gym_daily_v1_' + owner, JSON.stringify(data))
  return data
}

export async function setTaken(state, taken, date) {
  const { native } = await plugin()
  if (native) return native.taken({ revision: state.revision, taken, date })
  const data = webState(state.owner)
  const item = [data, ...(data.extras || [])].find(r => r.name && r.revision === state.revision)
  if (!item || date !== localDay())
    throw new Error('This reminder changed. Check today’s reminder again.')
  item.takenDay = taken ? date : ''
  localStorage.setItem('gym_daily_v1_' + state.owner, JSON.stringify(data))
  return data
}

export async function testHealthAlerts(owner) {
  const { native } = await plugin()
  if (!native) throw new Error('Open the phone app to check notifications.')
  return native.testIntake({ owner: String(owner) })
}

export async function notificationSettings() {
  const { native } = await plugin()
  return native?.settings()
}
