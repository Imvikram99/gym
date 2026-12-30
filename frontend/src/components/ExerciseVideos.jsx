import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { exerciseVideos, removeExerciseVideo, saveExerciseVideo } from '../lib/exercise-videos.js'
import { exerciseNameFor, t } from '../lib/i18n.js'
import { openYouTubeVideo, youtubeId } from '../lib/youtube.js'
import { platformNow } from '../lib/platform-now.js'
import { liftCoaching } from '../lib/push-pull-legs.js'
import { offlineBuild } from '../lib/build-caps.js'
import { mediaOf, cleanUrl } from '../lib/media-refs.js'
import { mediaSourceOf } from '../lib/exercises.ts'
import Media from './Media.jsx'
import YouTubeVideo from './YouTubeVideo.jsx'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'
import './ExerciseVideos.css'

const shortLabels = { form: 'Form', mistakes: 'Mistakes', muscles: 'Muscles' }

function AddVideo({ ex, notes, onAdded, close }) {
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const submit = event => {
    event.preventDefault()
    const id = youtubeId(url.trim())
    if (!id) return setError('Paste a YouTube video or Shorts link.')
    const store = useStore.getState()
    const videos = exerciseVideos(ex, store.S.exerciseVideos?.[ex.id], notes)
    if (id === youtubeId(ex.url) || videos.some(clip => clip.id === id)) {
      return setError('This exercise already has that video.')
    }
    store.update(s => saveExerciseVideo(s, ex, id, label))
    onAdded(id)
    close()
  }
  return <form className="add-exercise-video" onSubmit={submit}>
    <h3>Add video</h3>
    <strong>{exerciseNameFor(ex)}</strong>
    <label>YouTube link
      <input className="input" inputMode="url" autoCapitalize="none" autoCorrect="off" autoFocus
        placeholder="https://youtube.com/shorts/…" maxLength={2048} value={url}
        onChange={e => { setUrl(e.target.value); setError('') }} />
    </label>
    {error && <span role="alert">{error}</span>}
    <label>Video label (optional)
      <input className="input" placeholder="Common mistakes, Hindi, setup…" maxLength={60}
        value={label} onChange={e => setLabel(e.target.value)} />
    </label>
    <Button type="submit" variant="primary" disabled={!url.trim()}>Save video</Button>
    <Button type="button" variant="ghost" onClick={close}>{t('Cancel')}</Button>
  </form>
}

// Keyed by exercise at both call sites. Only the selected player is mounted,
// and the exercise index and set inputs always belong to the parent workout.
export default function ExerciseVideos({ ex, notes, thumbnail, showCoaching = true, ...props }) {
  const [selection, setSelection] = useState({ id: null })
  const select = id => setSelection({ id })
  const size = useStore(s => s.S.gifSize)
  const saved = useStore(s => s.S.exerciseVideos?.[ex.id])
  if (offlineBuild() || ex.missing || (props.minimizable && size === 'off')) {
    return thumbnail ? null : <Media ex={ex} notes={notes} {...props} />
  }
  const hasDemo = !!(ex.gif || mediaOf(ex) || cleanUrl(ex.url) || mediaSourceOf(ex))
  const videos = exerciseVideos(ex, saved, notes)
  // null is openGym's own demo, including a personal photo or custom exercise.
  if (hasDemo) videos.unshift({ id: null, label: 'Demo' })
  const index = Math.max(0, videos.findIndex(clip => clip.id === selection.id))
  const clip = videos[index]
  const playNext = () => {
    const next = videos[index + 1]
    if (!next?.id) return
    // Keep the iPhone handoff inside the tap so it counts as a user action.
    const external = platformNow() === 'ios'
    if (external) openYouTubeVideo(next.id, next.seconds)
    setSelection({ id: next.id, autoPlay: !external })
  }
  const shorts = videos.filter(video => video.kind)
  const coaching = showCoaching && clip?.kind && liftCoaching(ex.id)
  const add = () => useUI.getState().openSheet(close =>
    <AddVideo ex={ex} notes={notes} close={close} onAdded={select} />)
  const remove = () => {
    useStore.getState().update(s => removeExerciseVideo(s, ex, clip.id))
    select(videos[index - 1]?.id || null)
    useUI.getState().toast('Video removed', {
      action: t('Undo'),
      onAction: () => useStore.getState().update(s => saveExerciseVideo(s, ex, clip.id, clip.label)),
    })
  }
  return <div className="exercise-videos">
    {shorts.length > 0 && <div className="clip-shortcuts" data-swipe-ignore role="group" aria-label="YouTube Shorts">
      {shorts.map(video => <button key={video.id} type="button" aria-pressed={video.id === clip.id}
        onClick={() => select(video.id)}>
        {shortLabels[video.kind]} <span>{video.seconds}s</span>
      </button>)}
    </div>}
    {clip?.id
      ? <YouTubeVideo key={clip.id} videoId={clip.id} compact={props.compact || thumbnail}
          autoPlay={selection.id === clip.id && selection.autoPlay}
          label={clip.label} creator={clip.creator} seconds={clip.seconds}
          focus={coaching?.focus} cue={clip.kind === 'mistakes' && coaching?.cue} />
      : !thumbnail && <Media ex={ex} {...props} />}
    <div data-swipe-ignore={videos.length > 1 || undefined} className="clip-nav" role="group" aria-label={exerciseNameFor(ex) + ' videos'}>
      {videos.length > 1 && <>
        <button type="button" aria-label="Previous video" disabled={index === 0}
          onClick={() => select(videos[index - 1].id)}><Icon name="chevronLeft" />Back</button>
        <span className="clip-position" aria-live="polite">
          <strong>{clip.label}</strong>{index + 1} / {videos.length}
        </span>
        <button type="button" aria-label="Next video" title="Play next YouTube video" disabled={index === videos.length - 1}
          onClick={playNext}>Next<Icon name="play" /></button>
      </>}
      <button type="button" className="clip-add" aria-label="Add video" title="Add video" onClick={add}>
        <Icon name="plus" />{videos.length <= 1 && 'Add video'}
      </button>
      {clip?.personal && <button type="button" aria-label="Remove video" title="Remove video" onClick={remove}><Icon name="trash" /></button>}
    </div>
  </div>
}
