import type { Category, Flag, Severity } from '../engine/types'

const SEVERITY_STYLES: Record<Severity, string> = {
  high: 'bg-high-bg text-high',
  medium: 'bg-medium-bg text-medium',
  low: 'bg-low-bg text-low',
}

const CATEGORY_LABELS: Record<Category, string> = {
  'Hidden Fees': 'Extra fees',
  'Auto-Renewal': 'Renews on its own',
  'Price Escalator': 'Price can go up',
  'Cancellation Trap': 'Hard to cancel',
  'Unilateral Changes': 'Rules can change',
  'Liability & Arbitration': 'Disputes',
  'Data & Privacy': 'Personal information',
  'Non-Refundable': 'No refund',
  'Late Fees & Penalties': 'Late fees',
  'Early Termination': 'Leaving early',
  'Deposit Trap': 'Deposit',
  Indemnity: 'You may have to pay',
  'Landlord Access': 'Landlord visits',
  'Notice Window': 'Notice needed',
  'One-Sided Termination': 'They can end it',
  'Return Policy': 'Returns',
  'Warranty Exclusion': 'Warranty',
  'Membership & Rewards': 'Membership',
  'Policy Link': 'Website',
}

interface FlagCardProps {
  flag: Flag
  active: boolean
  onSelect: (flag: Flag) => void
}

export function FlagCard({ flag, active, onSelect }: FlagCardProps) {
  return (
    <article
      className={`print-block rounded-2xl border bg-card p-5 transition ${
        active ? 'border-accent shadow-[0_10px_24px_rgba(154,67,24,0.08)]' : 'border-line'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${SEVERITY_STYLES[flag.severity]}`}>
          {flag.severity === 'low' ? 'Good to know' : flag.severity === 'high' ? 'Important' : 'Check this'}
        </span>
        <span className="rounded-full border border-line bg-paper px-3 py-1 text-sm font-medium text-ink">
          {CATEGORY_LABELS[flag.category]}
        </span>
      </div>
      <h3 className="mt-3 font-display text-3xl leading-9 text-ink">{flag.title}</h3>
      <p className="mt-3 text-xl leading-9 text-ink">{flag.explanation}</p>
      <p className="mt-3 text-xl leading-9 text-ink">
        <span className="font-semibold">What to know:</span> {flag.watchOut}
      </p>
      <p className="mt-4 text-base font-semibold text-ink">Exact words from the document</p>
      <blockquote className="mt-2 rounded-xl border-l-4 border-accent bg-paper px-4 py-3 text-xl leading-9 text-ink">
        “{flag.quote}”
      </blockquote>
      <button
        type="button"
        onClick={() => onSelect(flag)}
        className="no-print mt-3 text-base font-medium text-accent hover:underline"
      >
        Show this line in the document
      </button>
    </article>
  )
}
