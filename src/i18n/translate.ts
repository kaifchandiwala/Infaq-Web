import { zone } from '@/lib/format'
import { dictionary, messages } from './dictionary'

/** The English text is the key. A text without a translation simply stays English. */
export const languages = { en: 'English', hi: 'हिंदी', hinglish: 'Hinglish' } as const
export type Lang = keyof typeof languages
export const languageCookie = 'infaq-language'
export const htmlLang: Record<Lang, string> = { en: 'en', hi: 'hi', hinglish: 'hi-Latn' }

export const asLanguage = (value: string | undefined): Lang =>
  value === 'hi' || value === 'hinglish' ? value : 'en'

type Vars = Record<string, string | number>
export type T = {
  (text: string, vars?: Vars): string
  lang: Lang
  /** December 2026, or Dec when short. */
  period: (month: string, short?: boolean) => string
  date: (iso: string) => string
  dateTime: (iso: string) => string
  /** A sentence from the server, numbers and names included. */
  message: (text: string) => string
  /** A name kept in the database in several languages, such as a fund. */
  label: (labels: Record<string, string | undefined>, fallback?: string) => string
}

const column: Record<Lang, 0 | 1 | null> = { en: null, hi: 0, hinglish: 1 }
const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (all, key: string) => String(vars[key] ?? all)) : text

/** "1 entries" reads wrong in English. Hindi and Hinglish texts fit any number. */
const one = (text: string, vars?: Vars) =>
  String(vars?.n) === '1'
    ? text.replace(
        /\{n\} (active )?(entrie|visit|Galla|month|donor)s( are| have)?/,
        (_all, active = '', word: string, verb = '') =>
          `{n} ${active}${word === 'entrie' ? 'entry' : word}${verb && (verb === ' are' ? ' is' : ' has')}`,
      )
    : text

/** Messages with {placeholders}, as patterns: this is how server sentences are recognised. */
let patterns: { text: string; test: RegExp }[] | null = null
function match(text: string) {
  patterns ??= Object.keys(messages)
    .filter((key) => key.includes('{'))
    .map((key) => ({
      text: key,
      test: new RegExp(
        '^' +
          key
            .split(/(\{\w+\})/)
            .map((part) =>
              part.startsWith('{')
                ? `(?<${part.slice(1, -1)}>.+?)`
                : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            )
            .join('') +
          '$',
      ),
    }))
  for (const pattern of patterns) {
    const found = pattern.test.exec(text)
    if (found) return { text: pattern.text, vars: { ...found.groups } as Record<string, string> }
  }
  return null
}

const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2026, i, 1)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }),
)

export function createT(lang: Lang): T {
  const at = column[lang]
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleString(locale, { ...options, timeZone: zone })
  const period = (month: string, short = false) =>
    format(month + '-01T00:00:00Z', {
      month: short ? 'short' : 'long',
      year: short ? undefined : 'numeric',
    })

  const translate = (text: string, vars?: Vars) =>
    fill(at === null ? one(text, vars) : (dictionary[text]?.[at] ?? text), vars)

  return Object.assign(translate, {
    lang,
    period,
    date: (iso: string) => format(iso, { day: 'numeric', month: 'short', year: 'numeric' }),
    dateTime: (iso: string) =>
      format(iso, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    message: (text: string) => {
      if (at === null) return text
      if (dictionary[text]) return dictionary[text][at]
      const found = match(text)
      if (!found) return text
      for (const [key, value] of Object.entries(found.vars)) {
        const [name, year] = value.split(' ')
        const index = monthNames.indexOf(name)
        if (index >= 0 && /^\d{4}$/.test(year ?? ''))
          found.vars[key] = period(year + '-' + String(index + 1).padStart(2, '0'))
      }
      return translate(found.text, found.vars)
    },
    label: (labels: Record<string, string | undefined>, fallback = '') =>
      (lang === 'hi' ? labels.hi : undefined) ?? labels.en ?? labels.hi ?? fallback,
  })
}
