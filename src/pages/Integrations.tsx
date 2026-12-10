import { useState } from 'react'
import { useStore } from '../store'
import { PageHeader } from '../components'
import { Icon } from '../icons'
import { API, API_ENDPOINT, ASSISTANTS, ConnectDialog, GOOGLE, SourceBadge, newApiKey, type Source } from '../connect'
import type { Connection } from '../types'
import '../integrations.css'

// Integrations: where BetterSaid hears your meetings. Every connection is a demo for now:
// the consent dialog explains what would be shared, and nothing leaves the browser.

const SAMPLE_BODY = `{
  "title": "Weekly sync",
  "date": "2026-12-09T10:00:00Z",
  "speaker": "Anna Virtanen",
  "lines": [
    { "speaker": "Anna Virtanen", "time": "00:01:12", "text": "My take is that we should push the release back." },
    { "speaker": "Mikko", "time": "00:01:20", "text": "Agreed, a week should do it." }
  ]
}`

export default function Integrations() {
  const { state, dispatch } = useStore()
  const [dialog, setDialog] = useState<Source | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const conn = (id: Source['id']) => state.connections?.find((c) => c.source === id)
  const api = conn('api')

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(text)
    setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500)
  }
  const connect = (c: Connection) => dispatch({ type: 'connect', connection: c })

  const row = (s: Source) => {
    const c = conn(s.id)
    return (
      <li key={s.id} className={c ? 'is-on' : ''}>
        <SourceBadge source={s} />
        <div className="grow">
          <strong>{s.name}</strong>
          <span className="muted small">{c ? `Connected ${new Date(c.connectedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : s.blurb}</span>
        </div>
        {c ? (
          <>
            <span className="pill good">
              <Icon name="check" size={13} /> Connected
            </span>
            <button className="link danger" onClick={() => dispatch({ type: 'disconnect', source: s.id })}>
              Disconnect
            </button>
          </>
        ) : (
          <button className="soft" onClick={() => setDialog(s)}>
            Connect
          </button>
        )}
      </li>
    )
  }

  const key = api?.key ?? '—'
  const curl = `curl -X POST ${API_ENDPOINT} \\
  -H "Authorization: Bearer ${api?.key ?? '<your API key>'}" \\
  -H "Content-Type: application/json" \\
  -d @meeting.json`

  return (
    <>
      <PageHeader title="Integrations" sub="Where BetterSaid hears your meetings. Connect your calendar, the AI note-takers you use, or send transcripts from any other tool by API." />
      <p className="demo-banner">
        <Icon name="bulb" size={16} /> Demo: connections are simulated. No account is signed in and nothing is shared.
      </p>

      <section className="panel integ">
        <h2 className="section-title">Calendar</h2>
        <ul className="integ-list">{row(GOOGLE)}</ul>
      </section>

      <section className="panel integ">
        <h2 className="section-title">AI note-takers</h2>
        <p className="muted small">BetterSaid imports the transcripts of meetings these tools record.</p>
        <ul className="integ-list">{ASSISTANTS.map(row)}</ul>
      </section>

      <section className="panel integ">
        <div className="section-head">
          <h2 className="section-title">API</h2>
          {api ? (
            <span className="pill good">
              <Icon name="check" size={13} /> Active{api.tool ? ` · ${api.tool}` : ''}
            </span>
          ) : (
            <button onClick={() => setDialog(API)}>
              <Icon name="code" size={16} /> Create an API key
            </button>
          )}
        </div>
        <p className="muted small">Send each meeting transcript from any other tool. BetterSaid picks out your speech and adds phrases to your study plan.</p>

        <dl className="api-facts">
          <dt>Endpoint</dt>
          <dd>
            <code>POST {API_ENDPOINT}</code>
            <button className="icon-btn" onClick={() => copy(API_ENDPOINT)} aria-label="Copy endpoint">
              <Icon name={copied === API_ENDPOINT ? 'check' : 'copy'} size={15} />
            </button>
          </dd>
          <dt>Authentication</dt>
          <dd>
            <code>Authorization: Bearer {'<API key>'}</code>
          </dd>
          <dt>API key</dt>
          <dd>
            <code className={api ? '' : 'muted'}>{api ? key : 'No key yet'}</code>
            {api && (
              <>
                <button className="icon-btn" onClick={() => copy(key)} aria-label="Copy API key">
                  <Icon name={copied === key ? 'check' : 'copy'} size={15} />
                </button>
                <button className="link" onClick={() => connect({ ...api, key: newApiKey(), connectedAt: Date.now() })}>
                  Regenerate
                </button>
                <button className="link danger" onClick={() => dispatch({ type: 'disconnect', source: 'api' })}>
                  Revoke
                </button>
              </>
            )}
          </dd>
          <dt>Content type</dt>
          <dd>
            <code>application/json</code>, up to 1 MB per meeting
          </dd>
          <dt>Fields</dt>
          <dd className="api-fields">
            <span><code>title</code> meeting name</span>
            <span><code>date</code> ISO 8601 start time</span>
            <span><code>speaker</code> optional, your name in this meeting (if left out, BetterSaid finds you automatically)</span>
            <span><code>lines[]</code> each with <code>speaker</code>, <code>time</code> (hh:mm:ss) and <code>text</code></span>
          </dd>
          <dt>Response</dt>
          <dd>
            <code>201 {'{ "id": "…", "phrasesFound": 3 }'}</code>
          </dd>
        </dl>

        <div className="api-code">
          <div className="api-code-head">
            <span className="muted small">Example request body (meeting.json)</span>
            <button className="icon-btn" onClick={() => copy(SAMPLE_BODY)} aria-label="Copy example body">
              <Icon name={copied === SAMPLE_BODY ? 'check' : 'copy'} size={15} />
            </button>
          </div>
          <pre>{SAMPLE_BODY}</pre>
        </div>
        <div className="api-code">
          <div className="api-code-head">
            <span className="muted small">cURL</span>
            <button className="icon-btn" onClick={() => copy(curl)} aria-label="Copy cURL command">
              <Icon name={copied === curl ? 'check' : 'copy'} size={15} />
            </button>
          </div>
          <pre>{curl}</pre>
        </div>
      </section>

      {dialog && (
        <ConnectDialog
          source={dialog}
          onCancel={() => setDialog(null)}
          onConnected={(tool, k) => {
            connect({ source: dialog.id, connectedAt: Date.now(), demo: true, tool, key: k })
            setDialog(null)
          }}
        />
      )}
    </>
  )
}
