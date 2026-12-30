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
  expect(new Set(foods.map(f => f.id)).size).toBe(12)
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
