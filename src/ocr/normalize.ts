const OCR_FIXES: Array<[RegExp, string]> = [
  [/\brestocklng\b/gi, 'restocking'],
  [/\brestocking\b/gi, 'restocking'],
  [/\bflnal\b/gi, 'final'],
  [/\bfina1\b/gi, 'final'],
  [/\bnon[- ]?returnab[l1i]e\b/gi, 'non-returnable'],
  [/\bstore\s*cred[il1]t\b/gi, 'store credit'],
  [/\bwarrant[yv]\b/gi, 'warranty'],
  [/\brece[il1]pt\b/gi, 'receipt'],
  [/\bpackaglng\b/gi, 'packaging'],
  [/\bwlthin\b/gi, 'within'],
  [/\bwithln\b/gi, 'within'],
  [/\bexcluston\b/gi, 'exclusion'],
  [/\bexcluslon\b/gi, 'exclusion'],
]

export function normalizeOcrText(text: string): string {
  let output = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[|]/g, 'l')
    .replace(/([A-Za-z])-\s+([A-Za-z])/g, '$1$2')
    .replace(/[ \t]+/g, ' ')

  for (const [pattern, replacement] of OCR_FIXES) {
    output = output.replace(pattern, replacement)
  }

  return output
}
