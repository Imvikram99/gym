// @vitest-environment happy-dom
import { it } from 'vitest'
import { verifyPhoneReminders } from './verify-phone-reminders.jsx'

// Each platform needs a fresh Capacitor registry, which lives for the whole module.
it('tests nutrition and steps through the real ios Capacitor proxy', () => verifyPhoneReminders('ios'))
