import type { NativeLanguage, Phrase } from '../types'
import { LANGUAGES } from './languages'

/** Language names by code, for both the mother tongue and the language to learn. */
export const NATIVE_LANGUAGES: Record<string, string> = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name]))
export const TARGET_LANGUAGES = NATIVE_LANGUAGES

// The sentence bank is written in English with Finnish and Russian versions.
type Entry = { fi: string; ru: string; en: string } & Record<string, string | undefined>

// Sentence bank: stand-in for generating a fresh sentence with an LLM each time.
// Braces mark the studied phrase: in the mother tongue it's underlined for the
// learner, in English it's the phrase the spoken answer must contain.
const BANK: Record<string, Entry[]> = {
  'i-think': [
    { fi: '{Minun näkemykseni on, että} meidän pitäisi lykätä julkaisua viikolla.', ru: '{Я считаю, что} нам стоит перенести релиз на неделю.', en: '{My take is that} we should push the release back by a week.' },
    { fi: '{Minun näkemykseni on, että} KYC-tarkistus on edelleen suurin riski.', ru: '{Я считаю, что} проверка KYC по-прежнему главный риск.', en: '{My take is that} the KYC check is still the biggest risk.' },
    { fi: '{Minun näkemykseni on, että} tukitiimi tarvitsee lisää koulutusta.', ru: '{Я считаю, что} команде поддержки нужно больше обучения.', en: '{My take is that} the support team needs more training.' },
  ],
  'very-important': [
    { fi: 'Korttimaksut ovat {ensisijainen prioriteetti} tällä kvartaalilla.', ru: 'Карточные платежи — {главный приоритет} в этом квартале.', en: 'Card payments are {a top priority} this quarter.' },
    { fi: 'Konversion parantaminen on meille {ensisijainen prioriteetti}.', ru: 'Рост конверсии для нас — {главный приоритет}.', en: 'Improving conversion is {a top priority} for us.' },
    { fi: 'Ohjeartikkelien päivittäminen on {ensisijainen prioriteetti} ennen julkaisua.', ru: 'Обновить справочные статьи до релиза — {главный приоритет}.', en: 'Updating the help articles is {a top priority} before the release.' },
  ],
  'big-problem': [
    { fi: 'Hidas KYC on {merkittävä este} julkaisulle.', ru: 'Медленный KYC — {серьёзное препятствие} для запуска.', en: 'Slow KYC is {a major blocker} for the launch.' },
    { fi: 'Puuttuva sopimus on {merkittävä este} uudelle palveluntarjoajalle.', ru: 'Отсутствие договора — {серьёзное препятствие} для нового провайдера.', en: 'The missing contract is {a major blocker} for the new provider.' },
    { fi: 'Jos tuki ei ole valmis, se on {merkittävä este}.', ru: 'Если поддержка не готова, это {серьёзное препятствие}.', en: "If support isn't ready, that's {a major blocker}." },
  ],
  'not-good': [
    { fi: 'Neljä minuuttia per käyttäjä – {se ei ole ihanteellista}.', ru: 'Четыре минуты на пользователя — {это не идеально}.', en: "Four minutes per user – {that's not ideal}." },
    { fi: 'Konversio laski taas, ja {se ei ole ihanteellista}.', ru: 'Конверсия снова упала, и {это не идеально}.', en: "Conversion dropped again, and {that's not ideal}." },
    { fi: 'Julkaisemme perjantaina, ja {se ei ole ihanteellista}.', ru: 'Мы выпускаем релиз в пятницу, и {это не идеально}.', en: "We're releasing on a Friday, and {that's not ideal}." },
  ],
  'need-check': [
    { fi: '{Meidän täytyy selvittää}, miksi palveluntarjoaja vastaa niin hitaasti.', ru: '{Нам нужно разобраться}, почему провайдер так медленно отвечает.', en: '{We need to look into} why the provider responds so slowly.' },
    { fi: '{Meidän täytyy selvittää} uudelleenyritysten määrä.', ru: '{Нам нужно разобраться} с количеством повторных попыток.', en: '{We need to look into} the number of retries.' },
    { fi: '{Meidän täytyy selvittää}, missä vaiheessa käyttäjät putoavat pois.', ru: '{Нам нужно разобраться}, где отваливаются пользователи.', en: '{We need to look into} where users drop off.' },
  ],
  'how-to-say': [
    { fi: '{Sanotaan näin}: julkaisu ei ole vielä valmis.', ru: '{Скажу так}: релиз ещё не готов.', en: "{Let me put it this way}: the release isn't ready yet." },
    { fi: '{Sanotaan näin}: luvut eivät näytä hyviltä.', ru: '{Скажу так}: цифры выглядят не очень.', en: "{Let me put it this way}: the numbers don't look good." },
    { fi: '{Sanotaan näin}: tarvitsemme toisen palveluntarjoajan.', ru: '{Скажу так}: нам нужен второй провайдер.', en: '{Let me put it this way}: we need a second provider.' },
  ],
  'explain-me': [
    { fi: 'Voitko {selittää minulle}, miten uudelleenyritykset toimivat?', ru: 'Можешь {объяснить мне}, как работают повторные попытки?', en: 'Can you {explain to me} how the retries work?' },
    { fi: 'Voisitko {selittää minulle}, miten palautus toimii?', ru: 'Не мог бы ты {объяснить мне}, как работает откат?', en: 'Could you {explain to me} how the rollback works?' },
    { fi: 'Voitko {selittää minulle}, kuka vastaa ohjeartikkeleista?', ru: 'Можешь {объяснить мне}, кто отвечает за справочные статьи?', en: 'Can you {explain to me} who owns the help articles?' },
  ],
  'discuss-about': [
    { fi: '{Käydään läpi} hinnoittelusivu ensi kerralla.', ru: 'Давай {обсудим} страницу с ценами в следующий раз.', en: "Let's {go over} the pricing page next time." },
    { fi: 'Haluan {käydä läpi} sopimuksen palveluntarjoajan kanssa.', ru: 'Я хочу {обсудить} договор с провайдером.', en: 'I want to {go over} the contract with the provider.' },
    { fi: '{Käydään läpi} avoimet riskit ennen julkaisua.', ru: 'Давайте {обсудим} открытые риски перед релизом.', en: "Let's {go over} the open risks before the release." },
  ],
  'do-decision': [
    { fi: 'Meidän täytyy {tehdä päätös} varapalveluntarjoajasta perjantaina.', ru: 'Нам нужно {принять решение} по резервному провайдеру в пятницу.', en: 'We need to {make a call on} the fallback provider on Friday.' },
    { fi: 'Kuka {tekee päätöksen} julkaisupäivästä?', ru: 'Кто {примет решение} по дате релиза?', en: 'Who will {make a call on} the release date?' },
    { fi: '{Tehdään päätös} hinnoittelusta huomenna.', ru: 'Давайте {примем решение} по ценам завтра.', en: "Let's {make a call on} pricing tomorrow." },
  ],
  'in-the-end-of': [
    { fi: 'Lähetän yhteenvedon {viikon loppuun mennessä}.', ru: 'Я пришлю итоги {к концу} недели.', en: "I'll send the summary {by the end of} the week." },
    { fi: 'Tarvitsemme päätöksen {päivän loppuun mennessä}.', ru: 'Нам нужно решение {к концу} дня.', en: 'We need a decision {by the end of} the day.' },
    { fi: 'Testit ovat valmiita {sprintin loppuun mennessä}.', ru: 'Тесты будут готовы {к концу} спринта.', en: 'The tests will be done {by the end of} the sprint.' },
  ],
  'make-meeting': [
    { fi: '{Sovitaan tapaaminen} lakitiimin kanssa keskiviikolle.', ru: 'Давай {назначим встречу} с юристами на среду.', en: "Let's {set up a meeting} with legal on Wednesday." },
    { fi: 'Voitko {sopia tapaamisen} tuen kanssa maanantaille?', ru: 'Можешь {назначить встречу} с поддержкой на понедельник?', en: 'Can you {set up a meeting} with support for Monday?' },
    { fi: '{Järjestän tapaamisen} palveluntarjoajan kanssa torstaiksi.', ru: 'Я {назначу встречу} с провайдером на четверг.', en: "I'll {set up a meeting} with the provider on Thursday." },
  ],
  'go-back': [
    { fi: '{Palaan asiaan} huomenna dashboardin kanssa.', ru: 'Я {вернусь к тебе} завтра с дашбордом.', en: "I'll {get back to you} tomorrow with the dashboard." },
    { fi: '{Palaan sinulle} asialistan kanssa vielä tänään.', ru: 'Я {вернусь к тебе} с повесткой сегодня.', en: "I'll {get back to you} with the agenda today." },
    { fi: 'Anna minulle tunti, niin {palaan asiaan}.', ru: 'Дай мне час, и я {вернусь к тебе}.', en: "Give me an hour and I'll {get back to you}." },
  ],
  'more-fast': [
    { fi: 'Palveluntarjoaja teki tarkistuksesta {nopeamman}.', ru: 'Провайдер сделал проверку {быстрее}.', en: 'The provider made the check {faster}.' },
    { fi: 'Tarvitsemme {nopeamman} tavan vahvistaa henkilöllisyys.', ru: 'Нам нужен {более быстрый} способ подтвердить личность.', en: 'We need a {faster} way to verify identity.' },
    { fi: 'Uusi prosessi on {nopeampi} kuin vanha.', ru: 'Новый процесс {быстрее} старого.', en: 'The new flow is {faster} than the old one.' },
  ],
  'lot-of-users': [
    { fi: '{Suuri osa käyttäjistä} putoaa pois rekisteröitymisessä.', ru: '{Значительная доля пользователей} отваливается на онбординге.', en: '{A large share of users} drop off during onboarding.' },
    { fi: '{Suuri osa käyttäjistä} odottaa korttimaksuja.', ru: '{Значительная доля пользователей} ждёт карточных платежей.', en: '{A large share of users} are waiting for card payments.' },
    { fi: '{Suuri osa käyttäjistä} tulee EU:n ulkopuolelta.', ru: '{Значительная доля пользователей} — из-за пределов ЕС.', en: '{A large share of users} come from outside the EU.' },
  ],
  agree: [
    { fi: '{Tuo on hyvä huomio}, tarkistetaan se ennen julkaisua.', ru: '{Справедливое замечание}, давай проверим это до релиза.', en: "{That's a fair point}, let's check it before the release." },
    { fi: '{Tuo on hyvä huomio} – tuki tarvitsee enemmän aikaa.', ru: '{Справедливое замечание}: поддержке нужно больше времени.', en: "{That's a fair point} – support needs more time." },
    { fi: '{Tuo on hyvä huomio}, mutta aikataulu on tiukka.', ru: '{Справедливое замечание}, но сроки сжатые.', en: "{That's a fair point}, but the timeline is tight." },
  ],
  'do-release': [
    { fi: 'Haluamme {julkaista version} viidentenätoista päivänä.', ru: 'Мы хотим {выпустить релиз} пятнадцатого числа.', en: 'We want to {ship the release} on the 15th.' },
    { fi: 'Emme voi {julkaista versiota} ennen kuin KYC toimii.', ru: 'Мы не можем {выпустить релиз}, пока не заработает KYC.', en: "We can't {ship the release} until KYC works." },
    { fi: 'Tiimi on valmis {julkaisemaan version} maanantaina.', ru: 'Команда готова {выпустить релиз} в понедельник.', en: 'The team is ready to {ship the release} on Monday.' },
  ],
  'problem-is': [
    { fi: '{Pullonkaula on} KYC-tarkistus.', ru: '{Узкое место} — проверка KYC.', en: '{The bottleneck is} the KYC check.' },
    { fi: '{Pullonkaula on} palveluntarjoajan vasteaika.', ru: '{Узкое место} — время ответа провайдера.', en: "{The bottleneck is} the provider's response time." },
    { fi: 'Tällä hetkellä {pullonkaula on} lakitiimin tarkastus.', ru: 'Сейчас {узкое место} — проверка юристами.', en: 'Right now {the bottleneck is} the legal review.' },
  ],
  'answers-long': [
    { fi: 'En ymmärrä, miksi palveluntarjoaja {vastaa niin hitaasti}.', ru: 'Не понимаю, почему провайдер {так долго отвечает}.', en: "I don't understand why the provider {takes so long to respond}." },
    { fi: 'API {vastaa niin hitaasti}, että käyttäjät luovuttavat.', ru: 'API {так долго отвечает}, что пользователи сдаются.', en: 'The API {takes so long to respond} that users give up.' },
    { fi: 'Jos tuki {vastaa niin hitaasti}, asiakkaat suuttuvat.', ru: 'Если поддержка {так долго отвечает}, клиенты злятся.', en: 'If support {takes so long to respond}, customers get upset.' },
  ],
}

// Prompt for hand-added phrases, which have no translated sentences yet.
const OWN_SENTENCE: Record<string, [string, string]> = {
  fi: ['Sano englanniksi oma lause, jossa käytät ilmausta ', '.'],
  ru: ['Скажи по-английски своё предложение с выражением ', '.'],
}

// Any other mother tongue: the instruction in English.
const ownSentence = (native: NativeLanguage): [string, string] => OWN_SENTENCE[native] ?? ['Say your own sentence in English with ', '.']

export interface Prompt {
  index: number
  /** The sentence is in the language being learnt with the phrase left out (no version in the mother tongue yet). */
  gap?: boolean
  /** Mother-tongue sentence split around the studied phrase: [before, phrase, after]. */
  native: [string, string, string]
  /** English model answer split the same way, or null when there is no fixed sentence (hand-added phrases). */
  english: [string, string, string] | null
}

function split(s: string): [string, string, string] {
  const m = s.match(/^(.*?)\{(.+?)\}(.*)$/)
  // Only the first {…} is marked; braces of a split phrase ("{Käydään} … {läpi}") are dropped from the rest.
  const plain = (x: string) => x.replace(/[{}]/g, '')
  return m ? [plain(m[1]), m[2], plain(m[3])] : [plain(s), '', '']
}

/** The phrase alone in the mother tongue, when it's known without asking a model: the AI's meaning or the sentence bank's rendering. */
export function phraseInNative(p: Phrase, native: NativeLanguage): string | null {
  if (p.native?.[native]) return p.native[native]!
  if (p.ai?.nativeMeaning) return p.ai.nativeMeaning
  const entry = p.ruleId ? BANK[p.ruleId]?.[0] : undefined
  const sentence = entry?.[native]
  return sentence ? split(sentence)[1] || null : null
}

/** A sentence for this phrase in the learner's mother tongue, never the same one twice in a row. */
export function promptFor(p: Phrase, native: NativeLanguage): Prompt {
  // Sentences written in the learner's own voice (from their meetings) come first.
  const own = p.practice?.[native]?.filter((x) => x.en.includes('{') && x.text.includes('{'))
  if (own?.length) {
    const options = own.map((_, i) => i).filter((i) => own.length === 1 || i !== p.lastSentence)
    const index = options[Math.floor(Math.random() * options.length)]
    return { index, native: split(own[index].text), english: split(own[index].en) }
  }
  const bank = (p.ruleId && BANK[p.ruleId]) || []
  if (p.edited) {
    // The English phrase was changed by hand, so the stored sentences no longer contain it:
    // ask for it by its mother-tongue form in a sentence of the learner's own.
    const [before, after] = ownSentence(native)
    return { index: -1, native: [before, p.native?.[native] ?? phraseInNative(p, native) ?? p.text, after], english: null }
  }
  if (p.ai) {
    // AI-found phrase: ask for it by its meaning in the mother tongue; the model
    // answer is the improved sentence from the learner's own call.
    const [before, after] = ownSentence(native)
    const s = p.ai.improvedSentence
    const i = s.toLowerCase().indexOf(p.text.toLowerCase())
    const english: Prompt['english'] = i >= 0 ? [s.slice(0, i), s.slice(i, i + p.text.length), s.slice(i + p.text.length)] : null
    return { index: -1, native: [before, p.ai.nativeMeaning || p.text, after], english }
  }
  if (bank.length === 0) {
    // No sentence yet: ask for the phrase by its mother-tongue form, never the English one.
    const [before, after] = ownSentence(native)
    return { index: -1, native: [before, p.native?.[native] ?? phraseInNative(p, native) ?? p.text, after], english: null }
  }
  const options = bank.map((_, i) => i).filter((i) => bank.length === 1 || i !== p.lastSentence)
  const index = options[Math.floor(Math.random() * options.length)]
  const english = split(bank[index].en)
  const translated = bank[index][native]
  // No version in this mother tongue yet: fill the gap in the language being learnt.
  if (!translated) return { index, gap: true, native: [english[0], '…', english[2]], english }
  return { index, native: split(translated), english }
}
