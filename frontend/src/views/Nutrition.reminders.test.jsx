// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Nutrition from './Nutrition.jsx'

const native = vi.hoisted(() => ({
  sync: vi.fn(), addListener: vi.fn(), settings: vi.fn(), configure: vi.fn(), testIntake: vi.fn(),
}))
vi.mock('../lib/platform-now.js', () => ({ platformNow: () => 'android' }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: name => name === 'DailyHealth' },
  registerPlugin: () => native,
}))

const state = { owner: 'guest', name: '', waterAlerts: true, proteinAlerts: true,
  waterAllowed: true, proteinAllowed: true, allowed: true }
let root, host
const find = selector => host.querySelector(selector)
const click = async selector => act(async () => find(selector).click())
const mount = async (openAlerts = false) => act(async () => root.render(<Nutrition owner="guest" openAlerts={openAlerts} />))
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.resetAllMocks()
  localStorage.clear()
  native.addListener.mockResolvedValue({ remove: vi.fn() })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

it('shows the row before Daily energy even if permission is missing', async () => {
  native.sync.mockResolvedValue(state)
  await mount()
  expect(find('header + .nd-reminders').textContent).toContain('Water & protein reminders')
  await click('.nd-reminders')
  expect(find('dialog[open]')).toBeTruthy()
  await vi.waitFor(() => expect(find('dialog').textContent).toContain('Water reminders'))
  expect(host.querySelectorAll('dialog input[type="checkbox"]')).toHaveLength(2)
  expect(find('.nd-test').textContent).toBe('Test notifications now')
})

it('keeps the row and bell usable through a timeout and recovery, without saving empty settings', async () => {
  vi.useFakeTimers()
  native.sync.mockImplementationOnce(() => new Promise(() => {})).mockResolvedValue({ ...state, name: 'Morning', permission: true })
  await mount()
  expect(find('.nd-bell').disabled).toBe(false)
  await click('.nd-reminders')
  expect(find('dialog').textContent).toContain('Loading reminder settings')
  await act(async () => vi.advanceTimersByTime(5100))
  expect(find('dialog').textContent).toContain('Could not load')
  expect(find('dialog form')).toBeNull()
  await click('.nd-reminder-load .nd-test')
  expect(find('dialog input[placeholder="Medication name"]').value).toBe('Morning')
  expect(native.configure).not.toHaveBeenCalled()
})

it('offers Android permission recovery in the same sheet as both switches', async () => {
  native.sync.mockResolvedValue({ ...state, permission: false, waterAllowed: false, proteinAllowed: false })
  native.configure.mockResolvedValue({ ...state, permission: true })
  await mount()
  expect(find('.nd-reminders').textContent).toContain('Tap to enable')
  await click('.nd-bell')
  expect(find('dialog .nd-settings-link')).toBeTruthy()
  await click('dialog .nd-alert-access button')
  expect(native.configure).toHaveBeenCalledWith({ owner: 'guest', name: '', waterAlerts: true, proteinAlerts: true })
  expect(find('dialog .nd-test').textContent).toContain('Test notifications')
})

it('handles an Android sync failure from Settings and recovers on retry', async () => {
  native.sync.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValue({ ...state, permission: true })
  await mount(true)
  expect(find('dialog [role=alert]')).toBeTruthy()
  await click('dialog .nd-reminder-load .nd-test')
  expect(find('dialog form')).toBeTruthy()
  expect(find('.nd-reminders')).toBeTruthy()
})
