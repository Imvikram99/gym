import { useEffect, useState } from 'react'
import { phoneSteps } from '../lib/phone-steps.js'
import './AppLimits.css'

function Controls() {
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState([])
  const [daily, setDaily] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let closed = false, initial = true, subscription
    async function refresh() {
      if (closed || document.hidden) return
      try {
        const { plugin } = await phoneSteps()
        const next = await plugin.focusStatus()
        if (closed) return
        setData(next)
        if (initial) {
          setSelected(next.selected)
          setDaily(next.daily)
          initial = false
        }
      } catch { if (!closed) setError('Update Gym PPL to use app limits.') }
    }
    refresh()
    phoneSteps().then(async ({ plugin }) => {
      if (!plugin || closed) return
      subscription = await plugin.addListener('change', refresh)
      if (closed) subscription.remove()
    }).catch(() => {})
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      closed = true
      subscription?.remove()
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  async function save(clear = false) {
    setBusy(true)
    setError('')
    try {
      const { plugin } = await phoneSteps()
      if (!clear && !daily && !data.steps) {
        const status = await plugin.begin()
        if (!status.running && !status.starting) {
          setError('Allow physical activity and notifications in Android settings to use Walk to unlock.')
          return
        }
      }
      const next = await plugin.configureFocus({ selected: clear ? [] : selected, daily })
      setData(next)
      setSelected(next.selected)
      if (!clear && !next.connected) await plugin.focusAccess()
    } catch (e) { setError(e.message || 'Could not save your app limits.') }
    finally { setBusy(false) }
  }

  if (!data) return <p role="status">{error || 'Loading app limits…'}</p>
  const enabled = data.selected.length > 0
  const ready = enabled && data.connected && (data.daily || data.steps)
  const changed = data.daily !== daily || selected.length !== data.selected.length ||
    selected.some(id => !data.selected.includes(id))
  return <div className="focus-controls">
    {enabled && <strong role="status">{!data.connected ? 'Finish setup in Android Accessibility'
      : !data.daily && !data.steps ? 'Paused · Resume your step counter'
      : data.daily ? 'Daily timer on' : data.remaining > 0
        ? data.remaining.toLocaleString() + ' steps left to unlock' : 'Walk to unlock on'}</strong>}
    <div className="focus-mode" role="group" aria-label="Unlock rule">
      <button type="button" aria-pressed={!daily} onClick={() => setDaily(false)}>Walk to unlock</button>
      <button type="button" aria-pressed={daily} onClick={() => setDaily(true)}>Daily timer</button>
    </div>
    <p>{daily ? 'Each selected app gets 10 minutes in total per day. Resets at local midnight.'
      : 'Use selected apps for 10 continuous minutes, then walk 1,000 new steps to unlock them all. Leaving the group or turning off the screen resets an unfinished timer.'}</p>
    <div className="focus-apps">
      {Object.entries(data.choices).map(([id, name]) => <label key={id}>
        <input type="checkbox" checked={selected.includes(id)} onChange={e => setSelected(
          e.target.checked ? [...selected, id] : selected.filter(value => value !== id))} />
        <span>{name}{daily && data.used[id] > 0 && <small>{Math.floor(data.used[id] / 60000)} / 10 min</small>}</span>
      </label>)}
    </div>
    <p>Android Accessibility lets Gym PPL see which app opens and return you to Home when a limit applies. It uses app names only. Your selections and timers stay on this phone.</p>
    {!data.connected && <p>In Android Accessibility, turn on <b>Gym PPL app limits</b>. You can turn it off there anytime.</p>}
    {!daily && !data.supported && <p role="alert">Walk to unlock needs a phone step sensor.</p>}
    {error && <p role="alert">{error}</p>}
    {(changed || !ready) && <button type="button" className="focus-save" onClick={() => save()}
      disabled={busy || !selected.length || (!daily && !data.supported)}>
      {!data.connected ? 'Save and open Accessibility' : !daily && !data.steps ? 'Resume steps and save' : 'Save limits'}
    </button>}
    {enabled && <button type="button" disabled={busy} className="focus-clear" onClick={() => save(true)}>Turn off app limits</button>}
  </div>
}

export default function AppLimits() {
  const [open, setOpen] = useState(false)
  return <details className="focus-details" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>App limits · Walk to unlock</summary>
    {open && <Controls />}
  </details>
}
