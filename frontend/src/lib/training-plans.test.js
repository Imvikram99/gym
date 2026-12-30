import { expect, it } from 'vitest'
import { EXIDX } from './exercises.ts'
import { effectiveRoutines } from './history.ts'
import { switchTrainingPlan, currentPlan, trainingPlanSetup } from './training-plans.js'

it('starts a blank profile on a six-day PPL week once, respecting later choices', () => {
  const s = { routines: [], week: {}, workouts: [], dayPlan: {} }
  trainingPlanSetup(s)(s)
  expect(currentPlan(s).id).toBe('ppl')
  expect(s.routines).toHaveLength(6)
  expect(s.week[0]).toBeUndefined()
  expect(trainingPlanSetup(s)).toBeUndefined()
  switchTrainingPlan(s, 'original')
  expect(s.routines).toEqual([])
  expect(trainingPlanSetup(s)).toBeUndefined()
  switchTrainingPlan(s, 'custom')
  expect(trainingPlanSetup(s)).toBeUndefined()
})

it('leaves existing schedules, logs, and workouts in progress alone', () => {
  for (const existing of [
    { routines: [{ name: 'Legs A' }] }, { week: { 1: ['a'] } }, { dayPlan: { '2026-12-30': 'a' } },
    { workouts: [{ name: 'Legs A' }] }, { active: { id: 'live' } }, { scheduleMode: 'rotation' },
    { queue: { ids: ['a'] } }, { programme: { id: 'p' } }, { trainingPlan: 'original' },
  ]) expect(trainingPlanSetup(existing)).toBeUndefined()
})

it('updates previous preset labels in place and keeps custom names, IDs, sets and history', () => {
  const s = { routines: [], week: {}, workouts: [{ name: 'Legs A' }] }
  switchTrainingPlan(s, 'ppl')
  s.routines[2].name = 'Legs A'
  s.routines[2].ex[0].sets = 5
  s.routines[3].name = 'My push day'
  const id = s.routines[2].id
  s.active = { name: 'Legs A', routineIds: [id], entries: [{ sets: [{ done: true }] }] }
  trainingPlanSetup(s)(s)
  expect(s.week[3]).toEqual([id])
  expect(s.routines[2].name).toBe('Legs · Quads & glutes')
  expect(s.routines[2].ex[0].sets).toBe(5)
  expect(s.routines[3].name).toBe('My push day')
  expect(s.active).toEqual({ name: s.routines[2].name, routineIds: [id], entries: [{ sets: [{ done: true }] }] })
  expect(s.workouts[0].name).toBe('Legs A')
  expect(trainingPlanSetup(s)).toBeUndefined()
  s.active = null
  switchTrainingPlan(s, 'modern')
  s.savedTrainingPlans.ppl.routines[5].name = 'Legs B'
  switchTrainingPlan(s, 'ppl')
  expect(s.routines[5].name).toBe('Legs · Hamstrings & glutes')
})

it.each([
  ['arnold', 'Chest & back', 6],
  ['ronnie', 'Back & biceps', 6],
  ['modern', 'Push · Squats & presses', 4],
  ['ppl', 'Push · Chest & shoulders', 6],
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
