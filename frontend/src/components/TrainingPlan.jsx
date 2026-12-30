import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { currentPlan, needsPresetWeek, switchTrainingPlan, trainingPlans } from '../lib/training-plans.js'
import { DAYN, exCount, weekOrder, weekStartOf } from '../lib/format.ts'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX } from '../lib/exercises.ts'
import { weeklyCoverage } from '../lib/push-pull-legs.js'
import { setsRepsOf } from '../lib/history/labels.ts'
import { startOrPreview } from './StartSheets.jsx'
import MiniBodyMap from './MiniBodyMap.jsx'
import Icon from './Icon.jsx'
import './TrainingPlan.css'

export function TrainingPlanPicker({ S, onChange, inPlan = false }) {
  const current = currentPlan(S)
  const update = useStore(s => s.update)
  const [expanded, setExpanded] = useState(false)
  if (S.active) return inPlan ? <p className="small muted">{current.name} · Finish your workout to switch plans.</p> : null
  if (!inPlan && S.trainingPlan === 'original' && S.routines.length && !expanded) {
    return <button className="training-reopen" onClick={() => setExpanded(true)}>
      <Icon name="swap" /> Change training plan
    </button>
  }
  const select = id => {
    update(s => switchTrainingPlan(s, id))
    setExpanded(false)
    onChange()
  }
  return <section className="card training-picker" role="radiogroup" aria-label="Training plan">
    <h2>Training plan</h2>
    {trainingPlans.map(plan => (
      <label key={plan.id} className={'training-choice' + (current === plan ? ' selected' : '')}>
        <input type="radio" name="training-plan" value={plan.id} checked={current === plan}
          onChange={() => select(plan.id)} />
        <span>{plan.name}</span>
      </label>
    ))}
    <div className="training-notes small" aria-live="polite">
      {inPlan
        ? <p>Choose a preset to fill your week automatically. Tap a day to customize it.</p>
        : <>
          <p><b>Benefit</b> {current.benefit}</p>
          <p><b>Trade-off</b> {current.tradeoff}</p>
        </>}
      {needsPresetWeek(S, current) && <button className="training-edit" onClick={() => select(current.id)}>
        Restore weekly schedule
      </button>}
      {expanded && current.id === 'original' &&
        <button className="training-edit" onClick={() => setExpanded(false)}>Close</button>}
    </div>
  </section>
}

function MuscleCoverage({ S }) {
  const { total, unmapped, groups } = weeklyCoverage(S)
  return <details className="ppl-guide">
    <summary>Weekly muscle coverage <span>{total} sets</span></summary>
    <p>Working sets in your recurring week. Tap a muscle to see its exercises. One lift can train several muscles. Assisting sets are shown separately.</p>
    {unmapped > 0 && <p>{unmapped} sets from other exercises are in the total but have no muscle breakdown here.</p>}
    <div className="ppl-counts small muted"><span>Muscle group</span><span>Main</span><span>Assist</span></div>
    {groups.map(group => <details key={group.name} className="ppl-group">
      <summary><span className="ppl-counts"><span>{group.name}</span>
        <span>{group.main || '–'}</span><span>{group.assist || '–'}</span></span></summary>
      {group.exercises.map(({ slot, routine, role, focus }, i) =>
        <div key={i} className="ppl-lift">
          <span>{exerciseNameFor(EXIDX[slot.id])}<small>{routine} · {role === 'main' ? focus : 'Assist'}</small></span>
          <b>{setsRepsOf(slot, true)}</b>
        </div>)}
    </details>)}
  </details>
}

function PplGuide({ S }) {
  return <div className="ppl">
    <details className="ppl-guide">
      <summary>How to train and progress</summary>
      <p><b>Start light.</b> Warm up with lighter sets before heavy lifts. Choose a load that leaves about two good reps in reserve. Stop for sharp pain.</p>
      <p><b>Build reps first.</b> For 3 × 6–10, start with 3 × 6. Once all three sets feel controlled, aim for 3 × 7 next time. After 3 × 10, take the smallest available weight increase and return to six.</p>
      <p><b>Recover.</b> Rest 2–3 minutes on big lifts and about 90 seconds on accessories. Take longer if needed. If performance keeps dropping, take an extra day off and reduce sets for a week.</p>
      <p><b>New to this schedule?</b> Start with one or two sets per exercise. Use the four-day plan if six sessions are hard to recover from.</p>
    </details>
    {S.scheduleMode !== 'rotation' && !S.queue && <MuscleCoverage S={S} />}
  </div>
}

export function TrainingRoutines({ S }) {
  const nav = useNavigate()
  const plan = currentPlan(S)
  if (plan.id === 'original' || S.active || !S.routines.length) return null
  const order = weekOrder(weekStartOf(S))
  return <section className="card training-routines">
    <div className="row between">
      <h2>{plan.name}</h2>
      <button className="training-edit" onClick={() => nav('/plan')}>Edit plan</button>
    </div>
    {plan.id === 'ppl' && <PplGuide S={S} />}
    {S.routines.map(r => {
      const days = order.filter(day => [].concat(S.week?.[day] || []).includes(r.id))
      const labels = days.map(day => t(DAYN[day]).slice(0, 3))
      return <div className="training-routine" key={r.id}>
        <button className="training-open" onClick={() => nav('/plan/r/' + r.id)}>
          <MiniBodyMap routines={[r]} body={S.body} />
          <span><strong>{r.name}</strong>
            <span className="small muted">{[labels.join(' · '), exCount(r.ex.length),
              plan.id === 'ppl' && r.ex.reduce((n, e) => n + (Number(e.sets) || 0), 0) + ' sets'].filter(Boolean).join(' · ')}</span>
          </span>
        </button>
        {r.ex.length > 0 && <button className="training-start" aria-label={'Start ' + r.name}
          onClick={() => startOrPreview([r.id])}><Icon name="play" /></button>}
      </div>
    })}
  </section>
}
