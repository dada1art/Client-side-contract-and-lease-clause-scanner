const NEGATION = /\b(?:no|not|never|without|neither|nor|none|pas|aucun|aucune|sans|non)\b|n't\b/i

const AFTER_NEGATION =
  /^\s*(?:(?:is|are|was|were|will|shall|does|do|can|could|would)\s+not|won't|cannot|can't)\s+(?:be\s+)?(?:charged|assessed|applied|apply|imposed|due|required|renew(?:ed|s)?|occur|increase|changed|modified|shared|sold)/i

/**
 * True when a nearby negation cancels the matched risk.
 * Looks only at the current phrase so "If you do not pay, a late fee applies" still flags.
 */
export function isNegatedMatch(text: string, index: number, length: number): boolean {
  const before = text.slice(Math.max(0, index - 72), index)
  const phrase = (before.split(/[,;:()]/).pop() ?? before).trim()
  const window = phrase.split(/\s+/).slice(-7).join(' ')

  if (window && !/\bnot only\b/i.test(window) && NEGATION.test(window)) {
    return true
  }

  const after = text.slice(index + length, Math.min(text.length, index + length + 48))
  return AFTER_NEGATION.test(after)
}

export function firstLiveMatch(
  text: string,
  patterns: RegExp[],
  negatable: boolean,
): RegExpExecArray | null {
  for (const pattern of patterns) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
    const re = new RegExp(pattern.source, flags)
    for (const match of text.matchAll(re)) {
      if (match.index === undefined) continue
      if (negatable && isNegatedMatch(text, match.index, match[0].length)) continue
      return match as RegExpExecArray
    }
  }
  return null
}
