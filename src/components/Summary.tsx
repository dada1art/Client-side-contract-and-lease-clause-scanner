import type { ScanSummary, Severity } from '../engine/types'

function Count({ label, value, tone }: { label: string; value: number; tone: Severity }) {
  const styles = {
    high: 'bg-high-bg text-high',
    medium: 'bg-medium-bg text-medium',
    low: 'bg-low-bg text-low',
  }[tone]

  return (
    <div className={`rounded-2xl px-4 py-3 ${styles}`}>
      <div className="text-3xl font-semibold">{value}</div>
      <div className="text-base font-medium">{label}</div>
    </div>
  )
}

export function Summary({ summary, title }: { summary: ScanSummary; title: string }) {
  return (
    <section className="print-block rounded-3xl border border-line bg-card p-5 sm:p-6">
      <p className="text-base font-semibold uppercase tracking-[0.14em] text-ink">Notes to check</p>
      <h2 className="mt-2 font-display text-3xl text-ink">{title}</h2>
      <p className="mt-3 max-w-3xl text-xl leading-9 text-ink">{summary.headline}</p>
      <div className="mt-5 grid grid-cols-3 gap-3">
        <Count label="Important" value={summary.high} tone="high" />
        <Count label="Check this" value={summary.medium} tone="medium" />
        <Count label="Good to know" value={summary.low} tone="low" />
      </div>
      {summary.keyTerms.length ? (
        <div className="mt-5">
          <h3 className="text-lg font-semibold text-ink">Numbers found in the document</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.keyTerms.map((term) => (
              <span
                key={`${term.label}-${term.value}`}
                className="rounded-full border border-line bg-paper px-3 py-1.5 text-base text-ink"
              >
                <span className="font-semibold">{term.label}:</span> {term.value}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
