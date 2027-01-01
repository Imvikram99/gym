// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { foods, importGlasses, mergeMealEntries, loadDiary, localDay, reference, sumDay } from '../lib/food-log.js'
import Nutrition from './Nutrition.jsx'

let root, host
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  localStorage.clear()
  vi.useRealTimers()
})
const render = (owner = 'guest') => act(() => root.render(<Nutrition key={owner} owner={owner} />))
const click = selector => act(() => host.querySelector(selector).click())
const energy = () => host.querySelector('.nd-ring strong').textContent

it('uses distinct adult references with activity-specific energy and fibre', () => {
  expect(reference('men', 'Sedentary')).toMatchObject({ kcal: 2110, fibre: 30, protein: 54, iron: 19 })
  expect(reference('women', 'Moderate')).toMatchObject({ kcal: 2130, fibre: 30, protein: 46, iron: 29 })
  expect(reference('women', 'Heavy').kcal).toBe(2720)
  expect(reference('men', 'Heavy').kcal).toBe(3470)
})

it('keeps portions, recipe codes, images and nutrients aligned', () => {
  expect(new Set(foods.map(f => f.id)).size).toBe(44)
  expect(foods.map(food => food.tile).sort((a, b) => a - b)).toEqual(foods.map((_, i) => i))
  for (const food of foods) {
    expect(Object.keys(food.values)).toEqual(Object.keys(foods[0].values))
    expect(Object.values(food.values).every(n => Number.isFinite(n) && n >= 0)).toBe(true)
  }
  const meal = sumDay([{ id: 'ASC056', qty: 2 }, { id: 'ASC096', qty: 0.5 }])
  expect(meal.kcal).toBeCloseTo(173.39, 1)
  expect(meal.protein).toBeCloseTo(14.44, 1)
})

it('stores the selected date independently and lets a quick add be undone', () => {
  render()
  expect(energy()).toBe('0')
  click('[aria-label="Quick add Boiled egg"]')
  expect(energy()).toBe('68')
  click('[aria-label="Previous day"]')
  expect(energy()).toBe('0')
  click('[aria-label="Quick add Steamed rice"]')
  expect(energy()).toBe('176')
  click('.nd-toast button')
  expect(energy()).toBe('0')
  click('[aria-label="Next day"]')
  expect(energy()).toBe('68')
  render('another-user')
  expect(energy()).toBe('0')
  render()
  expect(energy()).toBe('68')
})

it('follows the local date at midnight without carrying yesterday into today', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 50))
  render()
  click('[aria-label="Quick add Chicken curry"]')
  expect(energy()).toBe('194')
  act(() => vi.advanceTimersByTime(31000))
  expect(localDay()).toBe('2027-01-01')
  expect(energy()).toBe('0')
  click('[aria-label="Previous day"]')
  expect(energy()).toBe('194')
})

it('allows edits, undo and removal in the food log', () => {
  render()
  click('[aria-label="Choose portion for Wheat roti"]')
  click('[aria-label="Increase portion"]')
  click('.nd-primary')
  expect(energy()).toBe('109')
  click('.nd-tabs button:last-child')
  click('.nd-meal button')
  click('[aria-label="Increase portion"]')
  click('.nd-primary')
  expect(energy()).toBe('146')
  click('.nd-meal button')
  click('.nd-remove')
  expect(energy()).toBe('0')
  click('.nd-toast button')
  expect(energy()).toBe('146')
})

it('leaves unreadable records untouched and warns when an edit cannot be saved', () => {
  const key = 'gym_food_diary_v1_guest'
  localStorage.setItem(key, '{invalid')
  render()
  click('[aria-label="Quick add Boiled egg"]')
  expect(host.querySelector('[role="alert"]').textContent).toContain('Storage unavailable')
  expect(localStorage.getItem(key)).toBe('{invalid')
})

it('opens a pre-water diary and keeps water separate from meals and Coke across dates', () => {
  const key = 'gym_food_diary_v1_guest'
  localStorage.setItem(key, JSON.stringify({ days: { [localDay()]: [{ id: 'ASC056', qty: 1, meal: 'Breakfast' }] },
    group: 'women', activity: 'Moderate', custom: {} }))
  render()
  const water = () => host.querySelector('.nd-water small').textContent
  expect(energy()).toBe('68')
  expect(water()).toBe('0 / 2,000 ml')
  click('[aria-label="Add 250 ml water"]')
  click('[aria-label="Add 500 ml water"]')
  expect(water()).toBe('750 / 2,000 ml')
  expect(energy()).toBe('68')
  click('[aria-label="Quick add Coke"]')
  expect(energy()).toBe('156')
  expect(water()).toBe('750 / 2,000 ml')
  click('[aria-label="Previous day"]')
  expect(water()).toBe('0 / 2,000 ml')
  click('[aria-label="Add 250 ml water"]')
  click('[aria-label="Next day"]')
  click('[aria-label="Water intake details"]')
  click('[aria-label="Remove water entry 1"]')
  expect(water()).toBe('500 / 2,000 ml')
  click('.nd-toast button')
  expect(water()).toBe('750 / 2,000 ml')
  expect(JSON.parse(localStorage.getItem(key)).days[localDay()]).toHaveLength(2)
  render('other')
  expect(water()).toBe('0 / 2,000 ml')
  render()
  expect(water()).toBe('750 / 2,000 ml')
})

it('scales regular Coke in millilitres and keeps calories out of water totals', () => {
  render()
  click('[aria-label="Choose portion for Coke"]')
  click('.nd-sheet .nd-toggle button:last-child')
  expect(host.querySelector('.nd-dish').textContent).toContain('35 g added sugar')
  click('.nd-primary')
  expect(energy()).toBe('145')
  expect(host.querySelector('.nd-water small').textContent).toBe('0 / 2,000 ml')
  click('.nd-tabs button:last-child')
  expect(host.querySelector('.nd-meal').textContent).toContain('330 ml')
})

it('finds all four sweets and all three parathas by their catalogue tags', () => {
  render()
  click('.nd-tools .nd-toggle button:last-child')
  expect(host.querySelectorAll('.nd-grid article')).toHaveLength(4)
  click('[aria-label="Quick add Kaju katli"]')
  expect(energy()).toBe('122')
  expect(foods.filter(f => f.unit === 'paratha')).toHaveLength(3)
})

it('opens all seven RDA rows on a phone and updates them with the diary', () => {
  const width = window.innerWidth
  try {
    window.happyDOM.setInnerWidth(375)
    render()
    expect(host.querySelector('.nd-rda').open).toBe(true)
    expect(host.querySelectorAll('.nd-rda .nd-nutrient')).toHaveLength(7)
    click('[aria-label="Quick add Boiled egg"]')
    expect(host.querySelector('.nd-rda .nd-nutrient').textContent).toContain('6.7 / 54 g')
  } finally { window.happyDOM.setInnerWidth(width) }
})

it('offers dairy, scales whey by scoop and keeps milk separate from water', () => {
  render()
  click('.nd-tools .nd-toggle button:nth-child(2)')
  expect(host.querySelector('.nd-grid b').textContent).toBe('Whey protein')
  expect(host.querySelectorAll('[aria-label="Quick add Paneer"]')).toHaveLength(1)
  click('[aria-label="Choose portion for Whey protein"]')
  click('[aria-label="Decrease portion"]')
  click('dialog .nd-primary')
  click('[aria-label="Quick add Toned milk"]')
  const diary = loadDiary('gym_food_diary_v1_guest')
  expect(sumDay(diary.days[localDay()]).protein).toBe(19.5)
  expect(diary.water).toEqual({})
})

it('celebrates reaching today’s goals without breaking undo', () => {
  const key = 'gym_food_diary_v1_guest'
  localStorage.setItem(key, JSON.stringify({ ...loadDiary(key), custom: { water: 250, protein: 24 } }))
  render()
  click('[aria-label="Add 250 ml water"]')
  expect(host.querySelector('.nd-toast').textContent).toContain('Water goal reached')
  click('.nd-toast button')
  expect(loadDiary(key).water[localDay()]).toEqual([])
  click('[aria-label="Quick add Whey protein"]')
  expect(host.querySelector('.nd-toast .burst')).toBeTruthy()
  expect(host.querySelector('.nd-toast').textContent).toContain('Protein goal reached')
})

it('merges offline glasses across midnight, once even after a removal and a reload', () => {
  const counts = { '2026-12-31': 2, '2027-01-01': 1 }
  const key = 'gym_food_diary_v1_guest'
  const before = loadDiary(key)
  before.water['2026-12-31'] = [500]
  const next = importGlasses(before, counts)
  expect(next.water).toEqual({ '2026-12-31': [500, 250, 250], '2027-01-01': [250] })
  next.water['2026-12-31'].pop()
  localStorage.setItem(key, JSON.stringify(next))
  const saved = loadDiary(key)
  expect(importGlasses(saved, counts)).toBe(saved)
  expect(importGlasses(saved, { '2027-01-01': 2 }).water['2027-01-01']).toEqual([250, 250])
  expect(importGlasses(saved, { '2026-12-31': 1 })).toBe(saved)
})

it('stores custom servings per profile and keeps the label when editing an entry', () => {
  const key = 'gym_food_diary_v1_guest'
  const food = { id: 'custom-1', name: 'Coffee whey', unit: 'serving',
    values: { ...sumDay([]), protein: 25, kcal: 130 } }
  localStorage.setItem(key, JSON.stringify({ ...loadDiary(key), foods: [food] }))
  render()
  click('[aria-label="Quick add Coffee whey"]')
  expect(energy()).toBe('130')
  click('.nd-tabs button:last-child')
  click('.nd-meal button')
  click('[aria-label="Increase portion"]')
  click('dialog .nd-primary')
  expect(energy()).toBe('195')
  expect(sumDay(loadDiary(key).days[localDay()]).protein).toBe(37.5)
  render('other')
  expect(host.querySelector('[aria-label="Quick add Coffee whey"]')).toBeNull()
  render()
  expect(energy()).toBe('195')
})

it('shows the selected day’s portion total on the photo and follows edits and undo', () => {
  render()
  const badge = () => host.querySelector('#nd-qty-ASC096')?.textContent
  const add = () => click('[aria-label="Quick add Wheat roti"]')
  expect(badge()).toBeUndefined()
  for (let n = 1; n <= 4; n++) {
    add()
    expect(badge()).toBe(String(n))
  }
  click('.nd-toast button')
  expect(badge()).toBe('3')
  click('[aria-label="Previous day"]')
  expect(badge()).toBeUndefined()
  add()
  expect(badge()).toBe('1')
  click('[aria-label="Next day"]')
  click('.nd-tabs button:last-child')
  click('.nd-meal button')
  click('[aria-label="Increase portion"]')
  click('dialog .nd-primary')
  click('.nd-tabs button:first-child')
  expect(badge()).toBe('3.5')
  render('other')
  expect(badge()).toBeUndefined()
  render()
  expect(badge()).toBe('3.5')
})

it('combines meals and displays measured totals in grams or ml', () => {
  const key = 'gym_food_diary_v1_guest'
  const rows = [
    { id: 'MILK', qty: 0.5, meal: 'Breakfast' },
    { id: 'MILK', qty: 1, meal: 'Lunch' },
    { id: 'PANEER', qty: 0.75, weighed: true, meal: 'Dinner' },
    { id: 'PANEER', qty: 1, meal: 'Lunch' },
    { id: 'ASC096', qty: 4, meal: 'Lunch' },
  ]
  localStorage.setItem(key, JSON.stringify({ ...loadDiary(key), days: { [localDay()]: rows } }))
  render()
  expect(host.querySelector('#nd-qty-MILK').textContent).toBe('375 ml')
  expect(host.querySelector('#nd-qty-PANEER').textContent).toBe('175 g')
  expect(host.querySelector('#nd-qty-ASC096').textContent).toBe('4')
  click('.nd-tabs button:last-child')
  click('.nd-meal button')
  click('.nd-remove')
  click('.nd-tabs button:first-child')
  expect(host.querySelector('#nd-qty-MILK').textContent).toBe('250 ml')
})

it('keeps four taps on the egg photo in one row, independently of egg whites', () => {
  render()
  for (let i = 1; i <= 4; i++) {
    click('[aria-label="Quick add Boiled egg"]')
    expect(host.querySelector('#nd-qty-ASC056').textContent).toBe(String(i))
  }
  expect(host.querySelector('[aria-label="Choose portion for Boiled egg"] .nd-caption').textContent).toContain('4 eggs · 274 kcal')
  expect(host.querySelector('.nd-tabs span').textContent).toBe('1')
  expect(loadDiary('gym_food_diary_v1_guest').days[localDay()]).toHaveLength(1)
  click('[aria-label="Quick add Egg whites"]')
  expect(host.querySelector('#nd-qty-EGG-WHITE').textContent).toBe('1')
  expect(host.querySelector('#nd-qty-ASC056').textContent).toBe('4')
  click('.nd-toast button')
  click('.nd-tabs button:last-child')
  expect(host.querySelectorAll('.nd-meal button')).toHaveLength(1)
  expect(host.querySelector('.nd-meal button small').textContent).toBe('4 eggs · 274 kcal')
  click('.nd-meal button')
  expect(host.querySelector('[aria-label="Servings"]').value).toBe('4')
  click('[aria-label="Decrease portion"]')
  click('dialog .nd-primary')
  expect(host.querySelector('.nd-meal button small').textContent).toContain('3.5 eggs')
})

it('combines legacy duplicates within meals and sums the badge across meals', () => {
  const key = 'gym_food_diary_v1_guest'
  const day = localDay()
  const rows = ['Breakfast', 'Lunch', 'Breakfast', 'Breakfast'].map(meal => ({ id: 'ASC056', meal, qty: 1 }))
  localStorage.setItem(key, JSON.stringify({ ...loadDiary(key), days: { [day]: rows } }))
  render()
  expect(host.querySelector('#nd-qty-ASC056').textContent).toBe('4')
  expect(energy()).toBe('274')
  click('.nd-tabs button:last-child')
  expect([...host.querySelectorAll('.nd-meal button small')].map(x => x.textContent)).toEqual(['3 eggs · 205 kcal', '1 egg · 68 kcal'])
  click('.nd-meal button')
  const meal = host.querySelector('dialog select')
  act(() => {
    meal.value = 'Lunch'
    meal.dispatchEvent(new Event('change', { bubbles: true }))
  })
  click('dialog .nd-primary')
  expect(host.querySelectorAll('.nd-meal button')).toHaveLength(1)
  expect(host.querySelector('.nd-meal button small').textContent).toContain('4 eggs')
  click('.nd-toast button')
  expect(host.querySelectorAll('.nd-meal button')).toHaveLength(2)
})

it('reviews a shared food without logging or saving on receipt', () => {
  const clear = vi.fn()
  const sharedFood = { name: 'Chana bowl', values: { kcal: 200, iron: 4, magnesium: 50, vitC: 6 } }
  act(() => root.render(<Nutrition sharedFood={sharedFood} clearShared={clear} />))
  expect(clear).toHaveBeenCalledWith(null)
  expect(host.querySelector('dialog input').value).toBe('Chana bowl')
  expect([...host.querySelectorAll('.nd-pair input')].map(i => i.value)).toEqual(['200', '', '', '', '', '', '50', '4', '', '6'])
  expect(loadDiary('gym_food_diary_v1_guest').foods).toBeUndefined()
  click('dialog .nd-primary')
  expect(loadDiary('gym_food_diary_v1_guest').foods[0].values).toMatchObject({ iron: 4, vitC: 6 })
  expect(loadDiary('gym_food_diary_v1_guest').days).toEqual({})
})

it('merges matching cups and counts different milk and sugar recipes separately', () => {
  const tea = { id: 'TEA', meal: 'Breakfast', qty: 1 }
  const rows = mergeMealEntries([tea, { ...tea, milk: true, spoons: 1 }, { ...tea, milk: false, spoons: 0 }])
  expect(rows.map(row => row.qty)).toEqual([2, 1])
  expect(sumDay(rows).kcal).toBeCloseTo(2 * 45.58 + 1.5)
  expect(sumDay([{ ...tea, id: 'COFFEE', milk: false, spoons: 0 }]).kcal).toBeCloseTo(1.5)
  expect(sumDay([{ ...tea, id: 'LEMON-TEA' }])).toMatchObject({
    kcal: expect.closeTo(3.6), vitC: expect.closeTo(3.87),
  })
})
