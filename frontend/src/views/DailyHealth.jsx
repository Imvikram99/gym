import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { platformNow } from '../lib/platform-now.js'
import { configureHealth, dailyTotals, listenHealth, notificationSettings, setTaken, syncHealth, testHealthAlerts } from '../lib/daily-health.js'

export function useDailyHealth(owner, diary, today) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [confirmed, setConfirmed] = useState('')
  useEffect(() => {
    let closed = false, sub, timeout
    function update(next) {
      if (closed || next?.owner !== String(owner)) return
      clearTimeout(timeout)
      setState(next)
      setError('')
    }
    const fail = () => {
      if (closed) return
      clearTimeout(timeout)
      setError('Could not load reminder settings. Try again.')
    }
    const refresh = () => {
      if (closed || document.hidden) return
      clearTimeout(timeout)
      timeout = setTimeout(fail, 5000)
      syncHealth(owner, diary).then(next => {
        if (next?.owner !== String(owner)) fail()
        else update(next)
      }).catch(fail)
    }
    listenHealth(update).then(listener => {
      if (closed) listener?.remove()
      else sub = listener
    }).catch(() => {}) // The initial read and resume refresh work without a live listener.
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      closed = true
      clearTimeout(timeout)
      sub?.remove()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [owner, diary, today, attempt])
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
  const save = (name, water, protein) => run(() => configureHealth(owner, name, water, protein))
  const retry = () => { setError(''); setAttempt(value => value + 1) }
  return { state, error, busy, mark, save, retry, settings: () => run(notificationSettings),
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

function blockedAlerts(state) {
  if (!state || state.permission == null) return []
  return [
    state.waterAlerts && !state.waterAllowed && 'Water',
    state.proteinAlerts && !state.proteinAllowed && 'Protein',
    state.name && !state.allowed && 'Medication',
  ].filter(Boolean)
}

export function ReminderEntry({ health, open }) {
  const { state, error } = health
  const blocked = blockedAlerts(state)
  const subtitle = error ? 'Check reminder settings'
    : !state ? 'Open settings'
    : platformNow() !== 'android' ? 'Preview · Every 2 hours'
    : blocked.length ? 'Notifications off · Tap to enable'
    : !state.waterAlerts && !state.proteinAlerts ? 'Off · Tap to enable'
    : state.waterAlerts && state.proteinAlerts ? 'Every 2 hours · 8 AM to 8 PM'
    : (state.waterAlerts ? 'Water' : 'Protein') + ' only · Every 2 hours'
  return <button type="button" className="nd-reminders" onClick={open}
    aria-haspopup="dialog" aria-label="Water & protein reminders">
    <Icon name="bell" />
    <span><b>Water &amp; protein reminders</b><small>{subtitle}</small></span>
    <Icon name="chevronRight" />
  </button>
}

export function AlertAccess({ health }) {
  const { state, busy, save, settings } = health
  const blocked = blockedAlerts(state)
  if (!blocked.length) return null
  return <div className="nd-alert-access">
    <span>Notifications off · {blocked.join(' · ')}</span>
    {!state.permission && <button disabled={busy} onClick={() => save(state.name, state.waterAlerts, state.proteinAlerts)}>
      Enable reminders
    </button>}
    <button className="nd-settings-link" onClick={settings}>Android settings</button>
  </div>
}

export function AlertSettings(props) {
  const { health } = props
  if (!health.state) return <div className="nd-reminder-load">
    <p role={health.error ? 'alert' : 'status'}>{health.error || 'Loading reminder settings…'}</p>
    <button type="button" className="nd-test" onClick={health.retry}>Retry</button>
    {platformNow() === 'android' && <button type="button" className="nd-settings-link"
      onClick={health.settings}>Open Android notification settings</button>}
  </div>
  return <ReminderForm {...props} />
}

function ReminderForm({ health, owner, diary, today, close }) {
  const { state, busy, error, save } = health
  const [name, setName] = useState(state.name)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState('')
  async function test() {
    setChecking(true)
    setResult('')
    try {
      const posted = await testHealthAlerts(owner)
      const missing = [state.waterAlerts && !posted.water && 'Water',
        state.proteinAlerts && !posted.protein && 'Protein'].filter(Boolean)
      setResult(missing.length ? 'Missing · ' + missing.join(' and ') + '. Check Android notification settings.'
        : 'Android confirmed the notifications. Pull down to see today’s progress.')
    } catch (e) { setResult(e.message || 'Could not check notifications.') }
    finally { setChecking(false) }
  }
  const [water, setWater] = useState(state.waterAlerts)
  const [protein, setProtein] = useState(state.proteinAlerts)
  const totals = dailyTotals(owner, diary, today)
  const android = platformNow() === 'android'
  const blocked = blockedAlerts(state).length > 0
  return <>
    {totals.goal && <div className="nd-preview-line">
      <b>Today’s progress</b>
      <span>Water {totals.water} / {totals.waterGoal} ml · {totals.water >= totals.waterGoal ? 'Goal reached' : (totals.waterGoal - totals.water) + ' ml left'}</span>
      <span>Protein {totals.protein / 10} / {totals.goal / 10} g · {totals.protein >= totals.goal ? 'Goal reached' : (totals.goal - totals.protein) / 10 + ' g left'}</span>
    </div>}
    <p>Every 2 hours from 8 AM to 8 PM. Each reminder stops when you reach its goal for the day. Change goals in Targets.</p>
    {android ? <AlertAccess health={health} /> :
      <p>Preview only. System notifications are available in the Android app.</p>}
    <MedicineRow health={health} manage />
    <form onSubmit={async e => {
      e.preventDefault()
      if (await save(name.trim(), water, protein)) close()
    }}>
      <label className="nd-keep"><input type="checkbox" checked={water}
        onChange={e => setWater(e.target.checked)} />Water reminders</label>
      <label className="nd-keep"><input type="checkbox" checked={protein}
        onChange={e => setProtein(e.target.checked)} />Protein reminders</label>
      {android && <>
        {(water || protein) && (water !== state.waterAlerts || protein !== state.proteinAlerts
          ? <p>Save your changes to update Android notifications.</p>
          : !blocked && <button type="button" className="nd-test" onClick={test} disabled={busy || checking}>
            {checking ? 'Checking…' : 'Test notifications now'}
          </button>)}
        {result && <p role="status">{result}</p>}
      </>}
      <label>Daily medication reminder
        <input value={name} placeholder="Medication name" maxLength={64} autoComplete="off"
          onChange={e => setName(e.target.value)} />
      </label>
      <p>Enter a name to enable the reminder. Clear it and save to remove it. Mark it taken to hide it until tomorrow.</p>
      {name.trim() !== state.name && health.done && name.trim() && <p>Changing the name starts a new reminder for today.</p>}
      {android && !blocked && result && <button type="button" className="nd-settings-link" onClick={health.settings}>Open Android notification settings</button>}
      {error && <p role="alert">{error}</p>}
      <button className="nd-primary" type="submit" disabled={busy}>Save notifications</button>
    </form>
  </>
}
