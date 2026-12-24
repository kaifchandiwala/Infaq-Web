export const locales = { en: 'ltr', hi: 'ltr', gu: 'ltr', ur: 'rtl' } as const
export const zone = 'Asia/Kolkata'
export function currentMonth() {
  return new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', timeZone: zone }).format(
    new Date(),
  )
}
export function shift(month: string, offset: number) {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1 + offset, 1)).toISOString().slice(0, 7)
}
export function period(month: string, short = false) {
  return new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: short ? undefined : 'numeric',
    timeZone: zone,
  })
}
export const number = (v: number) => v.toLocaleString('en-IN')
export const rupees = (v: number) => '₹' + number(v)
export const compact = (n: number) =>
  n >= 1e7
    ? +(n / 1e7).toFixed(2) + 'Cr'
    : n >= 1e5
      ? +(n / 1e5).toFixed(2) + 'L'
      : n >= 1000
        ? +(n / 1000).toFixed(1) + 'K'
        : String(n)
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
}
