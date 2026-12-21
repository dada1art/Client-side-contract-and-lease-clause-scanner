# Fine Print

Fine Print is a public, client-side scanner for contracts, leases, terms of service, and receipt photos. It flags hidden fees, auto-renewals, price escalators, return traps, cancellation traps, and other risky clauses, and it quotes the exact source text for every flag.

No login. No API key. The document never leaves the browser.

## Features

- Paste text, or upload photos, `.txt`, `.md`, and PDF files with drag-and-drop
- Client-side PDF text extraction with `pdfjs-dist`
- In-browser photo OCR with `tesseract.js`, including receipt pictures and photographed contract pages
- Automatic OCR fallback when a PDF is scanned or image-only, capped at 10 pages
- Receipt fine-print detection for restocking fees, final sale, store-credit-only refunds, short return windows, packaging or receipt conditions, and warranty exclusions
- English and French receipt reading, including Quebec tax labels and return-policy wording
- A plain-English summary at the top of the results, written in short everyday sentences: what the document is, who it is from, the key amounts, and the main rules
- Five one-click sample documents: B2B SaaS agreement, apartment lease, subscription terms, gym membership, and store receipt
- Simple notes to check, with Important, Check this, and Good to know counts
- Plain-English title, explanation, and “What to know” note for every flag
- The exact source words under each note, so the reader can check the original document
- Verbatim source quote, section citation, and jump-to-clause highlighting
- Copy a Markdown summary, download `.md` or `.txt`, and print a clean report
- Negation handling so phrases like “no cancellation fee”, “will not auto-renew”, and “no hidden fees” do not raise false positives
- Informational-only disclaimer; results are not legal advice

## Local setup

```bash
npm install
npm run dev
```

Then open the local URL Vite prints.

```bash
npm test
npm run build
npm run preview
```

`npm test` runs the scanner unit tests. `npm run build` typechecks the app and writes a static site to `dist/`. `npm run dev` and `npm run build` copy the local Tesseract worker, core, and English language files into `public/tesseract` so photo OCR stays on-device.

## How it works

1. The UI reads pasted text or a local file. PDFs are parsed in the browser with PDF.js. Photos and image-only PDFs are read with on-device Tesseract OCR after the image is downscaled and cleaned up.
2. The scanner splits the document into clauses and keeps character offsets so quotes stay verbatim.
3. Each clause is checked against category rules for fees, renewal, pricing, cancellation, returns, warranty exclusions, unilateral changes, liability, arbitration, privacy, deposits, and related traps. A light OCR cleanup pass helps noisy photo text match without changing the quoted source.
4. Negation checks look at the nearby phrase, not the whole sentence, so “If you do not pay, a late fee applies” still flags while “will not auto-renew” and “no restocking fee” do not.
5. Results, highlighting, export, and print all run locally. There is no application server and no document upload endpoint.

## Deploy on Vercel

1. Push this repository to your public GitHub account.
2. Sign in at [vercel.com](https://vercel.com) and choose **Add New… → Project**.
3. Import the GitHub repository.
4. Keep the defaults Vercel detects for Vite:
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`
5. Click **Deploy**.
6. After the first deploy, every push to the production branch publishes a new version.

`vercel.json` rewrites unknown paths to `index.html` so the static app can be served cleanly.

## Disclaimer

Fine Print is an informational reading aid. It is not a law firm, does not create an attorney-client relationship, and is not legal advice.
