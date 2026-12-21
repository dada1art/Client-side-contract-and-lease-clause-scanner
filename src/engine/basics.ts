import { normalizeOcrText } from '../ocr/normalize'
import type { DocumentBasics, DocumentFact, QuotedNote } from './types'

const MONTHS: Record<string, string> = {
  janvier: 'January',
  fevrier: 'February',
  mars: 'March',
  avril: 'April',
  mai: 'May',
  juin: 'June',
  juillet: 'July',
  aout: 'August',
  septembre: 'September',
  octobre: 'October',
  novembre: 'November',
  decembre: 'December',
  january: 'January',
  february: 'February',
  march: 'March',
  april: 'April',
  may: 'May',
  june: 'June',
  july: 'July',
  august: 'August',
  september: 'September',
  october: 'October',
  november: 'November',
  december: 'December',
}

const JUNK_MERCHANT =
  /^(receipt|recu|transaction record|return policy|invoice|customer copy|copie du client|libre-service|taxe|total|sous-total|subtotal|montant|amount|important|retain this copy)$/i

function cleanLine(line: string): string {
  return line.replace(/^[^A-Za-z0-9À-ÿ$]+/, '').replace(/\s+/g, ' ').trim()
}

function linesOf(text: string): string[] {
  return text.split('\n').map(cleanLine).filter(Boolean)
}

function money(raw: string): string | null {
  const matches = [...raw.matchAll(/\$?\d{1,5}[.,]\d{2}(?!\d)/g)]
  const last = matches.at(-1)?.[0]
  if (!last) return null
  const match = last.replace(/\s+/g, '').match(/\$?(\d{1,5})[.,](\d{2})/)
  if (!match) return null
  return `$${match[1]}.${match[2]}`
}

function findAmount(text: string, labels: RegExp, skip?: RegExp): string | null {
  for (const line of linesOf(text)) {
    if (!labels.test(line)) continue
    if (skip?.test(line)) continue
    if (/\b(?:nombre|number of|articles?)\b/i.test(line)) continue
    const amount = money(line)
    if (amount) return amount
  }
  return null
}

function addFact(facts: DocumentFact[], label: string, value: string | null) {
  if (!value) return
  if (facts.some((fact) => fact.label === label && fact.value === value)) return
  facts.push({ label, value })
}

export function looksLikePrivateNumber(line: string): boolean {
  const compact = line.replace(/\s+/g, '')
  if (/x{3,}/i.test(compact) || /\*{3,}/.test(compact)) return true
  const digits = (line.match(/\d/g) ?? []).length
  const letters = (line.match(/[A-Za-zÀ-ÿ]/g) ?? []).length
  return digits >= 4 && digits >= letters
}

function detectMerchant(text: string): string | null {
  const haystack = normalizeOcrText(text)
  if (/\bcostco\b/i.test(haystack)) return 'Costco'
  if (/\brona\b/i.test(haystack)) return 'RONA'
  if (/\bpetro-?canada\b/i.test(haystack)) return 'Petro-Canada'
  if (/\btriangle\b/i.test(haystack) && /\bpetro-?points\b/i.test(haystack)) return 'Triangle Rewards and Petro-Points'

  for (const line of linesOf(text).slice(0, 12)) {
    const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, '')
    if (letters.length < 5 || JUNK_MERCHANT.test(line) || looksLikePrivateNumber(line)) continue
    if (/\b(?:agreement|lease|terms of service|contract|membership agreement)\b/i.test(line)) continue
    if (
      /\b(?:taxe|total|tps|tvq|montant|visa|mastercard|reference|date|heure|facture|invoice|copie|customer|operation|opération|terminee|terminée|approuve|approuvé|merci|important|retain|conserver)\b/i.test(
        line,
      )
    ) {
      continue
    }
    if (line.length <= 42 && letters.length / line.length > 0.7) return line
  }
  return null
}

function detectDate(text: string): string | null {
  const normalized = normalizeOcrText(text)
  const datedLines = linesOf(normalized).filter(
    (line) => !/\b(?:dernier|deadline|sondage|survey|juillet|july)\b/i.test(line) || /\b\d{1,2}:\d{2}\b/.test(line),
  )
  const search = datedLines.join('\n') || normalized
  const iso = search.match(/\b(20\d{2})[/.-](\d{1,2})[/.-](\d{1,2})\b/)
  if (iso) return formatDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))

  const timed = search.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b(?=[^\n]{0,12}\d{1,2}:\d{2})/)
  const dmy = timed ?? search.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/)
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])
    const first = Number(dmy[1])
    const second = Number(dmy[2])
    const french = /\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|jours|tps|tvq|echange|rembours)\b/i.test(
      normalized,
    )
    if (first > 12 || french) return formatDate(year, second, first)
    return formatDate(year, first, second)
  }

  const named = normalized.match(
    /\b(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december),?\s+(20\d{2})\b/i,
  )
  if (named) {
    const month = MONTHS[named[2].toLowerCase()]
    return month ? `${month} ${Number(named[1])}, ${named[3]}` : null
  }
  return null
}

function formatDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const name = Object.values(MONTHS)[month - 1]
  return `${name} ${day}, ${year}`
}

function detectType(text: string, merchant: string | null): string {
  const haystack = normalizeOcrText(text)
  if (/\b(?:triangle|petro-?points|rewards program|conditions apply)\b/i.test(haystack) && !/\btotal\b/i.test(haystack)) {
    return 'Rewards program rules'
  }
  if (/\b(?:fuel sales|pump|regular|essence)\b/i.test(haystack) && /\b(?:petro|fuel|litre|liter)\b/i.test(haystack)) {
    return 'Gas station receipt'
  }
  if (/\b(?:lease|landlord|tenant|loyer|bail)\b/i.test(haystack)) return 'Lease'
  if (/\b(?:saas|master subscription|subscription agreement)\b/i.test(haystack)) return 'Subscription agreement'
  if (/\b(?:terms of service|terms and conditions|conditions d.utilisation)\b/i.test(haystack)) return 'Terms of service'
  if (/\bmembership agreement\b/i.test(haystack)) return 'Membership agreement'
  if (/\b(?:agreement|contract|contrat)\b/i.test(haystack)) return 'Contract'
  if (
    merchant ||
    /\b(?:sous-total|subtotal|tps|tvq|gst|hst|receipt|recu|facture|montant)\b/i.test(haystack) ||
    /\$\s*\d|\d[.,]\d{2}\s*\$/.test(text)
  ) {
    return 'Store receipt'
  }
  return 'Document'
}

function quoteAround(text: string, pattern: RegExp): string | null {
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!pattern.test(normalizeOcrText(line)) && !pattern.test(line)) continue
    const collected: string[] = []
    for (const item of lines.slice(i, i + 5)) {
      const trimmed = item?.trim() ?? ''
      if (!trimmed) break
      if (collected.length && /\b(?:carriere|carrière|career|sondage|survey|opinion|concours)\b/i.test(trimmed)) break
      if (!/[A-Za-zÀ-ÿ]{3}/.test(trimmed)) continue
      collected.push(trimmed)
    }
    const quote = collected.join(' ').replace(/\s+/g, ' ').trim().slice(0, 420)
    if (quote) return quote
  }
  return null
}

function detectReturnPolicy(text: string): QuotedNote | null {
  const quote = quoteAround(
    text,
    /\b(?:returns?|refunds?|exchanges?|echange|rembours|retour)\b.{0,80}\b(?:\d+|seven|ten|fourteen|thirty|ninety|jours?|days?)\b|\b(?:\d+|ninety)\s*(?:-|\s)?\s*(?:day|jours?)\b.{0,40}\b(?:return|refund|exchange|echange|rembours)/i,
  )
  if (!quote) return null

  const normalized = normalizeOcrText(quote)
  const days =
    normalized.match(/\b(\d+)\s*(?:days?|jours?)\b/i)?.[1] ??
    (/\bninety\b|\b90\b/i.test(normalized) ? '90' : null)
  const packaging = /\b(?:original packaging|e?m?ballage original|emballage|eaballage)\b/i.test(normalized)
  const exceptions = /\b(?:sauf|except|exception|appliance|electromenager)\b/i.test(normalized)

  const parts = [
    days ? `You have ${days} days to return or exchange items.` : 'This paper explains how returns and exchanges work.',
    packaging ? 'The items need to be in the original packaging.' : null,
    exceptions ? 'Some items, such as appliances, have exceptions.' : null,
  ].filter(Boolean)

  return { summary: parts.join(' '), quote }
}

function detectRenewal(text: string): QuotedNote | null {
  const quote = quoteAround(
    text,
    /\b(?:renouvellement|frais de renouvellement|membership renewal|renewal fee|adhesion)\b/i,
  )
  if (!quote) return null
  const normalized = normalizeOcrText(text)
  const parts = [
    /\brenouvellement\W{0,12}automatique|automatique\W{0,12}renouvel|auto-?renew/i.test(normalized)
      ? 'The membership can renew on its own.'
      : 'This paper talks about renewing a membership.',
    /\bpremier\W{0,3}achat|first purchase|apres l.expiration|after expir/i.test(normalized)
      ? 'A renewal fee may be added to the first purchase after the membership ends.'
      : null,
    /\bvous acceptez|you accept|conditions et reglements|privacy|renseignements personnels/i.test(normalized)
      ? 'If you renew, you are agreeing to the membership rules and the privacy policy.'
      : null,
  ].filter(Boolean)
  return { summary: parts.join(' '), quote }
}

function detectConditions(text: string, returnPolicy: QuotedNote | null): QuotedNote[] {
  const notes: QuotedNote[] = []
  const haystack = normalizeOcrText(text)
  const checks: Array<[RegExp, string]> = [
    [/\brate subject to change|vary by location|varie/i, 'The rewards amount can change, and it may be different from one store to another.'],
    [/\brounded down|nearest whole litre|whole litres?\b/i, 'Rewards may count only whole litres, rounded down.'],
    [/\bmust go inside|kiosk\b/i, 'You may need to go inside the store to collect the rewards.'],
    [/\bconditions apply|program terms|modalites\b/i, 'The rewards program has extra rules.'],
    [/\boriginal packaging|e?m?ballage original|emballage|eaballage\b/i, 'A return may need the original packaging.'],
  ]
  const specific = checks.slice(0, 3).some(([pattern]) => pattern.test(haystack))
  for (const [pattern, summary] of checks) {
    if (specific && /extra rules/.test(summary)) continue
    if (returnPolicy && /packaging/i.test(summary) && /packaging/i.test(returnPolicy.summary)) continue
    const quote = quoteAround(text, pattern)
    if (quote) notes.push({ summary, quote })
  }
  return notes
}

function isUnrelatedLink(link: string): boolean {
  return /career|carger|job|sondage|survey|opinion|concours|contest/i.test(link)
}

function isPolicyLink(link: string): boolean {
  return /retour|return|refund|terms|policy|condition|reward|petro-?points|privacy|reglement/i.test(link) || !link.includes('/')
}

function detectLinks(text: string): { links: string[]; otherLinks: string[] } {
  const normalized = normalizeOcrText(text).toLowerCase()
  const found = new Set<string>()
  const patterns = [
    /\b(?:www\.)?[a-z0-9-]+\.(?:ca|com)(?:\/[a-z0-9/_-]*)?/gi,
    /\btriangle\.?com(?:\/[a-z0-9/_-]*)?/gi,
    /\bpetro-?points\.?ca(?:\/[a-z0-9/_-]*)?/gi,
    /\bcostco\.?ca\b/gi,
    /\brona\.?ca(?:\/[a-z0-9/_-]*)?/gi,
  ]
  for (const pattern of patterns) {
    for (const match of normalized.matchAll(pattern)) {
      const link = match[0]
        .replace(/^www\./, '')
        .replace(/\/$/, '')
        .replace(/trianglecom\b/i, 'triangle.com')
        .replace(/petro-?pointsca\b/i, 'petro-points.ca')
      if (link.length <= 60) found.add(link)
    }
  }
  const links: string[] = []
  const otherLinks: string[] = []
  for (const link of found) {
    if (isUnrelatedLink(link)) otherLinks.push(link)
    else if (isPolicyLink(link)) links.push(link)
    else otherLinks.push(link)
  }
  const unique = (items: string[]) =>
    items.filter((link) => !items.some((other) => other !== link && other.startsWith(`${link}/`)))
  return { links: unique(links).slice(0, 6), otherLinks: unique(otherLinks).slice(0, 4) }
}

function plainEnglish(basics: Omit<DocumentBasics, 'plainEnglish'>): string[] {
  const sentences: string[] = []
  const who = basics.merchant ? ` from ${basics.merchant.replace(/\.$/, '')}` : ''
  const when = basics.date ? ` on ${basics.date}` : ''
  const opening =
    basics.documentType === 'Rewards program rules' || basics.documentType === 'Terms of service'
      ? `These are ${basics.documentType.toLowerCase()}`
      : `This is a ${basics.documentType.toLowerCase()}`
  sentences.push(`${opening}${who}${when}.`)

  const total = basics.facts.find((fact) => fact.label === 'Total')?.value
  const gst = basics.facts.find((fact) => fact.label === 'GST/HST')?.value
  const qst = basics.facts.find((fact) => fact.label === 'QST/TVQ')?.value
  const splitTax =
    gst && qst ? `$${(Number(gst.slice(1)) + Number(qst.slice(1))).toFixed(2)}` : (gst ?? qst ?? null)
  const tax = basics.facts.find((fact) => fact.label === 'Tax')?.value ?? splitTax
  const subtotal = basics.facts.find((fact) => fact.label === 'Subtotal')?.value
  if (total && tax) sentences.push(`You paid ${total} in total, including ${tax} in tax.`)
  else if (total) sentences.push(`The total on this receipt is ${total}.`)
  else if (subtotal) sentences.push(`The subtotal on this receipt is ${subtotal}.`)

  const renewalFee = basics.facts.find((fact) => fact.label === 'Renewal fee')?.value
  if (renewalFee) sentences.push(`A membership renewal fee of ${renewalFee} is listed.`)

  if (basics.returnPolicy) sentences.push(basics.returnPolicy.summary)
  if (basics.renewalTerms) sentences.push(basics.renewalTerms.summary)
  for (const condition of basics.conditions.slice(0, 3)) sentences.push(condition.summary)
  if (basics.links.length) {
    sentences.push(`You can read the full rules at ${basics.links.join(', ')}.`)
  }
  if (sentences.length === 1) {
    sentences.push('Read the notes below, and check the quoted lines against the original paper.')
  }
  return sentences
}

export function extractDocumentBasics(text: string): DocumentBasics {
  const merchant = detectMerchant(text)
  const date = detectDate(text)
  const documentType = detectType(text, merchant)
  const facts: DocumentFact[] = []

  addFact(facts, 'Subtotal', findAmount(text, /\b(?:sous-?total|subtotal|soug\S*total)\b/i))
  addFact(
    facts,
    'Tax',
    findAmount(text, /\b(?:total taxes|taxe|tax)\b/i) ??
      sumTaxes(text),
  )
  addFact(facts, 'GST/HST', findAmount(text, /\b(?:tps|ips|t\.p\.s|gst|hst|fhst|phst)\b/i))
  addFact(facts, 'QST/TVQ', findAmount(text, /\b(?:tvq|tvg|t\.v\.q|tv0|qst)\b/i))
  addFact(
    facts,
    'Total',
    findAmount(text, /\b(?:montant|amount|total|fuel sales)\b/i, /\b(?:tax|taxe|taxes|tps|tvq|sous-?total|subtotal)\b/i) ??
      findAmount(text, /\bvisa\b/i),
  )
  addFact(facts, 'Renewal fee', findAmount(text, /\b(?:renouv|renouvellement|renewal|membership)\b/i))

  const returnPolicy = detectReturnPolicy(text)
  const foundLinks = detectLinks(text)
  const basics = {
    documentType,
    merchant,
    date,
    facts,
    returnPolicy,
    renewalTerms: detectRenewal(text),
    conditions: detectConditions(text, returnPolicy),
    links: foundLinks.links,
    otherLinks: foundLinks.otherLinks,
  }
  return { ...basics, plainEnglish: plainEnglish(basics) }
}

function sumTaxes(text: string): string | null {
  const gst = findAmount(text, /\b(?:tps|ips|t\.p\.s|gst|hst)\b/i)
  const qst = findAmount(text, /\b(?:tvq|tvg|t\.v\.q|qst)\b/i)
  if (!gst || !qst) return gst ?? qst
  const total = Number(gst.slice(1)) + Number(qst.slice(1))
  return `$${total.toFixed(2)}`
}
