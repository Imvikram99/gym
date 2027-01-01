import { useStore } from '../store/useStore.js'
import { currentPlan, needsPresetWeek, switchTrainingPlan, trainingPlans } from '../lib/training-plans.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX, exOr } from '../lib/exercises.ts'
import { weeklyCoverage } from '../lib/push-pull-legs.js'
import { setsRepsOf } from '../lib/history/labels.ts'
import { startOrPreview } from './StartSheets.jsx'
import { Button } from './ui.jsx'
import './TrainingPlan.css'

export function TrainingPlanPicker({ S }) {
  const current = currentPlan(S)
  const update = useStore(s => s.update)
  const select = id => update(s => switchTrainingPlan(s, id))
  return <section className="card training-picker" role="radiogroup" aria-label={t('Training plan')}>
    <h2>{t('Training plan')}</h2>
    {trainingPlans.map(plan => (
      <label key={plan.id} className={'training-choice' + (current === plan ? ' selected' : '')}>
        <input type="radio" name="training-plan" value={plan.id} checked={current === plan}
          disabled={!!S.active} onChange={() => select(plan.id)} />
        <span>{plan.name}</span>
      </label>
    ))}
    <div className="training-notes small" aria-live="polite">
      {S.active ? <p>Finish your workout to switch plans.</p> : <>
        <p><b>Benefit</b> {current.benefit}</p>
        <p><b>Trade-off</b> {current.tradeoff}</p>
        {needsPresetWeek(S, current) && <button className="training-edit" onClick={() => select(current.id)}>
          Restore weekly schedule
        </button>}
      </>}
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

export function PplGuide({ S }) {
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

export function RoutinePreview({ routine, active, edit }) {
  return <div className="plan-preview">
    <ol>
      {routine.ex.map((slot, index) => <li key={index}>
        <span>{exerciseNameFor(exOr(slot.id))}</span>
        <b>{setsRepsOf(slot, true)}</b>
      </li>)}
    </ol>
    <div className="plan-preview-actions">
      <Button size="sm" variant="tinted" icon="pencil" onClick={edit}>{t('Edit routine')}</Button>
      {!active && <Button size="sm" variant="primary" icon="play" onClick={() => startOrPreview([routine.id])}>
        {t('Start')}
      </Button>}
    </div>
  </div>
}
