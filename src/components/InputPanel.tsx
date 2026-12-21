import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import type { OcrProgress } from '../ocr/recognize'

interface InputPanelProps {
  text: string
  busy: boolean
  error: string | null
  progress: OcrProgress | null
  onTextChange: (value: string) => void
  onScan: () => void
  onFile: (file: File) => void
}

const ACCEPT =
  '.txt,.md,.markdown,.pdf,.png,.jpg,.jpeg,.webp,text/plain,text/markdown,application/pdf,image/*'

export function InputPanel({
  text,
  busy,
  error,
  progress,
  onTextChange,
  onScan,
  onFile,
}: InputPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) onFile(file)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onScan()
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-line bg-card p-4 shadow-[0_20px_50px_rgba(28,25,21,0.06)] sm:p-6">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border border-dashed p-3 transition ${
          dragging ? 'border-accent bg-[#f8efe6]' : 'border-line bg-paper/70'
        }`}
      >
        <label htmlFor="contract-text" className="mb-2 block text-sm font-medium text-ink">
          Paste a contract, lease, terms of service, or receipt
        </label>
        <textarea
          id="contract-text"
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          placeholder="Paste the full document here, or drop a photo of a receipt, a scanned page, or a .txt, .md, or PDF file."
          className="min-h-56 w-full resize-y rounded-xl border border-line bg-card px-4 py-3 font-serif text-[15px] leading-7 text-ink outline-none ring-accent/30 placeholder:text-ink-soft/70 focus:ring-2"
        />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink hover:border-ink/30 disabled:opacity-40"
            >
              Upload file or photo
            </button>
            <span className="text-xs text-ink-soft">
              Photos, .txt, .md, or PDF · drag and drop supported
            </span>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onFile(file)
                event.target.value = ''
              }}
            />
          </div>
          <button
            type="submit"
            disabled={busy || text.trim().length < 20}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Reading document…' : 'Scan fine print'}
          </button>
        </div>
        {busy && progress ? (
          <div className="mt-4" aria-live="polite">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm text-ink">
              <span>
                {progress.label} {progress.percent}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-paper-2">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>
      {error ? <p className="mt-3 text-sm text-high">{error}</p> : null}
    </form>
  )
}
