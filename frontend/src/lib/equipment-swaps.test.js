import { expect, it } from 'vitest'
import { EXDB, EXIDX } from './exercises.ts'
import { equipmentAlternatives } from './equipment-swaps.js'
import { switchTrainingPlan } from './training-plans.js'

it('only offers reversible dumbbell to machine matches with a built-in demo', () => {
  for (const ex of EXDB) {
    for (const id of equipmentAlternatives(ex.id)) {
      const alternative = EXIDX[id]
      expect(alternative?.gif, id).toBeTruthy()
      expect(equipmentAlternatives(id)).toContain(ex.id)
      if (ex.eq === 'dumbbell') expect(alternative.eq).toMatch(/machine|cable/)
      else expect(alternative.eq).toBe('dumbbell')
    }
  }
  expect(equipmentAlternatives('0276')).toEqual([])
})

it('covers every dumbbell lift in all four preset plans', () => {
  for (const plan of ['arnold', 'ronnie', 'modern', 'ppl']) {
    const s = { routines: [], week: {} }
    switchTrainingPlan(s, plan)
    for (const slot of s.routines.flatMap(r => r.ex)) {
      if (EXIDX[slot.id].eq === 'dumbbell') expect(equipmentAlternatives(slot.id).length, slot.id).toBeGreaterThan(0)
    }
  }
})
