'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';

interface PdfToolsProps {
  tool: ToolDefinition;
}

export function PdfTools({ tool }: PdfToolsProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('toolbari-output.pdf');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Tool specific configurations
  const [pageRange, setPageRange] = useState<string>('1-2');
  const [deletePages, setDeletePages] = useState<string>('1');
  const [rotationAngle, setRotationAngle] = useState<number>(90);
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [pageNumberFormat, setPageNumberFormat] = useState<string>('Page {n} of {total}');
  const [pdfMeta, setPdfMeta] = useState<{ title: string; author: string; subject: string }>({
    title: '',
    author: '',
    subject: '',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    setError(null);
    setStatusMessage(null);
    setResultUrl(null);

    if (tool.slug === 'pdf-merge' || tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf') {
      setFiles((prev) => [...prev, ...selected]);
    } else {
      setFiles([selected[0]]);
    }
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveFile = (from: number, to: number) => {
    setFiles((prev) => {
      const next = [...prev];
      const item = next.splice(from, 1)[0];
      next.splice(to, 0, item);
      return next;
    });
  };

  // Execution engine using pdf-lib
  const processPdf = async () => {
    if (!files.length) return;
    setIsProcessing(true);
    setError(null);
    setStatusMessage(null);

    try {
      // 1. PDF MERGE
      if (tool.slug === 'pdf-merge') {
        if (files.length < 2) {
          throw new Error('Please select at least 2 PDF files to merge.');
        }

        const mergedPdf = await PDFDocument.create();

        for (const file of files) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await PDFDocument.load(arrayBuffer);
          const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
          copiedPages.forEach((page) => mergedPdf.addPage(page));
        }

        const pdfBytes = await mergedPdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName('merged-document.pdf');
        setStatusMessage(`Successfully merged ${files.length} documents into one!`);
      }

      // 2. IMAGES TO PDF
      else if (tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf') {
        const doc = await PDFDocument.create();

        for (const file of files) {
          const buffer = await file.arrayBuffer();
          let img;
          if (file.type === 'image/jpeg' || file.name.endsWith('.jpg') || file.name.endsWith('.jpeg')) {
            img = await doc.embedJpg(buffer);
          } else {
            img = await doc.embedPng(buffer);
          }

          const page = doc.addPage([img.width, img.height]);
          page.drawImage(img, {
            x: 0,
            y: 0,
            width: img.width,
            height: img.height,
          });
        }

        const pdfBytes = await doc.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName('converted-images.pdf');
        setStatusMessage(`Converted ${files.length} images into PDF.`);
      }

      // 3. PDF SPLIT / EXTRACT
      else if (tool.slug === 'pdf-split' || tool.slug === 'pdf-extract-pages') {
        const buffer = await files[0].arrayBuffer();
        const srcPdf = await PDFDocument.load(buffer);
        const newPdf = await PDFDocument.create();
        const totalPages = srcPdf.getPageCount();

        // Parse page range like "1-3, 5"
        const pagesToExtract = new Set<number>();
        pageRange.split(',').forEach((part) => {
          const trimmed = part.trim();
          if (trimmed.includes('-')) {
            const [start, end] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
            if (!isNaN(start) && !isNaN(end)) {
              for (let i = start; i <= end; i++) {
                if (i >= 1 && i <= totalPages) pagesToExtract.add(i - 1);
              }
            }
          } else {
            const pageNum = parseInt(trimmed, 10);
            if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
              pagesToExtract.add(pageNum - 1);
            }
          }
        });

        if (pagesToExtract.size === 0) {
          throw new Error(`Invalid page range. The document has ${totalPages} pages.`);
        }

        const copied = await newPdf.copyPages(srcPdf, Array.from(pagesToExtract).sort((a, b) => a - b));
        copied.forEach((p) => newPdf.addPage(p));

        const pdfBytes = await newPdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`split-${files[0].name}`);
        setStatusMessage(`Extracted ${pagesToExtract.size} pages successfully!`);
      }

      // 4. PDF ROTATE
      else if (tool.slug === 'pdf-rotate') {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);
        const pages = pdf.getPages();

        pages.forEach((p) => {
          const curr = p.getRotation().angle;
          p.setRotation(degrees((curr + rotationAngle) % 360));
        });

        const pdfBytes = await pdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`rotated-${files[0].name}`);
        setStatusMessage(`Rotated all ${pages.length} pages by ${rotationAngle} degrees.`);
      }

      // 5. PDF DELETE PAGES
      else if (tool.slug === 'pdf-delete-pages') {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);
        const total = pdf.getPageCount();

        const toDelete = deletePages
          .split(',')
          .map((n) => parseInt(n.trim(), 10) - 1)
          .filter((n) => !isNaN(n) && n >= 0 && n < total);

        if (toDelete.length === 0) {
          throw new Error('Please specify valid page numbers to delete.');
        }

        // Sort descending to avoid index shift
        toDelete.sort((a, b) => b - a).forEach((idx) => {
          pdf.removePage(idx);
        });

        const pdfBytes = await pdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`cleaned-${files[0].name}`);
        setStatusMessage(`Removed ${toDelete.length} pages. Document now has ${pdf.getPageCount()} pages.`);
      }

      // 6. PDF WATERMARK
      else if (tool.slug === 'pdf-watermark') {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);
        const font = await pdf.embedFont(StandardFonts.HelveticaBold);
        const pages = pdf.getPages();

        pages.forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(watermarkText, {
            x: width / 4,
            y: height / 2,
            size: 48,
            font,
            color: rgb(0.7, 0.7, 0.7),
            opacity: 0.35,
            rotate: degrees(45),
          });
        });

        const pdfBytes = await pdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`watermarked-${files[0].name}`);
        setStatusMessage(`Applied watermark to ${pages.length} pages.`);
      }

      // 7. PDF PAGE NUMBERS
      else if (tool.slug === 'pdf-page-numbers') {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        const pages = pdf.getPages();
        const total = pages.length;

        pages.forEach((page, i) => {
          const { width } = page.getSize();
          const text = pageNumberFormat.replace('{n}', String(i + 1)).replace('{total}', String(total));
          const textWidth = font.widthOfTextAtSize(text, 10);

          page.drawText(text, {
            x: width - textWidth - 36,
            y: 24,
            size: 10,
            font,
            color: rgb(0.3, 0.3, 0.3),
          });
        });

        const pdfBytes = await pdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`numbered-${files[0].name}`);
        setStatusMessage(`Numbered ${total} pages successfully.`);
      }

      // Default or compress/metadata fallback
      else {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);

        if (pdfMeta.title) pdf.setTitle(pdfMeta.title);
        if (pdfMeta.author) pdf.setAuthor(pdfMeta.author);
        if (pdfMeta.subject) pdf.setSubject(pdfMeta.subject);

        const pdfBytes = await pdf.save();
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`processed-${files[0].name}`);
        setStatusMessage('Processed PDF document successfully.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to process PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Upload Box */}
      {files.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="card"
          style={{
            border: '2px dashed var(--color-border)',
            borderRadius: 'var(--radius-xl)',
            padding: '56px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            backgroundColor: 'var(--color-bg-card)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple={tool.slug === 'pdf-merge' || tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf'}
            accept={tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf' ? 'image/jpeg,image/png' : 'application/pdf'}
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: 'rgba(220, 38, 38, 0.1)',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              {tool.slug === 'pdf-merge' ? 'Click to select multiple PDF files' : 'Click to select PDF document'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Zero server uploads • Fast client-side manipulation
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* File list */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>Selected Files ({files.length})</span>
              <button
                onClick={() => {
                  setFiles([]);
                  setResultUrl(null);
                  setError(null);
                }}
                className="btn btn-secondary"
                style={{ fontSize: 12 }}
              >
                Clear all
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {files.map((f, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    backgroundColor: 'var(--color-bg-alt)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>{i + 1}.</span>
                    <span style={{ fontWeight: 500 }}>{f.name}</span>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>
                      ({(f.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    {i > 0 && (
                      <button onClick={() => moveFile(i, i - 1)} className="btn btn-ghost" style={{ padding: '4px 6px', fontSize: 11 }} title="Move up">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="18 15 12 9 6 15" />
                        </svg>
                      </button>
                    )}
                    {i < files.length - 1 && (
                      <button onClick={() => moveFile(i, i + 1)} className="btn btn-ghost" style={{ padding: '4px 6px', fontSize: 11 }} title="Move down">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    )}
                    <button onClick={() => removeFile(i)} className="btn btn-ghost" style={{ padding: '4px 6px', fontSize: 11, color: 'var(--color-error)' }} title="Remove">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {(tool.slug === 'pdf-merge' || tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf') && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-secondary"
                style={{ marginTop: 12, fontSize: 13, alignSelf: 'flex-start' }}
              >
                + Add More Files
              </button>
            )}
          </div>

          {/* Options Panel */}
          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Split / Extract options */}
            {(tool.slug === 'pdf-split' || tool.slug === 'pdf-extract-pages') && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Pages to Extract (e.g. 1-3, 5, 8-10):
                </label>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className="input"
                  style={{ maxWidth: 300 }}
                />
              </div>
            )}

            {/* Rotate options */}
            {tool.slug === 'pdf-rotate' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Rotation Angle:</label>
                {[90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    onClick={() => setRotationAngle(deg)}
                    className={`btn ${rotationAngle === deg ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: 13 }}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            )}

            {/* Delete pages options */}
            {tool.slug === 'pdf-delete-pages' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Pages to Delete (comma-separated, e.g. 1, 4, 7):
                </label>
                <input
                  type="text"
                  value={deletePages}
                  onChange={(e) => setDeletePages(e.target.value)}
                  className="input"
                  style={{ maxWidth: 300 }}
                />
              </div>
            )}

            {/* Watermark options */}
            {tool.slug === 'pdf-watermark' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Watermark Text:
                </label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="input"
                  style={{ maxWidth: 360 }}
                />
              </div>
            )}

            {/* Page numbers format */}
            {tool.slug === 'pdf-page-numbers' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Numbering Format (use {'{n}'} for current page, {'{total}'} for total):
                </label>
                <input
                  type="text"
                  value={pageNumberFormat}
                  onChange={(e) => setPageNumberFormat(e.target.value)}
                  className="input"
                  style={{ maxWidth: 360 }}
                />
              </div>
            )}

            {/* Run Button - Centered */}
            <button
              onClick={processPdf}
              disabled={isProcessing}
              className="btn btn-primary"
              style={{ alignSelf: 'center', padding: '12px 32px', fontSize: 14 }}
            >
              {isProcessing ? 'Processing PDF...' : `Execute ${tool.name}`}
            </button>
          </div>

          {/* Success result view */}
          {statusMessage && (
            <div
              style={{
                padding: '12px 18px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                color: 'var(--color-success)',
                fontSize: 14,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{statusMessage}</span>
            </div>
          )}

          {resultUrl && (
            <div className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 16 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
                Your Document is Ready
              </div>
              <a
                href={resultUrl}
                download={resultFileName}
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 28px',
                  textDecoration: 'none',
                  fontSize: 15,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download PDF
              </a>
            </div>
          )}
        </div>
      )}

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', backgroundColor: 'rgba(220, 38, 38, 0.1)', color: 'var(--color-error)', fontSize: 14 }}>
          {error}
        </div>
      )}
    </div>
  );
}
