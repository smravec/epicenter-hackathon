// Small chart kit for the Progress page: stacked bars, a line/area with a crosshair,
// and horizontal bars. Plain HTML/CSS bars and an SVG line, each with a hover tooltip.
import { useState, type ReactNode } from 'react'

export const SERIES = { primary: '#6259c9', secondary: '#d0702a' }

export interface Series {
  name: string
  color: string
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const step = 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / step) * step
}

/** Every nth label, so the axis never crowds. */
const showLabel = (i: number, n: number) => n <= 12 || i % Math.ceil(n / 10) === 0 || i === n - 1

function Tip({ x, children }: { x: number; children: ReactNode }) {
  return (
    <div className="chart-tip" style={{ left: `${Math.min(86, Math.max(14, x))}%` }} role="status">
      {children}
    </div>
  )
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="chart-legend">
      {series.map((s) => (
        <li key={s.name}>
          <span className="swatch" style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </ul>
  )
}

/** Stacked bars: one column per bucket, one segment per series. */
export function BarChart({ data, series, height = 180, unit }: { data: { label: string; title: string; values: number[] }[]; series: Series[]; height?: number; unit: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((d) => d.values.reduce((a, b) => a + b, 0))))
  return (
    <div className="chart">
      {series.length > 1 && <Legend series={series} />}
      <div className="chart-plot" style={{ height }} onMouseLeave={() => setHover(null)}>
        <div className="chart-grid" aria-hidden="true">
          {[1, 0.5, 0].map((f) => (
            <span key={f} style={{ bottom: `${f * 100}%` }}>
              <em>{Math.round(max * f)}</em>
            </span>
          ))}
        </div>
        <div className="cbars" style={{ gap: data.length > 40 ? 1 : data.length > 20 ? 3 : 6 }}>
          {data.map((d, i) => {
            const tot = d.values.reduce((a, b) => a + b, 0)
            return (
              <div key={i} className={`cbar-col${hover === i ? ' on' : ''}`} onMouseEnter={() => setHover(i)} aria-label={`${d.title}: ${tot} ${unit}`}>
                <div className="cbar-stack" style={{ height: `${(tot / max) * 100}%` }}>
                  {d.values.map((v, k) =>
                    v ? <span key={k} style={{ flexGrow: v, background: series[k].color }} /> : null,
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {hover !== null && (
          <Tip x={((hover + 0.5) / data.length) * 100}>
            <strong>{data[hover].title}</strong>
            {series.map((s, k) => (
              <span key={s.name}>
                <i className="swatch" style={{ background: s.color }} /> {s.name}: <b>{data[hover].values[k]}</b>
              </span>
            ))}
          </Tip>
        )}
      </div>
      <div className="chart-x">
        {data.map((d, i) => (
          <span key={i}>{showLabel(i, data.length) ? d.label : ''}</span>
        ))}
      </div>
    </div>
  )
}

/** One series over time, with a soft area and a crosshair on hover. */
export function LineChart({ data, color = SERIES.primary, height = 180, format = (v: number) => String(v), min }: { data: { label: string; title: string; value: number }[]; color?: string; height?: number; format?: (v: number) => string; min?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const vals = data.map((d) => d.value)
  const lo = min ?? Math.floor(Math.min(...vals) * 0.9)
  const hi = niceMax(Math.max(...vals))
  const x = (i: number) => (data.length === 1 ? 50 : (i / (data.length - 1)) * 100)
  const y = (v: number) => 100 - ((v - lo) / (hi - lo || 1)) * 100
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ')
  const id = `area-${color.slice(1)}`
  return (
    <div className="chart">
      <div
        className="chart-plot"
        style={{ height }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setHover(Math.round(((e.clientX - r.left) / r.width) * (data.length - 1)))
        }}
        onMouseLeave={() => setHover(null)}
      >
        <div className="chart-grid" aria-hidden="true">
          {[1, 0.5, 0].map((f) => (
            <span key={f} style={{ bottom: `${f * 100}%` }}>
              <em>{format(Math.round(lo + (hi - lo) * f))}</em>
            </span>
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="line-svg" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line} L100,100 L0,100 Z`} fill={`url(#${id})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2="100" stroke="#b9b4e0" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="line-end" style={{ left: `${x(data.length - 1)}%`, top: `${y(vals.at(-1)!)}%`, background: color }} />
        {hover !== null && (
          <>
            <span className="line-dot" style={{ left: `${x(hover)}%`, top: `${y(data[hover].value)}%`, borderColor: color }} />
            <Tip x={x(hover)}>
              <strong>{data[hover].title}</strong>
              <span>
                <b>{format(data[hover].value)}</b>
              </span>
            </Tip>
          </>
        )}
      </div>
      <div className="chart-x">
        {data.map((d, i) => (
          <span key={i}>{showLabel(i, data.length) ? d.label : ''}</span>
        ))}
      </div>
    </div>
  )
}

/** Horizontal bars with the value at the end: for a few named categories. */
export function HBars({ rows, color = SERIES.primary, unit }: { rows: { label: string; value: number; note?: string }[]; color?: string; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value} ${unit}${r.note ? ` · ${r.note}` : ''}`}>
          <span className="hbar-label">{r.label}</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </span>
          <span className="hbar-value">{r.value}</span>
        </li>
      ))}
    </ul>
  )
}
