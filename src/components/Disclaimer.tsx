export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <p className={`text-ink-soft ${compact ? 'text-xs leading-5' : 'text-sm leading-6'}`}>
      These notes are a reading aid, not legal advice. Fine Print points out common rules and
      quotes the original words so you can check them yourself. Ask a qualified professional
      before you sign a contract.
    </p>
  )
}
