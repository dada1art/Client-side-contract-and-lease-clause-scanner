import { mergeOcrSlices, preprocessImage, sliceCanvas } from './preprocess'

export interface OcrProgress {
  label: string
  percent: number
}

type ProgressFn = (progress: OcrProgress) => void

let workerPromise: Promise<import('tesseract.js').Worker> | null = null
let progressSink: ProgressFn | null = null

function assetUrl(path: string): string {
  return new URL(path, window.location.origin).href
}

async function getWorker(): Promise<import('tesseract.js').Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js')
      return createWorker(['eng', 'fra'], 1, {
        workerPath: assetUrl('/tesseract/worker.min.js'),
        corePath: assetUrl('/tesseract/'),
        langPath: assetUrl('/tesseract/'),
        workerBlobURL: false,
        gzip: false,
        logger: (message) => {
          if (!progressSink) return
          const percent = Math.max(0, Math.min(100, Math.round((message.progress ?? 0) * 100)))
          if (message.status === 'recognizing text') {
            progressSink({ label: 'Reading photo text…', percent })
          } else if (message.status) {
            progressSink({
              label: 'Preparing photo reader…',
              percent: Math.min(35, percent),
            })
          }
        },
      })
    })().catch((error) => {
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

export async function recognizeImage(
  source: Blob | HTMLCanvasElement,
  onProgress?: ProgressFn,
  options?: { allowEmpty?: boolean },
): Promise<string> {
  onProgress?.({ label: 'Reading photo text…', percent: 4 })
  const canvas = await preprocessImage(source)
  const slices = sliceCanvas(canvas)
  progressSink = onProgress ?? null
  try {
    const worker = await getWorker()
    const parts: string[] = []
    for (let index = 0; index < slices.length; index += 1) {
      const result = await worker.recognize(slices[index])
      parts.push(result.data.text.replace(/\r\n/g, '\n').trim())
      onProgress?.({
        label: slices.length > 1 ? `Reading photo text… part ${index + 1} of ${slices.length}` : 'Reading photo text…',
        percent: Math.round(((index + 1) / slices.length) * 100),
      })
    }
    const text = mergeOcrSlices(parts).trim()
    onProgress?.({ label: 'Reading photo text…', percent: 100 })
    if (!options?.allowEmpty && text.replace(/[^A-Za-z0-9]/g, '').length < 12) {
      throw new Error('Could not read enough text from that photo. Try a sharper, well-lit picture.')
    }
    return text
  } finally {
    progressSink = null
  }
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)
}
