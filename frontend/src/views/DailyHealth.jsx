import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { platformNow } from '../lib/platform-now.js'
import { configureHealth, dailyTotals, listenHealth, notificationSettings, setTaken, syncHealth, testHealthAlerts } from '../lib/daily-health.js'

const phoneName = () => platformNow() === 'ios' ? 'iPhone' : 'Android'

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
  async function mark(taken, item = state) {
    if (await run(() => setTaken({ ...item, owner: state.owner }, taken, today))) setConfirmed(taken ? item.revision : '')
  }
  const save = (name, water, protein, extras) => run(() => configureHealth(owner, name, water, protein, extras))
  const retry = () => { setError(''); setAttempt(value => value + 1) }
  return { state, error, busy, mark, save, retry, settings: () => run(notificationSettings),
    today, confirmed, done: state?.takenDay === today }
}

export function MedicineRow({ health, edit, manage = false }) {
  const { state, mark, busy, today, confirmed } = health
  if (!state) return null
  return [state, ...(state.extras || [])].map((item, index) => {
    const done = !!item.takenDay && item.takenDay === today
    if (!item.name || (done && !manage && confirmed !== item.revision)) return null
    return <div key={index} className={'nd-medicine' + (done ? ' nd-taken' : '')} role="status">
      <Icon name={done ? 'checkCircle' : 'bell'} />
      <div><b>{item.name}</b><small>{done ? 'Taken today' : 'Daily reminder'}</small></div>
      <button disabled={busy} onClick={() => mark(!done, item)}>{done ? 'Undo' : 'Mark taken'}</button>
      {edit && <button className="nd-edit-med" aria-label="Edit reminder" onClick={edit}><Icon name="pencil" /></button>}
    </div>
  })
}

function blockedAlerts(state) {
  if (!state || state.permission == null) return []
  return [
    state.waterAlerts && !state.waterAllowed && 'Water',
    state.proteinAlerts && !state.proteinAllowed && 'Protein',
    (state.name || state.extras?.some(r => r.name)) && !state.allowed && 'Daily reminders',
  ].filter(Boolean)
}

export function ReminderEntry({ health, open }) {
  const { state, error } = health
  const blocked = blockedAlerts(state)
  const subtitle = error ? 'Check reminder settings'
    : !state ? 'Open settings'
    : !platformNow() ? 'Preview · Every 2 hours'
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
    <button className="nd-settings-link" onClick={settings}>{phoneName()} settings</button>
  </div>
}

export function AlertSettings(props) {
  const { health } = props
  if (!health.state) return <div className="nd-reminder-load">
    <p role={health.error ? 'alert' : 'status'}>{health.error || 'Loading reminder settings…'}</p>
    <button type="button" className="nd-test" onClick={health.retry}>Retry</button>
    {platformNow() && <button type="button" className="nd-settings-link"
      onClick={health.settings}>Open {phoneName()} notification settings</button>}
  </div>
  return <ReminderForm {...props} />
}

const medicinePresets = ['Zincovit', 'Limcee', 'Becosules', 'Vitamin D', 'Tata Magnesium Glycinate']

function ReminderForm({ health, owner, diary, today, close, medicinesOnly = false }) {
  const { state, busy, error, save } = health
  const [name, setName] = useState(state.name)
  const [extraNames, setExtraNames] = useState(() => {
    const names = (state.extras || []).map(r => r.name)
    while (names.length && !names.at(-1)) names.pop()
    return names
  })
  const names = [name, ...extraNames]
  const freeSlot = names.findIndex(value => !value.trim())
  function togglePreset(preset, index) {
    // Keep reminder slots stable so other medicines retain their taken status.
    const next = [...names]
    if (index >= 0) next[index] = ''
    else if (freeSlot >= 0) next[freeSlot] = preset
    else if (names.length < 8) next.push(preset)
    setName(next[0])
    setExtraNames(next.slice(1))
  }
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState('')
  async function test() {
    setChecking(true)
    setResult('')
    try {
      const posted = await testHealthAlerts(owner)
      const missing = [state.waterAlerts && totals.water < totals.waterGoal && !posted.water && 'Water',
        state.proteinAlerts && totals.protein < totals.goal && !posted.protein && 'Protein'].filter(Boolean)
      setResult(missing.length ? 'Missing · ' + missing.join(' and ') + '. Check ' + phoneName() + ' notification settings.'
        : platformNow() === 'ios' ? 'Delivered to Notification Center.' : 'Android confirmed the notifications. Pull down to see today’s progress.')
    } catch (e) { setResult(e.message || 'Could not check notifications.') }
    finally { setChecking(false) }
  }
  const [water, setWater] = useState(state.waterAlerts)
  const [protein, setProtein] = useState(state.proteinAlerts)
  const totals = dailyTotals(owner, diary, today)
  const phone = platformNow()
  const blocked = blockedAlerts(state).length > 0
  return <>
    {!medicinesOnly && totals.goal && <div className="nd-preview-line">
      <b>Today’s progress</b>
      <span>Water {totals.water} / {totals.waterGoal} ml · {totals.water >= totals.waterGoal ? 'Goal reached' : (totals.waterGoal - totals.water) + ' ml left'}</span>
      <span>Protein {totals.protein / 10} / {totals.goal / 10} g · {totals.protein >= totals.goal ? 'Goal reached' : (totals.goal - totals.protein) / 10 + ' g left'}</span>
    </div>}
    {!medicinesOnly && <p>Every 2 hours from 8 AM to 8 PM. Each reminder stops when you reach its goal for the day. Change goals in Targets.</p>}
    {phone ? <AlertAccess health={health} /> :
      <p>Preview only. System notifications are available on iPhone and Android.</p>}
    {phone === 'ios' && <p>Daily reminders arrive at 8 AM. Hold a notification to log water or mark a reminder taken. Open Gym PPL daily to refresh your schedule.</p>}
    <MedicineRow health={health} manage />
    <form onSubmit={async e => {
      e.preventDefault()
      const extras = extraNames.map(n => n.trim())
      const saved = extras.length ? await save(name.trim(), water, protein, extras) : await save(name.trim(), water, protein)
      if (saved) close()
    }}>
      {!medicinesOnly && <>
        <label className="nd-keep"><input type="checkbox" checked={water}
          onChange={e => setWater(e.target.checked)} />Water reminders</label>
        <label className="nd-keep"><input type="checkbox" checked={protein}
          onChange={e => setProtein(e.target.checked)} />Protein reminders</label>
        {phone && <>
          {(water || protein) && (water !== state.waterAlerts || protein !== state.proteinAlerts
            ? <p>Save your changes to update {phoneName()} notifications.</p>
            : !(water && totals.water < totals.waterGoal || protein && totals.protein < totals.goal)
              ? <p>🎉 All enabled goals reached. Reminders return tomorrow.</p>
            : !blocked && <button type="button" className="nd-test" onClick={test} disabled={busy || checking}>
              {checking ? 'Checking…' : 'Test notifications now'}
            </button>)}
          {result && <p role="status">{result}</p>}
        </>}
      </>}
      <div>
        <b>{medicinesOnly ? 'Add a daily reminder' : 'Medicines'}</b>
        <div className="nd-med-presets">
          {medicinePresets.map(preset => {
            const index = names.findIndex(value => value.trim().toLowerCase() === preset.toLowerCase())
            return <button key={preset} type="button" aria-label={preset} aria-pressed={index >= 0}
              disabled={index < 0 && freeSlot < 0 && names.length >= 8}
              onClick={() => togglePreset(preset, index)}>
              <Icon name={index >= 0 ? 'checkCircle' : 'plus'} />{preset}
            </button>
          })}
        </div>
        <p>Choose a name or type your own. Marking a medicine taken won’t change your food or RDA totals.</p>
      </div>
      <label>Daily medication reminder
        <input value={name} placeholder="Medication name" maxLength={64} autoComplete="off"
          onChange={e => setName(e.target.value)} />
      </label>
      {extraNames.map((value, i) => <label key={i}>Daily reminder {i + 2}
        <input value={value} placeholder="Reminder name" maxLength={64} autoComplete="off"
          onChange={e => setExtraNames(extraNames.map((n, j) => i === j ? e.target.value : n))} />
      </label>)}
      {extraNames.length < 7 && <button type="button" className="nd-create" onClick={() => setExtraNames([...extraNames, ''])}>
        <Icon name="plus" />Add another reminder
      </button>}
      <p>Clear a name and save to remove it. Mark each reminder taken to hide it until tomorrow.</p>
      {name.trim() !== state.name && health.done && name.trim() && <p>Changing the name starts a new reminder for today.</p>}
      {phone && !blocked && <button type="button" className="nd-settings-link" onClick={health.settings}>Open {phoneName()} notification settings</button>}
      {error && <p role="alert">{error}</p>}
      <button className="nd-primary" type="submit" disabled={busy}>{medicinesOnly ? 'Save medicines' : 'Save notifications'}</button>
    </form>
  </>
}
