import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'
import { platformNow } from '../lib/platform-now.js'
import { openYouTubeVideo, playOnIPhone } from '../lib/youtube.js'

// No iframe, thumbnail or YouTube request until the user chooses to watch. The card says where the
// video comes from, because that tap is the moment Google sees the phone's address
// (website/privacy.html). The player is youtube-nocookie.com, the only frame host the web image's
// CSP allows (web/Dockerfile). It asks for the origin as its referrer itself: the instance's page
// policy is same-origin, and YouTube's embed refuses to play without one (Error 153).
//
// The iPhone player supplies the bundle ID as its referrer in a separate WKWebView.
export default function YouTubeVideo({ videoId, videos, select, compact, mini, label, creator, seconds, focus, cue, autoPlay = false }) {
  // ExerciseVideos keys this player by clip. Only an explicit Next tap starts
  // it on mount, so closing the player survives later set edits and re-renders.
  const [playing, setPlaying] = useState(autoPlay)
  useEffect(() => {
    if (!playing) return
    const stop = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', stop)
    return () => document.removeEventListener('visibilitychange', stop)
  }, [playing])
  const inline = platformNow() !== 'ios'
  const open = e => {
    e.stopPropagation()
    openYouTubeVideo(videoId, seconds)
  }
  return <div className={'youtube-video' + (compact ? ' compact' : '') + (seconds ? ' is-short' : '')} data-swipe-ignore>
    {playing ? <>
      <iframe title={(label || t('Watch video')) + ' · YouTube'}
        src={'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&playsinline=1'}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin" />
      <div className="youtube-actions">
        <button type="button" className="btn sm" onClick={e => { e.stopPropagation(); setPlaying(false) }}>{t('Close')}</button>
        <button type="button" className="btn sm" onClick={open}>{t('Open link')} · YouTube</button>
      </div>
    </> : <button type="button" className={'exlink-card' + (mini ? ' mini' : '')}
      onClick={e => { e.stopPropagation(); if (inline) setPlaying(true); else playOnIPhone(videoId, seconds, videos, select) }}>
      <span className="exlink-icon"><Icon name="play" /></span>
      <span className="exlink-meta"><span className="exlink-title">{label || t('Watch video')}</span>
        {focus && <span className="short-focus">{focus}</span>}
        {cue && <span className="short-cue">{cue}</span>}
        {creator && <span className="exlink-sub">{creator}{seconds ? ' · ' + seconds + 's' : ''}</span>}
        {!mini && <span className="exlink-sub">{inline ? t('Plays from YouTube, and only once you tap') : globalThis.Capacitor?.isPluginAvailable?.('ExercisePlayer') ? t('Watch video') + ' · YouTube' : t('Opens in YouTube')}</span>}</span>
      <Icon name="chevronRight" className="exlink-arr" />
    </button>}
  </div>
}
