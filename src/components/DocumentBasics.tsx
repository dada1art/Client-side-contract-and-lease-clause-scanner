import type { DocumentBasics as Basics } from '../engine/types'

export function DocumentBasics({ basics }: { basics: Basics }) {
  return (
    <section className="print-block rounded-3xl border border-line bg-card p-5 sm:p-8">
      <p className="text-base font-semibold uppercase tracking-[0.14em] text-accent">In plain English</p>
      <h2 className="mt-2 font-display text-4xl leading-tight text-ink">What this document says</h2>
      <div className="mt-6 space-y-5">
        {basics.plainEnglish.map((sentence) => (
          <p key={sentence} className="text-2xl leading-10 text-ink">
            {sentence}
          </p>
        ))}
      </div>

      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        <Fact label="What this is" value={basics.documentType} />
        <Fact label="Who it is from" value={basics.merchant ?? 'The store name is not clear'} />
        <Fact label="Date" value={basics.date ?? 'No date found'} />
        {basics.facts.map((fact) => (
          <Fact key={`${fact.label}-${fact.value}`} label={fact.label} value={fact.value} />
        ))}
      </dl>

      {basics.returnPolicy ? (
        <Note title="Return or exchange rules" quote={basics.returnPolicy.quote} />
      ) : null}
      {basics.renewalTerms ? (
        <Note title="Renewal or membership rules" quote={basics.renewalTerms.quote} />
      ) : null}
      {basics.conditions.map((condition) => (
        <Note key={condition.summary} title={condition.summary} quote={condition.quote} />
      ))}
      {basics.links.length ? (
        <div className="mt-7">
          <h3 className="text-xl font-semibold text-ink">Where to read the full rules</h3>
          <ul className="mt-2 space-y-1 text-xl leading-9 text-ink">
            {basics.links.map((link) => (
              <li key={link}>{link}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {basics.otherLinks.length ? (
        <div className="mt-7">
          <h3 className="text-xl font-semibold text-ink">Other websites printed here</h3>
          <ul className="mt-2 space-y-1 text-xl leading-9 text-ink">
            {basics.otherLinks.map((link) => (
              <li key={link}>{link}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-paper px-4 py-3">
      <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ink">{label}</dt>
      <dd className="mt-1 text-2xl leading-9 text-ink">{value}</dd>
    </div>
  )
}

function Note({ title, quote }: { title: string; quote: string }) {
  return (
    <div className="mt-7">
      <h3 className="text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-3 text-base font-semibold text-ink">Exact words from the document</p>
      <blockquote className="mt-2 rounded-xl border-l-4 border-accent bg-paper px-4 py-3 text-xl leading-9 text-ink">
        “{quote}”
      </blockquote>
    </div>
  )
}
