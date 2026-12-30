import { isCustomEx } from './exercises.ts'
import { youtubeId, youtubeLinks } from './youtube.js'

// One named file per exercise. A routine references the catalogue ID, so the
// same lift in two plans shares its videos even after a rename or reordering.
const files = import.meta.glob('../exercise-videos/*.json', { eager: true, import: 'default' })
export const videoBundles = new Map(Object.values(files).map(bundle => [bundle.exerciseId, bundle]))

export function exerciseVideos(ex, saved, notes) {
  const videos = []
  const seen = new Set([youtubeId(ex.url)])
  const include = (clip, personal = false) => {
    const id = youtubeId(clip?.url)
    if (!id || seen.has(id)) return
    seen.add(id)
    const short = !personal && clip.kind ? { kind: clip.kind, seconds: clip.seconds } : {}
    videos.push({ id, label: String(clip.label || 'Video'), creator: clip.creator, personal, ...short })
  }
  if (!isCustomEx(ex)) {
    for (const clip of videoBundles.get(ex.id)?.videos || []) include(clip)
  }
  if (Array.isArray(saved?.videos)) {
    for (const clip of saved.videos) include(clip, true)
  }
  for (const url of youtubeLinks(notes)) include({ url, label: 'Routine notes' })
  return videos
}

export function saveExerciseVideo(s, ex, id, label) {
  const saved = s.exerciseVideos?.[ex.id]
  if (exerciseVideos(ex, saved).some(video => video.id === id)) return
  const videos = Array.isArray(saved?.videos) ? saved.videos : []
  const clip = { label: label.trim() || 'My video', url: 'https://www.youtube.com/watch?v=' + id }
  s.exerciseVideos ??= {}
  s.exerciseVideos[ex.id] = { name: ex.n, videos: [...videos, clip], _ts: Date.now() }
}

export function removeExerciseVideo(s, ex, id) {
  const saved = s.exerciseVideos?.[ex.id]
  if (!Array.isArray(saved?.videos)) return
  saved.videos = saved.videos.filter(clip => youtubeId(clip?.url) !== id)
  saved._ts = Date.now()
}
