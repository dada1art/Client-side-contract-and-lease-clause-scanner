import { useEffect, useMemo, useState } from 'react'
import { Disclaimer } from './components/Disclaimer'
import { DocumentBasics } from './components/DocumentBasics'
import { DocumentPreview } from './components/DocumentPreview'
import { ExportBar } from './components/ExportBar'
import { FlagCard } from './components/FlagCard'
import { Header } from './components/Header'
import { InputPanel } from './components/InputPanel'
import { SampleGrid } from './components/SampleGrid'
import { Summary } from './components/Summary'
import { scanDocument } from './engine/scan'
import type { Flag, ScanResult, Severity } from './engine/types'
import { isImageFile, recognizeImage, type OcrProgress } from './ocr/recognize'
import { extractPdfText } from './pdf/extractPdf'
import { SAMPLES, type SampleDocument } from './samples'

const TEXT_TYPES = new Set(['text/plain', 'text/markdown', ''])

function isTextFile(file: File): boolean {
  return TEXT_TYPES.has(file.type) || /\.(txt|md|markdown)$/i.test(file.name)
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

export default function App() {
  const [text, setText] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Severity | 'all'>('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<OcrProgress | null>(null)
  const [scanNote, setScanNote] = useState<string | null>(null)

  useEffect(() => {
    if (result) window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [result])

  const visibleFlags = useMemo(() => {
    if (!result) return []
    return filter === 'all' ? result.flags : result.flags.filter((flag) => flag.severity === filter)
  }, [filter, result])

  const runScan = (source: string) => {
    const trimmed = source.trim()
    if (trimmed.length < 20) {
      setError('Paste or upload a longer document so Fine Print can read the clauses.')
      return
    }
    const next = scanDocument(source)
    setResult(next)
    setActiveId(next.flags[0]?.id ?? null)
    setFilter('all')
    setError(null)
  }

  const handleFile = async (file: File) => {
    setBusy(true)
    setError(null)
    setScanNote(null)
    setProgress({ label: 'Reading document…', percent: 8 })
    try {
      if (isPdfFile(file)) {
        const extracted = await extractPdfText(file, setProgress)
        setText(extracted.text)
        setScanNote(extracted.note ?? null)
        runScan(extracted.text)
      } else if (isImageFile(file)) {
        const extracted = await recognizeImage(file, setProgress)
        setText(extracted)
        setScanNote('Text was read from your photo on this device. Check the quote against the original image.')
        runScan(extracted)
      } else if (isTextFile(file)) {
        const extracted = await file.text()
        setText(extracted)
        runScan(extracted)
      } else {
        setError('Please upload a photo, .txt, .md, or PDF file.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read that file.')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const handleSample = (sample: SampleDocument) => {
    setText(sample.text)
    runScan(sample.text)
  }

  const handleSelectFlag = (flag: Flag) => {
    setActiveId(flag.id)
    window.requestAnimationFrame(() => {
      document.getElementById(`clause-${flag.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const reset = () => {
    setResult(null)
    setActiveId(null)
    setError(null)
    setFilter('all')
    setText('')
    setScanNote(null)
    setProgress(null)
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }

  return (
    <div className="min-h-screen">
      <Header onReset={reset} showReset={Boolean(result)} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {!result ? (
          <>
            <section className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.18em] text-accent">Private, instant, in-browser</p>
              <h1 className="mt-3 font-display text-4xl leading-tight text-ink sm:text-5xl">
                See the clauses that cost you.
              </h1>
              <p className="mt-4 max-w-2xl text-lg leading-8 text-ink-soft">
                Fine Print scans contracts, leases, terms of service, and photos of receipts for hidden
                fees, auto-renewals, return traps, and other risky language. Every flag quotes the exact
                source text.
              </p>
            </section>
            <div className="mt-8">
              <InputPanel
                text={text}
                busy={busy}
                error={error}
                progress={progress}
                onTextChange={setText}
                onScan={() => runScan(text)}
                onFile={(file) => void handleFile(file)}
              />
            </div>
            <SampleGrid samples={SAMPLES} onSelect={handleSample} />
            <div className="mt-8 rounded-2xl border border-line bg-card/80 px-4 py-3">
              <Disclaimer />
            </div>
          </>
        ) : (
          <div className="space-y-5">
            <DocumentBasics basics={result.basics} />
            <Summary summary={result.summary} title={result.title} />
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <ExportBar result={result} />
              <div className="no-print flex flex-wrap gap-2">
                {(['all', 'high', 'medium', 'low'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-full px-3 py-2 text-base ${
                      filter === value ? 'bg-ink text-paper' : 'border border-line bg-card text-ink'
                    }`}
                  >
                    {value === 'low' ? 'Good to know' : value === 'high' ? 'Important' : value === 'medium' ? 'Check this' : 'All'}
                  </button>
                ))}
              </div>
            </div>
            {scanNote ? (
              <p className="rounded-2xl border border-line bg-card px-4 py-3 text-base leading-7 text-ink">{scanNote}</p>
            ) : null}
            <div className="print-stack grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <div className="space-y-3">
                {visibleFlags.length ? (
                  visibleFlags.map((flag) => (
                    <FlagCard
                      key={flag.id}
                      flag={flag}
                      active={flag.id === activeId}
                      onSelect={handleSelectFlag}
                    />
                  ))
                ) : (
                  <div className="rounded-2xl border border-line bg-card p-5 text-sm text-ink-soft">
                    No flags match this severity filter.
                  </div>
                )}
              </div>
              <DocumentPreview text={result.text} flags={result.flags} activeId={activeId} />
            </div>
            <div className="rounded-2xl border border-line bg-card/80 px-4 py-3">
              <Disclaimer compact />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
