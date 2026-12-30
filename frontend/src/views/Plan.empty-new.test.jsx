// @vitest-environment happy-dom
// Home's "Build my own plan" lands on the Schedule. With no routines it said "Make one, or grab the
// starter plan" and only offered the starter plan: the way to make one was a tab away (QA 1.4.5).
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Plan from './Plan.jsx'
import { switchTrainingPlan } from '../lib/training-plans.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null, nav: null }
  state.snapshot = () => ({
    S: state.S,
    user: null,
    update: mut => { const next = structuredClone(state.S); mut(next); state.S = next },
  })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => (...a) => mocks.nav(...a) }))
vi.mock('../lib/mobile.js', () => ({ MOBILE: false, isAndroid: () => Promise.resolve(false), shareExport: vi.fn(), syncReminder: vi.fn() }))
vi.mock('../sheets.jsx', () => ({ starterPlanSheet: vi.fn(), dayAssignSheet: vi.fn() }))

let host, root
beforeEach(() => {
  mocks.nav = vi.fn()
  mocks.S = { unit: 'kg', workouts: [], exWeights: {}, week: {}, dayPlan: {}, routines: [] }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('Plan with no routines', () => {
  it('shows the week chosen in Settings and links to the picker without duplicating it', () => {
    const render = () => act(() => root.render(<Plan />))
    const select = id => {
      switchTrainingPlan(mocks.S, id)
      render()
    }
    const days = () => [1, 2, 3, 4, 5, 6, 0].map(day =>
      host.querySelector('.plan-day[data-day="' + day + '"] .tt')?.textContent)
    render()
    expect(host.querySelector('.plan-week')).toBeNull()
    expect(host.querySelector('input[name="training-plan"]')).toBeNull()
    act(() => host.querySelector('[aria-label="Plan & schedule"]').click())
    expect(mocks.nav).toHaveBeenCalledWith('/settings/plan')
    select('ppl')
    expect(days()).toEqual(['Push · Chest & shoulders', 'Pull · Lats & upper back', 'Legs · Quads & glutes', 'Push · Upper chest & triceps', 'Pull · Back & biceps', 'Legs · Hamstrings & glutes', 'Rest day'])
    select('arnold')
    expect(days()).toEqual(['Chest & back', 'Shoulders & arms', 'Legs & calves',
      'Chest & back', 'Shoulders & arms', 'Legs & calves', 'Rest day'])
    select('ronnie')
    expect(days()).toEqual(['Back & biceps', 'Chest & triceps', 'Legs', 'Shoulders',
      'Back & biceps', 'Chest & triceps', 'Rest day'])
    select('modern')
    expect(days()).toEqual(['Push · Squats & presses', 'Pull · Deadlifts & pulldowns', 'Rest day', 'Push · Leg press & incline press', 'Pull · Leg curls & rows', 'Rest day', 'Rest day'])
    select('original')
    expect(host.querySelector('.plan-empty')).toBeTruthy()
    expect(mocks.S.routines).toEqual([])
  })

  it('offers New routine right in the empty state, and it opens the new routine\'s editor', () => {
    act(() => root.render(<Plan />))
    const empty = host.querySelector('.plan-empty')
    const labels = [...empty.querySelectorAll('button')].map(b => b.textContent.trim())
    expect(labels).toEqual(['Load starter plan', 'New routine'])
    act(() => [...empty.querySelectorAll('button')][1].click())
    expect(mocks.S.routines.length).toBe(1)
    expect(mocks.S.routines[0].ex).toEqual([])
    expect(mocks.nav).toHaveBeenCalledWith('/plan/r/' + mocks.S.routines[0].id)
  })
})
