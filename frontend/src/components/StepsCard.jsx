import { useEffect, useState } from 'react'
import { platformNow } from '../lib/platform-now.js'
import { phoneSteps } from '../lib/phone-steps.js'
import './StepsCard.css'

// Phone totals stay separate from Health Connect, which may already include
// this phone as well as a watch. Only the Android foreground service counts.
let native
const number = n => n.toLocaleString()

export default function StepsCard() {
  if (platformNow() !== 'android') return null
  return <PhoneSteps />
}

function Countdown({ ms }) {
  const [left, setLeft] = useState(Math.ceil(ms / 1000))
  useEffect(() => {
    const end = Date.now() + ms
    const update = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [ms])
  return <strong>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} until your walk</strong>
}

function PhoneSteps() {
  const [data, setData] = useState(null)
  const [pending, setPending] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let closed = false, subscription
    const update = state => { if (!closed) setData(state) }
    const refresh = () => {
      if (native && !document.hidden) native.status().then(update).catch(() => {})
    }
    async function connect() {
      native = await phoneSteps()
      if (closed || !native) return
      subscription = await native.addListener('change', update)
      if (closed) return subscription.remove()
      document.addEventListener('visibilitychange', refresh)
      refresh()
    }
    connect().catch(() => {})
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', refresh)
      subscription?.remove()
    }
  }, [])

  async function run(method, params) {
    setError('')
    setPending(true)
    try {
      const state = await native[method](params)
      if (state) setData(state)
      if (method === 'setGoal') setDraft('')
    } catch (e) {
      setError(e?.message || 'Could not update the step counter. Please try again.')
    } finally { setPending(false) }
  }

  if (!data) return null
  if (!data.supported) return <details className="card phone-steps">
    <summary>Phone step counter unavailable</summary>
    <p>This phone has no compatible step sensor. If you use a watch, check Health Connect in Settings.</p>
  </details>
  const { today, days, goal, running, starting, problem, started } = data
  const count = days[today] || 0
  const busy = pending || starting
  const fraction = Math.min(1, count / goal)
  const history = Object.entries(days).sort(([a], [b]) => a.localeCompare(b))
  const max = Math.max(goal, ...Object.values(days))
  const valid = /^\d+$/.test(draft) && Number(draft) >= 1 && Number(draft) <= 100000
  return <section className="card phone-steps" aria-label="Phone step counter">
    <div className="steps-head">
      <svg className="steps-ring" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
        <circle cx="32" cy="32" r="28" pathLength="100" strokeDasharray={fraction * 100 + ' 100'} transform="rotate(-90 32 32)" />
        <path d="M26 23c-5 0-7 6-5 13l1 3 8-2v-5c0-5-1-9-4-9zm-3 19 7-2 .6 3a3.6 3.6 0 0 1-7 1.6zm15-25c-4 0-6 5-6 10v4l8 2 1-3c2-7 2-13-3-13zm-6 17 7 2-.7 3a3.6 3.6 0 0 1-7-1.6z" />
      </svg>
      <div className="steps-metric">
        <span>Steps today</span>
        <div><strong>{number(count)}</strong> / {number(goal)}</div>
        <small>{starting ? 'Starting…' : running ? 'Counting on this phone' : started ? 'Paused' : 'Phone sensor'}</small>
      </div>
      <button type="button" disabled={busy} className="steps-button"
        onClick={() => run(running ? 'pauseCounting' : 'begin')}>
        {running ? 'Pause' : started && !problem ? 'Resume' : 'Start'}
      </button>
    </div>
    {!started && <p>Allow physical activity and notifications to count steps in the background, even with the screen off. No GPS needed.</p>}
    {running && <p>{count >= goal ? 'Daily goal reached' : number(goal - count) + ' steps to your goal'} · {Math.floor(fraction * 100)}%</p>}
    {data.walkLeft > 0 && <div className="focus-walk" role="status">
      <strong>{number(data.walkLeft)} steps left in your walk</strong>
      <progress aria-label="Walk progress" max="1000" value={1000 - data.walkLeft} />
    </div>}
    {problem && <div role="status">
      {problem === 'permission' ? <>
        <p>Allow physical activity and notifications, including Daily steps. Then tap Start.</p>
        <button type="button" className="steps-link" onClick={() => run('openSettings')}>Open Android settings</button>
      </> : <p>{problem === 'sensor' ? 'The step sensor did not respond.' : 'Android interrupted step tracking.'} Tap Start to try again.</p>}
    </div>}
    {error && <p role="alert">{error}</p>}
    {(running || data.walkLeft > 0) && <div className="walk-break">
      {data.walkMs > 0 ? <Countdown ms={data.walkMs} /> : data.walkLeft > 0
        ? <span>1,000-step walk</span> : <span>Walk reminder<small>10 minutes, then 1,000 new steps</small></span>}
      <button type="button" className="steps-button" disabled={busy}
        onClick={() => run('walkTimer', { cancel: Boolean(data.walkLeft || data.walkMs) })}>
        {data.walkLeft || data.walkMs ? 'Cancel' : 'Start timer'}
      </button>
    </div>}
    <details>
      <summary>Last 7 days &amp; daily goal</summary>
      <div className="steps-week">
        {history.map(([date, value]) => {
          const day = new Date(date + 'T12:00:00')
          return <div key={date} aria-label={day.toLocaleDateString() + ' · ' + number(value) + ' steps'}>
            <span>{number(value)}</span>
            <div className="steps-track"><i style={{ height: value / max * 100 + '%' }} /></div>
            <span>{today === date ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
          </div>
        })}
      </div>
      <form onSubmit={e => { e.preventDefault(); if (valid) run('setGoal', { goal: Number(draft) }) }}>
        <label>Daily step goal
          <input className="input" inputMode="numeric" maxLength={6} placeholder={String(goal)}
            value={draft} onChange={e => setDraft(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || !valid} className="steps-button">Save</button>
      </form>
      {draft && !valid && <p role="alert">Choose a whole number from 1 to 100,000.</p>}
      <p>Counting starts automatically after permissions are granted. Android may deliver steps in batches. The app tries to resume after a restart unless paused. Totals stay on this phone, separate from Health Connect.</p>
    </details>
  </section>
}
