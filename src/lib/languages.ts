// Languages offered for "language to learn" and "mother tongue".
// code: ISO 639-1; name: in English; own: the language's name for itself; speech: locale for speech recognition.
export interface Language {
  code: string
  name: string
  own: string
  speech: string
}

export const LANGUAGES: Language[] = [
  { code: 'ar', name: 'Arabic', own: 'العربية', speech: 'ar-SA' },
  { code: 'hy', name: 'Armenian', own: 'Հայերեն', speech: 'hy-AM' },
  { code: 'az', name: 'Azerbaijani', own: 'Azərbaycan', speech: 'az-AZ' },
  { code: 'bn', name: 'Bengali', own: 'বাংলা', speech: 'bn-BD' },
  { code: 'bg', name: 'Bulgarian', own: 'Български', speech: 'bg-BG' },
  { code: 'zh', name: 'Chinese', own: '中文', speech: 'zh-CN' },
  { code: 'hr', name: 'Croatian', own: 'Hrvatski', speech: 'hr-HR' },
  { code: 'cs', name: 'Czech', own: 'Čeština', speech: 'cs-CZ' },
  { code: 'da', name: 'Danish', own: 'Dansk', speech: 'da-DK' },
  { code: 'nl', name: 'Dutch', own: 'Nederlands', speech: 'nl-NL' },
  { code: 'en', name: 'English', own: 'English', speech: 'en-US' },
  { code: 'et', name: 'Estonian', own: 'Eesti', speech: 'et-EE' },
  { code: 'tl', name: 'Filipino', own: 'Filipino', speech: 'fil-PH' },
  { code: 'fi', name: 'Finnish', own: 'Suomi', speech: 'fi-FI' },
  { code: 'fr', name: 'French', own: 'Français', speech: 'fr-FR' },
  { code: 'ka', name: 'Georgian', own: 'ქართული', speech: 'ka-GE' },
  { code: 'de', name: 'German', own: 'Deutsch', speech: 'de-DE' },
  { code: 'el', name: 'Greek', own: 'Ελληνικά', speech: 'el-GR' },
  { code: 'he', name: 'Hebrew', own: 'עברית', speech: 'he-IL' },
  { code: 'hi', name: 'Hindi', own: 'हिन्दी', speech: 'hi-IN' },
  { code: 'hu', name: 'Hungarian', own: 'Magyar', speech: 'hu-HU' },
  { code: 'is', name: 'Icelandic', own: 'Íslenska', speech: 'is-IS' },
  { code: 'id', name: 'Indonesian', own: 'Bahasa Indonesia', speech: 'id-ID' },
  { code: 'it', name: 'Italian', own: 'Italiano', speech: 'it-IT' },
  { code: 'ja', name: 'Japanese', own: '日本語', speech: 'ja-JP' },
  { code: 'kk', name: 'Kazakh', own: 'Қазақ тілі', speech: 'kk-KZ' },
  { code: 'ko', name: 'Korean', own: '한국어', speech: 'ko-KR' },
  { code: 'lv', name: 'Latvian', own: 'Latviešu', speech: 'lv-LV' },
  { code: 'lt', name: 'Lithuanian', own: 'Lietuvių', speech: 'lt-LT' },
  { code: 'ms', name: 'Malay', own: 'Bahasa Melayu', speech: 'ms-MY' },
  { code: 'no', name: 'Norwegian', own: 'Norsk', speech: 'nb-NO' },
  { code: 'fa', name: 'Persian', own: 'فارسی', speech: 'fa-IR' },
  { code: 'pl', name: 'Polish', own: 'Polski', speech: 'pl-PL' },
  { code: 'pt', name: 'Portuguese', own: 'Português', speech: 'pt-PT' },
  { code: 'ro', name: 'Romanian', own: 'Română', speech: 'ro-RO' },
  { code: 'ru', name: 'Russian', own: 'Русский', speech: 'ru-RU' },
  { code: 'sr', name: 'Serbian', own: 'Српски', speech: 'sr-RS' },
  { code: 'sk', name: 'Slovak', own: 'Slovenčina', speech: 'sk-SK' },
  { code: 'sl', name: 'Slovenian', own: 'Slovenščina', speech: 'sl-SI' },
  { code: 'es', name: 'Spanish', own: 'Español', speech: 'es-ES' },
  { code: 'sw', name: 'Swahili', own: 'Kiswahili', speech: 'sw-KE' },
  { code: 'sv', name: 'Swedish', own: 'Svenska', speech: 'sv-SE' },
  { code: 'th', name: 'Thai', own: 'ไทย', speech: 'th-TH' },
  { code: 'tr', name: 'Turkish', own: 'Türkçe', speech: 'tr-TR' },
  { code: 'uk', name: 'Ukrainian', own: 'Українська', speech: 'uk-UA' },
  { code: 'ur', name: 'Urdu', own: 'اردو', speech: 'ur-PK' },
  { code: 'uz', name: 'Uzbek', own: 'Oʻzbek', speech: 'uz-UZ' },
  { code: 'vi', name: 'Vietnamese', own: 'Tiếng Việt', speech: 'vi-VN' },
]

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]))

/** English name of a language code, e.g. 'fi' → 'Finnish'. Unknown codes come back as they are. */
export const languageName = (code: string) => BY_CODE.get(code)?.name ?? code

/** Locale for speech recognition, e.g. 'fi' → 'fi-FI'. */
export const speechLocale = (code: string) => BY_CODE.get(code)?.speech ?? code

/** Dropdown label: "Finnish · Suomi", or just "English" when the two names match. */
export const languageLabel = (l: Language) => (l.own === l.name ? l.name : `${l.name} · ${l.own}`)

/** Mother tongues the built-in practice sentences are written in. Others get fill-in-the-gap sentences in the language being learnt. */
export const SENTENCE_LANGUAGES = ['fi', 'ru']
