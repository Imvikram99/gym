// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AlertAccess, AlertSettings } from './DailyHealth.jsx'

const platform = vi.hoisted(() => ({ value: 'android' }))
vi.mock('../lib/platform-now.js', () => ({ platformNow: () => platform.value }))
const testIntake = vi.hoisted(() => vi.fn())
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: () => true }, registerPlugin: () => ({ testIntake }),
}))
let host, root, health
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  health = {
    state: { name: 'Morning', waterAlerts: true, proteinAlerts: true, permission: true,
      waterAllowed: true, proteinAllowed: true, allowed: true },
    save: vi.fn().mockResolvedValue(true), settings: vi.fn(),
  }
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  platform.value = 'android'
})

it('shows goal progress and saves a single switch without clearing medication', async () => {
  const diary = { group: 'men', activity: 'Sedentary', custom: { protein: 75 },
    days: { today: [{ id: 'ASC056', qty: 2 }] }, water: { today: [1500, 500] } }
  const close = vi.fn()
  act(() => root.render(<AlertSettings owner="guest" health={health} diary={diary} today="today" close={close} />))
  expect(host.textContent).toContain('Water 2000 / 2000 ml · Goal reached')
  expect(host.textContent).toContain('Protein 13.4 / 75 g · 61.6 g left')
  expect(host.textContent).toContain('Every 2 hours')
  const switches = host.querySelectorAll('input[type="checkbox"]')
  expect(switches.length).toBe(2)
  act(() => switches[0].click())
  await act(async () => host.querySelector('button[type="submit"]').click())
  expect(health.save).toHaveBeenCalledWith('Morning', false, true)
  expect(close).toHaveBeenCalled()
})

it('offers permission when disabled and identifies a blocked channel on return', () => {
  health.state.permission = health.state.waterAllowed = health.state.proteinAllowed = false
  act(() => root.render(<AlertAccess health={health} />))
  act(() => host.querySelector('button').click())
  expect(health.save).toHaveBeenCalledWith('Morning', true, true)
  health.state.permission = health.state.waterAllowed = true
  act(() => root.render(<AlertAccess health={health} />))
  expect(host.textContent).toContain('Notifications off · Protein')
  expect(host.textContent).not.toContain('Water')
  act(() => host.querySelector('.nd-settings-link').click())
  expect(health.settings).toHaveBeenCalled()
  health.state.proteinAlerts = false
  act(() => root.render(<AlertAccess health={health} />))
  expect(host.textContent).toBe('')
})

it('checks delivery immediately and names the missing Android card', async () => {
  const diary = { group: 'men', activity: 'Sedentary', custom: {}, days: {}, water: {} }
  act(() => root.render(<AlertSettings owner="guest" health={health} diary={diary} today="today" close={vi.fn()} />))
  testIntake.mockResolvedValueOnce({ water: true, protein: false }).mockResolvedValueOnce({ water: true, protein: true })
  await act(async () => host.querySelector('.nd-test').click())
  expect(host.textContent).toContain('Missing · Protein')
  expect(host.textContent).toContain('Open Android notification settings')
  await act(async () => host.querySelector('.nd-test').click())
  expect(host.textContent).toContain('Android confirmed')
})

it('tests delivery and opens notification settings on iPhone', async () => {
  platform.value = 'ios'
  const diary = { group: 'men', activity: 'Sedentary', custom: {}, days: {}, water: {} }
  act(() => root.render(<AlertSettings owner="guest" health={health} diary={diary} today="today" close={vi.fn()} />))
  expect(host.textContent).not.toMatch(/Android|Preview only/)
  expect(host.textContent).toContain('Open iPhone notification settings')
  testIntake.mockResolvedValueOnce({ water: true, protein: true })
  await act(async () => host.querySelector('.nd-test').click())
  expect(host.textContent).toContain('Delivered to Notification Center')
  act(() => host.querySelector('.nd-settings-link').click())
  expect(health.settings).toHaveBeenCalled()
})

it('adds medicines without moving other reminder slots or changing intake switches', async () => {
  const diary = { group: 'men', activity: 'Sedentary', custom: {}, days: {}, water: {} }
  health.state.waterAlerts = false
  health.state.extras = [{ name: '' }, { name: 'Evening' }]
  act(() => root.render(<AlertSettings medicinesOnly owner="guest" health={health} diary={diary} today="today" close={vi.fn()} />))
  expect(host.querySelector('input[type="checkbox"]')).toBeNull()
  for (const name of ['Zincovit', 'Limcee', 'Becosules', 'Vitamin D', 'Tata Magnesium Glycinate', 'Limcee']) {
    act(() => host.querySelector('[aria-label="' + name + '"]').click())
  }
  await act(async () => host.querySelector('button[type="submit"]').click())
  expect(health.save).toHaveBeenCalledWith('Morning', false, true, ['Zincovit', 'Evening', '', 'Becosules', 'Vitamin D', 'Tata Magnesium Glycinate'])
})
