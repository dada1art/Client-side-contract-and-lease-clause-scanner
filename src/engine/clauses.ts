import type { Clause } from './types'

const SECTION_START =
  /^(?:(?:Section|Sec\.|§)\s*)?(\d+(?:\.\d+)*)(?:\s*[.):\-–—]|\s+)(?=\S)/i
const ARTICLE_START = /^Article\s+([IVXLCDM]+|\d+)\b/i
const LABELED_SECTION = /^(?:Section|Sec\.|§)\s*(\d+(?:\.\d+)*)\b/i
const SECTION_LINE = /^(?:(?:Section|Sec\.|§)\s*)?\d+(?:\.\d+)*\b|^Article\s+(?:[IVXLCDM]+|\d+)\b/i

interface Line {
  text: string
  start: number
  end: number
}

function citationFromLine(line: string): string | null {
  const labeled = line.match(LABELED_SECTION)
  if (labeled) return `Section ${labeled[1]}`
  const article = line.match(ARTICLE_START)
  if (article) return `Article ${article[1]}`
  const numbered = line.match(SECTION_START)
  if (numbered) return `Section ${numbered[1]}`
  return null
}

function isHeading(text: string): boolean {
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (!trimmed || trimmed.length > 88) return false

  const titleOnly = trimmed.replace(
    /^(?:(?:Section|Sec\.|§|Article)\s*)?(?:\d+(?:\.\d+)*|[IVXLCDM]+)\.?\s*/i,
    '',
  )
  if ((SECTION_LINE.test(trimmed) || /^(?:section|article|§)\b/i.test(trimmed)) && titleOnly.length <= 60) {
    return !/[.!?]\s+[A-Z“"]/.test(titleOnly)
  }

  return trimmed === trimmed.toUpperCase() && /[A-Z]{3}/.test(trimmed) && trimmed.length <= 72
}

function collectLines(text: string): Line[] {
  const lines: Line[] = []
  let start = 0
  for (let i = 0; i <= text.length; i += 1) {
    if (i === text.length || text[i] === '\n') {
      lines.push({ text: text.slice(start, i), start, end: i })
      start = i + 1
    }
  }
  return lines
}

function pushClause(
  clauses: Clause[],
  text: string,
  start: number,
  end: number,
  citation: string,
  heading: boolean,
) {
  const slice = text.slice(start, end)
  const leading = slice.match(/^\s*/)?.[0].length ?? 0
  const trailing = slice.match(/\s*$/)?.[0].length ?? 0
  const innerStart = start + leading
  const innerEnd = end - trailing
  if (innerEnd <= innerStart) return
  clauses.push({
    text: text.slice(innerStart, innerEnd),
    start: innerStart,
    end: innerEnd,
    citation,
    heading,
  })
}

function splitSentences(
  text: string,
  start: number,
  end: number,
): Array<{ start: number; end: number }> {
  const block = text.slice(start, end)
  const parts: Array<{ start: number; end: number }> = []
  const re = /(?<=[a-z0-9)"'”])([.!?]+)(?=\s+[A-Z“"])/g
  let cursor = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(block))) {
    const endIndex = match.index + match[1].length
    const raw = block.slice(cursor, endIndex)
    const leading = raw.match(/^\s*/)?.[0].length ?? 0
    const trailing = raw.match(/\s*$/)?.[0].length ?? 0
    const pieceStart = start + cursor + leading
    const pieceEnd = start + endIndex - trailing
    if (pieceEnd > pieceStart) parts.push({ start: pieceStart, end: pieceEnd })
    cursor = endIndex
  }
  const tail = block.slice(cursor)
  if (tail.trim()) {
    const leading = tail.match(/^\s*/)?.[0].length ?? 0
    const trailing = tail.match(/\s*$/)?.[0].length ?? 0
    parts.push({ start: start + cursor + leading, end: end - trailing })
  }
  return parts.length > 1 ? parts : [{ start, end }]
}

function isReceiptLike(block: string): boolean {
  const lines = block
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length < 4) return false
  const short = lines.filter((line) => line.length <= 78).length
  return short / lines.length >= 0.7
}

function splitLines(text: string, start: number, end: number): Array<{ start: number; end: number }> {
  const parts: Array<{ start: number; end: number }> = []
  let cursor = start
  for (let i = start; i <= end; i += 1) {
    if (i === end || text[i] === '\n') {
      const raw = text.slice(cursor, i)
      const leading = raw.match(/^\s*/)?.[0].length ?? 0
      const trailing = raw.match(/\s*$/)?.[0].length ?? 0
      const pieceStart = cursor + leading
      const pieceEnd = i - trailing
      if (pieceEnd > pieceStart) parts.push({ start: pieceStart, end: pieceEnd })
      cursor = i + 1
    }
  }
  return parts.length ? parts : [{ start, end }]
}

export function splitClauses(text: string): Clause[] {
  const clauses: Clause[] = []
  const lines = collectLines(text)
  let citation = 'Preamble'
  let paragraph = 0
  let blockStart: number | null = null
  let blockEnd = 0
  let blockCitation = citation

  const flush = () => {
    if (blockStart === null) return
    const blockText = text.slice(blockStart, blockEnd)
    const heading = isHeading(blockText.replace(/\s+/g, ' '))
    if (!heading) paragraph += 1
    const clauseCitation = heading
      ? citation
      : blockCitation === 'Preamble'
        ? `Paragraph ${paragraph}`
        : blockCitation
    const pieces =
      !heading && isReceiptLike(text.slice(blockStart, blockEnd))
        ? splitLines(text, blockStart, blockEnd)
        : !heading && blockCitation === 'Preamble'
          ? splitSentences(text, blockStart, blockEnd)
          : [{ start: blockStart, end: blockEnd }]
    for (const piece of pieces) {
      pushClause(clauses, text, piece.start, piece.end, clauseCitation, heading)
    }
    blockStart = null
  }

  for (const line of lines) {
    const trimmed = line.text.trim()
    if (!trimmed) {
      flush()
      continue
    }

    const found = citationFromLine(trimmed)
    const startsSection = SECTION_LINE.test(trimmed)

    if (blockStart !== null && startsSection) {
      flush()
    }

    if (found) {
      citation = found
    }

    if (blockStart === null) {
      blockStart = line.start
      blockCitation = found ?? citation
    }
    blockEnd = line.end
  }

  flush()
  return clauses
}

export function documentTitle(text: string): string {
  const line = text
    .split('\n')
    .map((item) => item.replace(/^[^A-Za-z0-9À-ÿ]+/, '').trim())
    .find((item) => {
      if (!/[A-Za-zÀ-ÿ]{3}/.test(item)) return false
      if (/x{3,}|\*{3,}/i.test(item.replace(/\s+/g, ''))) return false
      const digits = (item.match(/\d/g) ?? []).length
      const letters = (item.match(/[A-Za-zÀ-ÿ]/g) ?? []).length
      return !(digits >= 4 && digits >= letters)
    })
  if (!line) return 'Scanned document'
  if (line.length > 72 || /[.!?].+\w/.test(line)) return 'Scanned document'
  return line
}
