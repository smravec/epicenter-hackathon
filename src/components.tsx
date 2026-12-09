import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons'
import type { Occurrence, Priority, Transcript } from './types'
import { LANGUAGES, languageLabel } from './lib/languages'

/** The intro under a page's title. The title itself is shown in the top bar (see TITLES in App.tsx); `title` names the page here for readers. */
export function PageHeader({ sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  if (!sub && !children) return null
  return (
    <header className="page-header">
      <div>{sub && <p className="muted">{sub}</p>}</div>
      {children && <div className="header-actions">{children}</div>}
    </header>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

const pct = (n: number) => `${Math.round(n * 100)}%`

export function PriorityMeter({ p, compact }: { p: Priority; compact?: boolean }) {
  const parts: [string, number, string][] = [
    ['Domain fit', p.domainFit, 'How well it fits the topics of all your calls'],
    ['Frequency', p.frequency, 'How often you could have used it'],
    ['Improvement', p.weakness, 'How much better it is than the wording you used'],
  ]
  return (
    <div className={compact ? 'priority compact' : 'priority'}>
      <div className="score" title="Priority score, 0–100">
        {p.score}
      </div>
      {!compact && (
        <dl className="bars">
          {parts.map(([label, v, hint]) => (
            <div key={label} title={hint}>
              <dt>{label}</dt>
              <dd>
                <span className="bar">
                  <span style={{ width: pct(v) }} />
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export function Quote({ text, mark, tone = 'weak' }: { text: string; mark: string; tone?: 'weak' | 'good' }) {
  const i = text.toLowerCase().indexOf(mark.toLowerCase())
  if (i < 0) return <q>{text}</q>
  return (
    <q>
      {text.slice(0, i)}
      <mark className={tone}>{text.slice(i, i + mark.length)}</mark>
      {text.slice(i + mark.length)}
    </q>
  )
}

export function Evidence({ occ, transcripts, max = 2 }: { occ: Occurrence[]; transcripts: Transcript[]; max?: number }) {
  const title = (id: string) => transcripts.find((t) => t.id === id)?.title ?? 'Removed call'
  return (
    <ul className="evidence">
      {occ.slice(0, max).map((o, i) => (
        <li key={i}>
          <Quote text={o.quote} mark={o.weak} />
          <span className="src">
            {title(o.transcriptId)} {o.time && `· ${o.time}`}
          </span>
        </li>
      ))}
      {occ.length > max && <li className="more">+{occ.length - max} more</li>}
    </ul>
  )
}

export function relTime(ts: number, now: number) {
  const d = Math.round((ts - now) / 60_000)
  if (d <= 0) return 'due now'
  if (d < 60) return `in ${d} min`
  return `in ${Math.round(d / 60)} h`
}

export function dateTime(ts: number) {
  return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Every language BetterSaid offers, by English name, with the language's own name beside it. */
export function LanguageSelect({ value, onChange, id, className = 'auto' }: { value: string; onChange: (code: string) => void; id?: string; className?: string }) {
  return (
    <select id={id} className={className} value={value} onChange={(e) => onChange(e.target.value)}>
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {languageLabel(l)}
        </option>
      ))}
    </select>
  )
}

/** A small confirmation pop-up: Escape or the backdrop cancels. */
export function ConfirmDialog({ title, body, confirm, onConfirm, onCancel }: { title: string; body: ReactNode; confirm: string; onConfirm: () => void; onCancel: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return createPortal(
    <div className="confirm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <span className="confirm-icon" aria-hidden="true">
          <Icon name="trash" size={22} />
        </span>
        <h2 id="confirm-title">{title}</h2>
        <div className="muted">{body}</div>
        <div className="confirm-actions">
          <button className="ghost" onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button className="danger-btn" onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
