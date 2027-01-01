// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import StepsCard from './StepsCard.jsx'
import { startPhoneSteps } from '../lib/phone-steps.js'

const mock = vi.hoisted(() => ({
  platform: 'android', remove: vi.fn(),
  plugin: {
    autoStart: vi.fn(), status: vi.fn(), addListener: vi.fn(), begin: vi.fn(), pauseCounting: vi.fn(),
    setGoal: vi.fn(), openSettings: vi.fn(),
  },
}))
vi.mock('../lib/platform-now.js', () => ({ platformNow: () => mock.platform }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: name => name === 'Pedometer' },
  registerPlugin: () => mock.plugin,
}))

const initial = {
  supported: true, running: false, starting: false, started: false,
  goal: 8000, today: '2026-12-30',
  days: Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['2026-12-' + (24 + i), i * 10])),
}
let host, root, change
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mock.platform = 'android'
  vi.clearAllMocks()
  mock.plugin.addListener.mockImplementation(async (_, cb) => {
    change = cb
    return { remove: mock.remove }
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

async function mount(data = initial) {
  mock.plugin.status.mockResolvedValue(data)
  await act(async () => { root.render(<StepsCard />) })
  if (mock.platform) await vi.waitFor(() => expect(host.textContent).toBeTruthy())
}
const button = label => [...host.querySelectorAll('button')].find(b => b.textContent === label)
const click = async label => act(async () => { button(label).click() })

it('requires opt-in, follows the live sensor and respects pauses from the notification', async () => {
  await mount()
  expect(mock.plugin.begin).not.toHaveBeenCalled()
  const active = { ...initial, running: true, started: true }
  mock.plugin.begin.mockResolvedValue(active)
  await click('Start')
  expect(button('Pause')).toBeTruthy()
  const updated = { ...active, days: { ...active.days, [active.today]: 123 } }
  act(() => change(updated))
  expect(host.querySelector('strong').textContent).toBe('123')
  const paused = { ...updated, running: false }
  act(() => change(paused))
  mock.plugin.begin.mockResolvedValue(updated)
  await click('Resume')
  mock.plugin.pauseCounting.mockResolvedValue(paused)
  await click('Pause')
  expect(mock.plugin.pauseCounting).toHaveBeenCalledOnce()
  expect(button('Resume')).toBeTruthy()
  act(() => root.render(null))
  expect(mock.remove).toHaveBeenCalledOnce()
})

it('displays seven totals and sends only valid whole-number goals', async () => {
  await mount()
  expect(host.querySelectorAll('.steps-track')).toHaveLength(7)
  const input = host.querySelector('input')
  const type = value => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  for (const value of ['0', '100001', '3.5']) {
    type(value)
    expect(button('Save').disabled).toBe(true)
  }
  type('5000')
  mock.plugin.setGoal.mockResolvedValue({ ...initial, goal: 5000 })
  await click('Save')
  expect(mock.plugin.setGoal).toHaveBeenCalledWith({ goal: 5000 })
  expect(input.placeholder).toBe('5000')
})

it('offers permission recovery without starting on its own', async () => {
  await mount({ ...initial, started: true, problem: 'permission' })
  await click('Open Android settings')
  expect(mock.plugin.openSettings).toHaveBeenCalledOnce()
  expect(mock.plugin.begin).not.toHaveBeenCalled()
})

it('explains missing hardware and hides the start action', async () => {
  await mount({ ...initial, supported: false })
  expect(host.textContent).toContain('no compatible step sensor')
  expect(button('Start')).toBeUndefined()
})

it('shows iPhone steps and Motion & Fitness recovery', async () => {
  mock.platform = 'ios'
  await mount({ ...initial, running: false, problem: 'permission' })
  expect(host.textContent).toContain('Steps today')
  expect(host.textContent).toContain('Motion & Fitness')
  expect(host.textContent).not.toContain('Android')
  await click('Open iPhone settings')
  expect(mock.plugin.openSettings).toHaveBeenCalledOnce()
})

it.each([null])('does not present Android totals on %s', async platform => {
  mock.platform = platform
  await mount()
  expect(host.textContent).toBe('')
  expect(mock.plugin.status).not.toHaveBeenCalled()
})

it('keeps automatic step counting without app restrictions after an upgrade', async () => {
  await startPhoneSteps()
  expect(mock.plugin.autoStart).toHaveBeenCalledOnce()
  await mount({ ...initial, running: true, walkLeft: 900 })
  expect(host.textContent).toContain('Steps today')
  expect(host.textContent).not.toMatch(/unlock|app limits|accessibility/i)
})
