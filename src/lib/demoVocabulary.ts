// The sample vocabulary a new dashboard starts with: nine expressions from the one sample
// meeting (public/samples/call-1-weekly-sync.txt), written out ahead of time so a new user
// needs no AI call at all. Practice sentences come ready in every mother tongue of
// src/lib/languages.ts: for the first five, two each in the languages below and one each in
// src/lib/demoVocabularyMore.ts; for the last four, one each in src/lib/demoVocabularyExtra.ts.
//
// In every sentence the expression is wrapped in {braces}: in English it is what the spoken
// answer must contain, in the mother tongue it is underlined for the learner.

import type { AiDetails, NativeLanguage, Phrase, Transcript } from '../types'
import { MORE_LANGUAGES } from './demoVocabularyMore'
import { EXTRA_LANGUAGES } from './demoVocabularyExtra'

export const DEMO_FILE = 'call-1-weekly-sync.txt'

interface DemoPhrase {
  id: string
  text: string
  /** The sentence in the sample call and the clumsy part of it. */
  said: string
  weak: string
  improved: string
  sense: string
  type: string
  explanation: string
  priority: number
  /** Two practice sentences in English. */
  en: [string, string]
  /** Per mother tongue: the expression, then the two sentences above (the second may be missing). */
  native: Partial<Record<NativeLanguage, [string, string, string?]>>
}

export const DEMO_PHRASES: DemoPhrase[] = [
  {
    id: 'demo-make-a-decision',
    text: 'make a decision',
    said: 'Also, I think we must do a decision about the fallback provider in the end of the week.',
    weak: 'do a decision',
    improved: 'Also, I think we must make a decision about the fallback provider by the end of the week.',
    sense: 'deciding something as a team',
    type: 'collocation',
    explanation: 'In English you make a decision; "do a decision" sounds like a direct translation.',
    priority: 88,
    en: ['We must {make a decision} about the fallback provider this week.', "Let's {make a decision} on Friday when we see the numbers."],
    native: {
      fi: ['tehdä päätös', 'Meidän täytyy {tehdä päätös} varapalveluntarjoajasta tällä viikolla.', '{Tehdään päätös} perjantaina, kun näemme luvut.'],
      ru: ['принять решение', 'Нам нужно {принять решение} по резервному провайдеру на этой неделе.', 'Давайте {примем решение} в пятницу, когда увидим цифры.'],
      uk: ['ухвалити рішення', 'Нам треба {ухвалити рішення} щодо резервного провайдера цього тижня.', 'Давайте {ухвалимо рішення} в пʼятницю, коли побачимо цифри.'],
      de: ['eine Entscheidung treffen', 'Diese Woche müssen wir über den Ersatzanbieter {eine Entscheidung treffen}.', 'Lass uns am Freitag {eine Entscheidung treffen}, wenn wir die Zahlen sehen.'],
      fr: ['prendre une décision', 'Nous devons {prendre une décision} sur le prestataire de secours cette semaine.', '{Prenons une décision} vendredi, quand nous verrons les chiffres.'],
      es: ['tomar una decisión', 'Tenemos que {tomar una decisión} sobre el proveedor de respaldo esta semana.', '{Tomemos una decisión} el viernes, cuando veamos los números.'],
      it: ['prendere una decisione', 'Dobbiamo {prendere una decisione} sul fornitore di riserva questa settimana.', '{Prendiamo una decisione} venerdì, quando vedremo i numeri.'],
      pt: ['tomar uma decisão', 'Precisamos {tomar uma decisão} sobre o fornecedor reserva esta semana.', 'Vamos {tomar uma decisão} na sexta, quando virmos os números.'],
      pl: ['podjąć decyzję', 'Musimy {podjąć decyzję} w sprawie zapasowego dostawcy w tym tygodniu.', '{Podejmijmy decyzję} w piątek, gdy zobaczymy liczby.'],
      et: ['otsust tegema', 'Peame sel nädalal varuteenusepakkuja kohta {otsuse tegema}.', '{Teeme otsuse} reedel, kui numbrid on näha.'],
      zh: ['做决定', '我们这周必须就备用服务商{做出决定}。', '周五看到数据后我们再{做决定}吧。'],
      ja: ['決定を下す', '今週中に代替プロバイダーについて{決定を下す}必要があります。', '金曜日に数字を見てから{決めましょう}。'],
    },
  },
  {
    id: 'demo-explain-to-me',
    text: 'explain to me',
    said: 'Okay. Can you explain me how the retries work now?',
    weak: 'explain me',
    improved: 'Okay. Can you explain to me how the retries work now?',
    sense: 'asking someone to explain something',
    type: 'grammar',
    explanation: '"Explain" needs "to" before the person: explain something to me.',
    priority: 84,
    en: ['Mark, can you {explain to me} how the retries work now?', 'Could you {explain to me} why the rollback took an hour?'],
    native: {
      fi: ['selittää minulle', 'Mark, voitko {selittää minulle}, miten uudelleenyritykset nyt toimivat?', 'Voisitko {selittää minulle}, miksi palautus kesti tunnin?'],
      ru: ['объяснить мне', 'Марк, можешь {объяснить мне}, как сейчас работают ретраи?', 'Не мог бы ты {объяснить мне}, почему откат занял час?'],
      uk: ['пояснити мені', 'Марку, можеш {пояснити мені}, як зараз працюють повторні спроби?', 'Чи не міг би ти {пояснити мені}, чому відкат тривав годину?'],
      de: ['mir erklären', 'Mark, kannst du {mir erklären}, wie die Wiederholungen jetzt funktionieren?', 'Könntest du {mir erklären}, warum das Rollback eine Stunde gedauert hat?'],
      fr: ['m’expliquer', 'Mark, peux-tu {m’expliquer} comment fonctionnent les relances maintenant ?', 'Pourrais-tu {m’expliquer} pourquoi le rollback a pris une heure ?'],
      es: ['explicarme', 'Mark, ¿puedes {explicarme} cómo funcionan ahora los reintentos?', '¿Podrías {explicarme} por qué el rollback tardó una hora?'],
      it: ['spiegarmi', 'Mark, puoi {spiegarmi} come funzionano adesso i tentativi ripetuti?', 'Potresti {spiegarmi} perché il rollback è durato un’ora?'],
      pt: ['me explicar', 'Mark, você pode {me explicar} como as novas tentativas funcionam agora?', 'Você poderia {me explicar} por que o rollback levou uma hora?'],
      pl: ['wyjaśnić mi', 'Mark, możesz {wyjaśnić mi}, jak teraz działają ponowienia?', 'Czy mógłbyś {wyjaśnić mi}, dlaczego wycofanie zajęło godzinę?'],
      et: ['mulle selgitama', 'Mark, kas sa saad {mulle selgitada}, kuidas korduskatsed nüüd töötavad?', 'Kas sa saaksid {mulle selgitada}, miks tagasipööramine tund aega võttis?'],
      zh: ['给我解释一下', 'Mark，你能{给我解释一下}现在重试是怎么工作的吗？', '你能{给我解释一下}为什么回滚花了一个小时吗？'],
      ja: ['私に説明する', 'Markさん、今のリトライの仕組みを{説明してもらえますか}？', 'ロールバックになぜ1時間かかったのか{説明してもらえますか}？'],
    },
  },
  {
    id: 'demo-take-so-long-to-respond',
    text: 'take so long to respond',
    said: 'We need to check why the provider answers so long.',
    weak: 'answers so long',
    improved: 'We need to check why the provider takes so long to respond.',
    sense: 'something or someone being slow to reply',
    type: 'idiom',
    explanation: 'For slowness, English says something takes long to respond, not that it "answers so long".',
    priority: 80,
    en: ['We need to check why the KYC provider {takes so long to respond}.', 'Support asked why the provider {takes so long to respond} on Mondays.'],
    native: {
      fi: ['kestää niin kauan vastata', 'Meidän täytyy selvittää, miksi KYC-palveluntarjoajalla {kestää niin kauan vastata}.', 'Tuki kysyi, miksi palveluntarjoajalla {kestää niin kauan vastata} maanantaisin.'],
      ru: ['так долго отвечать', 'Нам нужно выяснить, почему KYC-провайдер {так долго отвечает}.', 'Поддержка спросила, почему провайдер {так долго отвечает} по понедельникам.'],
      uk: ['так довго відповідати', 'Нам треба зʼясувати, чому KYC-провайдер {так довго відповідає}.', 'Підтримка запитала, чому провайдер {так довго відповідає} по понеділках.'],
      de: ['so lange für eine Antwort brauchen', 'Wir müssen prüfen, warum der KYC-Anbieter {so lange für eine Antwort braucht}.', 'Der Support hat gefragt, warum der Anbieter montags {so lange für eine Antwort braucht}.'],
      fr: ['mettre autant de temps à répondre', 'Nous devons vérifier pourquoi le prestataire KYC {met autant de temps à répondre}.', 'Le support a demandé pourquoi le prestataire {met autant de temps à répondre} le lundi.'],
      es: ['tardar tanto en responder', 'Tenemos que averiguar por qué el proveedor de KYC {tarda tanto en responder}.', 'Soporte preguntó por qué el proveedor {tarda tanto en responder} los lunes.'],
      it: ['metterci così tanto a rispondere', 'Dobbiamo capire perché il fornitore KYC {ci mette così tanto a rispondere}.', 'Il supporto ha chiesto perché il fornitore {ci mette così tanto a rispondere} il lunedì.'],
      pt: ['demorar tanto para responder', 'Precisamos verificar por que o fornecedor de KYC {demora tanto para responder}.', 'O suporte perguntou por que o fornecedor {demora tanto para responder} às segundas.'],
      pl: ['tak długo odpowiadać', 'Musimy sprawdzić, dlaczego dostawca KYC {tak długo odpowiada}.', 'Wsparcie zapytało, dlaczego dostawca {tak długo odpowiada} w poniedziałki.'],
      et: ['nii kaua vastama', 'Peame välja selgitama, miks KYC-teenusepakkuja {nii kaua vastab}.', 'Tugi küsis, miks teenusepakkuja esmaspäeviti {nii kaua vastab}.'],
      zh: ['回复这么慢', '我们需要查一下为什么KYC服务商{回复这么慢}。', '客服问为什么服务商周一{回复这么慢}。'],
      ja: ['返答にこんなに時間がかかる', 'KYCプロバイダーがなぜ{返答にこんなに時間がかかる}のか調べる必要があります。', '月曜日にプロバイダーがなぜ{返答にこんなに時間がかかる}のか、サポートに聞かれました。'],
    },
  },
  {
    id: 'demo-get-back-to-you',
    text: 'get back to you',
    said: 'I will go back to you with the agenda.',
    weak: 'go back to you',
    improved: 'I will get back to you with the agenda.',
    sense: 'replying to someone later with an answer',
    type: 'phrasal verb',
    explanation: '"Get back to you" means replying later; "go back to you" means physically returning.',
    priority: 78,
    en: ["I'll {get back to you} with the agenda tomorrow.", "Let me check with legal and {get back to you} by Friday."],
    native: {
      fi: ['palata asiaan', '{Palaan asiaan} esityslistan kanssa huomenna.', 'Tarkistan asian lakitiimiltä ja {palaan asiaan} perjantaihin mennessä.'],
      ru: ['вернуться к вам с ответом', 'Я {вернусь к тебе} с повесткой завтра.', 'Я уточню у юристов и {вернусь к тебе с ответом} до пятницы.'],
      uk: ['повернутися до вас із відповіддю', 'Я {повернуся до тебе} з порядком денним завтра.', 'Я уточню в юристів і {повернуся до тебе з відповіддю} до пʼятниці.'],
      de: ['sich bei jemandem melden', 'Morgen {melde ich mich bei dir} mit der Agenda.', 'Ich kläre das mit der Rechtsabteilung und {melde mich bis Freitag bei dir}.'],
      fr: ['revenir vers vous', 'Je {reviens vers toi} demain avec l’ordre du jour.', 'Je vérifie avec le juridique et je {reviens vers toi} d’ici vendredi.'],
      es: ['volver a contactarte', '{Vuelvo a contactarte} mañana con la agenda.', 'Lo consulto con legal y {vuelvo a contactarte} antes del viernes.'],
      it: ['farti sapere', 'Domani {ti faccio sapere} con l’ordine del giorno.', 'Verifico con l’ufficio legale e {ti faccio sapere} entro venerdì.'],
      pt: ['dar um retorno', 'Amanhã eu {te dou um retorno} com a pauta.', 'Vou confirmar com o jurídico e {te dou um retorno} até sexta.'],
      pl: ['odezwać się z odpowiedzią', '{Odezwę się} jutro z agendą.', 'Sprawdzę to z działem prawnym i {odezwę się} do piątku.'],
      et: ['sulle teada andma', '{Annan sulle homme teada}, mis päevakorras on.', 'Uurin juristidelt ja {annan sulle reedeks teada}.'],
      zh: ['回头答复你', '我明天{回复你}议程的事。', '我跟法务确认一下，周五前{回复你}。'],
      ja: ['折り返し連絡する', '明日、議題について{折り返し連絡します}。', '法務に確認して、金曜日までに{折り返し連絡します}。'],
    },
  },
  {
    id: 'demo-discuss-something',
    text: 'discuss something',
    said: 'I want to discuss about it with the provider on Thursday.',
    weak: 'discuss about',
    improved: 'I want to discuss it with the provider on Thursday.',
    sense: 'talking a topic through with someone',
    type: 'grammar',
    explanation: '"Discuss" takes its topic directly, without "about".',
    priority: 74,
    en: ['I want to {discuss the retries} with the provider on Thursday.', "Let's {discuss the pricing page} next week."],
    native: {
      fi: ['keskustella jostakin', 'Haluan {keskustella uudelleenyrityksistä} palveluntarjoajan kanssa torstaina.', '{Keskustellaan hinnoittelusivusta} ensi viikolla.'],
      ru: ['обсудить что-то', 'Я хочу {обсудить ретраи} с провайдером в четверг.', 'Давайте {обсудим страницу с ценами} на следующей неделе.'],
      uk: ['обговорити щось', 'Я хочу {обговорити повторні спроби} з провайдером у четвер.', 'Давайте {обговоримо сторінку з цінами} наступного тижня.'],
      de: ['etwas besprechen', 'Ich möchte am Donnerstag mit dem Anbieter {die Wiederholungen besprechen}.', 'Lass uns nächste Woche {die Preisseite besprechen}.'],
      fr: ['discuter de quelque chose', 'Je veux {discuter des relances} avec le prestataire jeudi.', '{Discutons de la page des tarifs} la semaine prochaine.'],
      es: ['hablar de algo', 'Quiero {hablar de los reintentos} con el proveedor el jueves.', '{Hablemos de la página de precios} la próxima semana.'],
      it: ['discutere di qualcosa', 'Voglio {discutere dei tentativi ripetuti} con il fornitore giovedì.', '{Discutiamo della pagina dei prezzi} la prossima settimana.'],
      pt: ['discutir algo', 'Quero {discutir as novas tentativas} com o fornecedor na quinta.', 'Vamos {discutir a página de preços} na próxima semana.'],
      pl: ['omówić coś', 'Chcę {omówić ponowienia} z dostawcą w czwartek.', '{Omówmy stronę z cennikiem} w przyszłym tygodniu.'],
      et: ['midagi arutama', 'Tahan neljapäeval teenusepakkujaga {korduskatseid arutada}.', '{Arutame hinnalehte} järgmisel nädalal.'],
      zh: ['讨论某事', '我想周四和服务商{讨论一下重试的问题}。', '我们下周{讨论一下价格页面}吧。'],
      ja: ['〜について話し合う', '木曜日にプロバイダーと{リトライについて話し合いたい}です。', '来週、{料金ページについて話し合いましょう}。'],
    },
  },
  {
    id: 'demo-by-the-end-of-the-week',
    text: 'by the end of the week',
    said: 'Also, I think we must do a decision about the fallback provider in the end of the week.',
    weak: 'in the end of the week',
    improved: 'Also, I think we must make a decision about the fallback provider by the end of the week.',
    sense: 'a deadline: no later than the last working day of the week',
    type: 'preposition',
    explanation: 'For a deadline English says "by the end of"; "in the end" means "finally".',
    priority: 72,
    en: ['We need the provider contract signed {by the end of the week}.', 'Can you send me the numbers {by the end of the week}?'],
    native: {},
  },
  {
    id: 'demo-set-up-a-meeting',
    text: 'set up a meeting',
    said: "Okay, then let's make the meeting with legal on Wednesday.",
    weak: 'make the meeting',
    improved: "Okay, then let's set up a meeting with legal on Wednesday.",
    sense: 'arranging a meeting with someone',
    type: 'collocation',
    explanation: 'You set up (or arrange, schedule) a meeting; "make the meeting" sounds like a direct translation.',
    priority: 70,
    en: ["Let's {set up a meeting} with legal on Wednesday.", "I'll {set up a meeting} with the provider for Thursday."],
    native: {},
  },
  {
    id: 'demo-a-top-priority',
    text: 'a top priority',
    said: 'So, I think the release is very important for us this quarter.',
    weak: 'very important for us',
    improved: 'So, I think the release is a top priority for us this quarter.',
    sense: 'the most important thing to work on now',
    type: 'business phrase',
    explanation: '"A top priority" says what matters most in a plan; "very important" is vaguer.',
    priority: 68,
    en: ['The card payments release is {a top priority} this quarter.', 'Fixing the KYC check is {a top priority} for the team.'],
    native: {},
  },
  {
    id: 'demo-a-blocker',
    text: 'a blocker',
    said: 'If KYC stays this slow, it is a very big problem for the launch.',
    weak: 'a very big problem',
    improved: "If KYC stays this slow, it's a blocker for the launch.",
    sense: 'something that stops work or a launch from going ahead',
    type: 'business word',
    explanation: 'In product teams "a blocker" is the precise word for a problem that stops a release.',
    priority: 66,
    en: ["If KYC stays this slow, it's {a blocker} for the launch.", 'The missing contract is {a blocker} for the release.'],
    native: {},
  },
]

// Fill in the other mother tongues, and English (for an English speaker the sentence is its own prompt).
DEMO_PHRASES.forEach((d, i) => {
  for (const [lang, five] of Object.entries(MORE_LANGUAGES)) if (i < 5) d.native[lang] ??= five[i]
  for (const [lang, four] of Object.entries(EXTRA_LANGUAGES)) if (i >= 5) d.native[lang] ??= four[i - 5]
  d.native.en ??= [d.text, d.en[0], d.en[1]]
})

const isDemoId = new Set(DEMO_PHRASES.map((d) => d.id))
export const isDemoPhrase = (p: Phrase) => isDemoId.has(p.id)

/** The sample expressions as study-list entries, all still new, tied to the sample call. */
export function demoPhrases(t: Transcript, native: NativeLanguage, now: number): Phrase[] {
  return DEMO_PHRASES.map((d, i) => {
    const line = t.lines.find((l) => l.text.includes(d.weak))
    const own = d.native[native]
    const practice: Phrase['practice'] = {}
    for (const [lang, v] of Object.entries(d.native)) if (v) practice[lang] = [{ en: d.en[0], text: v[1] }, ...(v[2] ? [{ en: d.en[1], text: v[2] }] : [])]
    const ai: AiDetails = {
      sense: d.sense,
      originalExpression: d.weak,
      originalSentence: line?.text ?? d.said,
      improvedSentence: d.improved,
      improvementType: d.type,
      explanation: d.explanation,
      nativeMeaning: own?.[0] ?? '',
      scores: { domain: 9, frequency: 8, improvement: 9 },
      rationales: { domain: 'Comes up in planning and status meetings.', frequency: 'You could have used it in this meeting.', improvement: d.explanation },
      observed: 1,
      confidence: 'high',
      priority: d.priority,
    }
    return {
      id: d.id,
      text: d.text,
      source: 'ai',
      ai,
      status: 'new',
      priority: { domainFit: 0.9, frequency: 0.8, weakness: 0.9, score: d.priority },
      occurrences: [{ transcriptId: t.id, time: line?.time ?? '', quote: line?.text ?? d.said, weak: d.weak }],
      createdAt: now - (DEMO_PHRASES.length - i) * 1000,
      stage: 0,
      attempts: [],
      usedIn: [],
      native: Object.fromEntries(Object.entries(d.native).map(([lang, v]) => [lang, v![0]])),
      practice,
    }
  })
}
