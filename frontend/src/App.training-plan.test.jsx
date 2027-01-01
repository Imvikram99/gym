// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import App from './App.jsx'
import { freshState, useStore } from './store/useStore.js'

vi.mock('./lib/api.js', async original => ({
  ...await original(), api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(),
}))
globalThis.IS_REACT_ACT_ENVIRONMENT = true

it('starts a guest on PPL, with the picker only in Settings and a working link from Plan', async () => {
  const original = useStore.getState()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  localStorage.setItem('gym_guest', '1')
  window.scrollTo = vi.fn()
  window.location.hash = '#/home'
  const legacy = { ...freshState(), gifSize: 'mini' }
  delete legacy.demoSizeInitialized
  useStore.setState({ S: legacy, user: null, ready: true, boot: vi.fn() })
  const picker = () => host.querySelector('input[name="training-plan"]:checked')
  const click = async el => act(async () => el.click())
  try {
    await act(async () => root.render(<App />))
    expect(useStore.getState().S.trainingPlan).toBe('ppl')
    expect(useStore.getState().S.gifSize).toBe('full')
    act(() => useStore.getState().update(s => { s.gifSize = 'mini' }))
    expect(host.querySelector('.training-routines, .plan-preview, .ppl')).toBeNull()
    expect(host.textContent).toContain('Choose a different workout')
    expect(picker()).toBeNull()
    await click([...host.querySelectorAll('#tabbar button')].find(b => b.textContent === 'Plan'))
    expect(host.querySelectorAll('.plan-day')).toHaveLength(7)
    await click([...host.querySelectorAll('.plan-views button')].find(b => b.textContent === 'Routines'))
    const routines = host.querySelectorAll('.plan-routine')
    expect(routines).toHaveLength(6)
    expect(host.textContent).toContain('Legs · Hamstrings & glutes')
    expect(host.querySelector('.plan-preview')).toBeNull()
    expect(host.querySelector('.ppl-guide').open).toBe(false)
    await click(routines[0])
    expect(routines[0].getAttribute('aria-expanded')).toBe('true')
    expect(host.querySelectorAll('.plan-preview li')).toHaveLength(useStore.getState().S.routines[0].ex.length)
    expect(host.querySelector('.plan-preview').textContent).toContain('Edit routine')
    expect(host.querySelector('.plan-preview').textContent).toContain('Start')
    await click(routines[1])
    expect(routines[0].getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelectorAll('.plan-preview')).toHaveLength(1)
    await click(routines[1])
    expect(host.querySelector('.plan-preview')).toBeNull()
    expect(picker()).toBeNull()
    await act(async () => {
      host.querySelector('[aria-label="Plan & schedule"]').click()
      await import('./views/Settings.jsx')
    })
    expect(window.location.hash).toBe('#/settings/plan')
    expect(host.textContent).toContain('Training plan')
    expect(picker()?.value).toBe('ppl')
    await click(host.querySelector('input[value="ronnie"]'))
    expect(useStore.getState().S.routines[0].name).toBe('Back & biceps')
    expect(useStore.getState().S.gifSize).toBe('mini')
    expect(picker()?.value).toBe('ronnie')
  } finally {
    act(() => root.unmount())
    host.remove()
    useStore.setState(original)
    localStorage.clear()
  }
})
