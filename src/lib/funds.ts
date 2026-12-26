import type { T } from '@/i18n/translate'
import type { Fund } from '@/services/funds'

export function fundName(funds: Fund[], code: string, t: T) {
  const fund = funds.find((f) => f.code === code)
  return fund ? t.label(fund.labels, code) : code
}
