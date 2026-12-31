// @vitest-environment happy-dom
// #1742: the note of each routine the session holds, read only, at the top of the workout.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Workout from './Workout.jsx'
import { switchTrainingPlan } from '../lib/training-plans.js'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'

vi.mock('../lib/sound.js', () => ({ prepareAudio: vi.fn(), beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

globalThis.IS_REACT_ACT_ENVIRONMENT = true
window.happyDOM.settings.disableIframePageLoading = true
const clone = v => JSON.parse(JSON.stringify(v))
let root, container
const entry = (id, rid) => ({ id, rid, target: { sets: 1, reps: 5, weight: 60 }, sets: [{ w: 60, r: 5, done: false }] })
function mount({ entries, routines, editing = false, view = 'list', coaching = true }) {
  const S = clone(DEF)
  if (coaching) S.wc.coaching = true
  S.weighIn = false
  S.routines = routines
  S.active = { id: 's', d: '2026-12-08', start: Date.now() - 600_000, routineIds: routines.map(r => r.id), name: 'Push', bw: null, cur: 0, workoutView: view,
    ...(editing ? { editingWorkoutId: 'w1' } : {}), entries }
  useStore.setState({ S, user: null })
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container)
  act(() => root.render(<MemoryRouter><Workout /></MemoryRouter>))
}
afterEach(() => { act(() => root.unmount()); container.remove(); useUI.getState().stopRest() })
const cards = () => [...container.querySelectorAll('[data-routine-note]')]

describe('the routine note in a workout (#1742)', () => {
  it('offers equipment alternatives by the demo in both directions', () => {
    mount({ routines: [], entries: [entry('0405')], view: 'cards', coaching: false })
    expect(container.querySelector('.equipment-swap').textContent).toContain('Swap to machine')
    act(() => useStore.getState().update(s => { s.active.entries[0].id = '1454' }))
    expect(container.querySelector('.equipment-swap').textContent).toContain('Swap to dumbbells')
  })

  it.each(['cards', 'list', 'compact', 'focus'])('keeps Legs · Quads & glutes coaching out of the default %s workout', view => {
    const s = { routines: [], week: {} }
    switchTrainingPlan(s, 'ppl')
    const legs = s.routines.find(r => r.name === 'Legs · Quads & glutes')
    const squat = { ...entry('0043', legs.id), target: legs.ex[0] }
    mount({ routines: [legs], entries: [squat], view, coaching: false })
    expect(container.textContent).not.toContain('Warm up with lighter sets')
    expect(container.textContent).not.toContain('Set the safety pins')
    expect(container.querySelector('.progline, .planline, .focus-guidance')).toBeNull()
    expect(container.textContent).toContain('Add exercise')
    expect(container.textContent).toContain('Add session note')
    if (view === 'cards' || view === 'list') {
      expect(container.querySelector('.setrow')).toBeTruthy()
      expect(container.querySelector('.clip-shortcuts')).toBeNull()
      for (let i = 0; i < 2; i++) act(() => container.querySelector('[aria-label="Next video"]').click())
      expect(container.textContent).toContain('Mistakes to avoid')
      expect(container.querySelector('.short-cue, .short-focus')).toBeNull()
      act(() => useStore.getState().update(draft => { draft.wc.coaching = true }))
      expect(container.textContent).toContain('Warm up with lighter sets')
      expect(container.textContent).toContain('Set the safety pins')
      expect(useStore.getState().S.active.entries[0].sets).toEqual(squat.sets)
    }
  })

  const push = { id: 'push', name: 'Push', ex: [], note: 'Strict rests.\nDrop the last set if short.' }
  const core = { id: 'core', name: 'Core', ex: [] }
  const arms = { id: 'arms', name: 'Arms', ex: [], note: 'Squeeze at the top' }

  it('shows each routine\'s note once, under its name, for the routines the exercises came from', () => {
    mount({ routines: [push, core, arms], entries: [entry('0025', 'push'), entry('0032', 'core'), entry('0289', 'arms'), entry('0026', 'push')] })
    expect(cards().map(c => c.querySelector('.wk-rnote-n').textContent)).toEqual(['Push', 'Arms'])
    expect(cards()[0].querySelector('.wk-rnote-b').textContent).toBe('Strict rests.\nDrop the last set if short.')
    // read only: nothing in it to type into
    expect(cards()[0].querySelector('textarea, input')).toBeNull()
  })

  it('is there in the one-at-a-time view too', () => {
    mount({ routines: [push], entries: [entry('0025', 'push')], view: 'focus' })
    expect(cards()).toHaveLength(1)
  })

  it('a long note folds to a few lines and opens on a tap', () => {
    // the clamped body reads taller than it shows, the way a browser lays out a long note
    const proto = HTMLElement.prototype
    const was = { s: Object.getOwnPropertyDescriptor(proto, 'scrollHeight'), c: Object.getOwnPropertyDescriptor(proto, 'clientHeight') }
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return this.classList?.contains('wk-rnote-b') ? 200 : 0 } })
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return this.classList?.contains('wk-rnote-b') ? 60 : 0 } })
    try { mount({ routines: [push], entries: [entry('0025', 'push')] }) } finally {
      for (const [k, d] of [['scrollHeight', was.s], ['clientHeight', was.c]]) { if (d) Object.defineProperty(proto, k, d); else delete proto[k] }
    }
    const card = cards()[0]
    expect(card.tagName).toBe('BUTTON')
    expect(card.getAttribute('aria-expanded')).toBe('false')
    act(() => card.click())
    expect(cards()[0].getAttribute('aria-expanded')).toBe('true')
    expect(cards()[0].querySelector('.wk-rnote-b').classList.contains('open')).toBe(true)
  })

  it('stays out of a freestyle session and of editing a saved workout', () => {
    mount({ routines: [push], entries: [entry('0025', undefined)] })
    expect(cards()).toHaveLength(0)
    act(() => root.unmount()); container.remove()
    mount({ routines: [push], entries: [entry('0025', 'push')], editing: true })
    expect(cards()).toHaveLength(0)
  })
})
