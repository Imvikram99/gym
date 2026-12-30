import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { platformNow } from '../lib/platform-now.js'
import { configureHealth, dailyTotals, listenHealth, notificationSettings, setTaken, syncHealth } from '../lib/daily-health.js'

export function useDailyHealth(owner, diary, today) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmed, setConfirmed] = useState('')
  useEffect(() => {
    let closed = false, sub
    function update(next) {
      if (closed || next.owner !== String(owner)) return
      setState(next)
      setError('')
    }
    const fail = () => { if (!closed) setError('Could not load daily notifications. Reopen Nutrition to try again.') }
    const refresh = () => { if (!document.hidden) syncHealth(owner, diary).then(update).catch(fail) }
    listenHealth(update).then(listener => {
      if (closed) listener?.remove()
      else sub = listener
    }).catch(fail)
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      closed = true
      sub?.remove()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [owner, diary, today])
  useEffect(() => {
    if (!confirmed) return
    const timer = setTimeout(() => setConfirmed(''), 3200)
    return () => clearTimeout(timer)
  }, [confirmed])
  async function run(action) {
    setBusy(true)
    try {
      const next = await action()
      if (next) setState(next)
      setError('')
      return true
    } catch (e) {
      setError(e.message || 'Could not save this change.')
      return false
    } finally { setBusy(false) }
  }
  async function mark(taken) {
    if (await run(() => setTaken(state, taken, today))) setConfirmed(taken ? today : '')
  }
  const save = (name, keep) => run(() => configureHealth(owner, name, keep))
  return { state, error, busy, mark, save, settings: () => run(notificationSettings),
    done: state?.takenDay === today, flash: confirmed === today && state?.takenDay === today }
}

export function MedicineRow({ health, edit, manage = false }) {
  const { state, done, flash, mark, busy } = health
  if (!state?.name || (done && !flash && !manage)) return null
  return <div className={'nd-medicine' + (done ? ' nd-taken' : '')} role="status">
    <Icon name={done ? 'checkCircle' : 'bell'} />
    <div><b>{state.name}</b><small>{done ? 'Taken today' : 'Daily medication'}</small></div>
    <button disabled={busy} onClick={() => mark(!done)}>{done ? 'Undo' : 'Mark taken'}</button>
    {edit && <button className="nd-edit-med" aria-label="Edit reminder" onClick={edit}><Icon name="pencil" /></button>}
  </div>
}

export function AlertSettings({ health, owner, diary, today, close }) {
  const { state, busy, error, save } = health
  const [name, setName] = useState(state.name)
  const [keep, setKeep] = useState(state.keep)
  const totals = dailyTotals(owner, diary, today)
  const android = platformNow() === 'android'
  const blocked = android && !state.allowed && (state.keep || state.name)
  return <>
    {totals.goal && <div className="nd-preview-line">
      <b>Today’s progress</b>
      <span>Protein {totals.protein / 10}/{totals.goal / 10} g · Water {totals.water}{totals.waterGoal ? '/' + totals.waterGoal : ''} ml</span>
    </div>}
    <p>Protein and water appear with steps on Android. Set their daily goals in Targets.</p>
    <MedicineRow health={health} manage />
    <form onSubmit={async e => {
      e.preventDefault()
      if (await save(name.trim(), keep)) close()
    }}>
      {android && <label className="nd-keep"><input type="checkbox" checked={keep}
        onChange={e => setKeep(e.target.checked)} />Show progress even when steps are off</label>}
      <label>Daily medication reminder
        <input value={name} placeholder="Medication name" maxLength={64} autoComplete="off"
          onChange={e => setName(e.target.value)} />
      </label>
      <p>Enter a name to enable the reminder. Clear it and save to remove it. Mark it taken to hide it until tomorrow.</p>
      {name.trim() !== state.name && health.done && name.trim() && <p>Changing the name starts a new reminder for today.</p>}
      {!android && <p>Browser preview only. You can try marking a reminder taken here. System notifications require the updated Android app.</p>}
      {blocked && <button type="button" className="nd-settings-link" onClick={health.settings}>Open Android notification settings</button>}
      {error && <p role="alert">{error}</p>}
      <button className="nd-primary" type="submit" disabled={busy}>Save notifications</button>
    </form>
  </>
}
