// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AppLimits from './AppLimits.jsx'
import { startPhoneSteps } from '../lib/phone-steps.js'

const mock = vi.hoisted(() => ({
  autoStart: vi.fn(), focusStatus: vi.fn(), configureFocus: vi.fn(), focusAccess: vi.fn(),
  begin: vi.fn(), addListener: vi.fn(), remove: vi.fn(),
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: name => name === 'Pedometer' },
  registerPlugin: () => mock,
}))

let root, host, state
const click = async selector => act(async () => host.querySelector(selector).click())
async function expand() {
  await act(async () => {
    const details = host.querySelector('details')
    details.open = true
    details.dispatchEvent(new Event('toggle'))
  })
  await vi.waitFor(() => expect(host.textContent).toContain('Instagram'))
}
beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.resetAllMocks()
  state = {
    choices: { 'com.instagram.android': 'Instagram', 'com.google.android.youtube': 'YouTube' },
    selected: [], daily: false, used: {}, connected: false, supported: true, steps: true, remaining: 0,
  }
  mock.addListener.mockResolvedValue({ remove: mock.remove })
  mock.focusStatus.mockImplementation(async () => state)
  mock.configureFocus.mockImplementation(async config => ({ ...state, ...config }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root.render(<AppLimits />))
})
afterEach(() => { act(() => root.unmount()); host.remove() })

it('starts the pedometer separately without turning on Accessibility', async () => {
  await startPhoneSteps()
  expect(mock.autoStart).toHaveBeenCalledOnce()
  expect(mock.focusAccess).not.toHaveBeenCalled()
  expect(mock.configureFocus).not.toHaveBeenCalled()
})

it('saves only opted-in apps and sends the user to Android to grant access', async () => {
  await expand()
  expect(host.querySelector('.focus-save').disabled).toBe(true)
  await click('input')
  expect(mock.focusAccess).not.toHaveBeenCalled()
  await click('.focus-save')
  expect(mock.configureFocus).toHaveBeenCalledWith({ selected: ['com.instagram.android'], daily: false })
  expect(mock.focusAccess).toHaveBeenCalledOnce()
  expect(mock.begin).not.toHaveBeenCalled()
})

it('starts steps on setup and avoids enabling the walking rule without permission', async () => {
  state.steps = false
  mock.begin.mockResolvedValue({ running: false, starting: false })
  await expand()
  await click('input')
  await click('.focus-save')
  expect(mock.begin).toHaveBeenCalledOnce()
  expect(mock.configureFocus).not.toHaveBeenCalled()
  expect(host.textContent).toContain('Allow physical activity')
})

it('shows remaining steps and can disable the selected limits', async () => {
  state.selected = ['com.instagram.android']
  state.connected = true
  state.remaining = 327
  await expand()
  expect(host.textContent).toContain('327 steps left')
  await click('.focus-clear')
  expect(mock.configureFocus).toHaveBeenCalledWith({ selected: [], daily: false })
  expect(mock.focusAccess).not.toHaveBeenCalled()
})

it('keeps the optional daily timer independent of the step sensor', async () => {
  state.supported = false
  state.steps = false
  await expand()
  await click('input')
  expect(host.querySelector('.focus-save').disabled).toBe(true)
  await click('.focus-mode button:nth-child(2)')
  await click('.focus-save')
  expect(mock.configureFocus).toHaveBeenCalledWith({ selected: ['com.instagram.android'], daily: true })
  expect(mock.begin).not.toHaveBeenCalled()
})
