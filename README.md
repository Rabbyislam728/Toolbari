# ToolBari

**Zero Hassle. Zero Uploads.**

ToolBari is a fast, privacy-first web workbench offering **80+ client-side utilities** that run entirely inside your browser. No file uploads, no paywalls, and no server-side processing of your data.

## Highlights

- **100% Client-Side Processing** — Your files and text never leave your device. Everything runs locally in your browser.
- **82 Active Tools** across 6 categories:
  - **Image Tools** — Compress, resize, crop, convert (JPG/PNG/WebP/HEIC), remove backgrounds, inspect EXIF metadata, and more.
  - **SVG & Design Tools** — Convert, optimize, and preview SVGs, generate favicons, and extract color palettes.
  - **PDF Tools** — Merge, split, edit, annotate, convert, and manage PDF documents in-browser.
  - **Text Tools** — Word counter, case converter, whitespace cleaner, text diff, and content utilities.
  - **Developer Tools** — Code formatters, SQL formatter, encoders/decoders, UUID generator, regex tester, QR code generator, and token utilities.
  - **Video & Audio Tools** — Extract audio to MP3, create animated GIFs from video clips, trim audio, and process media locally.
- **Modern UI** — Built with Next.js App Router, Tailwind CSS v4, Framer Motion, and dark/light theme support.

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router)
- **UI & Styling:** React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Client-Side Engines:** `pdf-lib`, `pdfjs-dist`, `@imgly/background-removal`, `heic2any`, `jszip`, `docx`, `mammoth`, `marked`, `qrcode`, `sql-formatter`, `@breezystack/lamejs`, `gifenc`, `exifr`, `html2canvas`

## Getting Started

### Prerequisites

- Node.js 20+
- npm (or yarn / pnpm / bun)

### Installation

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build for Production

```bash
npm run build
npm run start
```

### Lint

```bash
npm run lint
```

## Project Structure

```text
toolbari-app/
├── app/                # Next.js App Router pages (tools, categories, about, privacy, terms)
├── components/         # Shared UI, workbench layout, and individual tool components
├── config/             # Tool registry (tools.ts), site config (site.ts), design tokens
├── public/             # Static assets and PDF.js worker
└── types/              # TypeScript declarations
```

## Developer

Developed by **Tanvir Rafi**.
