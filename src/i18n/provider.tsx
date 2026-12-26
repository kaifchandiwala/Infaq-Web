'use client'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createT, htmlLang, languageCookie, languages, type Lang, type T } from './translate'

const LanguageContext = createContext<{ t: T; choose: (lang: Lang) => void } | null>(null)

export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLang] = useState(initial)
  const router = useRouter()
  const value = useMemo(
    () => ({
      t: createT(lang),
      choose: (next: Lang) => {
        document.cookie = `${languageCookie}=${next}; path=/; max-age=31536000; samesite=lax`
        document.documentElement.lang = htmlLang[next]
        setLang(next)
        // The login page is drawn on the server.
        router.refresh()
      },
    }),
    [lang, router],
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export const useT = () => useContext(LanguageContext)!.t

export function LanguageChoice() {
  const { t, choose } = useContext(LanguageContext)!
  return (
    <div className="chips language-choice" role="group" aria-label={t('Language')}>
      {(Object.keys(languages) as Lang[]).map((key) => (
        <button
          key={key}
          type="button"
          lang={htmlLang[key]}
          aria-pressed={t.lang === key}
          onClick={() => choose(key)}
        >
          {languages[key]}
        </button>
      ))}
    </div>
  )
}
