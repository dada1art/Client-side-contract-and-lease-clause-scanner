import type { SampleDocument } from '../samples'

interface SampleGridProps {
  samples: SampleDocument[]
  onSelect: (sample: SampleDocument) => void
}

export function SampleGrid({ samples, onSelect }: SampleGridProps) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-ink">Try a sample</h2>
          <p className="mt-1 text-sm text-ink-soft">One click loads a realistic contract or receipt and scans it.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => onSelect(sample)}
            className="rounded-2xl border border-line bg-card p-4 text-left transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_12px_30px_rgba(28,25,21,0.06)]"
          >
            <span className="text-xs uppercase tracking-[0.14em] text-accent">Sample</span>
            <span className="mt-2 block font-display text-xl text-ink">{sample.title}</span>
            <span className="mt-2 block text-sm leading-6 text-ink-soft">{sample.blurb}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
