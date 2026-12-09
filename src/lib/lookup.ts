// Looking up an expression before adding it to the study plan: translation, meaning
// and examples. A small built-in dictionary answers common work phrases instantly
// (and when the server has no Anthropic key); anything else goes to /api/lookup.
import type { LookupInput, LookupOutput } from '../../shared/lookup-contract'
import { NATIVE_LANGUAGES } from './sentences'

export type Lookup = LookupOutput & { source: 'dictionary' | 'ai' }

type Ex = { en: string; fi: string; ru: string }
type Word = { fi: string; ru: string; meaning: string; examples: Ex[] }

// Common meeting expressions with Finnish and Russian versions.
const DICTIONARY: Record<string, Word> = {
  'be on the same page': {
    fi: 'olla samalla sivulla',
    ru: 'быть на одной волне',
    meaning: 'To agree and share the same understanding of a plan or situation.',
    examples: [
      { en: 'Before we start, let’s make sure we’re on the same page about the scope.', fi: 'Ennen kuin aloitamme, varmistetaan, että olemme samalla sivulla laajuudesta.', ru: 'Прежде чем начать, давайте убедимся, что мы одинаково понимаем объём работ.' },
      { en: 'I think we’re on the same page now.', fi: 'Luulen, että olemme nyt samalla sivulla.', ru: 'Думаю, теперь мы на одной волне.' },
      { en: 'Can we get on the same page about the deadline?', fi: 'Voimmeko sopia yhteisen näkemyksen määräajasta?', ru: 'Можем ли мы договориться о сроке?' },
    ],
  },
  'keep me posted': {
    fi: 'pidä minut ajan tasalla',
    ru: 'держи меня в курсе',
    meaning: 'Ask someone to update you as things change.',
    examples: [
      { en: 'Keep me posted on the vendor’s answer.', fi: 'Pidä minut ajan tasalla toimittajan vastauksesta.', ru: 'Держи меня в курсе ответа поставщика.' },
      { en: 'I’ll keep you posted if anything changes.', fi: 'Pidän sinut ajan tasalla, jos jokin muuttuu.', ru: 'Я буду держать тебя в курсе, если что-то изменится.' },
      { en: 'Please keep the team posted on the release.', fi: 'Pidä tiimi ajan tasalla julkaisusta.', ru: 'Пожалуйста, держи команду в курсе релиза.' },
    ],
  },
  'get the ball rolling': {
    fi: 'panna pallo pyörimään',
    ru: 'запустить процесс',
    meaning: 'To start an activity or process.',
    examples: [
      { en: 'Let’s get the ball rolling with a short kickoff on Monday.', fi: 'Pannaan pallo pyörimään lyhyellä aloituspalaverilla maanantaina.', ru: 'Давайте запустим процесс короткой встречей в понедельник.' },
      { en: 'Who can get the ball rolling on the hiring plan?', fi: 'Kuka voi käynnistää rekrytointisuunnitelman?', ru: 'Кто может запустить план найма?' },
      { en: 'We got the ball rolling last week.', fi: 'Saimme asian liikkeelle viime viikolla.', ru: 'Мы запустили процесс на прошлой неделе.' },
    ],
  },
  'a win-win': {
    fi: 'molempia hyödyttävä ratkaisu',
    ru: 'беспроигрышный вариант',
    meaning: 'A result that is good for everyone involved.',
    examples: [
      { en: 'Sharing the data is a win-win for both teams.', fi: 'Datan jakaminen hyödyttää molempia tiimejä.', ru: 'Обмен данными — беспроигрышный вариант для обеих команд.' },
      { en: 'Let’s look for a win-win with the supplier.', fi: 'Etsitään toimittajan kanssa molempia hyödyttävä ratkaisu.', ru: 'Давайте найдём с поставщиком беспроигрышный вариант.' },
      { en: 'It sounds like a win-win to me.', fi: 'Minusta se kuulostaa molempia hyödyttävältä.', ru: 'По-моему, это беспроигрышный вариант.' },
    ],
  },
  'touch base': {
    fi: 'palata asiaan',
    ru: 'созвониться',
    meaning: 'To check in with someone briefly.',
    examples: [
      { en: 'Let’s touch base on Friday about the vendor.', fi: 'Palataan asiaan perjantaina toimittajan osalta.', ru: 'Давайте созвонимся в пятницу насчёт поставщика.' },
      { en: 'I just wanted to touch base before the review.', fi: 'Halusin vain tarkistaa tilanteen ennen katselmointia.', ru: 'Я просто хотел свериться перед ревью.' },
      { en: 'Can we touch base tomorrow morning?', fi: 'Voimmeko jutella huomenna aamulla?', ru: 'Можем созвониться завтра утром?' },
    ],
  },
  'circle back': {
    fi: 'palata asiaan',
    ru: 'вернуться к вопросу',
    meaning: 'To return to a topic later.',
    examples: [
      { en: 'Let’s circle back to pricing after the demo.', fi: 'Palataan hinnoitteluun demon jälkeen.', ru: 'Давайте вернёмся к ценам после демо.' },
      { en: 'I’ll circle back with an answer this afternoon.', fi: 'Palaan asiaan vastauksen kanssa iltapäivällä.', ru: 'Я вернусь с ответом сегодня днём.' },
      { en: 'Can we circle back to this next week?', fi: 'Voimmeko palata tähän ensi viikolla?', ru: 'Можем вернуться к этому на следующей неделе?' },
    ],
  },
  'a top priority': {
    fi: 'ensisijainen prioriteetti',
    ru: 'главный приоритет',
    meaning: 'The most important thing to deal with first.',
    examples: [
      { en: 'Fixing the login bug is a top priority this sprint.', fi: 'Kirjautumisvirheen korjaaminen on tämän sprintin ensisijainen prioriteetti.', ru: 'Исправление ошибки входа — главный приоритет этого спринта.' },
      { en: 'Customer data security is a top priority for us.', fi: 'Asiakastietojen turvallisuus on meille ensisijainen prioriteetti.', ru: 'Безопасность данных клиентов — наш главный приоритет.' },
      { en: 'Let’s make onboarding a top priority.', fi: 'Tehdään perehdytyksestä ensisijainen prioriteetti.', ru: 'Давайте сделаем онбординг главным приоритетом.' },
    ],
  },
  'follow up on': {
    fi: 'palata johonkin',
    ru: 'вернуться к',
    meaning: 'To come back to an open item and take the next step.',
    examples: [
      { en: 'I’ll follow up on the contract next week.', fi: 'Palaan sopimukseen ensi viikolla.', ru: 'Я вернусь к договору на следующей неделе.' },
      { en: 'Could you follow up on the invoice?', fi: 'Voisitko selvittää laskun tilanteen?', ru: 'Можешь уточнить по счёту?' },
      { en: 'We need to follow up on yesterday’s action items.', fi: 'Meidän täytyy palata eilisiin tehtäviin.', ru: 'Нам нужно вернуться к вчерашним задачам.' },
    ],
  },
  'think outside the box': {
    fi: 'ajatella luovasti',
    ru: 'мыслить нестандартно',
    meaning: 'To think in a new, creative way.',
    examples: [
      { en: 'We need to think outside the box to cut costs.', fi: 'Meidän täytyy ajatella luovasti kulujen leikkaamiseksi.', ru: 'Нам нужно мыслить нестандартно, чтобы сократить расходы.' },
      { en: 'Her idea really thinks outside the box.', fi: 'Hänen ideansa on todella luova.', ru: 'Её идея действительно нестандартная.' },
      { en: 'Let’s think outside the box for the campaign.', fi: 'Ajatellaan kampanjassa luovasti.', ru: 'Давайте подойдём к кампании нестандартно.' },
    ],
  },
  'move the needle': {
    fi: 'saada aikaan todellista muutosta',
    ru: 'дать ощутимый результат',
    meaning: 'To make a noticeable difference.',
    examples: [
      { en: 'This feature won’t move the needle on revenue.', fi: 'Tämä ominaisuus ei juuri vaikuta liikevaihtoon.', ru: 'Эта функция не даст ощутимого роста выручки.' },
      { en: 'What would really move the needle for users?', fi: 'Mikä todella muuttaisi asioita käyttäjille?', ru: 'Что действительно даст результат для пользователей?' },
      { en: 'Faster support could move the needle on retention.', fi: 'Nopeampi tuki voisi parantaa asiakaspysyvyyttä selvästi.', ru: 'Более быстрая поддержка может заметно улучшить удержание.' },
    ],
  },
}

const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/[“”"’']/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^to\s+/, '')
    .trim()

function fromDictionary(text: string, native: string): Lookup | null {
  const k = key(text)
  const w = DICTIONARY[k] ?? DICTIONARY[k.replace(/^a\s+/, '')] ?? DICTIONARY[`a ${k}`]
  if (!w) return null
  const tr = native === 'fi' || native === 'ru' ? native : null
  return {
    source: 'dictionary',
    phrase: text.trim().replace(/^to\s+/i, ''),
    translation: tr ? w[tr] : '',
    meaning: w.meaning,
    examples: w.examples.map((e) => ({ english: e.en, native: tr ? e[tr] : '' })),
  }
}

export async function lookupPhrase(text: string, native: string): Promise<Lookup> {
  const local = fromDictionary(text, native)
  if (local && (local.translation || native === 'en')) return local
  const body: LookupInput = { phrase: text.trim(), native_language: NATIVE_LANGUAGES[native] ?? native }
  try {
    const r = await fetch('api/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = (await r.json().catch(() => ({}))) as Partial<LookupOutput> & { message?: string }
    if (!r.ok || typeof json.translation !== 'string') throw new Error(json.message ?? `Lookup failed (${r.status})`)
    return { source: 'ai', phrase: json.phrase || text.trim(), translation: json.translation, meaning: json.meaning ?? '', examples: json.examples ?? [] }
  } catch (e) {
    if (local) return local // English examples at least
    throw e
  }
}
