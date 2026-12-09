// Extra sample expressions for the Vocabulary page, so every tab has examples:
// some learnt, some in active study at different stages, some waiting in the backlog.
// Each is tied to one of the sample meetings with what was said and the weaker wording.
import type { Phrase, State } from '../types'

type Group = 'learnt' | 'active' | 'backlog'
interface Extra {
  text: string
  weak: string
  quote: string
  fi: string
  ru: string
  why: string
  group: Group
}

// One practice sentence per expression, in the learner's voice, with the phrase in {braces}.
const PRACTICE: Record<string, [string, string, string]> = {
  "touch base": [
    "Let's {touch base} on Friday about the vendor.",
    "{Palataan asiaan} perjantaina toimittajan osalta.",
    "Давай {созвонимся} в пятницу насчёт поставщика."
  ],
  "on track": [
    "The migration is {on track} for the launch.",
    "Migraatio on {aikataulussa} julkaisua varten.",
    "Миграция идёт {по плану} к запуску."
  ],
  "heads-up": [
    "Just a {heads-up}: the release date may move.",
    "Pieni {ennakkovaroitus}: julkaisupäivä voi siirtyä.",
    "Небольшое {предупреждение}: дата релиза может сдвинуться."
  ],
  "in a nutshell": [
    "{In a nutshell}, we need two more weeks.",
    "{Lyhyesti sanottuna} tarvitsemme kaksi viikkoa lisää.",
    "{В двух словах}, нам нужно ещё две недели."
  ],
  "follow up on": [
    "I'll {follow up on} the contract next week.",
    "{Palaan} sopimukseen ensi viikolla.",
    "Я {вернусь к} договору на следующей неделе."
  ],
  "a quick win": [
    "The new filter is {a quick win} for us.",
    "Uusi suodatin on meille {nopea voitto}.",
    "Новый фильтр — это {быстрая победа} для нас."
  ],
  "bandwidth": [
    "I don't have {bandwidth} to process it right now.",
    "Minulla ei ole juuri nyt {kapasiteettia} käsitellä sitä.",
    "Сейчас у меня нет {ресурса}, чтобы этим заняться."
  ],
  "align on": [
    "We should {align on} the scope first.",
    "Meidän pitäisi ensin {sopia yhteisesti} laajuudesta.",
    "Сначала нам нужно {согласовать} объём работ."
  ],
  "walk you through": [
    "Let me {walk you through} the payment flow.",
    "Anna kun {käyn kanssasi läpi} maksuprosessin.",
    "Давай я {проведу тебя по шагам} через процесс оплаты."
  ],
  "circle back": [
    "Can we {circle back} to pricing after lunch?",
    "Voimmeko {palata} hinnoitteluun lounaan jälkeen?",
    "Можем {вернуться} к ценам после обеда?"
  ],
  "low-hanging fruit": [
    "Let's do the {low-hanging fruit} first.",
    "Tehdään ensin {helpot voitot}.",
    "Давайте сначала возьмём {лёгкую добычу}."
  ],
  "ballpark figure": [
    "Can you give me a {ballpark figure} for the cost?",
    "Voitko antaa {karkean arvion} kustannuksista?",
    "Можешь дать {примерную цифру} по стоимости?"
  ],
  "take it offline": [
    "Let's {take it offline} after the call.",
    "{Jatketaan erikseen} puhelun jälkeen.",
    "Давай {обсудим отдельно} после звонка."
  ],
  "sign off on": [
    "Legal must {sign off on} it before Monday.",
    "Lakitiimin täytyy {hyväksyä} se ennen maanantaita.",
    "Юристы должны {утвердить} это до понедельника."
  ],
  "streamline": [
    "We want to {streamline} the onboarding.",
    "Haluamme {virtaviivaistaa} perehdytystä.",
    "Мы хотим {упростить} онбординг."
  ]
}

export const EXTRA_SAMPLES: Extra[] = [
  // Learnt
  { group: 'learnt', text: 'touch base', weak: 'speak again', quote: 'Let us speak again on Friday about the vendor.', fi: 'palata asiaan', ru: 'созвониться', why: 'The usual way to say you will check in briefly.' },
  { group: 'learnt', text: 'on track', weak: 'going as planned', quote: 'The migration is going as planned for now.', fi: 'aikataulussa', ru: 'по плану', why: 'Shorter and more natural for project status.' },
  { group: 'learnt', text: 'heads-up', weak: 'warning before', quote: 'I want to give a warning before about the release date.', fi: 'ennakkovaroitus', ru: 'предупреждение', why: 'A friendly, informal way to warn colleagues early.' },
  { group: 'learnt', text: 'in a nutshell', weak: 'in short words', quote: 'In short words, we need two more weeks.', fi: 'lyhyesti sanottuna', ru: 'в двух словах', why: '“In short words” is a direct translation; English says “in a nutshell”.' },
  // In active study
  { group: 'active', text: 'follow up on', weak: 'continue about', quote: 'I will continue about the contract next week.', fi: 'palata johonkin', ru: 'вернуться к', why: 'The standard collocation for coming back to an open item.' },
  { group: 'active', text: 'a quick win', weak: 'an easy success', quote: 'The new filter is an easy success for us.', fi: 'nopea voitto', ru: 'быстрая победа', why: 'A fixed business phrase for a small, fast improvement.' },
  { group: 'active', text: 'bandwidth', weak: 'free time', quote: 'I do not have free time for the audit this sprint.', fi: 'kapasiteetti', ru: 'ресурс', why: 'In meetings, capacity for work is usually called bandwidth.' },
  { group: 'active', text: 'align on', weak: 'agree about', quote: 'We should agree about the scope first.', fi: 'sopia yhteisesti', ru: 'согласовать', why: 'Sounds more precise when a team needs a shared decision.' },
  { group: 'active', text: 'walk you through', weak: 'explain you', quote: 'I can explain you the flow step by step.', fi: 'käydä läpi kanssasi', ru: 'провести по шагам', why: '“Explain you” is a common error; “walk you through” fixes it.' },
  // Backlog
  { group: 'backlog', text: 'circle back', weak: 'return to this', quote: 'Can we return to this after lunch?', fi: 'palata tähän', ru: 'вернуться к этому', why: 'A natural way to postpone a topic in a meeting.' },
  { group: 'backlog', text: 'low-hanging fruit', weak: 'easy things', quote: 'Let us do the easy things first.', fi: 'helpot voitot', ru: 'лёгкая добыча', why: 'An idiom for the easiest tasks with a clear payoff.' },
  { group: 'backlog', text: 'ballpark figure', weak: 'approximate number', quote: 'Can you give me an approximate number for the cost?', fi: 'karkea arvio', ru: 'примерная цифра', why: 'The everyday phrase for a rough estimate.' },
  { group: 'backlog', text: 'take it offline', weak: 'discuss it later separately', quote: 'Maybe we discuss it later separately, only us two.', fi: 'jatketaan erikseen', ru: 'обсудить отдельно', why: 'Signals politely that a side topic will be handled outside the meeting.' },
  { group: 'backlog', text: 'sign off on', weak: 'give the approve', quote: 'Legal must give the approve before Monday.', fi: 'hyväksyä', ru: 'утвердить', why: '“Give the approve” is ungrammatical; “sign off on” is the business verb.' },
  { group: 'backlog', text: 'streamline', weak: 'make more simple', quote: 'We want to make the onboarding more simple.', fi: 'virtaviivaistaa', ru: 'упростить', why: 'One precise verb instead of a long, vague phrase.' },
]

/** The extra phrases as new phrases, each found in one of the older sample meetings (never the latest, so they read as backlog). */
export function extraPhrases(s: State, now: number): { phrase: Phrase; group: Group }[] {
  const pool = s.transcripts.slice(0, -1).length ? s.transcripts.slice(0, -1) : s.transcripts
  if (!pool.length) return []
  const have = new Set(s.phrases.map((p) => p.text.toLowerCase()))
  return EXTRA_SAMPLES.filter((x) => !have.has(x.text.toLowerCase())).map((x, k) => {
    const t = pool[(k * 5) % pool.length]
    const repeats = 2 + (k % 4) // how often the weaker wording came up
    const occurrences = Array.from({ length: repeats }, (_, j) => {
      const tt = pool[(k * 5 + j * 3) % pool.length]
      return { transcriptId: tt.id, time: `00:${String(4 + ((k + j * 7) % 50)).padStart(2, '0')}:${String((k * 13 + j * 17) % 60).padStart(2, '0')}`, quote: x.quote, weak: x.weak }
    })
    const score = 72 - k * 2
    const phrase: Phrase = {
      id: `extra-${x.text.replace(/\W+/g, '-')}`,
      text: x.text,
      why: x.why,
      source: 'auto',
      status: 'new',
      priority: { domainFit: 0.7, frequency: Math.min(1, repeats / 5), weakness: 0.6, score },
      occurrences: occurrences.length ? occurrences : [{ transcriptId: t.id, time: '00:05:00', quote: x.quote, weak: x.weak }],
      createdAt: now,
      stage: 0,
      attempts: [],
      usedIn: [],
      native: { fi: x.fi, ru: x.ru },
      practice: PRACTICE[x.text] ? { fi: [{ en: PRACTICE[x.text][0], text: PRACTICE[x.text][1] }], ru: [{ en: PRACTICE[x.text][0], text: PRACTICE[x.text][2] }] } : undefined,
    }
    return { phrase, group: x.group }
  })
}
