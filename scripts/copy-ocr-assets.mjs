import { createWriteStream } from 'node:fs'
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dest = join(root, 'public', 'tesseract')
const coreDir = join(root, 'node_modules', 'tesseract.js-core')
const workerSrc = join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js')
const languages = [
  {
    code: 'eng',
    url: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  },
  {
    code: 'fra',
    url: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz',
  },
]

const files = [
  'tesseract-core.wasm.js',
  'tesseract-core-simd.wasm.js',
  'tesseract-core-relaxedsimd.wasm.js',
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
]

await mkdir(dest, { recursive: true })
await copyFile(workerSrc, join(dest, 'worker.min.js'))
for (const file of files) {
  await copyFile(join(coreDir, file), join(dest, file))
}

async function existsAndReady(path) {
  try {
    const info = await stat(path)
    return info.size > 1000
  } catch {
    return false
  }
}

for (const language of languages) {
  const langGz = join(dest, `${language.code}.traineddata.gz`)
  const langRaw = join(dest, `${language.code}.traineddata`)

  if (!(await existsAndReady(langGz))) {
    const response = await fetch(language.url)
    if (!response.ok || !response.body) {
      throw new Error(`Could not download Tesseract language data for ${language.code} (${response.status})`)
    }
    await pipeline(response.body, createWriteStream(langGz))
  }

  // Serve uncompressed traineddata. Some static hosts label .gz files as
  // Content-Encoding: gzip, and the browser would inflate them before Tesseract reads them.
  if (!(await existsAndReady(langRaw))) {
    await writeFile(langRaw, gunzipSync(await readFile(langGz)))
  }
}

console.log('OCR assets ready')
