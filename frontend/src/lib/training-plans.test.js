import { expect, it } from 'vitest'
import { EXIDX } from './exercises.ts'
import { effectiveRoutines } from './history.ts'
import { switchTrainingPlan, currentPlan } from './training-plans.js'

it.each([
  ['arnold', 'Chest & back', 6],
  ['ronnie', 'Back & biceps', 6],
  ['modern', 'Push A', 4],
  ['ppl', 'Push A', 6],
])('opens valid scheduled routines for %s', (id, monday, days) => {
  const s = { routines: [], week: {} }
  switchTrainingPlan(s, id)
  expect(effectiveRoutines(s, '2026-12-28')[0].name).toBe(monday)
  expect(Object.keys(s.week)).toHaveLength(days)
  for (const routine of s.routines) {
    expect(Object.values(s.week).flat()).toContain(routine.id)
    for (const entry of routine.ex) expect(EXIDX[entry.id]).toBeDefined()
  }
})

it('keeps edits per plan through a reload, and restores an existing rotation with its overrides', () => {
  const original = {
    week: { 2: ['a', 'b'] }, weekApart: { 2: true },
    routines: [{ id: 'a', name: 'A', ex: [] }, { id: 'b', name: 'B', ex: [] }],
    scheduleMode: 'rotation', rotation: { id: 'loop', sequence: ['a', 'b'] },
    queue: { rotationId: 'loop', ids: ['a', 'b'] },
    dayPlan: { '2026-12-28': 'b' }, dayPlanIds: { '2026-12-28': ['b', 'a'] },
    programmes: { p: { name: 'Winter' } }, programme: { id: 'p' },
  }
  let s = { ...structuredClone(original), workouts: [] }
  expect(currentPlan(s).id).toBe('original')
  switchTrainingPlan(s, 'modern')
  const id = s.routines[0].id
  s.routines[0].name = 'My presses'
  s.workouts.push({ routineIds: [id], d: '2026-12-28' })
  switchTrainingPlan(s, 'custom')
  expect(s.routines).toEqual([])
  s.routines.push({ id: 'mine', name: 'My workout', ex: [] })
  s.week[2] = ['mine']
  s = JSON.parse(JSON.stringify(s))
  switchTrainingPlan(s, 'original')
  expect(s).toMatchObject(original)
  expect(s.workouts[0].routineIds).toEqual([id])
  switchTrainingPlan(s, 'custom')
  expect(s.week).toEqual({ 2: ['mine'] })
  switchTrainingPlan(s, 'modern')
  expect(s.routines[0]).toMatchObject({ id, name: 'My presses' })
  expect(s.queue).toBeNull()
  expect(s.dayPlan).toEqual({})
})

it('repairs an empty preset on selection and keeps edits when restoring a blank week', () => {
  const s = { routines: [], week: {}, savedTrainingPlans: { ppl: { routines: [], week: {} } } }
  switchTrainingPlan(s, 'ppl')
  expect(s.routines).toHaveLength(6)
  const original = structuredClone(s.week)
  s.routines[0].ex[0].sets = 5
  s.week = {}
  switchTrainingPlan(s, 'arnold')
  switchTrainingPlan(s, 'ppl')
  expect(s.week).toEqual(original)
  expect(s.routines[0].ex[0].sets).toBe(5)
  s.week = { 0: original[1] }
  switchTrainingPlan(s, 'arnold')
  switchTrainingPlan(s, 'ppl')
  expect(s.week).toEqual({ 0: original[1] })
  s.week = {}
  s.scheduleMode = 'rotation'
  switchTrainingPlan(s, 'ppl')
  expect(s.week).toEqual({})
})

it('protects a running session and converts a saved routine when units changed', () => {
  const s = { unit: 'kg', routines: [{ id: 'a', ex: [{ id: '0025', weight: 80 }] }], week: {}, active: { id: 'live' } }
  switchTrainingPlan(s, 'arnold')
  expect(currentPlan(s).id).toBe('original')
  s.active = null
  switchTrainingPlan(s, 'arnold')
  s.unit = 'lb'
  switchTrainingPlan(s, 'original')
  expect(s.routines[0].ex[0].weight).toBe(176.5)
})
