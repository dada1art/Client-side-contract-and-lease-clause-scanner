const MAX_WIDTH = 1800
const MAX_HEIGHT = 9000
const TARGET_RECEIPT_WIDTH = 1600
const SLICE_HEIGHT = 2200
const SLICE_OVERLAP = 220

interface Box {
  x: number
  y: number
  width: number
  height: number
}

function luminance(r: number, g: number, b: number): number {
  return r * 0.299 + g * 0.587 + b * 0.114
}

function findReceiptBox(image: ImageData): Box | null {
  const { width, height, data } = image
  const colBright = new Float32Array(width)
  const rowBright = new Float32Array(height)
  let sum = 0

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      const gray = luminance(data[i], data[i + 1], data[i + 2])
      sum += gray
      if (gray >= 168) {
        colBright[x] += 1
        rowBright[y] += 1
      }
    }
  }

  const mean = sum / (width * height)
  const colNeed = height * (mean > 150 ? 0.42 : 0.28)
  const rowNeed = width * 0.08

  const colSpan = longestSpan(colBright, colNeed)
  if (!colSpan) return null
  const [left, right] = colSpan
  const spanWidth = right - left + 1
  if (spanWidth < width * 0.12 || spanWidth > width * 0.92) return null

  let top = 0
  let bottom = height - 1
  const rowNeedInSpan = spanWidth * 0.35
  while (top < height && brightInRow(data, width, top, left, right) < rowNeedInSpan) top += 1
  while (bottom > top && brightInRow(data, width, bottom, left, right) < rowNeedInSpan) bottom -= 1
  if (bottom - top < height * 0.2) {
    top = 0
    bottom = height - 1
    void rowBright
    void rowNeed
  }

  const padX = Math.round(spanWidth * 0.04)
  const padY = Math.round((bottom - top + 1) * 0.02)
  const x = Math.max(0, left - padX)
  const y = Math.max(0, top - padY)
  const boxWidth = Math.min(width - x, right + padX - x + 1)
  const boxHeight = Math.min(height - y, bottom + padY - y + 1)
  if (boxWidth < 40 || boxHeight < 80) return null
  return { x, y, width: boxWidth, height: boxHeight }
}

function longestSpan(values: Float32Array, threshold: number): [number, number] | null {
  let best: [number, number] | null = null
  let start = -1
  for (let i = 0; i <= values.length; i += 1) {
    const on = i < values.length && values[i] >= threshold
    if (on && start < 0) start = i
    if (!on && start >= 0) {
      if (!best || i - start > best[1] - best[0] + 1) best = [start, i - 1]
      start = -1
    }
  }
  return best
}

function brightInRow(data: Uint8ClampedArray, width: number, y: number, left: number, right: number): number {
  let count = 0
  for (let x = left; x <= right; x += 1) {
    const i = (y * width + x) * 4
    if (luminance(data[i], data[i + 1], data[i + 2]) >= 168) count += 1
  }
  return count
}

function scaleFor(width: number, height: number): number {
  const fit = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height)
  if (width < TARGET_RECEIPT_WIDTH) {
    return Math.min(fit, TARGET_RECEIPT_WIDTH / width)
  }
  return Math.min(1, fit)
}

function applyLocalContrast(pixels: Uint8ClampedArray, width: number, height: number) {
  const gray = new Float32Array(width * height)
  for (let i = 0, p = 0; i < pixels.length; i += 4, p += 1) {
    gray[p] = luminance(pixels[i], pixels[i + 1], pixels[i + 2])
  }

  const integral = new Float64Array((width + 1) * (height + 1))
  for (let y = 1; y <= height; y += 1) {
    let rowSum = 0
    for (let x = 1; x <= width; x += 1) {
      rowSum += gray[(y - 1) * width + (x - 1)]
      integral[y * (width + 1) + x] = integral[(y - 1) * (width + 1) + x] + rowSum
    }
  }

  const radius = Math.max(12, Math.round(Math.min(width, height) / 40))
  const output = new Float32Array(width * height)
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius)
    const y1 = Math.min(height - 1, y + radius)
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(width - 1, x + radius)
      const area = (x1 - x0 + 1) * (y1 - y0 + 1)
      const sum =
        integral[(y1 + 1) * (width + 1) + (x1 + 1)] -
        integral[y0 * (width + 1) + (x1 + 1)] -
        integral[(y1 + 1) * (width + 1) + x0] +
        integral[y0 * (width + 1) + x0]
      const mean = sum / area
      const value = gray[y * width + x]
      const boosted = (value - mean) * 1.35 + 168
      output[y * width + x] = Math.max(0, Math.min(255, boosted))
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      const center = output[y * width + x]
      const left = output[y * width + Math.max(0, x - 1)]
      const right = output[y * width + Math.min(width - 1, x + 1)]
      const up = output[Math.max(0, y - 1) * width + x]
      const down = output[Math.min(height - 1, y + 1) * width + x]
      const sharp = Math.max(0, Math.min(255, center * 1.6 - 0.15 * (left + right + up + down)))
      pixels[i] = sharp
      pixels[i + 1] = sharp
      pixels[i + 2] = sharp
    }
  }
}

export async function preprocessImage(source: Blob | HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const bitmap =
    source instanceof HTMLCanvasElement
      ? source
      : await createImageBitmap(source, { imageOrientation: 'from-image' })

  const probe = document.createElement('canvas')
  const probeScale = Math.min(1, 700 / bitmap.width)
  probe.width = Math.max(1, Math.round(bitmap.width * probeScale))
  probe.height = Math.max(1, Math.round(bitmap.height * probeScale))
  const probeContext = probe.getContext('2d', { willReadFrequently: true })
  if (!probeContext) {
    throw new Error('Could not prepare the photo for text recognition.')
  }
  probeContext.drawImage(bitmap, 0, 0, probe.width, probe.height)
  const detected = findReceiptBox(probeContext.getImageData(0, 0, probe.width, probe.height))
  const crop = detected
    ? {
        x: Math.round(detected.x / probeScale),
        y: Math.round(detected.y / probeScale),
        width: Math.round(detected.width / probeScale),
        height: Math.round(detected.height / probeScale),
      }
    : { x: 0, y: 0, width: bitmap.width, height: bitmap.height }

  const scale = scaleFor(crop.width, crop.height)
  const width = Math.max(1, Math.round(crop.width * scale))
  const height = Math.max(1, Math.round(crop.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    throw new Error('Could not prepare the photo for text recognition.')
  }

  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
  if (!(source instanceof HTMLCanvasElement) && 'close' in bitmap) {
    bitmap.close()
  }

  const image = context.getImageData(0, 0, width, height)
  applyLocalContrast(image.data, width, height)
  context.putImageData(image, 0, 0)
  return canvas
}

export function sliceCanvas(source: HTMLCanvasElement): HTMLCanvasElement[] {
  if (source.height <= SLICE_HEIGHT) return [source]

  const slices: HTMLCanvasElement[] = []
  let top = 0
  while (top < source.height) {
    const height = Math.min(SLICE_HEIGHT, source.height - top)
    const slice = document.createElement('canvas')
    slice.width = source.width
    slice.height = height
    const context = slice.getContext('2d')
    if (!context) throw new Error('Could not prepare the photo for text recognition.')
    context.drawImage(source, 0, top, source.width, height, 0, 0, source.width, height)
    slices.push(slice)
    if (top + height >= source.height) break
    top += SLICE_HEIGHT - SLICE_OVERLAP
  }
  return slices
}

export function mergeOcrSlices(parts: string[]): string {
  const lines: string[] = []
  for (const part of parts) {
    const next = part
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    let overlap = 0
    const maxOverlap = Math.min(8, lines.length, next.length)
    for (let size = maxOverlap; size > 0; size -= 1) {
      const tail = lines.slice(-size).join('\n').toLowerCase()
      const head = next.slice(0, size).join('\n').toLowerCase()
      if (tail === head) {
        overlap = size
        break
      }
    }
    lines.push(...next.slice(overlap))
  }
  return lines.join('\n')
}
