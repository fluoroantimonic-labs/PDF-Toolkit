# PDF Toolkit

Privacy-first browser PDF toolkit to merge, split, compress, and sign PDF files completely client-side with zero server uploads.

## Features

- **Merge PDF** (`/merge-pdf`) — Combine multiple PDFs, drag to reorder, and filter specific page ranges.
- **Split PDF** (`/split-pdf`) — Visually select pages to extract, split every page into a ZIP archive, or divide by custom ranges.
- **Compress PDF** (`/compress-pdf`) — Shrink PDFs locally with lossless structural optimization or 144/96 DPI presets.
- **Sign PDF** (`/sign-pdf`) — Draw, type, or upload signatures and place date/text stamps directly onto any page.

## Local Development

```bash
npm install
npm run dev
```

## Build & Deploy to Vercel

```bash
npm run build
```

Push the repository to GitHub and import it in Vercel (Vite framework preset and `vercel.json` SPA rewrites are preconfigured).
