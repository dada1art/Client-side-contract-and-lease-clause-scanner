import type { PDFPageProxy } from 'pdfjs-dist'
import { recognizeImage, type OcrProgress } from '../ocr/recognize'

const MAX_OCR_PAGES = 10

export interface PdfExtractResult {
  text: string
  note?: string
}

export async function extractPdfText(
  file: File,
  onProgress?: (progress: OcrProgress) => void,
): Promise<PdfExtractResult> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default

  const data = new Uint8Array(await file.arrayBuffer())
  const loadingTask = pdfjs.getDocument({ data })
  const pdf = await loadingTask.promise
  const pages: string[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    pages.push(itemsToText(content.items))
  }

  const selectable = pages.join('\n\n').trim()
  if (hasUsableText(selectable)) {
    return { text: selectable }
  }

  const pageCount = Math.min(pdf.numPages, MAX_OCR_PAGES)
  const ocrPages: string[] = []
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    onProgress?.({
      label: `Reading scanned PDF… page ${pageNumber} of ${pageCount}`,
      percent: Math.round(((pageNumber - 1) / pageCount) * 100),
    })
    const page = await pdf.getPage(pageNumber)
    const canvas = await renderPage(page)
    const pageText = await recognizeImage(
      canvas,
      (progress) => {
        const base = ((pageNumber - 1) / pageCount) * 100
        onProgress?.({
          label: `Reading scanned PDF… page ${pageNumber} of ${pageCount}`,
          percent: Math.min(99, Math.round(base + progress.percent / pageCount)),
        })
      },
      { allowEmpty: true },
    )
    if (pageText.replace(/[^A-Za-z0-9]/g, '').length >= 12) ocrPages.push(pageText)
  }

  const text = ocrPages.join('\n\n').trim()
  if (!text) {
    throw new Error('No readable text was found in this PDF. Try a clearer scan or paste the document.')
  }

  const note =
    pdf.numPages > MAX_OCR_PAGES
      ? `This PDF had no selectable text, so Fine Print read the first ${MAX_OCR_PAGES} pages with on-device OCR.`
      : 'This PDF had no selectable text, so Fine Print read the pages with on-device OCR.'

  return { text, note }
}

function hasUsableText(text: string): boolean {
  return text.replace(/[^A-Za-z0-9]/g, '').length >= 40
}

async function renderPage(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(2, 1600 / base.width, 2200 / base.height)
  const viewport = page.getViewport({ scale: Math.max(1.2, scale) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(viewport.width))
  canvas.height = Math.max(1, Math.round(viewport.height))
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not render this PDF page for OCR.')
  }
  await page.render({ canvas, viewport }).promise
  return canvas
}

function itemsToText(items: unknown[]): string {
  let lastY: number | null = null
  let output = ''

  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item)) continue
    const textItem = item as { str: string; transform?: number[] }
    const y: number = textItem.transform?.[5] ?? lastY ?? 0
    if (lastY !== null && Math.abs(y - lastY) > 2) {
      output += '\n'
    } else if (output && !output.endsWith(' ') && !output.endsWith('\n')) {
      output += ' '
    }
    output += textItem.str
    lastY = y
  }

  return output.replace(/[ \t]+\n/g, '\n').trim()
}
