import { useState } from 'react'
import { buildReport } from '../engine/report'
import type { ScanResult } from '../engine/types'

export function ExportBar({ result }: { result: ScanResult }) {
  const [copied, setCopied] = useState(false)

  const copySummary = async () => {
    await navigator.clipboard.writeText(buildReport(result, 'md'))
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const download = (format: 'md' | 'txt') => {
    const blob = new Blob([buildReport(result, format)], {
      type: format === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `fine-print-summary.${format}`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="no-print flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => void copySummary()}
        className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper"
      >
        {copied ? 'Copied summary' : 'Copy summary'}
      </button>
      <button
        type="button"
        onClick={() => download('md')}
        className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink"
      >
        Download .md
      </button>
      <button
        type="button"
        onClick={() => download('txt')}
        className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink"
      >
        Download .txt
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink"
      >
        Print
      </button>
    </div>
  )
}
