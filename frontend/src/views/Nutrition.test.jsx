// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { foods, localDay, reference, sumDay } from '../lib/food-log.js'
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
  expect(new Set(foods.map(f => f.id)).size).toBe(20)
  for (const [i, food] of foods.entries()) {
    expect(food.tile).toBe(i)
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
