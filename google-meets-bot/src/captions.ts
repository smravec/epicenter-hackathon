import type { Page } from 'playwright'
import { sel } from './selectors.ts'
import { Transcript, showPending, clearPending } from './transcript.ts'

// Meet's live captions are a list of blocks, one per speaker turn. A block keeps
// growing (and gets small rewrites: punctuation, capitals) while that person talks.
// The page side snapshots the blocks; the Node side turns them into final lines:
// a block's text is written when the block disappears, or when it hasn't changed
// for PAUSE_MS (then only the new part is written if it keeps growing later).

type Block = { id: number; speaker: string; text: string }
type State = { speaker: string; text: string; flushed: string; lastChange: number; partStart: number | null }

const PAUSE_MS = 2500

export async function startCaptions(page: Page, transcript: Transcript): Promise<() => void> {
  const states = new Map<number, State>()

  const flush = (s: State) => {
    const part = newPart(s.flushed, s.text).trim()
    if (part) transcript.write(s.speaker, part, s.partStart ?? Date.now())
    s.flushed = s.text
    s.partStart = null
  }

  await page.exposeFunction('__meetBotCaptions', (blocks: Block[]) => {
    const now = Date.now()
    const seen = new Set<number>()
    for (const b of blocks) {
      seen.add(b.id)
      let s = states.get(b.id)
      if (!s) states.set(b.id, (s = { speaker: b.speaker, text: '', flushed: '', lastChange: now, partStart: null }))
      if (b.text !== s.text) {
        s.text = b.text
        s.speaker = b.speaker || s.speaker
        s.lastChange = now
        if (s.partStart === null && newPart(s.flushed, s.text).trim()) s.partStart = now
      }
    }
    for (const [id, s] of states) {
      if (!seen.has(id)) {
        flush(s)
        states.delete(id)
      }
    }
    const last = blocks.at(-1)
    const ls = last && states.get(last.id)
    if (ls) {
      const part = newPart(ls.flushed, ls.text).trim()
      if (part) showPending(ls.speaker, part)
    }
  })

  await page.evaluate(installObserver, sel.captionsRegion)

  const timer = setInterval(() => {
    const now = Date.now()
    for (const s of states.values()) if (now - s.lastChange >= PAUSE_MS && s.text !== s.flushed) flush(s)
  }, 500)

  return () => {
    clearInterval(timer)
    for (const s of states.values()) flush(s)
    states.clear()
    clearPending()
  }
}

// Runs inside the Meet page. Polls the captions region and reports blocks when they change.
function installObserver(regionSelector: string): void {
  const w = window as unknown as { __meetBotCaptions: (b: Block[]) => void; __meetBotInstalled?: boolean }
  if (w.__meetBotInstalled) return
  w.__meetBotInstalled = true

  const ids = new WeakMap<Element, number>()
  let next = 1
  let lastJson = ''
  // Icon-font ligatures and UI chrome that show up in innerText of the region.
  const junk = /^([a-z]+(_[a-z]+)+|jump to bottom|language|english|settings|format_size|more_vert|close)$/i

  const linesOf = (el: Element) =>
    (el as HTMLElement).innerText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s && !junk.test(s))

  const findBlocks = (region: Element): Element[] => {
    // Each block has the speaker's avatar image; the block is the nearest
    // ancestor of the avatar that holds both the name and the text.
    const found = new Set<Element>()
    region.querySelectorAll('img').forEach((img) => {
      let el = img.parentElement
      while (el && el !== region) {
        if (linesOf(el).length >= 2) {
          found.add(el)
          break
        }
        el = el.parentElement
      }
    })
    if (found.size) return [...found]
    // No avatars: descend through single-child wrappers, the children are the blocks.
    let el: Element = region
    while (el.children.length === 1) el = el.children[0]
    return [...el.children].filter((c) => linesOf(c).length >= 2)
  }

  const tick = () => {
    const region = document.querySelector(regionSelector)
    const blocks: Block[] = []
    if (region) {
      for (const el of findBlocks(region)) {
        let id = ids.get(el)
        if (!id) ids.set(el, (id = next++))
        const [speaker, ...rest] = linesOf(el)
        blocks.push({ id, speaker, text: rest.join(' ') })
      }
    }
    const json = JSON.stringify(blocks)
    if (json !== lastJson) {
      lastJson = json
      w.__meetBotCaptions(blocks)
    }
  }
  setInterval(tick, 300)
}

// The part of `cur` that comes after what was already written (`flushed`).
// Compares normalized words so Meet's punctuation/capitalization rewrites don't
// cause duplicates.
export function newPart(flushed: string, cur: string): string {
  if (!flushed) return cur
  if (cur.startsWith(flushed)) return cur.slice(flushed.length)
  const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '')
  const fw = flushed.split(/\s+/).map(norm).filter(Boolean)
  const cwRaw = cur.split(/\s+/).filter(Boolean)
  const cw = cwRaw.map(norm)
  for (let k = Math.min(6, fw.length); k >= 2; k--) {
    const anchor = fw.slice(-k)
    for (let i = cw.length - k; i >= 0; i--) {
      if (anchor.every((a, j) => cw[i + j] === a)) return cwRaw.slice(i + k).join(' ')
    }
  }
  if (fw.length === 1 && cw[0] === fw[0]) return cwRaw.slice(1).join(' ')
  return cur
}
