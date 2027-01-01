import { useEffect, useState } from 'react'
import { Row, Section } from '../components/ui.jsx'
import { askBackgroundLocation, askForegroundLocation, gymPermissions, homeBrightness, openAppSettings } from '../lib/gym-reminder.js'
import { notificationSettings } from '../lib/daily-health.js'
import { t } from '../lib/i18n.js'
import { platformNow } from '../lib/platform-now.js'

export default function HomeBrightness() {
  const ios = platformNow() === 'ios'
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let closed = false
    async function read() {
      if (document.hidden || busy) return
      try {
        const next = await homeBrightness()
        if (!closed) setState(next)
      } catch {
        if (!closed) setError('Could not read brightness. Check that the latest app update is installed.')
      }
    }
    read()
    document.addEventListener('visibilitychange', read)
    window.addEventListener('focus', read)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', read)
      window.removeEventListener('focus', read)
    }
  }, [busy])

  async function change(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (action === 'enable' || action === 'retry') {
        let p = await gymPermissions()
        if (p?.location !== 'granted') p = await askForegroundLocation()
        if (p?.location !== 'granted') throw new Error('Allow precise location, then try again.')
        if (p.background !== 'granted') p = await askBackgroundLocation()
        if (p?.background !== 'granted') throw new Error(ios ? 'Choose Always and enable Precise Location in iPhone settings, then try again.' : 'Choose “Allow all the time” in Android location permissions, then try again.')
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        let n = await LocalNotifications.checkPermissions()
        if (n.display !== 'granted') n = await LocalNotifications.requestPermissions()
        if (n.display !== 'granted') throw new Error('Allow notifications for Gym PPL, then try again.')
      }
      const next = await homeBrightness(action)
      setState(next)
      if (next.enabled && !next.ready) setError('Turn on location services and check location access.')
    } catch (e) {
      setError(e.message === 'no fix' ? 'No recent location. Try again near a window.' : e.message || 'Try again in a moment.')
    } finally { setBusy(false) }
  }

  const enabled = state?.enabled
  const status = !state ? 'Checking…' : !enabled ? 'Off' : !state.ready || !state.notifications ? 'Paused'
    : state.inside ? 'Near home' : 'Outside or waiting for location'
  const reading = !state || state.percent < 0 ? 'Unavailable' : state.calibrated
    ? (state.aboveMarker ? '≥25%' : '<25%') : (state.exact ? '' : '≈') + state.percent + '%'
  return <Section title="Home brightness" footer={(ios ? "iPhone checks brightness while Gym PPL is active and when iOS reports a home arrival. " : "") + (enabled
    ? 'Alerts at 25% or higher within about 100 m of home. Location updates may be delayed. Turning this off erases the saved location.'
    : 'Set this up while at home. Gym PPL uses precise location in the background to alert you at 25% brightness or higher within about 100 m. Your home stays on this phone.')}>
    <Row title={t('Screen brightness')} icon="sunrise" iconTint="var(--orange)" value={reading}
      subtitle={busy ? 'Checking…' : status} />
    {!busy && state && !enabled && <Row title="Set current location as home" icon="mapPin" iconTint="var(--green)"
      subtitle="Enable brightness alerts" onClick={() => change('enable')} />}
    {enabled && !busy && !state.ready && <Row title="Retry location access" onClick={() => change('retry')} />}
    {enabled && !busy && !state.exact && <Row title={state.calibrated ? 'Recalibrate 25% threshold' : 'Calibrate 25% threshold'}
      subtitle="The reading is an estimate. Set your phone’s slider to 25%, then tap here to save that level."
      onClick={() => change('calibrate')} />}
    {enabled && !busy && <Row title="Turn off and forget home" danger onClick={() => change('disable')} />}
    {error && <p role="alert">{error} <button type="button" className="btn sm" onClick={openAppSettings}>
      Open {ios ? 'iPhone' : 'Android'} app settings
    </button></p>}
    {state && !state.notifications && (enabled || error) &&
      <Row title="Open notification settings" onClick={notificationSettings} />}
  </Section>
}
