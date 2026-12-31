// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import Nutrition from './Nutrition.jsx'
import { startPhoneSteps } from '../lib/phone-steps.js'

// Use Capacitor's actual registerPlugin proxy. A plain JS mock can't expose the
// accidental .then() call made when an async function returns that proxy.
afterEach(() => vi.unstubAllGlobals())

it('loads reminders, opens Android settings and tests both channels with the real Capacitor proxy', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('androidBridge', {})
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
  await import('@capacitor/core')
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
  }
})
