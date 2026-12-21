import type { ScanResult } from './types'

const DISCLAIMER =
  'Fine Print results are informational only and are not legal advice. Have a qualified professional review any contract before you sign.'

export function buildReport(result: ScanResult, format: 'md' | 'txt' = 'md'): string {
  const { summary, flags, title } = result
  const lines: string[] = []

  if (format === 'md') {
    lines.push(`# Fine Print summary: ${title}`, '')
    lines.push('## In plain English', '')
    for (const sentence of result.basics.plainEnglish) lines.push(sentence, '')
    lines.push(`**Notes:** ${summary.high} important · ${summary.medium} check this · ${summary.low} good to know`)
    lines.push('', summary.headline, '')
    if (summary.keyTerms.length) {
      lines.push('## Key terms', '')
      for (const term of summary.keyTerms) {
        lines.push(`- **${term.label}:** ${term.value}`)
      }
      lines.push('')
    }
    lines.push('## Flags', '')
    if (!flags.length) {
      lines.push('No flags were raised.', '')
    }
    for (const flag of flags) {
      lines.push(`### ${flag.severity.toUpperCase()} · ${flag.category} · ${flag.citation}`)
      lines.push(`**${flag.title}**`, '')
      lines.push(`> ${flag.quote}`, '')
      lines.push(flag.explanation, '')
      lines.push(`What to know: ${flag.watchOut}`, '')
    }
    lines.push('---', '', DISCLAIMER, '')
  } else {
    lines.push(`Fine Print summary: ${title}`, '')
    lines.push('In plain English:')
    for (const sentence of result.basics.plainEnglish) lines.push(sentence)
    lines.push('')
    lines.push(`Notes: ${summary.high} important, ${summary.medium} check this, ${summary.low} good to know`)
    lines.push(summary.headline, '')
    if (summary.keyTerms.length) {
      lines.push('Key terms:')
      for (const term of summary.keyTerms) {
        lines.push(`- ${term.label}: ${term.value}`)
      }
      lines.push('')
    }
    for (const flag of flags) {
      lines.push(`${flag.severity.toUpperCase()} | ${flag.category} | ${flag.citation}`)
      lines.push(flag.title)
      lines.push(`"${flag.quote}"`)
      lines.push(flag.explanation)
      lines.push(`What to know: ${flag.watchOut}`, '')
    }
    lines.push(DISCLAIMER, '')
  }

  return lines.join('\n')
}

export { DISCLAIMER }
