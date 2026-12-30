import { expect, it } from 'vitest'
import { switchTrainingPlan } from './training-plans.js'
import { weeklyCoverage } from './push-pull-legs.js'
import { buildSessionEntries } from './session-start.js'
import { effectiveRoutines, entryPlan, setsRepsOf } from './history.ts'
import { EXIDX } from './exercises.ts'

function newWeek() {
  const s = { unit: 'kg', workouts: [], exWeights: {}, routines: [], week: {} }
  switchTrainingPlan(s, 'ppl')
  return s
}

it('schedules two distinct push, pull and leg sessions three days apart, followed by rest', () => {
  const s = newWeek()
  const days = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']
  expect(days.map(d => effectiveRoutines(s, d).map(r => r.name))).toEqual([
    ['Push · Chest & shoulders'], ['Pull · Lats & upper back'], ['Legs · Quads & glutes'], ['Push · Upper chest & triceps'], ['Pull · Back & biceps'], ['Legs · Hamstrings & glutes'], [],
  ])
  expect(s.routines.map(r => r.ex.reduce((n, slot) => n + slot.sets, 0))).toEqual([15, 16, 17, 16, 16, 16])
})

it('builds every actual workout with initial reps, per-side rows, rest and coaching cues', () => {
  const s = newWeek()
  for (const r of s.routines) {
    const entries = buildSessionEntries(s, r)
    expect(new Set(entries.map(e => e.id)).size).toBe(r.ex.length)
    r.ex.forEach((slot, i) => {
      const e = entries[i]
      expect(EXIDX[slot.id].gif).toBeTruthy()
      expect(slot.weight).toBe(0)
      expect(slot.repsMin).toBeLessThan(slot.reps)
      expect(slot.prog).toBe('steady')
      expect(e.target.note).toBeTruthy()
      expect(e.target.restSec).toBe(slot.restSec)
      expect(e.sets).toHaveLength(slot.sets)
      expect(e.sets[0].r, slot.id).toBe(slot.repsMin)
      if (slot.side) {
        expect(e.sets[0].sides.L.r).toBe(slot.repsMin / 2)
        expect(e.sets[0].sides.R.r).toBe(slot.repsMin / 2)
      }
    })
  }
})

it('shows each leg’s range in the workout and coverage view without changing stored totals', () => {
  const s = newWeek()
  const legsB = s.routines[5]
  const slot = legsB.ex.find(e => e.id === '2290')
  const entry = buildSessionEntries(s, legsB).find(e => e.id === slot.id)
  expect(slot).toMatchObject({ repsMin: 16, reps: 24, side: true })
  expect(setsRepsOf(slot, true)).toBe('2 × 8–12/side')
  expect(entryPlan(entry.planned, entry.target, 'reps', 'kg', true).text).toBe('2 × 8–12/side')
})

it('tracks main and assisting work separately and recalculates after edits and a plan switch', () => {
  const s = newWeek()
  const counts = () => Object.fromEntries(weeklyCoverage(s).groups.map(g => [g.name, [g.main, g.assist]]))
  expect(weeklyCoverage(s)).toMatchObject({ total: 96, unmapped: 0 })
  expect(counts()).toMatchObject({
    Chest: [10, 2], Lats: [6, 6], 'Upper back': [6, 12], 'Glute max': [13, 0],
    Quads: [10, 0], Hamstrings: [9, 0], Calves: [6, 0], Core: [7, 0],
    'Front delts': [2, 8], 'Side delts': [6, 2], 'Rear delts': [6, 6],
    Triceps: [6, 12], 'Elbow flexors': [8, 12], 'Hip abductors': [2, 2],
    'Rotator cuff': [2, 3], 'Spinal erectors': [0, 6], Shins: [2, 0],
  })
  s.routines[0].ex[0].sets = 2
  s.routines[0].ex.push({ id: '0027', sets: 2 })
  delete s.week[6]
  switchTrainingPlan(s, 'modern')
  expect(s.routines).toHaveLength(4)
  switchTrainingPlan(s, 'ppl')
  expect(weeklyCoverage(s)).toMatchObject({ total: 81, unmapped: 2 })
  expect(counts().Chest).toEqual([9, 2])
  expect(counts().Quads).toEqual([5, 0])
})

it('increases the bench target after hitting all three sets and holds it on a missed set', () => {
  const s = newWeek()
  const r = s.routines[0]
  const entry = buildSessionEntries(s, r)[0]
  entry.sets.forEach(set => Object.assign(set, { w: 40, r: 6, done: true }))
  s.workouts = [{ d: '2026-12-21', routineIds: [r.id], entries: [entry] }]
  expect(buildSessionEntries(s, r)[0].sets.map(set => set.r)).toEqual([7, 7, 7])
  entry.sets[2].r = 5
  expect(buildSessionEntries(s, r)[0].sets.map(set => set.r)).toEqual([6, 6, 6])
})
