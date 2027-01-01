// Per-portion estimates from INDB, USDA and product labels.
// The id is the source recipe code. See docs/NUTRITION.md for serving sizes.
import foods from './indian-foods.json'
export { foods }
export const byId = Object.fromEntries(foods.map(food => [food.id, food]))
export const meals = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
export const labels = {
  protein: 'Protein', fibre: 'Fibre', calcium: 'Calcium', iron: 'Iron',
  magnesium: 'Magnesium', zinc: 'Zinc', vitC: 'Vitamin C',
}
export const units = key => ['protein', 'fibre', 'carbs', 'fat'].includes(key) ? 'g' : 'mg'

// ICMR–NIN 2020 reference adults. Energy is an estimated requirement, not an RDA.
export function reference(group, activity) {
  const male = group === 'men'
  const i = ['Sedentary', 'Moderate', 'Heavy'].indexOf(activity)
  return {
    kcal: (male ? [2110, 2710, 3470] : [1660, 2130, 2720])[i],
    protein: male ? 54 : 46, fibre: (male ? [30, 40, 50] : [25, 30, 40])[i],
    iron: male ? 19 : 29, calcium: 1000, magnesium: male ? 440 : 370,
    zinc: male ? 17 : 13.2, vitC: male ? 80 : 65,
  }
}

export const foodFor = row => row.food || byId[row.id]

function validCustom(food) {
  return typeof food?.id === 'string' && food.id.startsWith('custom-') &&
    typeof food.name === 'string' && food.name.trim() && food.unit === 'serving' &&
    Object.keys(foods[0].values).every(k => Number.isFinite(food.values?.[k]) && food.values[k] >= 0)
}

// Notification counters only increase. Keep a per-day watermark alongside the diary
// so retries, deleting an imported glass and re-opening the app cannot add it twice.
export function importGlasses(diary, counts) {
  if (!counts || diary.unavailable) return diary
  let next = diary
  for (const [date, count] of Object.entries(counts)) {
    const previous = diary.glasses?.[date] || 0
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isSafeInteger(count) || count <= previous || count > 10000) continue
    if (next === diary) next = { ...diary, water: { ...diary.water }, glasses: { ...diary.glasses } }
    next.water[date] = [...(diary.water[date] || []), ...Array(count - previous).fill(250)]
    next.glasses[date] = count
  }
  return next
}

// Apply the same rule to old logs, quick adds and edits that move food between meals.
// Quantities are stored in servings even when the portion editor displays grams.
export function mergeMealEntries(rows) {
  const groups = new Map()
  for (const row of rows) {
    const key = row.meal + ':' + row.id
    const prev = groups.get(key)
    groups.set(key, prev ? { ...prev, qty: prev.qty + row.qty, weighed: prev.weighed || row.weighed } : row)
  }
  return [...groups.values()]
}

export function sumDay(entries) {
  const values = Object.fromEntries(Object.keys(foods[0].values).map(k => [k, 0]))
  for (const row of entries) {
    for (const k of Object.keys(values)) values[k] += foodFor(row).values[k] * row.qty
  }
  return values
}

export function mealNow(hour = new Date().getHours()) {
  return hour < 5 ? 'Snack' : hour < 11 ? 'Breakfast' : hour < 16 ? 'Lunch' : hour < 19 ? 'Snack' : 'Dinner'
}

export function localDay(date = new Date(), offset = 0) {
  const d = new Date(date)
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export function loadDiary(key) {
  const blank = { days: {}, water: {}, group: 'men', activity: 'Sedentary', custom: {} }
  try {
    const data = JSON.parse(localStorage.getItem(key))
    if (!data) return blank
    data.water ??= {}
    if (typeof data.water !== 'object' || Array.isArray(data.water) ||
        !Object.values(data.water).every(list => Array.isArray(list) && list.every(ml => Number.isSafeInteger(ml) && ml > 0))) {
      throw new Error('Invalid water log')
    }
    if (!['men', 'women'].includes(data.group) || !['Sedentary', 'Moderate', 'Heavy'].includes(data.activity)
      || !data.days || !data.custom || !(data.foods || []).every(validCustom) || !Object.values(data.days).every(rows => Array.isArray(rows)
        && rows.every(r => r && (r.food ? validCustom(r.food) && r.food.id === r.id : Object.hasOwn(byId, r.id)) && meals.includes(r.meal) && Number.isFinite(r.qty) && r.qty > 0))) {
      throw new Error('Invalid food log')
    }
    for (const date of Object.keys(data.days)) data.days[date] = mergeMealEntries(data.days[date])
    return data
  } catch {
    return { ...blank, unavailable: true }
  }
}

// Editable tracker default, independent of the nutrient reference table.
export const DEFAULT_WATER_GOAL = 2000
