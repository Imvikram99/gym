// Per portion from Anuvaad's Indian Nutrient Databank, November 2024, and Coca-Cola India.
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

export function sumDay(entries) {
  const values = Object.fromEntries(Object.keys(foods[0].values).map(k => [k, 0]))
  for (const { id, qty } of entries) {
    for (const k of Object.keys(values)) values[k] += byId[id].values[k] * qty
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
      || !data.days || !data.custom || !Object.values(data.days).every(rows => Array.isArray(rows)
        && rows.every(r => r && Object.hasOwn(byId, r.id) && meals.includes(r.meal) && Number.isFinite(r.qty) && r.qty > 0))) {
      throw new Error('Invalid food log')
    }
    return data
  } catch {
    return { ...blank, unavailable: true }
  }
}

// Editable tracker default, independent of the nutrient reference table.
export const DEFAULT_WATER_GOAL = 2000
