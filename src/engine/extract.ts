import { firstLiveMatch } from './negation'
import { RULES } from './rules'
import type { KeyTerm } from './types'

const WORD_DAYS: Record<string, number> = { thirty: 30, sixty: 60, ninety: 90 }

function uniquePush(terms: KeyTerm[], label: string, value: string) {
  if (!value) return
  if (terms.some((term) => term.label === label && term.value === value)) return
  terms.push({ label, value })
}

function lineAround(text: string, index: number): string {
  const lineStart = text.lastIndexOf('\n', index) + 1
  const lineEnd = text.indexOf('\n', index)
  return text
    .slice(lineStart, lineEnd === -1 ? text.length : lineEnd)
    .replace(/\s+/g, ' ')
    .replace(/^(?:Section\s+)?\d+(?:\.\d+)*\s+/i, '')
    .trim()
}

function amountLabel(line: string, amount: string): string {
  const cue = line.match(
    /\b((?:non-refundable\s+)?(?:administrative|admin|maintenance|late|move-in|returned payment|facility|security deposit|monthly rent|monthly dues|subscription|restocking)(?:\s+\w+){0,2})/i,
  )
  if (!cue) return amount
  const label = cue[1].replace(/\s+/g, ' ').replace(/\s+(?:of|the|a)$/i, '').trim()
  return label ? `${amount} · ${label}` : amount
}

function noticeDays(value: string): number {
  const numeric = value.match(/\d+/)
  if (numeric) return Number(numeric[0])
  const word = value.match(/thirty|sixty|ninety/i)?.[0].toLowerCase()
  return word ? WORD_DAYS[word] : 0
}

export function extractKeyTerms(text: string): KeyTerm[] {
  const terms: KeyTerm[] = []

  for (const match of text.matchAll(/\$\s*\d[\d,]*(?:\.\d{2})?/g)) {
    if (terms.filter((term) => term.label === 'Amount').length >= 5) break
    const amount = match[0].replace(/\s+/g, '')
    const line = lineAround(text, match.index ?? 0)
    if (/\b(?:subtotal|total|amount due|balance due)\b/i.test(line)) continue
    if (/late|penalt|terminat|deposit|fee|rent|charge|admin|dues|maintenance|restock/i.test(line)) {
      uniquePush(terms, 'Amount', amountLabel(line, amount))
    }
  }

  const total = text.match(/\b(?:total|amount due|balance due)\b[^\n$]{0,40}(\$\s*\d[\d,]*(?:\.\d{2})?)/i)
  if (total) uniquePush(terms, 'Total', total[1].replace(/\s+/g, ''))

  const returnWindow =
    text.match(/\b(?:returns?|refunds?|exchanges?)\b[^.\n]{0,40}\b(?:within|in)\s+(\d+|seven|ten|fourteen|thirty)\s+days?\b/i) ??
    text.match(/\b(\d+|seven|ten|fourteen|thirty)\s*-?\s*day\s+(?:return|refund|exchange)/i)
  if (returnWindow) uniquePush(terms, 'Return window', `${returnWindow[1]} days`.replace(/\bdays days\b/, 'days'))

  const restocking = text.match(/\b(\d+(?:\.\d+)?)\s*%\s*restocking(?:\s+fee)?\b/i) ??
    text.match(/\brestocking\s+(?:fee|charge)\b[^.\n$]{0,20}(\$\s*\d[\d,]*(?:\.\d{2})?|\d+(?:\.\d+)?\s*%)/i)
  if (restocking) {
    const raw = restocking[1].replace(/\s+/g, '')
    uniquePush(terms, 'Restocking fee', /[%$]/.test(raw) ? raw : `${raw}%`)
  }

  const notices = [
    ...text.matchAll(/\b((?:\d+|thirty|sixty|ninety)\s*(?:\(\d+\)\s*)?days)\b[^.\n]{0,28}\bnotice\b/gi),
    ...text.matchAll(/\bnotice\b[^.\n]{0,48}\b((?:\d+|thirty|sixty|ninety)\s*(?:\(\d+\)\s*)?days)\b/gi),
    ...text.matchAll(/\b((?:\d+|thirty|sixty|ninety)\s*\(\d+\)\s*days?)\b/gi),
  ]
    .map((match) => match[1].replace(/\s+/g, ' ').replace(/\bday\b/i, 'days'))
    .sort((a, b) => noticeDays(b) - noticeDays(a))
  if (notices[0]) uniquePush(terms, 'Notice window', notices[0])

  const renewalRule = RULES.find((rule) => rule.id === 'auto_renewal')
  if (renewalRule && firstLiveMatch(text, renewalRule.patterns, true)) {
    const period =
      text.match(
        /\bsuccessive\s+((?:twelve|12|one|1)[-\s]?(?:month|year)s?|(?:\d+|twelve)\s*(?:\(\d+\)\s*)?(?:month|year)s?)\b/i,
      ) ?? text.match(/\brenew(?:s|al)?\s+for\s+(?:successive\s+)?([^.\n]{0,40}?(?:month|year)s?)/i)
    const cleaned = period?.[1].replace(/\s+/g, ' ').trim().replace(/\bmonth\b/i, 'months').replace(/\byear\b/i, 'years')
    uniquePush(terms, 'Renewal', cleaned ? `Auto-renews for ${cleaned}` : 'Auto-renewal clause present')
  }

  const escalator = text.match(/\b(\d+(?:\.\d+)?)\s*%/)
  if (escalator && /increase|escalat|adjust|CPI/i.test(text)) {
    uniquePush(terms, 'Price change', `${escalator[1]}%`)
  }

  const term = text.match(
    /\b(?:initial\s+)?term\b[^.\n]{0,40}?\b((?:\d+|twelve)\s*(?:\(\d+\)\s*)?(?:months?|years?))\b/i,
  )
  if (term) uniquePush(terms, 'Term', term[1].replace(/\s+/g, ' '))

  return terms.slice(0, 8)
}
