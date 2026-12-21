import { normalizeOcrText } from '../ocr/normalize'
import { extractDocumentBasics } from './basics'
import { documentTitle, splitClauses } from './clauses'
import { extractKeyTerms } from './extract'
import { firstLiveMatch } from './negation'
import { RULES } from './rules'
import type { Flag, RiskSignal, ScanResult, ScanSummary, Severity } from './types'

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 }

function riskFromCounts(high: number, medium: number): RiskSignal {
  if (high >= 4 || (high >= 2 && medium >= 3)) return 'High'
  if (high >= 1 || medium >= 3) return 'Elevated'
  if (medium >= 1) return 'Moderate'
  return 'Low'
}

function headlineFor(summary: Omit<ScanSummary, 'headline' | 'keyTerms'>): string {
  if (summary.total === 0) {
    return 'No serious problems stood out. Still read the plain-English notes and the original text before you pay or sign.'
  }
  if (summary.high > 0) {
    return `${summary.high} important item${summary.high === 1 ? '' : 's'} need${summary.high === 1 ? 's' : ''} a close look before you pay or sign.`
  }
  return `${summary.total} item${summary.total === 1 ? '' : 's'} ${summary.total === 1 ? 'is' : 'are'} worth reading before you pay or sign.`
}

function buildSummary(flags: Flag[], text: string): ScanSummary {
  const high = flags.filter((flag) => flag.severity === 'high').length
  const medium = flags.filter((flag) => flag.severity === 'medium').length
  const low = flags.filter((flag) => flag.severity === 'low').length
  const counts = { high, medium, low, total: flags.length, risk: riskFromCounts(high, medium) }
  return {
    ...counts,
    headline: headlineFor(counts),
    keyTerms: extractKeyTerms(normalizeOcrText(text)),
  }
}

export function scanDocument(text: string): ScanResult {
  const normalized = text.replace(/\r\n/g, '\n')
  const clauses = splitClauses(normalized)
  const flags: Flag[] = []

  for (const clause of clauses) {
    if (clause.heading) continue
    const matchText = normalizeOcrText(clause.text)
    for (const rule of RULES) {
      if (rule.reject?.test(clause.text) || rule.reject?.test(matchText)) continue
      const match =
        firstLiveMatch(clause.text, rule.patterns, rule.negatable) ??
        firstLiveMatch(matchText, rule.patterns, rule.negatable)
      if (!match) continue
      const onceOnly = rule.severity === 'low' || ['membership_renewal', 'return_policy_info'].includes(rule.id)
      if (onceOnly && flags.some((flag) => flag.ruleId === rule.id)) continue
      const severity = rule.refine ? rule.refine(matchText, rule.severity) : rule.severity
      flags.push({
        id: `${rule.id}-${clause.start}`,
        ruleId: rule.id,
        severity,
        category: rule.category,
        title: rule.title,
        explanation: rule.explanation,
        watchOut: rule.watchOut,
        quote: clause.text,
        citation: clause.citation,
        start: clause.start,
        end: clause.end,
      })
    }
  }

  flags.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.start - b.start)

  const basics = extractDocumentBasics(normalized)
  const receiptLike = /receipt|rewards program rules/i.test(basics.documentType)
  if (!receiptLike) {
    const important = flags.filter((flag) => flag.severity !== 'low')
    const renewal = important.find((flag) => flag.ruleId === 'auto_renewal')
    const rules = [renewal, ...important.filter((flag) => flag !== renewal)]
      .filter((flag): flag is Flag => Boolean(flag))
      .slice(0, 3)
      .map((flag) => (flag.explanation.endsWith('.') ? flag.explanation : `${flag.explanation}.`))
    if (rules.length) {
      basics.plainEnglish = basics.plainEnglish.filter(
        (sentence) => !sentence.startsWith('Read the notes below'),
      )
      basics.plainEnglish.push(...rules)
    }
  }
  return {
    title: basics.merchant ?? (basics.documentType === 'Document' ? documentTitle(normalized) : basics.documentType),
    text: normalized,
    clauses,
    flags,
    summary: buildSummary(flags, normalized),
    basics,
  }
}

export function flagsByCategory(flags: Flag[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const flag of flags) {
    counts[flag.category] = (counts[flag.category] ?? 0) + 1
  }
  return counts
}
