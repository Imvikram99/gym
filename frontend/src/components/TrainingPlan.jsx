import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { currentPlan, switchTrainingPlan, trainingPlans } from '../lib/training-plans.js'
import { DAYN, exCount, weekOrder, weekStartOf } from '../lib/format.ts'
import { t } from '../lib/i18n.js'
import { startOrPreview } from './StartSheets.jsx'
import MiniBodyMap from './MiniBodyMap.jsx'
import Icon from './Icon.jsx'
import './TrainingPlan.css'

export function TrainingPlanPicker({ S, onChange }) {
  const current = currentPlan(S)
  const update = useStore(s => s.update)
  const [expanded, setExpanded] = useState(false)
  if (S.active) return null
  if (S.trainingPlan === 'original' && !expanded) {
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
      <p><b>Benefit</b> {current.benefit}</p>
      <p><b>Trade-off</b> {current.tradeoff}</p>
      {expanded && current.id === 'original' &&
        <button className="training-edit" onClick={() => setExpanded(false)}>Close</button>}
    </div>
  </section>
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
    {S.routines.map(r => {
      const days = order.filter(day => [].concat(S.week?.[day] || []).includes(r.id))
      const labels = days.map(day => t(DAYN[day]).slice(0, 3))
      return <div className="training-routine" key={r.id}>
        <button className="training-open" onClick={() => nav('/plan/r/' + r.id)}>
          <MiniBodyMap routines={[r]} body={S.body} />
          <span><strong>{r.name}</strong>
            <span className="small muted">{[labels.join(' · '), exCount(r.ex.length)].filter(Boolean).join(' · ')}</span>
          </span>
        </button>
        {r.ex.length > 0 && <button className="training-start" aria-label={'Start ' + r.name}
          onClick={() => startOrPreview([r.id])}><Icon name="play" /></button>}
      </div>
    })}
  </section>
}
