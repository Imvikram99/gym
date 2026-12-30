import { defaultConfig } from './history/new-exercise.ts'

// One coaching cue per catalogue lift. These are programming emphases, not
// measurements of activation. "Assist" is deliberately kept out of main sets.
const lifts = {
  '0025': { main: ['Chest'], assist: ['Front delts', 'Triceps'], focus: 'Chest, sternocostal fibres', cue: 'Keep your feet planted and lower the bar under control. Use safeties or a spotter.' },
  '0314': { main: ['Chest'], assist: ['Front delts', 'Triceps'], focus: 'Upper chest, clavicular fibres', cue: 'Use a low incline and keep your wrists over your elbows.' },
  '0308': { main: ['Chest'], focus: 'Pectoralis major', cue: 'Keep a soft bend in your elbows and stop at a comfortable stretch.' },
  '0405': { main: ['Front delts'], assist: ['Side delts', 'Triceps'], focus: 'Front delts', cue: 'Keep your ribs down and press without arching your back.' },
  '0334': { main: ['Side delts'], focus: 'Side delts', cue: 'Lead with your elbows and lower slowly without swinging.' },
  '0194': { main: ['Triceps'], focus: 'Triceps, long head emphasis', cue: 'Keep your upper arms steady in a comfortable overhead position.' },
  '0200': { main: ['Triceps'], focus: 'Long, lateral and medial triceps heads', cue: 'Keep your elbows near your sides and straighten your arms without rocking.' },
  '3145': { main: ['Serratus'], assist: ['Chest', 'Triceps'], focus: 'Serratus anterior', cue: 'At the top, push the floor away so your shoulder blades slide apart. Elevate hands to make it easier.' },
  '2330': { main: ['Lats'], assist: ['Elbow flexors', 'Upper back', 'Forearms'], focus: 'Lats and teres major', cue: 'Pull your elbows down toward your sides without swinging back.' },
  '0861': { main: ['Upper back'], assist: ['Lats', 'Rear delts', 'Elbow flexors', 'Forearms'], focus: 'Rhomboids and middle traps', cue: 'Row to your lower ribs and let your shoulder blades move on the return.' },
  '9698': { main: ['Upper back'], assist: ['Lats', 'Rear delts', 'Elbow flexors', 'Forearms'], focus: 'Middle traps and rhomboids', cue: 'Keep your chest on the bench so your lower back can rest before leg day.' },
  '0383': { main: ['Rear delts'], assist: ['Upper back'], focus: 'Rear delts', cue: 'Sweep your arms out with soft elbows. Keep the load light enough to avoid shrugging.' },
  '5656': { main: ['Rear delts'], assist: ['Upper back', 'Rotator cuff'], focus: 'Rear delts and scapular control', cue: 'Pull the rope toward your face and separate the ends without leaning back.' },
  '0406': { main: ['Upper traps'], assist: ['Forearms'], focus: 'Upper trapezius', cue: 'Lift straight up, pause briefly and lower without rolling your shoulders.' },
  '0235': { main: ['Rotator cuff'], side: true, focus: 'Infraspinatus and teres minor', cue: 'Use a light load and turn your forearm out with your elbow tucked. Keep three reps in reserve.' },
  '0031': { main: ['Elbow flexors'], focus: 'Biceps, long and short heads', cue: 'Curl with palms up and keep your upper arms still.' },
  '0294': { main: ['Elbow flexors'], focus: 'Biceps brachii', cue: 'Turn your palms up as you curl and control the lowering phase.' },
  '0313': { main: ['Elbow flexors', 'Forearms'], focus: 'Brachialis and brachioradialis', cue: 'Keep a neutral grip, straight wrists and quiet elbows.' },
  '0043': { main: ['Quads', 'Glute max'], assist: ['Adductors', 'Spinal erectors'], focus: 'Vasti, glute max and adductor magnus', cue: 'Brace before descending and use the deepest comfortable range you can control. Set the safety pins.' },
  '0585': { main: ['Quads'], focus: 'Rectus femoris and vastus lateralis, medialis and intermedius', cue: 'Line up your knee with the machine pivot and lift without kicking.' },
  '0739': { main: ['Quads', 'Glute max'], assist: ['Adductors'], focus: 'Vasti and glute max', cue: 'Keep your heels planted and stop before your pelvis rolls away from the pad.' },
  '2290': { main: ['Quads', 'Glute max'], assist: ['Hip abductors', 'Adductors'], side: true, focus: 'Quads and glute max', cue: 'Use support if needed and keep the front foot planted. Match the weaker side.' },
  '1060': { main: ['Glute max'], focus: 'Glute max', cue: 'Finish with hips extended and ribs down, without arching your lower back.' },
  '0085': { main: ['Hamstrings', 'Glute max'], assist: ['Spinal erectors', 'Forearms'], focus: 'Semitendinosus, semimembranosus, biceps femoris long head and glute max', cue: 'Push hips back with soft knees and keep the bar close. Stop before your back rounds.' },
  '0599': { main: ['Hamstrings'], focus: 'Hamstrings, including the short head of biceps femoris', cue: 'Keep your hips against the pad and control the return.' },
  '0597': { main: ['Hip abductors'], focus: 'Glute medius and minimus', cue: 'Keep your pelvis still as you move your knees apart.' },
  '0598': { main: ['Adductors'], focus: 'Hip adductors of the inner thigh', cue: 'Start in a comfortable range and bring your legs together without bouncing.' },
  '0605': { main: ['Calves'], focus: 'Both gastrocnemius heads and soleus', cue: 'Keep your knees nearly straight, pause at the bottom and rise without bouncing.' },
  '0594': { main: ['Calves'], focus: 'Soleus with bent knees', cue: 'Lower your heels slowly and pause before the next raise.' },
  '8536': { main: ['Shins'], focus: 'Tibialis anterior', cue: 'Lean on the wall with heels planted and lift your toes. Step closer to make it easier.' },
  '1202': { main: ['Core'], side: true, focus: 'Obliques and deep trunk muscles', cue: 'Press straight out and keep your hips and ribs facing forward against the pull.' },
  '0175': { main: ['Core'], focus: 'Rectus abdominis', cue: 'Draw your ribs toward your pelvis instead of sitting back on your heels.' },
  '0276': { main: ['Core'], side: true, focus: 'Trunk stability', cue: 'Exhale and reach with the opposite arm and leg. Shorten the reach if your lower back lifts.' },
}

export function liftCoaching(id) {
  return lifts[id]
}

// ID, working sets, minimum reps, maximum reps, rest in seconds. For
// unilateral work the prescription below is per side, the app stores totals.
export const pushPullLegs = {
  id: 'ppl', name: 'Push / Pull / Legs',
  benefit: 'Train each major muscle group twice a week with a different focus each session.',
  tradeoff: 'Six gym days and one rest day. Best for experienced lifters who already tolerate this frequency.',
  rows: [
    ['Push · Chest & shoulders', 'barbell', [1], [
      ['0025', 3, 6, 10, 180], ['0314', 2, 8, 12, 120], ['0405', 2, 8, 12, 120],
      ['0334', 3, 12, 20, 90], ['0194', 3, 10, 15, 90], ['1202', 2, 8, 12, 90],
    ]],
    ['Pull · Lats & upper back', 'pullup', [2], [
      ['2330', 3, 8, 12, 120], ['0861', 3, 8, 12, 120], ['0383', 3, 12, 20, 90],
      ['0031', 3, 8, 12, 90], ['0406', 2, 10, 15, 90], ['0235', 2, 12, 20, 90],
    ]],
    ['Legs · Quads & glutes', 'legs', [3], [
      ['0043', 3, 6, 10, 180], ['0599', 3, 10, 15, 90], ['1060', 2, 8, 12, 120],
      ['0585', 2, 10, 15, 90], ['0605', 3, 8, 15, 90], ['0597', 2, 12, 20, 90], ['8536', 2, 12, 20, 90],
    ]],
    ['Push · Upper chest & triceps', 'dumbbell', [4], [
      ['0314', 3, 8, 12, 120], ['0308', 2, 10, 15, 90], ['0334', 3, 12, 20, 90],
      ['0200', 3, 10, 15, 90], ['3145', 2, 8, 15, 90], ['0175', 3, 10, 15, 90],
    ]],
    ['Pull · Back & biceps', 'pullup', [5], [
      ['9698', 3, 8, 12, 120], ['2330', 3, 8, 12, 120], ['5656', 3, 12, 20, 90],
      ['0313', 3, 10, 15, 90], ['0294', 2, 10, 15, 90], ['0276', 2, 6, 10, 90],
    ]],
    ['Legs · Hamstrings & glutes', 'legs', [6], [
      ['0085', 3, 6, 10, 180], ['0739', 3, 8, 12, 150], ['2290', 2, 8, 12, 120],
      ['0599', 3, 10, 15, 90], ['0594', 3, 12, 20, 90], ['0598', 2, 12, 20, 90],
    ]],
  ],
  note: 'Warm up with lighter sets. Finish most working sets with about two good reps left. Add reps before adding weight.',
  entry([id, sets, low, high, restSec]) {
    const { focus, cue, side } = lifts[id]
    const factor = side ? 2 : 1
    return { ...defaultConfig(id, 'reps'), id, sets, repsMin: low * factor, reps: high * factor,
      ...(side && { side }), restSec, prog: 'steady', note: focus + '. ' + cue }
  },
}

// Use the edited, recurring schedule. A split squat set performed on each
// leg is one set per leg, not two. A compound set can appear in several rows.
export function weeklyCoverage(s) {
  const groups = new Map()
  let total = 0, unmapped = 0
  const routines = new Map(s.routines.map(r => [r.id, r]))
  for (const day of Object.values(s.week || {})) {
    for (const routineId of [].concat(day || [])) {
      const routine = routines.get(routineId)
      for (const slot of routine?.ex || []) {
        const sets = Number(slot.sets) || 0
        total += sets
        const lift = lifts[slot.id]
        if (!lift) { unmapped += sets; continue }
        for (const role of ['main', 'assist']) {
          for (const name of lift[role] || []) {
            if (!groups.has(name)) groups.set(name, { name, main: 0, assist: 0, exercises: [] })
            const group = groups.get(name)
            group[role] += sets
            group.exercises.push({ slot, routine: routine.name, role, focus: lift.focus })
          }
        }
      }
    }
  }
  return { total, unmapped, groups: [...groups.values()] }
}
