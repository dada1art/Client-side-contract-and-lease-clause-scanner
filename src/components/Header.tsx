interface HeaderProps {
  onReset?: () => void
  showReset?: boolean
}

export function Header({ onReset, showReset = false }: HeaderProps) {
  return (
    <header className="no-print border-b border-line/80 bg-card/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-3 text-left"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-sm font-semibold tracking-wide text-paper">
            FP
          </span>
          <span>
            <span className="block font-display text-xl leading-none text-ink">Fine Print</span>
            <span className="mt-1 block text-xs uppercase tracking-[0.16em] text-ink-soft">
              Contract and receipt scanner
            </span>
          </span>
        </button>
        <div className="flex items-center gap-3">
          <span className="hidden rounded-full border border-line bg-paper px-3 py-1 text-xs text-ink-soft sm:inline">
            Runs in your browser · no account
          </span>
          {showReset ? (
            <button
              type="button"
              onClick={onReset}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink hover:border-ink/30"
            >
              New scan
            </button>
          ) : null}
        </div>
      </div>
    </header>
  )
}
