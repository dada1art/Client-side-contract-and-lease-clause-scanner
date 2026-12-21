export type Severity = 'high' | 'medium' | 'low'

export type Category =
  | 'Hidden Fees'
  | 'Auto-Renewal'
  | 'Price Escalator'
  | 'Cancellation Trap'
  | 'Unilateral Changes'
  | 'Liability & Arbitration'
  | 'Data & Privacy'
  | 'Non-Refundable'
  | 'Late Fees & Penalties'
  | 'Early Termination'
  | 'Deposit Trap'
  | 'Indemnity'
  | 'Landlord Access'
  | 'Notice Window'
  | 'One-Sided Termination'
  | 'Return Policy'
  | 'Warranty Exclusion'
  | 'Membership & Rewards'
  | 'Policy Link'

export type RiskSignal = 'High' | 'Elevated' | 'Moderate' | 'Low'

export interface Clause {
  text: string
  start: number
  end: number
  citation: string
  heading: boolean
}

export interface Flag {
  id: string
  ruleId: string
  severity: Severity
  category: Category
  title: string
  explanation: string
  watchOut: string
  quote: string
  citation: string
  start: number
  end: number
}

export interface KeyTerm {
  label: string
  value: string
}

export interface DocumentFact {
  label: string
  value: string
}

export interface QuotedNote {
  summary: string
  quote: string
}

export interface DocumentBasics {
  documentType: string
  merchant: string | null
  date: string | null
  facts: DocumentFact[]
  returnPolicy: QuotedNote | null
  renewalTerms: QuotedNote | null
  conditions: QuotedNote[]
  links: string[]
  otherLinks: string[]
  plainEnglish: string[]
}

export interface ScanSummary {
  high: number
  medium: number
  low: number
  total: number
  risk: RiskSignal
  headline: string
  keyTerms: KeyTerm[]
}

export interface ScanResult {
  title: string
  text: string
  clauses: Clause[]
  flags: Flag[]
  summary: ScanSummary
  basics: DocumentBasics
}
