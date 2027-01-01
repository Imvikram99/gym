// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, vi } from 'vitest'

// Use Capacitor's actual registerPlugin proxy. A plain JS mock can't expose the
// accidental .then() call made when an async function returns that proxy.
export async function verifyPhoneReminders(platform) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  if (platform === 'android') vi.stubGlobal('androidBridge', {})
  else vi.stubGlobal('webkit', { messageHandlers: { bridge: {} } })
  const header = (name, methods) => ({ name, methods: methods.map(name => ({ name, rtype: 'promise' })) })
  const state = { owner: 'guest', name: '', waterAlerts: true, proteinAlerts: true,
    permission: true, allowed: true, waterAllowed: true, proteinAllowed: true }
  const nativePromise = vi.fn(async (plugin, method) => {
    if (method === 'sync') return state
    if (method === 'testIntake') return { water: true, protein: true }
  })
  vi.stubGlobal('Capacitor', {
    PluginHeaders: [header('DailyHealth', ['sync', 'settings', 'testIntake', 'addListener', 'removeListener']),
      header('Pedometer', ['autoStart'])],
    nativePromise,
  })
  const { Capacitor } = await import('@capacitor/core')
  expect(Capacitor.getPlatform()).toBe(platform)
  const { startPhoneSteps } = await import('../lib/phone-steps.js')
  const { default: Nutrition } = await import('./Nutrition.jsx')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    await act(async () => {
      root.render(<Nutrition owner="guest" openAlerts />)
      await startPhoneSteps()
    })
    await vi.waitFor(() => expect(host.querySelector('dialog form')).toBeTruthy())
    expect(nativePromise).toHaveBeenCalledWith('DailyHealth', 'sync', expect.objectContaining({ owner: 'guest' }))
    expect(nativePromise).toHaveBeenCalledWith('Pedometer', 'autoStart', undefined)
    expect(host.querySelectorAll('dialog input[type=checkbox]:checked')).toHaveLength(2)
    await act(async () => host.querySelector('dialog .nd-settings-link').click())
    expect(nativePromise).toHaveBeenCalledWith('DailyHealth', 'settings', undefined)
    await act(async () => host.querySelector('dialog .nd-test').click())
    expect(nativePromise).toHaveBeenCalledWith('DailyHealth', 'testIntake', { owner: 'guest' })
  } finally {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
}
