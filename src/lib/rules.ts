// Stand-in for the LLM phrase finder: each rule spots a weak wording in the
// learner's speech and proposes a stronger phrase. Swap `findWeakSpots` in
// analyze.ts for an API call to replace it; the rest of the app only needs
// { ruleId, text, why, weakness, keywords } per suggestion.
export interface Rule {
  id: string
  pattern: RegExp
  better: string
  why: string
  weakness: number // 0..1, 1 = a grammar error, lower = merely plain
  keywords: string[] // topics where the better phrase fits
}

export const RULES: Rule[] = [
  { id: 'i-think', pattern: /\bI think\b/gi, better: 'My take is that', why: 'Overused opener; states a clearer position', weakness: 0.35, keywords: ['release', 'risk', 'decision', 'launch'] },
  { id: 'very-important', pattern: /\bvery important\b/gi, better: 'a top priority', why: '"Very important" is vague; this signals ranking', weakness: 0.6, keywords: ['release', 'launch', 'quarter', 'support'] },
  { id: 'big-problem', pattern: /\b(?:very )?big problem\b/gi, better: 'a major blocker', why: 'Names what the problem does to the project', weakness: 0.7, keywords: ['launch', 'release', 'kyc', 'risk'] },
  { id: 'not-good', pattern: /\bit is not good\b/gi, better: "that's not ideal", why: 'Softer and more natural in a work call', weakness: 0.6, keywords: ['conversion', 'activation', 'slow'] },
  { id: 'need-check', pattern: /\bwe need to check\b/gi, better: 'we need to look into', why: '"Check" is generic; this means investigate', weakness: 0.45, keywords: ['provider', 'conversion', 'numbers', 'retries'] },
  { id: 'how-to-say', pattern: /\bhow to say\b/gi, better: 'let me put it this way', why: 'Filler that signals searching for words', weakness: 0.8, keywords: [] },
  { id: 'explain-me', pattern: /\bexplain me\b/gi, better: 'explain to me', why: 'Grammar: "explain" needs "to" before the person', weakness: 1, keywords: ['retries', 'support', 'rollback'] },
  { id: 'discuss-about', pattern: /\bdiscuss about\b/gi, better: 'go over', why: 'Grammar: "discuss" takes no "about"', weakness: 0.9, keywords: ['provider', 'pricing'] },
  { id: 'do-decision', pattern: /\bdo a decision\b/gi, better: 'make a call on', why: 'Grammar: you make, not do, a decision', weakness: 1, keywords: ['provider', 'fallback', 'decision'] },
  { id: 'in-the-end-of', pattern: /\bin the end of\b/gi, better: 'by the end of', why: 'Deadlines take "by the end of"', weakness: 0.9, keywords: ['week', 'deadline', 'release'] },
  { id: 'make-meeting', pattern: /\bmake the meeting\b/gi, better: 'set up a meeting', why: 'Natural collocation for arranging a meeting', weakness: 0.9, keywords: ['legal', 'support', 'agenda'] },
  { id: 'go-back', pattern: /\bgo back to you\b/gi, better: 'get back to you', why: '"Go back" means return to a place', weakness: 1, keywords: ['agenda', 'dashboard', 'numbers'] },
  { id: 'more-fast', pattern: /\bmore fast\b/gi, better: 'faster', why: 'Grammar: short adjectives take -er', weakness: 1, keywords: ['provider', 'kyc'] },
  { id: 'lot-of-users', pattern: /\ba lot of users\b/gi, better: 'a large share of users', why: 'More precise when talking about metrics', weakness: 0.4, keywords: ['users', 'conversion', 'onboarding', 'activation'] },
  { id: 'agree', pattern: /\bI agree with you\b/gi, better: "That's a fair point", why: 'Acknowledges the argument, not just the person', weakness: 0.3, keywords: [] },
  { id: 'do-release', pattern: /\bdo the release\b/gi, better: 'ship the release', why: 'Product teams "ship" or "roll out" releases', weakness: 0.7, keywords: ['release', 'launch'] },
  { id: 'problem-is', pattern: /\bthe problem is\b/gi, better: 'the bottleneck is', why: 'Points at what slows the flow down', weakness: 0.5, keywords: ['kyc', 'provider', 'retries', 'conversion'] },
  { id: 'answers-long', pattern: /\banswers so long\b/gi, better: 'takes so long to respond', why: '"Answer long" is not idiomatic for latency', weakness: 0.9, keywords: ['provider', 'kyc'] },
]
