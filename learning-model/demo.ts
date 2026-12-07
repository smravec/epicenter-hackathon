// Terminal demo: one lesson over the phrases in a text file.
//
//   node learning-model/demo.ts [phrases.txt] [--state state.json] [--days N] [--status]
//
// phrases.txt has one phrase per line, optionally "phrase | hint".
// --days N moves the simulated clock N days forward (saved in the state file),
// so you can watch words fade and come due. --status only prints the word table.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { Lesson, newModel, wordRecall, strength, type ModelState, type Phrase } from './lesson.ts'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (name: string) => {
  const i = args.indexOf(name)
  if (i < 0) return undefined
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const statusOnly = args.includes('--status') && args.splice(args.indexOf('--status'), 1).length > 0
const statePath = flag('--state') ?? join(here, 'state.json')
const days = Number(flag('--days') ?? 0)
const phrasesPath = args[0] ?? join(here, 'phrases.txt')

const phrases: Phrase[] = readFileSync(phrasesPath, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [text, hint] = l.split('|').map((s) => s.trim())
    return hint ? { text, hint } : { text }
  })

type Saved = { model: ModelState; clockOffsetDays: number }
const saved: Saved = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { model: newModel(), clockOffsetDays: 0 }
saved.clockOffsetDays += days
const { model } = saved
const now = () => Date.now() + saved.clockOffsetDays * 86_400_000
const save = () => writeFileSync(statePath, JSON.stringify(saved, null, 2))

const fmtTime = (d: number) => (d < 1 / 24 ? `${Math.round(d * 1440)}m` : d < 1 ? `${(d * 24).toFixed(1)}h` : `${d.toFixed(1)}d`)
const pct = (p: number) => `${Math.round(p * 100)}%`.padStart(4)

function wordTable() {
  const t = now()
  console.log(`\nWord memory (clock +${saved.clockOffsetDays}d)   p = recall now, h = half-life (HLR)`)
  for (const phrase of phrases.filter((p) => model.introduced.includes(p.text))) {
    console.log(`  ${phrase.text}  — strength ${pct(strength(model, phrase, t)).trim()}`)
    for (const { word, p, h } of wordRecall(model, phrase, t)) {
      const m = model.words[word]
      const dueIn = m ? (m.last - t) / 86_400_000 + h : 0 // p hits 50% after one half-life
      console.log(
        `    ${word.padEnd(14)} p ${pct(p)}  h ${fmtTime(h).padStart(6)}  ${m ? `${m.right}/${m.seen} right` : 'untested'}  ${dueIn <= 0 ? 'DUE' : `due in ${fmtTime(dueIn)}`}`,
      )
    }
  }
  console.log(`  Birdbrain ability ${model.bb.ability.toFixed(2)}`)
}

if (statusOnly) {
  wordTable()
  save()
  process.exit(0)
}

const rl = createInterface({ input: process.stdin, terminal: false })
const lines = rl[Symbol.asyncIterator]()
const ask = async (q: string) => {
  process.stdout.write(q)
  const r = await lines.next()
  if (!process.stdin.isTTY && !r.done) process.stdout.write(`${r.value}\n`) // echo piped answers
  return r.done ? undefined : r.value
}

const lesson = new Lesson(model, phrases, now())
console.log(
  lesson.practice
    ? `Nothing is due. Extra practice with your ${lesson.queue.length} weakest phrases\n`
    : `Lesson: ${lesson.queue.length} exercises\n`,
)
while (!lesson.done) {
  const ex = lesson.current()!
  const answer = await ask(`[${ex.type}, Birdbrain P(correct) ${pct(ex.pCorrect).trim()}] ${ex.prompt}\n> `)
  if (answer === undefined) break
  const { graded, requeued } = lesson.answer(answer)
  const marks = graded.marks.map(({ word, mark, said }) => (mark === 'right' ? `✓${word}` : mark === 'typo' ? `~${word}(${said})` : `✗${word}`)).join(' ')
  console.log(graded.correct ? `  Correct! ${marks}` : `  Not quite: "${ex.phrase.text}"  ${marks}`)
  if (requeued) console.log('  (it comes back at the end of the lesson)')
  console.log()
}
rl.close()

const right = lesson.log.filter((f) => f.graded.correct).length
console.log(`${lesson.done ? 'Lesson done' : 'Lesson stopped'}: ${right}/${lesson.log.length} right`)
lesson.finish(now())
wordTable()
save()
