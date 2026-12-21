import { useEffect, useMemo, useRef } from 'react'
import type { Flag } from '../engine/types'

interface DocumentPreviewProps {
  text: string
  flags: Flag[]
  activeId: string | null
}

interface Segment {
  text: string
  flagIds: string[]
}

function buildSegments(text: string, flags: Flag[]): Segment[] {
  const points = new Set<number>([0, text.length])
  for (const flag of flags) {
    points.add(flag.start)
    points.add(flag.end)
  }
  const sorted = [...points].sort((a, b) => a - b)
  const segments: Segment[] = []

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i]
    const end = sorted[i + 1]
    if (end <= start) continue
    const flagIds = flags.filter((flag) => flag.start <= start && flag.end >= end).map((flag) => flag.id)
    segments.push({ text: text.slice(start, end), flagIds })
  }

  return segments
}

export function DocumentPreview({ text, flags, activeId }: DocumentPreviewProps) {
  const segments = useMemo(() => buildSegments(text, flags), [text, flags])
  const previewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    previewRef.current?.scrollTo({ top: 0, left: 0 })
  }, [text])

  return (
    <section className="print-block rounded-3xl border border-line bg-card p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-ink">Document preview</h2>
        <span className="text-xs uppercase tracking-[0.14em] text-ink-soft">Highlighted clauses</span>
      </div>
      <div
        ref={previewRef}
        className="max-h-[70vh] overflow-auto rounded-2xl border border-line bg-paper px-4 py-4 font-serif text-[15px] leading-7 whitespace-pre-wrap text-ink lg:max-h-[78vh]"
      >
        {segments.map((segment, index) => {
          if (!segment.flagIds.length) {
            return <span key={`plain-${index}`}>{segment.text}</span>
          }
          const active = activeId ? segment.flagIds.includes(activeId) : false
          const anchorId = activeId && segment.flagIds.includes(activeId) ? `clause-${activeId}` : `clause-${segment.flagIds[0]}`
          return (
            <mark
              key={`flag-${index}`}
              id={anchorId}
              className={active ? 'mark-flag-active' : 'mark-flag'}
            >
              {segment.text}
            </mark>
          )
        })}
      </div>
    </section>
  )
}
