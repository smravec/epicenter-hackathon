# learning-model

Learn a list of phrases by repetition, using Duolingo's two published models. It's plain TypeScript with no dependencies. The input is the learner's answer as text, for example from speech-to-text.

```bash
node learning-model/demo.ts                 # one lesson over phrases.txt, answers typed in the terminal
node learning-model/demo.ts --days 2        # move the clock 2 days forward first (watch words fade)
node learning-model/demo.ts --status        # just show what the model knows
```

`phrases.txt` has one phrase per line, optionally `phrase | hint`. Progress is saved to `state.json` (git-ignored).

## Model 1: Half-Life Regression (`hlr.ts`)

This model decides **when** a word comes back. It comes from Settles & Meeder, ACL 2016, and is ported from the paper's reference code.

```
p = 2^(-Δ/h)        chance you still remember the word, Δ = days since you last practised it
h = 2^(θ·x)         half-life, clipped to 15 min … 274 days
x = [1, √(1+right), √(1+wrong), one-hot(word)]
```

- **Every word of every phrase has its own memory.** A phrase is as strong as its weakest word, and a phrase is due when that word's `p` drops below 50%.
- **Right answers raise `right`, so `h` grows and the word comes back later.** Missed words raise `wrong`, so `h` shrinks and they come back sooner.
- **θ is learned online.** After each lesson, every practised word gives one SGD step on the paper's loss: `(p − p̂)² + 0.01·(h − ĥ)² + 0.1·‖θ − θ₀‖²`. Here `p̂` is the share of first tries that were right in that lesson.
  - The per-word weight learns which words are hard for you.
  - The shared weights learn how fast you forget.
- **Cold start.** The shared weights start at a hand-set prior, θ₀ = bias −1.5, right +3, wrong −1.5. A new word starts at h = 1 day, about 2.4 days after one right answer and about 13 days after four. L2 pulls toward this prior instead of toward 0.
  - Pretraining θ₀ on Duolingo's open 13M-trace dataset would replace the hand-set values. That isn't done yet.

## Model 2: Birdbrain v1 (`birdbrain.ts`)

This model decides **which exercise** you get. It comes from Duolingo's 2020 blog post. It is a logistic regression in the style of item response theory, updated after every answer like Elo:

```
P(correct) = σ(ability − difficulty)
difficulty = d(exercise type) + Σ d(word)
after each answer: err = correct − P;  ability += 0.3·err;  each d −= 0.3·err
```

- **Exercise types**, from easiest to hardest:
  - `repeat`: the phrase is shown.
  - `gap`: the weakest word is blanked.
  - `recall`: only the first word and the hint are shown.
- **New phrases always start with `repeat`.** After that, the lesson picks the type whose predicted `P(correct)` is closest to **0.8**.

## Lessons (`lesson.ts`)

- **What goes into a lesson:** due phrases, weakest first, plus up to 2 new ones, 8 at most. If nothing is due, you get extra practice on the 3 weakest.
- **Mistakes:** a mistake puts the same exercise back at the end of the lesson until you get it right. Only the first try counts for HLR.
- **Grading:**
  - The phrase may appear anywhere inside a longer answer.
  - A word one edit off counts as right but is marked as a typo. This applies to words of 5+ letters, and swapping two neighbouring letters counts as one edit.
  - Missing words are reported one by one.

```ts
import { Lesson, newModel } from './lesson.ts'
const model = newModel()                          // plain JSON: save it however you like
const lesson = new Lesson(model, [{ text: 'let me get back to you' }], Date.now())
lesson.current()?.prompt                          // 'Say: "let me get back to you"'
lesson.answer('ok let me get back to you later')  // { graded: { correct, marks }, requeued }
lesson.finish(Date.now())                         // commit the lesson to HLR
```

Sources:
- [Settles & Meeder 2016](https://s3.amazonaws.com/duolingo-papers/publications/settles.acl16.pdf)
- [halflife-regression code](https://github.com/duolingo/halflife-regression)
- [Introducing Birdbrain](https://blog.duolingo.com/learning-how-to-help-you-learn-introducing-birdbrain)
- [IEEE Spectrum on Birdbrain](https://spectrum.ieee.org/duolingo)
