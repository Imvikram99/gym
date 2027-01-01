import { useEffect, useRef, useState } from 'react'
import { itemQuestion, readItem } from '../lib/item-assist.js'
import { offlineBuild } from '../lib/build-caps.js'
import Icon from './Icon.jsx'
import './ItemAssist.css'

const apps = [['Gemini', 'https://gemini.google.com/app'], ['ChatGPT', 'https://chatgpt.com/'], ['Meta AI', 'https://www.meta.ai/']]

export default function ItemAssist({ name, options, apply, shared }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState('')
  const [manual, setManual] = useState(false)
  const [provider, setProvider] = useState(null)
  const [busy, setBusy] = useState(false)
  const [filled, setFilled] = useState(!!shared)
  const request = useRef(null)
  const question = itemQuestion(name, options)
  useEffect(() => {
    if (!open || import.meta.env.VITE_MOBILE !== '1' || offlineBuild()) return
    let closed = false
    import('../lib/coach-local.js').then(m => m.itemProvider()).then(p => {
      if (!closed) setProvider(p)
    }).catch(() => {})
    return () => { closed = true }
  }, [open])
  useEffect(() => () => { request.current?.abort() }, [name, open])
  useEffect(() => {
    function receive(event) {
      if (!open || event.detail.kind !== (options ? 'exercise' : 'food')) return
      event.preventDefault()
      apply(event.detail.item)
      setFilled(true)
      setOpen(false)
      setReply('')
      setMessage('')
    }
    window.addEventListener('gym:shared-item', receive)
    return () => window.removeEventListener('gym:shared-item', receive)
  }, [open, options, apply])
  if (offlineBuild()) return null

  function fill(text) {
    try {
      const item = readItem(text, options)
      apply(item)
      setFilled(true)
      setOpen(false)
      setMessage('')
      setReply('')
      setCopied('')
    } catch (error) { setMessage(error.message) }
  }

  async function copy() {
    setMessage('')
    try {
      await navigator.clipboard.writeText(question)
      setCopied(question)
      setManual(false)
    } catch {
      setManual(true)
      setMessage('Select and copy the question below.')
    }
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      setReply(text.slice(0, 12000))
      fill(text)
    } catch { setMessage('Paste the reply into the box, then tap Fill details.') }
  }

  async function lookup() {
    if (import.meta.env.VITE_MOBILE !== '1') return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setMessage('')
    try {
      const { lookupItem } = await import('../lib/coach-local.js')
      const result = await lookupItem(question, provider, controller.signal)
      if (!controller.signal.aborted) fill(result)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message)
    } finally { setBusy(false) }
  }

  return <div className="item-assist">
    <button type="button" className="ia-toggle" aria-expanded={open} onClick={() => { setMessage(''); setOpen(!open) }}>
      <Icon name="sparkles" size={18} />{open ? 'Close AI helper' : 'Fill with AI'}
    </button>
    {filled && !open && <p role="status">{options ? 'Check the muscles, equipment and cues before saving.' : 'AI estimate · Check the serving and nutrients before saving.'}</p>}
    {open && <div className="ia-body">
      {!name.trim() && <p>{options ? 'Enter an exercise above, including its equipment.' : 'Enter the food and amount above, like “1 bowl of homemade rajma, 180 g”.'}</p>}
      {provider && <><button type="button" className="ia-main" disabled={!name.trim() || busy} onClick={lookup}>
        {busy ? 'Filling…' : 'Ask ' + provider.name}
      </button>
      <p>Sends only your entry and field instructions to {provider.host || provider.name}. Uses one Coach request. API charges may apply.</p></>}
      <b>1 · Ask in your chat app</b>
      <button className="ia-main" type="button" disabled={!name.trim() || busy} onClick={copy}>
        {copied === question ? 'Question copied ✓' : 'Copy question'}
      </button>
      {manual && <textarea aria-label="Question to copy" readOnly rows={4} onFocus={e => e.target.select()} value={question} />}
      <div className="ia-links">{apps.map(([title, url]) => <a key={title} href={url} target="_blank" rel="noopener noreferrer">{title} ↗</a>)}</div>
      <p>Paste the question into a chat. Copy the whole answer and come back here.{globalThis.Capacitor?.isPluginAvailable?.('SharedItem') && ' Or share the answer as text to Gym PPL.'}</p>
      <b>2 · Import the answer</b>
      <textarea rows={2} aria-label="AI reply" placeholder="Paste the reply here" maxLength={12000}
        value={reply} onChange={e => { setReply(e.target.value); setMessage('') }} />
      <button type="button" className="ia-main" disabled={busy} onClick={() => reply.trim() ? fill(reply) : paste()}>
        {reply.trim() ? 'Fill details' : 'Paste reply & fill'}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>}
  </div>
}
