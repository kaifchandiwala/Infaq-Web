import { cookies } from 'next/headers'
import { asLanguage, createT, languageCookie } from './translate'

export async function language() {
  return asLanguage((await cookies()).get(languageCookie)?.value)
}
export const serverT = async () => createT(await language())
