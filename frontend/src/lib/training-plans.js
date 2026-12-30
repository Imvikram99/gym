import { uid } from './format.ts'
import { starterEntry } from './starter.js'
import { convertStateUnit } from './units.js'
import { pushPullLegs } from './push-pull-legs.js'

// Editable examples inspired by the athletes' splits. Each row contains the
// routine name, icon, weekdays (Sunday = 0), and catalogue IDs with sets/reps.
export const trainingPlans = [
  {
    id: 'original', name: 'Original openGym',
    benefit: 'Keep your own schedule, rotations and starter plans.',
    tradeoff: 'You choose how to divide the week.',
    rows: [],
  },
  {
    id: 'arnold', name: 'Arnold split',
    benefit: 'Pair chest with back and train each group twice a week.',
    tradeoff: 'Six training days leave just one full day off.',
    rows: [
      ['Chest & back', 'barbell', [1, 4], [['0025', 3, 8], ['2330', 3, 10], ['0314', 3, 10], ['0861', 3, 10]]],
      ['Shoulders & arms', 'dumbbell', [2, 5], [['0405', 3, 10], ['0334', 3, 12], ['0031', 3, 10], ['0200', 3, 12]]],
      ['Legs & calves', 'legs', [3, 6], [['0043', 3, 8], ['0085', 3, 10], ['0586', 3, 12], ['0605', 3, 15]]],
    ],
  },
  {
    id: 'ronnie', name: 'Ronnie Coleman',
    benefit: 'Give shoulders a dedicated day and repeat chest and back work.',
    tradeoff: 'Six gym days, with just one dedicated leg session.',
    rows: [
      ['Back & biceps', 'pullup', [1, 5], [['0027', 3, 8], ['2330', 3, 10], ['0861', 3, 10], ['0031', 3, 10], ['0313', 2, 12]]],
      ['Chest & triceps', 'barbell', [2, 6], [['0025', 3, 8], ['0314', 3, 10], ['0308', 2, 12], ['0200', 3, 12]]],
      ['Legs', 'legs', [3], [['0043', 3, 8], ['0739', 3, 10], ['0085', 3, 10], ['0586', 3, 12], ['0605', 3, 15]]],
      ['Shoulders', 'dumbbell', [4], [['0405', 3, 10], ['0334', 3, 12], ['0383', 3, 12], ['5656', 2, 12]]],
    ],
  },
  pushPullLegs,
  {
    id: 'modern', name: 'Modern Push/Pull',
    benefit: 'Fit upper and lower body work into four days with three days off.',
    tradeoff: 'Leg work shares each session with upper body lifts.',
    rows: [
      ['Push · Squats & presses', 'barbell', [1], [['0043', 3, 8], ['0025', 3, 8], ['0405', 3, 10], ['0200', 2, 12]]],
      ['Pull · Deadlifts & pulldowns', 'pullup', [2], [['0085', 3, 8], ['2330', 3, 10], ['0861', 3, 10], ['0294', 2, 12]]],
      ['Push · Leg press & incline press', 'dumbbell', [4], [['0739', 3, 10], ['0314', 3, 10], ['0334', 3, 12], ['0241', 2, 12]]],
      ['Pull · Leg curls & rows', 'pullup', [5], [['0586', 3, 12], ['0027', 3, 8], ['5656', 3, 12], ['0313', 2, 12]]],
    ],
  },
  {
    id: 'custom', name: 'Custom plan',
    benefit: 'Choose your own exercises, training days and rotation.',
    tradeoff: 'Start with an empty week and build your routines in Plan.',
    rows: [],
  },
]

export const currentPlan = s => trainingPlans.find(p => p.id === s.trainingPlan) || trainingPlans[0]

// Match the previous preset labels only within their own plan. Never rename
// past workouts or unrelated routines that happen to use the same short name.
const oldLabels = {
  ppl: ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'],
  modern: ['Push A', 'Pull A', 'Push B', 'Pull B'],
}

function updatedName(plan, routine) {
  const i = oldLabels[plan.id]?.indexOf(routine.name) ?? -1
  if (i < 0) return
  const [name, , , exercises] = plan.rows[i]
  if (routine.ex?.some(slot => exercises.some(([id]) => id === slot.id))) return name
}

function renamePresetRoutines(s, plan) {
  for (const routine of s.routines || []) {
    const name = updatedName(plan, routine)
    if (!name) continue
    const active = s.active
    if (active?.name === routine.name && active.routineIds?.length === 1 && active.routineIds[0] === routine.id
      && !active.editingWorkoutId) active.name = name
    routine.name = name
  }
}

// Run after onboarding and account restore, so the default never becomes
// guest data to merge into a profile that already has its own schedule.
export function trainingPlanSetup(s) {
  const plan = currentPlan(s)
  if (oldLabels[plan.id] && s.routines?.some(r => updatedName(plan, r))) {
    return draft => renamePresetRoutines(draft, plan)
  }
  if (s.trainingPlan || s.savedTrainingPlans || s.active || s.routines?.length || s.workouts?.length
    || s.rotation || s.queue || s.scheduleMode === 'rotation' || s.programme
    || [s.week, s.dayPlan, s.dayPlanIds, s.programmes].some(map => Object.keys(map || {}).length)) return
  return draft => switchTrainingPlan(draft, 'ppl')
}

function newSchedule(plan) {
  const week = {}
  const routines = plan.rows.map(([name, emoji, days, exercises]) => {
    const id = uid()
    for (const day of days) week[day] = [id]
    return { id, name, emoji, ex: exercises.map(plan.entry || starterEntry), ...(plan.note && { note: plan.note }) }
  })
  return { routines, week, dayPlan: {}, scheduleMode: 'week', rotation: null, queue: null, programmes: {}, programme: null }
}

// Keep only scheduling data in each slot. History, exercise notes, preferences
// and personal records remain on the profile across all plans.
const fields = ['routines', 'week', 'weekApart', 'dayPlan', 'dayPlanIds', 'scheduleMode',
  'rotation', 'queue', 'programmes', 'programme']

// Only repair a completely unassigned preset. A single scheduled session
// already represents a custom week, and rotations manage their own days.
export function needsPresetWeek(s, plan = currentPlan(s)) {
  if (!plan.rows.length || s.scheduleMode === 'rotation' || s.queue || s.programme) return false
  const routines = s.routines || []
  const assigned = new Set(Object.values(s.week || {}).flat())
  if (routines.some(r => assigned.has(r.id))) return false
  return !routines.length || plan.rows.some(([name]) => routines.some(r => r.name === name))
}

function fillPresetWeek(s, plan) {
  if (!needsPresetWeek(s, plan)) return
  if (!s.routines?.length) {
    const { routines, week } = newSchedule(plan)
    s.routines = routines
    s.week = week
    return
  }
  // Reuse the edited routines and their IDs. Leave unrelated routines alone.
  s.week = {}
  for (const [name, , days] of plan.rows) {
    const routine = s.routines.find(r => r.name === name)
    if (routine) for (const day of days) s.week[day] = [routine.id]
  }
}

export function switchTrainingPlan(s, id) {
  const current = currentPlan(s)
  const target = trainingPlans.find(p => p.id === id)
  if (!target || s.active) return
  if (id === current.id) return fillPresetWeek(s, target)

  const saved = s.savedTrainingPlans || {}
  const next = saved[id] || newSchedule(target)
  if (saved[id]) {
    renamePresetRoutines(next, target)
    fillPresetWeek(next, target)
  }
  const slot = { unit: s.unit || 'kg' }
  for (const key of fields) {
    if (key in s) slot[key] = s[key]
  }
  saved[current.id] = slot
  delete saved[id]
  const restored = convertStateUnit({ ...next, exUnit: s.exUnit }, s.unit || 'kg')
  for (const key of fields) {
    if (key in restored) s[key] = restored[key]
    else delete s[key]
  }
  s.savedTrainingPlans = saved
  s.trainingPlan = id
}
