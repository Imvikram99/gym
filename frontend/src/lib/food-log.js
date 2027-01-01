// Per-portion estimates from INDB, USDA and product labels.
// The id is the source recipe code. See docs/NUTRITION.md for serving sizes.
import catalogue from './indian-foods.json'

// USDA SR Legacy records 173227, 171890, 167747 and 169655, per 100 g.
// Brew and juice use 1 g/ml. Milk uses the same sample label as the Dairy tab.
const brew = {
  TEA: { kcal: 1, carbs: 0.3, magnesium: 3, iron: 0.02, zinc: 0.02 },
  COFFEE: { kcal: 1, protein: 0.12, fat: 0.02, calcium: 2, magnesium: 3, iron: 0.01, zinc: 0.02 },
}
const lemon = { kcal: 22, carbs: 6.9, protein: 0.35, fat: 0.24, fibre: 0.3, calcium: 6, magnesium: 6, iron: 0.08, zinc: 0.05, vitC: 38.7 }
const sugar = { kcal: 387, carbs: 99.98, calcium: 1, iron: 0.05, zinc: 0.01 }
const milk = catalogue.find(food => food.id === 'MILK')

function prepareDrink(food, row) {
  const teaWithLemon = food.id === 'LEMON-TEA'
  const milkMl = !teaWithLemon && row.milk !== false ? 50 : 0
  const lemonMl = teaWithLemon ? 10 : 0
  const spoons = [0, 1, 2].includes(row.spoons) ? row.spoons : teaWithLemon ? 0 : 1
  const base = brew[teaWithLemon ? 'TEA' : food.id]
  const values = {}
  for (const key of Object.keys(milk.values)) {
    values[key] = (base[key] || 0) * (food.ml - milkMl - lemonMl) / 100 +
      milk.values[key] * milkMl / milk.ml + (lemon[key] || 0) * lemonMl / 100 +
      (sugar[key] || 0) * spoons * 4 / 100
  }
  return { ...food, values, milk: !!milkMl, spoons }
}

const drinks = [
  ['TEA', 'Tea', 'chai masala cutting garam doodh milk black tea'],
  ['COFFEE', 'Coffee', 'kaapi filter instant black coffee milk'],
  ['LEMON-TEA', 'Lemon tea', 'nimbu chai lemon black tea'],
].map(([id, name, keywords], i) => prepareDrink({
  id, name, keywords, tile: 41 + i, ml: 150, unit: 'cup', veg: true, hotDrink: true, category: 'Drinks',
}, {}))

export const foods = [...catalogue, ...drinks]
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

export function foodFor(row) {
  const item = row.food || byId[row.id]
  return !row.food && item?.hotDrink ? prepareDrink(item, row) : item
}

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
    const drink = byId[row.id]?.hotDrink && foodFor(row)
    const key = row.meal + ':' + row.id + (drink ? ':' + drink.milk + ':' + drink.spoons : '')
    const prev = groups.get(key)
    groups.set(key, prev ? { ...prev, qty: prev.qty + row.qty, weighed: prev.weighed || row.weighed } : row)
  }
  return [...groups.values()]
}

export function sumDay(entries) {
  const values = Object.fromEntries(Object.keys(foods[0].values).map(k => [k, 0]))
  for (const row of entries) {
    const nutrients = foodFor(row).values
    for (const k of Object.keys(values)) values[k] += nutrients[k] * row.qty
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
