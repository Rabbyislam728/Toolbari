<div align="center">

# ToolBari

**Everyday Tools. Zero Hassle. Zero Uploads.**

A high-speed, privacy-first web workbench featuring **82+ client-side utilities** that run entirely inside your browser — no file uploads, no accounts, and no server-side data processing.

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Client-Side](https://img.shields.io/badge/Privacy-100%25_Client--Side-10B981?style=for-the-badge)](#privacy-architecture)

[Live Site](https://www.toolbari.bond) · [Features](#highlights) · [Tool Catalog](#tool-catalog) · [Architecture](#privacy-architecture) · [Getting Started](#getting-started) · [Contributing](#adding-a-new-tool)

</div>

---

## Highlights

- **Zero-Knowledge RAM Isolation** — All image, PDF, audio, video, text, and developer operations execute locally in browser memory. Files never leave your device.
- **82+ Production Utilities** — Organized across 6 specialized categories with instant search (`SearchModal`), hot tools (`/hot-tools`), and dedicated tool routes (`/tools/[slug]`).
- **Next.js 16 App Router** — Built with Turbopack, `cacheComponents`, `partialPrefetching`, dynamic `sitemap.ts` & `robots.ts`, and SEO-ready metadata.
- **Responsive Workbench UI** — Dark/light theme support, Framer Motion transitions (with `useReducedMotion` accessibility), and keyboard-friendly navigation.

---

## Privacy Architecture

Unlike traditional online converters that upload user files to remote servers, ToolBari processes every workload directly on the client:

```mermaid
flowchart LR
    A[User Device / File Input] --> B[Browser Memory]
    B --> C{Local Engine}
    C -->|Images & Media| D[Canvas API / ONNX / lamejs / gifenc]
    C -->|Documents| E[pdf-lib / pdfjs-dist / mammoth / docx]
    C -->|Code & Data| F[Web Crypto / sql-formatter / js-beautify / jszip]
    D --> G[Instant Local Download]
    E --> G
    F --> G
```

- **No backend storage** — Zero file retention or server-side queues.
- **Offline-capable execution** — Once loaded, tool computations run locally in the browser tab.

---

## Tool Catalog

<details>
<summary><strong>1. Image Tools (16 Tools)</strong> — Compress, resize, crop, convert, remove backgrounds, and inspect metadata</summary>

- Image Compressor, Image Resizer, Image Cropper
- JPG to PNG, PNG to JPG, JPG to WebP, PNG to WebP, WebP to JPG, WebP to PNG
- Image to PDF, Image Rotator & Flipper
- Image Dimensions & Metadata Viewer, Image Color Picker
- Background Remover (`@imgly/background-removal`), HEIC to JPG Converter (`heic2any`), Passport & Stamp Photo Maker

</details>

<details>
<summary><strong>2. SVG & Design Tools (6 Tools)</strong> — Convert, optimize, preview SVGs, and build design assets</summary>

- SVG to PNG, SVG to JPG
- SVG Optimizer, SVG Viewer
- Favicon Generator, Color Palette Extractor

</details>

<details>
<summary><strong>3. PDF & Document Tools (19 Tools)</strong> — Merge, split, compress, edit, annotate, and convert documents</summary>

- Merge PDF, Split PDF, Compress PDF
- Rotate PDF Pages, Reorder PDF Pages, Delete PDF Pages, Extract PDF Pages
- Add Page Numbers, Add Text Watermark
- PDF to PNG/JPG, Images to PDF
- PDF Text Extraction, PDF Metadata Viewer, PDF Viewer, PDF Editor
- PDF to Word Converter, Word to PDF Converter, PPT to PDF, PPT to Image

</details>

<details>
<summary><strong>4. Text Tools (15 Tools)</strong> — Analyze, clean, diff, and transform text</summary>

- Word Counter, Character Counter, Reading Time Calculator
- Case Converter, Remove Duplicate Lines, Text Sorter, Text Diff Checker
- Find and Replace, Whitespace Cleaner, Line Break Cleaner
- Lorem Ipsum Generator, Markdown Previewer
- HTML Entity Encoder/Decoder, URL Encoder/Decoder, Text to Slug Converter

</details>

<details>
<summary><strong>5. Developer Tools (22 Tools)</strong> — Format, encode, hash, test, archive, and generate</summary>

- JSON Formatter & Validator, JSON Minifier, JSON to CSV, CSV to JSON
- HTML Formatter, CSS Formatter, JavaScript Formatter, SQL Formatter
- Base64 Encoder/Decoder, URL Parser, JWT Decoder
- UUID Generator, SHA-256 Hash Generator, Regex Tester, Timestamp Converter
- Color Converter, Color Diff Checker, Random Test Data Generator
- ZIP Compressor & Maker, ZIP File Editor & Extractor
- QR Code Generator, Unit Converter

</details>

<details>
<summary><strong>6. Video & Audio Tools (3 Tools)</strong> — Convert and trim media directly in the browser</summary>

- Video to MP3 (`@breezystack/lamejs`)
- Video to GIF (`gifenc`)
- Audio Cutter

</details>

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Routing** | Next.js `16.4.2` (App Router, Turbopack), React `19.3.0`, TypeScript `5` |
| **Styling & Motion** | Tailwind CSS `v4`, Framer Motion `14`, Lucide React |
| **PDF & Office** | `pdf-lib`, `pdfjs-dist`, `docx`, `mammoth` |
| **Image & Media** | `@imgly/background-removal`, `heic2any`, `exifr`, `html2canvas`, `@breezystack/lamejs`, `gifenc` |
| **Dev & Text Utilities** | `js-beautify`, `sql-formatter`, `marked`, `diff`, `jszip`, `qrcode` |
| **Analytics** | `@vercel/analytics` |

---

## Project Structure

```text
toolbari-app/
├── app/
│   ├── about/              # About page
│   ├── categories/         # Category listing & detail pages
│   ├── hot-tools/          # Featured / trending tools page
│   ├── privacy/            # Privacy policy page
│   ├── terms/              # Terms of service page
│   ├── tools/[slug]/       # Dynamic individual tool routes
│   ├── layout.tsx          # Root layout, SEO metadata & Vercel Analytics
│   ├── page.tsx            # Home workbench entry
│   ├── robots.ts           # Dynamic robots.txt generation
│   └── sitemap.ts          # Dynamic XML sitemap generation
├── components/
│   ├── tools/              # Individual tool implementations & shared workspace
│   ├── workbench/          # Hero, Bento Grid, Category Tabs, Footer & Support Banner
│   ├── Header.tsx          # Global navigation & search trigger
│   ├── SearchModal.tsx     # Instant client-side tool search
│   └── ThemeProvider.tsx   # Light/dark theme state management
├── config/
│   ├── design-tokens.ts    # Theme & UI design tokens
│   ├── site.ts             # Site-wide configuration & URLs
│   └── tools.ts            # Central registry of all tools & categories
├── public/                 # Static assets, favicons & PDF.js worker
└── types/                  # Custom TypeScript module declarations
```

---

## Getting Started

### Prerequisites

- **Node.js** `20+`
- **npm** (or `yarn` / `pnpm` / `bun`)

### 1. Clone the Repository

```bash
git clone https://github.com/TanvirRafi716/Toolbari.git
cd Toolbari
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment (Optional)

Set `NEXT_PUBLIC_SITE_URL` if deploying to a custom domain (defaults to `https://www.toolbari.bond`):

```env
NEXT_PUBLIC_SITE_URL=https://www.toolbari.bond
```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server |
| `npm run build` | Creates an optimized production build |
| `npm run start` | Serves the production build |
| `npm run lint` | Runs ESLint across the codebase |

---

## Adding a New Tool

ToolBari uses a centralized registry in [`config/tools.ts`](config/tools.ts):

1. **Build the component** inside `components/tools/` keeping all processing client-side.
2. **Register the tool** in `tools` inside [`config/tools.ts`](config/tools.ts) with its `id`, `slug`, `category`, `keywords`, `status: 'active'`, and `faqs`.
3. **Wire the route** in [`components/tools/ToolWorkspace.tsx`](components/tools/ToolWorkspace.tsx) so `/tools/[slug]` renders your component.

---

<div align="center">

Developed by <a href="https://bongoorbit.com/"><img src="public/bongoorbit-logo.png" alt="BongoOrbit" width="16" height="16" /> <strong>BongoOrbit</strong></a>

</div>


Small documentation update contributed by Rabbyislam728.

## Contributing

Small documentation updates are welcome. Please keep changes focused, and open a pull request against the default branch.
If you spot a typo or a broken link, a small pull request is the fastest way to fix it.
Please keep documentation changes small and focused.
