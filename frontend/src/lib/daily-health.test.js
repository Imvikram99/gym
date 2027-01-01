// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { configureHealth, dailyTotals, setTaken, syncHealth, testHealthAlerts } from './daily-health.js'
import { localDay } from './food-log.js'

const mock = vi.hoisted(() => ({ android: false, sync: vi.fn(), configure: vi.fn(), taken: vi.fn(), testIntake: vi.fn() }))
vi.mock('./platform-now.js', () => ({ platformNow: () => mock.android ? 'android' : mock.ios ? 'ios' : null }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: name => name === 'DailyHealth' },
  registerPlugin: () => mock,
}))
afterEach(() => {
  localStorage.clear()
  mock.ios = false
  mock.android = false
  vi.useRealTimers()
})

const diary = {
  group: 'women', activity: 'Moderate', custom: { protein: 90, water: 2200 },
  days: { today: [{ id: 'ASC056', qty: 2 }], yesterday: [{ id: 'ASC096', qty: 4 }] },
  water: { today: [250, 325], yesterday: [500] },
}
describe('daily notification bridge', () => {
  it('sends the current day without exposing food details', () => {
    expect(dailyTotals('guest', diary, 'today')).toEqual({
      owner: 'guest', date: 'today', protein: 134, goal: 900, water: 575, waterGoal: 2200,
      rda: expect.stringMatching(/^Protein 29% .*Fibre .*Calcium .*\nIron .*Magnesium .*\nZinc .*Vitamin C /),
    })
    expect(dailyTotals('guest', { ...diary, custom: {} }, 'tomorrow'))
      .toMatchObject({ protein: 0, goal: 460, water: 0, waterGoal: 2000 })
    expect(dailyTotals('', diary, 'today')).toEqual({ owner: '', date: 'today' })
  })

  it('checks both actual Android cards for the active profile', async () => {
    mock.android = true
    mock.testIntake.mockResolvedValue({ water: true, protein: false })
    expect(await testHealthAlerts('guest')).toEqual({ water: true, protein: false })
    expect(mock.testIntake).toHaveBeenCalledWith({ owner: 'guest' })
  })

  it('saves the two notification preferences independently of steps', async () => {
    mock.android = true
    await configureHealth('guest', 'Morning', false, true)
    expect(mock.configure).toHaveBeenCalledWith({
      owner: 'guest', name: 'Morning', waterAlerts: false, proteinAlerts: true,
    })
    await configureHealth('guest', '', true, false)
    expect(mock.configure).toHaveBeenLastCalledWith({
      owner: 'guest', name: '', waterAlerts: true, proteinAlerts: false,
    })
  })

  it.each(['ios', 'android'])('sends totals to %s and uses its completion state', async platform => {
    mock[platform] = true
    const date = localDay()
    const status = { owner: 'guest', revision: 'v2', name: 'Evening', takenDay: date }
    mock.sync.mockResolvedValue(status)
    expect(await syncHealth('guest', diary)).toEqual(status)
    expect(mock.sync).toHaveBeenCalledWith(dailyTotals('guest', diary, date))
    await setTaken(status, false, date)
    expect(mock.taken).toHaveBeenCalledWith({ revision: 'v2', date, taken: false })
    expect(localStorage.length).toBe(0)
  })

  it('keeps completion per profile, can undo and resets on a new day or edited reminder', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 55))
    const initial = await configureHealth('guest', 'Morning', false, false)
    const today = localDay()
    expect((await setTaken(initial, true, today)).takenDay).toBe(today)
    expect((await syncHealth('another')).name).toBe('')
    expect((await configureHealth('guest', 'Morning', true, true)).takenDay).toBe(today)
    expect((await setTaken(initial, false, today)).takenDay).toBe('')
    await setTaken(initial, true, today)
    vi.advanceTimersByTime(10000)
    expect((await syncHealth('guest')).takenDay).not.toBe(localDay())
    await expect(setTaken(initial, true, today)).rejects.toThrow()
    const edit = await configureHealth('guest', 'Evening', false, false)
    expect(edit.takenDay).toBe('')
    await expect(setTaken(initial, true, localDay())).rejects.toThrow()
    expect((await configureHealth('guest', '', false, false)).name).toBe('')
  })
})

it('marks each reminder separately and rejects a stale tap after replacement', async () => {
  const day = localDay()
  const initial = await configureHealth('guest', 'Morning', true, true, ['Evening', 'Bedtime'])
  const second = { owner: 'guest', ...initial.extras[0] }
  const updated = await setTaken(second, true, day)
  expect(updated.takenDay).toBe('')
  expect(updated.extras.map(r => r.takenDay)).toEqual([day, ''])
  const next = await configureHealth('guest', 'Morning', false, true, ['Evening', ''])
  expect(next.extras[0].takenDay).toBe(day)
  await configureHealth('guest', 'Morning', true, true, ['Afternoon'])
  await expect(setTaken(second, false, day)).rejects.toThrow()
  expect((await syncHealth('another')).extras).toBeUndefined()
})
