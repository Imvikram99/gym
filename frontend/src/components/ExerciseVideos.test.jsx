// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EXIDX } from '../lib/exercises.ts'
import { switchTrainingPlan } from '../lib/training-plans.js'
import { exerciseVideos, videoBundles, saveExerciseVideo, removeExerciseVideo } from '../lib/exercise-videos.js'
import { mergeStates } from '../lib/sync-merge.ts'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import ExerciseVideos from './ExerciseVideos.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const row = EXIDX['0027']
let host, root
beforeEach(() => {
  window.happyDOM.settings.disableIframePageLoading = true
  useStore.setState(({ S }) => ({ S: { ...S, gifSize: 'full', exerciseVideos: {},
    active: { cur: 0, entries: [{ id: row.id, sets: [{ reps: 8, weight: 45 }] }] } } }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  useUI.getState().closeAll()
  host.remove()
})
const mount = ex => act(() => root.render(<ExerciseVideos key={ex.id} ex={ex} minimizable />))
const button = label => host.querySelector('[aria-label="' + label + '"]')
const click = label => act(() => button(label).click())

it('covers every preset lift with one matching named file and distinct YouTube IDs', () => {
  const files = import.meta.glob('../exercise-videos/*.json', { eager: true, import: 'default' })
  expect(videoBundles.size).toBe(Object.keys(files).length)
  for (const [path, bundle] of Object.entries(files)) {
    const ex = EXIDX[bundle.exerciseId]
    expect(ex.n).toBe(bundle.name)
    expect(path).toContain(bundle.name.replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') + '.json')
    expect(bundle.videos.length).toBeGreaterThan(0)
    expect(exerciseVideos(ex)).toHaveLength(bundle.videos.length)
  }
  for (const plan of ['arnold', 'ronnie', 'modern', 'ppl']) {
    const s = { routines: [], week: {} }
    switchTrainingPlan(s, plan)
    for (const routine of s.routines) {
      for (const entry of routine.ex) expect(videoBundles.has(entry.id)).toBe(true)
    }
  }
})

it('covers all six PPL days with three distinct Shorts per lift and keeps the older guides', () => {
  const s = { routines: [], week: {} }
  switchTrainingPlan(s, 'ppl')
  expect(s.routines).toHaveLength(6)
  const ids = new Set(s.routines.flatMap(routine => routine.ex.map(entry => entry.id)))
  expect(ids.size).toBe(33)
  const shorts = new Set()
  for (const id of ids) {
    const videos = exerciseVideos(EXIDX[id])
    expect(videos.slice(0, 3).map(clip => clip.kind)).toEqual(['form', 'mistakes', 'muscles'])
    expect(videos[3].label).toBe('How to do it')
    for (const clip of videos.slice(0, 3)) {
      expect(clip.creator.trim()).toBeTruthy()
      expect(clip.seconds).toBeGreaterThan(0)
      expect(clip.seconds).toBeLessThanOrEqual(180)
      shorts.add(clip.id)
    }
  }
  expect(shorts.size).toBe(99)
})

it('opens shoulder press mistakes via Next and keeps navigation within the lift', () => {
  const active = structuredClone(useStore.getState().S.active)
  mount(EXIDX['0405'])
  expect(host.querySelector('.clip-shortcuts')).toBeNull()
  click('Next video')
  click('Next video')
  act(() => host.querySelector('.youtube-actions button').click())
  expect(host.textContent).toContain('Mistakes to avoid')
  expect(host.textContent).toContain('Sam Johnston · 57s')
  expect(host.textContent).toContain('Front delts')
  expect(host.textContent).toContain('Keep your ribs down')
  expect(host.querySelector('iframe')).toBeNull()
  act(() => host.querySelector('.youtube-video button').click())
  const mistakes = host.querySelector('.is-short iframe')
  expect(mistakes.src).toContain('/embed/-QqSIOAofTw?')
  click('Next video')
  expect(mistakes.isConnected).toBe(false)
  expect(host.querySelectorAll('iframe')).toHaveLength(1)
  expect(host.querySelector('iframe').src).toContain('/embed/40-9pvdcEc0?autoplay=1')
  expect(host.textContent).toContain('Muscles in motion')
  click('Previous video')
  expect(host.querySelector('iframe')).toBeNull()
  click('Previous video')
  expect(host.textContent).toContain('Quick form')
  expect(useStore.getState().S.active).toEqual(active)
})

it('steps through only the current lift, unmounts playback and leaves the workout unchanged', () => {
  const active = structuredClone(useStore.getState().S.active)
  mount(row)
  expect(button('Previous video').disabled).toBe(true)
  expect(host.querySelector('iframe')).toBeNull()
  click('Next video')
  expect(host.textContent).toContain('How to do it')
  expect(host.querySelector('iframe').src).toContain('/embed/FsK19s8eGFs?autoplay=1')
  click('Next video')
  expect(host.querySelector('iframe').src).toContain('/embed/h6vWhjv91vI?autoplay=1')
  expect(host.textContent).toContain('Common mistakes')
  click('Next video')
  expect(host.textContent).toContain('In Hindi')
  expect(host.querySelector('iframe').src).toContain('/embed/DR7ul8u8Ods?autoplay=1')
  expect(button('Next video').disabled).toBe(true)
  click('Previous video')
  expect(host.textContent).toContain('Common mistakes')
  expect(useStore.getState().S.active).toEqual(active)
  mount(EXIDX['0025'])
  expect(host.textContent).toContain('Demo')
  expect(host.textContent).not.toContain('Common mistakes')
})

it('plays Next inline on Android and stays closed after a re-render', () => {
  vi.stubGlobal('Capacitor', { getPlatform: () => 'android' })
  try {
    mount(EXIDX['0405'])
    click('Next video')
    click('Next video')
    expect(host.querySelector('iframe').src).toContain('/embed/-QqSIOAofTw?autoplay=1&playsinline=1')
    act(() => host.querySelector('.youtube-actions button').click())
    mount(EXIDX['0405'])
    expect(host.querySelector('iframe')).toBeNull()
    expect(host.textContent).toContain('Mistakes to avoid')
  } finally { vi.unstubAllGlobals() }
})

it('falls back to YouTube on older iPhone builds without the player', () => {
  vi.stubGlobal('Capacitor', { getPlatform: () => 'ios' })
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  try {
    mount(EXIDX['0405'])
    expect(open).not.toHaveBeenCalled()
    click('Next video')
    expect(open).toHaveBeenCalledExactlyOnceWith('https://www.youtube.com/shorts/k6tzKisR3NY', '_blank', 'noopener,noreferrer')
    expect(host.querySelector('iframe')).toBeNull()
    expect(host.textContent).toContain('Quick form')
  } finally {
    vi.unstubAllGlobals()
    open.mockRestore()
  }
})

it('rejects malformed and duplicate links, then adds, removes and restores a personal Short', () => {
  function Sheets() {
    const sheets = useUI(s => s.sheets)
    return sheets.map(sheet => <div key={sheet.id}>{sheet.render(() => useUI.getState().closeSheet(sheet.id))}</div>)
  }
  act(() => root.render(<><ExerciseVideos ex={row} /><Sheets /></>))
  click('Add video')
  const [link, label] = host.querySelectorAll('input')
  const enter = (input, text) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const save = () => act(() => host.querySelector('[type="submit"]').click())
  enter(link, 'https://example.com/shorts/99QhMQoxmOk')
  save()
  expect(host.querySelector('[role="alert"]').textContent).toContain('Paste a YouTube')
  enter(link, 'https://youtu.be/FsK19s8eGFs')
  save()
  expect(host.querySelector('[role="alert"]').textContent).toContain('already')
  enter(link, 'https://youtube.com/shorts/99QhMQoxmOk')
  enter(label, 'Grip setup')
  save()
  expect(host.querySelector('form')).toBeNull()
  expect(host.querySelector('.clip-position').textContent).toContain('Grip setup')
  expect(host.querySelector('iframe')).toBeNull()
  click('Remove video')
  expect(useStore.getState().S.exerciseVideos[row.id].videos).toHaveLength(0)
  act(() => useUI.getState().toastAction.run())
  expect(useStore.getState().S.exerciseVideos[row.id].videos[0].label).toBe('Grip setup')
})

it('preserves saved clips across plan changes, deduplicates notes and merges edits per exercise', () => {
  const s = { routines: [], week: {} }
  saveExerciseVideo(s, row, 'FsK19s8eGFs', 'Duplicate')
  expect(s.exerciseVideos).toBeUndefined()
  saveExerciseVideo(s, row, '99QhMQoxmOk', 'Personal')
  switchTrainingPlan(s, 'modern')
  const saved = JSON.parse(JSON.stringify(s.exerciseVideos[row.id]))
  expect(saved.name).toBe(row.n)
  expect(exerciseVideos(row, saved, 'https://youtu.be/99QhMQoxmOk')).toHaveLength(4)
  removeExerciseVideo(s, row, '99QhMQoxmOk')
  const other = { exerciseVideos: { [row.id]: { ...saved, _ts: 1 } } }
  saveExerciseVideo(other, EXIDX['0025'], '99QhMQoxmOk', 'Other lift')
  const merged = mergeStates(s, other)
  expect(merged.exerciseVideos[row.id].videos).toEqual([])
  expect(merged.exerciseVideos['0025'].videos[0].label).toBe('Other lift')
})

it('keeps the native iPhone playlist inside the current exercise and restores its final clip', async () => {
  vi.stubGlobal('Capacitor', { getPlatform: () => 'ios', isPluginAvailable: name => name === 'ExercisePlayer' })
  const play = vi.fn().mockResolvedValue({ id: '-QqSIOAofTw' })
  vi.doMock('@capacitor/core', () => ({ registerPlugin: () => ({ play }) }))
  try {
    mount(EXIDX['0405'])
    expect(play).not.toHaveBeenCalled()
    await act(async () => {
      click('Next video')
      await vi.waitFor(() => expect(play).toHaveBeenCalledOnce())
    })
    const list = exerciseVideos(EXIDX['0405']).map(v => v.id)
    expect(play).toHaveBeenCalledWith({ ids: list, index: 0 })
    expect(host.textContent).toContain('Mistakes to avoid')
    expect(host.querySelector('iframe')).toBeNull()
  } finally {
    vi.doUnmock('@capacitor/core')
    vi.unstubAllGlobals()
  }
})
