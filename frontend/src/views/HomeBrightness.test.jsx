// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import HomeBrightness from './HomeBrightness.jsx'

const bridge = vi.hoisted(() => ({
  homeBrightness: vi.fn(), gymPermissions: vi.fn(), askForegroundLocation: vi.fn(),
  askBackgroundLocation: vi.fn(), openAppSettings: vi.fn(),
}))
const notifications = vi.hoisted(() => ({ checkPermissions: vi.fn(), requestPermissions: vi.fn() }))
vi.mock('../lib/gym-reminder.js', () => bridge)
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: notifications }))

let root, host, state
beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.resetAllMocks()
  state = { enabled: false, inside: false, percent: 60, exact: false, notifications: true }
  bridge.homeBrightness.mockImplementation(async action => {
    if (action === 'enable') state = { ...state, enabled: true, ready: true, inside: true }
    if (action === 'disable') state = { ...state, enabled: false, ready: false, inside: false, calibrated: false }
    if (action === 'calibrate') state = { ...state, calibrated: true, aboveMarker: true }
    return state
  })
  bridge.gymPermissions.mockResolvedValue({ location: 'prompt', background: 'prompt' })
  bridge.askForegroundLocation.mockResolvedValue({ location: 'granted', background: 'prompt' })
  bridge.askBackgroundLocation.mockResolvedValue({ location: 'granted', background: 'granted' })
  notifications.checkPermissions.mockResolvedValue({ display: 'granted' })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root.render(<HomeBrightness />))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})
const click = async label => act(async () => {
  Array.from(host.querySelectorAll('button')).find(b => b.textContent.includes(label)).click()
})

it('only requests location on opt-in, supports calibration and forgets home', async () => {
  expect(host.textContent).toContain('≈60%')
  expect(bridge.gymPermissions).not.toHaveBeenCalled()
  await click('Set current location as home')
  expect(bridge.askForegroundLocation).toHaveBeenCalledOnce()
  expect(bridge.askBackgroundLocation).toHaveBeenCalledOnce()
  expect(bridge.homeBrightness).toHaveBeenCalledWith('enable')
  expect(host.textContent).toContain('Near home')
  await click('Calibrate 25%')
  expect(host.textContent).toContain('≥25%')
  await click('Turn off and forget')
  expect(bridge.homeBrightness).toHaveBeenCalledWith('disable')
  expect(host.textContent).toContain('Set current location as home')
})

it('does not save a location without background access', async () => {
  bridge.askBackgroundLocation.mockResolvedValue({ background: 'denied' })
  await click('Set current location as home')
  expect(bridge.homeBrightness).not.toHaveBeenCalledWith('enable')
  expect(host.textContent).toContain('Allow all the time')
  expect(notifications.checkPermissions).not.toHaveBeenCalled()
})

it('does not enable when Android notifications are blocked', async () => {
  notifications.checkPermissions.mockResolvedValue({ display: 'prompt' })
  notifications.requestPermissions.mockResolvedValue({ display: 'denied' })
  await click('Set current location as home')
  expect(bridge.homeBrightness).not.toHaveBeenCalledWith('enable')
  expect(host.textContent).toContain('Allow notifications')
})

it('uses the slider reading without calibration on supported phones', async () => {
  state = { ...state, exact: true, percent: 24 }
  await click('Set current location as home')
  expect(host.textContent).toContain('24%')
  expect(host.textContent).not.toContain('Calibrate')
})
