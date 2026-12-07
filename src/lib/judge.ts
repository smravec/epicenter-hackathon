// Client for /api/judge (server/judge.ts): a second opinion from Claude when the
// strict word match rejects an answer, so "go over this" counts for "go over it".

export interface Verdict {
  accept: boolean
  reason: string
}

export async function askJudge(input: { phrase: string; said: string; prompt?: string; reference?: string }, signal?: AbortSignal): Promise<Verdict> {
  const res = await fetch('api/judge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.message ?? `Check failed (${res.status})`)
  return json as Verdict
}

/** The strict result with every missed word counted as said, for an answer the judge accepted. */
export const acceptAll = <G extends { correct: boolean; marks: { mark: string }[] }>(g: G): G => ({
  ...g,
  correct: true,
  marks: g.marks.map((m) => (m.mark === 'missed' ? { ...m, mark: 'right' } : m)),
})
