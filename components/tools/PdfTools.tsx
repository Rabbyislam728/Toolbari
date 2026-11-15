'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import { ResultPanel } from '@/components/workbench/ResultPanel';

interface PdfToolsProps {
  tool: ToolDefinition;
}

// Convert any image (PNG, WebP, JPG, BMP) to JPEG bytes for pdf-lib embedding
async function convertImageToJpegBytes(
  file: File
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      const w = img.naturalWidth || img.width || 800;
      const h = img.naturalHeight || img.height || 600;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to create canvas context for image.'));
        return;
      }
      // Fill with solid white for transparent regions
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error(`Failed to encode image: ${file.name}`));
            return;
          }
          blob
            .arrayBuffer()
            .then((ab) => {
              resolve({ bytes: new Uint8Array(ab), width: w, height: h });
            })
            .catch(reject);
        },
        'image/jpeg',
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not load image: ${file.name}`));
    };
    img.src = url;
  });
}

// Helper to parse page range strings like "1-3, 5, 8-10" into 0-indexed indices
function parsePageNumbers(rangeStr: string, totalPages: number): number[] {
  const pages = new Set<number>();
  const parts = rangeStr.split(/[,;\s]+/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-');
      const start = parseInt(startStr?.trim() || '', 10);
      const end = parseInt(endStr?.trim() || '', 10);
      if (!isNaN(start) && !isNaN(end)) {
        const min = Math.min(start, end);
        const max = Math.max(start, end);
        for (let i = min; i <= max; i++) {
          if (i >= 1 && i <= totalPages) {
            pages.add(i - 1);
          }
        }
      }
    } else {
      const pageNum = parseInt(trimmed, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        pages.add(pageNum - 1);
      }
    }
  }
  return Array.from(pages);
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

  // PDF Text Extraction state
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  // PDF Metadata state
  const [pdfMeta, setPdfMeta] = useState<{ title: string; author: string; subject: string }>({
    title: '',
    author: '',
    subject: '',
  });
  const [viewedMetadata, setViewedMetadata] = useState<{
    fileName: string;
    fileSize: string;
    pageCount: number;
    title: string;
    author: string;
    subject: string;
    creator: string;
    producer: string;
    creationDate: string;
    modificationDate: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMultiFile =
    tool.slug === 'pdf-merge' || tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf';

  // Read metadata automatically if tool is pdf-metadata
  useEffect(() => {
    if (tool.slug === 'pdf-metadata' && files.length > 0) {
      (async () => {
        try {
          const buffer = await files[0].arrayBuffer();
          const pdf = await PDFDocument.load(buffer);
          const meta = {
            fileName: files[0].name,
            fileSize: `${(files[0].size / 1024).toFixed(1)} KB`,
            pageCount: pdf.getPageCount(),
            title: pdf.getTitle() || 'None',
            author: pdf.getAuthor() || 'None',
            subject: pdf.getSubject() || 'None',
            creator: pdf.getCreator() || 'None',
            producer: pdf.getProducer() || 'None',
            creationDate: pdf.getCreationDate() ? pdf.getCreationDate()!.toLocaleString() : 'None',
            modificationDate: pdf.getModificationDate() ? pdf.getModificationDate()!.toLocaleString() : 'None',
          };
          setViewedMetadata(meta);
          setPdfMeta({
            title: pdf.getTitle() || '',
            author: pdf.getAuthor() || '',
            subject: pdf.getSubject() || '',
          });
        } catch {
          // If load fails, user can click execute to see error
        }
      })();
    }
  }, [files, tool.slug]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    setError(null);
    setStatusMessage(null);
    setResultUrl(null);
    setExtractedText(null);
    setViewedMetadata(null);

    if (isMultiFile) {
      setFiles((prev) => [...prev, ...selected]);
    } else {
      setFiles([selected[0]]);
    }

    // Reset input so re-selecting same files triggers change event
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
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

  // Execution engine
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

        const pdfBytes = await mergedPdf.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName('merged-document.pdf');
        setStatusMessage(`Successfully merged ${files.length} documents into one.`);
      }

      // 2. IMAGES TO PDF / IMAGE TO PDF
      else if (tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf') {
        if (files.length === 0) {
          throw new Error('Please select at least one image to convert to PDF.');
        }

        const doc = await PDFDocument.create();

        for (const file of files) {
          const { bytes, width, height } = await convertImageToJpegBytes(file);
          const embedded = await doc.embedJpg(bytes);
          const page = doc.addPage([width, height]);
          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width,
            height,
          });
        }

        const pdfBytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(files.length === 1 ? `${files[0].name.replace(/\.[^.]+$/, '')}.pdf` : 'converted-images.pdf');
        setStatusMessage(`Converted ${files.length} image${files.length > 1 ? 's' : ''} into a PDF document.`);
      }

      // 3. PDF SPLIT / EXTRACT
      else if (tool.slug === 'pdf-split' || tool.slug === 'pdf-extract-pages') {
        const buffer = await files[0].arrayBuffer();
        const srcPdf = await PDFDocument.load(buffer);
        const newPdf = await PDFDocument.create();
        const totalPages = srcPdf.getPageCount();

        const pagesToExtract = parsePageNumbers(pageRange, totalPages);

        if (pagesToExtract.length === 0) {
          throw new Error(`Invalid page range. The document has ${totalPages} pages.`);
        }

        const copied = await newPdf.copyPages(srcPdf, pagesToExtract.sort((a, b) => a - b));
        copied.forEach((p) => newPdf.addPage(p));

        const pdfBytes = await newPdf.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`split-${files[0].name}`);
        setStatusMessage(`Extracted ${pagesToExtract.length} pages successfully!`);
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

        const pdfBytes = await pdf.save({ useObjectStreams: true });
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

        const toDelete = parsePageNumbers(deletePages, total);

        if (toDelete.length === 0) {
          throw new Error(`Please specify valid page numbers to delete (document has ${total} pages).`);
        }

        if (toDelete.length >= total) {
          throw new Error(`Cannot delete all ${total} pages. At least one page must remain in the PDF.`);
        }

        // Sort descending to avoid index shift
        toDelete.sort((a, b) => b - a).forEach((idx) => {
          pdf.removePage(idx);
        });

        const pdfBytes = await pdf.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`cleaned-${files[0].name}`);
        setStatusMessage(`Removed ${toDelete.length} page${toDelete.length > 1 ? 's' : ''}. Document now has ${pdf.getPageCount()} pages.`);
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

        const pdfBytes = await pdf.save({ useObjectStreams: true });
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

        const pdfBytes = await pdf.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`numbered-${files[0].name}`);
        setStatusMessage(`Numbered ${total} pages successfully.`);
      }

      // 8. PDF TO TEXT (pdf-text-extract)
      else if (tool.slug === 'pdf-text-extract') {
        const pdfjs = await import('pdfjs-dist');
        if (!pdfjs.GlobalWorkerOptions.workerSrc) {
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        }

        const buffer = await files[0].arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
        const pdfDoc = await loadingTask.promise;
        const totalPages = pdfDoc.numPages;

        let accumulatedText = '';
        let foundAnyText = false;

        for (let i = 1; i <= totalPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => ('str' in item ? item.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();

          if (pageText.length > 0) {
            foundAnyText = true;
          }

          accumulatedText += `--- Page ${i} of ${totalPages} ---\n${pageText || '[No selectable text on this page]'}\n\n`;
        }

        setExtractedText(accumulatedText.trim());

        // Prepare downloadable text file
        const textBlob = new Blob([accumulatedText], { type: 'text/plain;charset=utf-8' });
        setResultUrl(URL.createObjectURL(textBlob));
        setResultFileName(`${files[0].name.replace(/\.pdf$/i, '')}-extracted-text.txt`);

        if (!foundAnyText) {
          setStatusMessage(
            'Extracted 0 characters of selectable text. This PDF appears to be scanned or contains only images.'
          );
        } else {
          setStatusMessage(`Successfully extracted text from ${totalPages} page${totalPages > 1 ? 's' : ''}!`);
        }
      }

      // 9. PDF METADATA (Viewer & Editor)
      else if (tool.slug === 'pdf-metadata') {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);

        if (pdfMeta.title) pdf.setTitle(pdfMeta.title);
        if (pdfMeta.author) pdf.setAuthor(pdfMeta.author);
        if (pdfMeta.subject) pdf.setSubject(pdfMeta.subject);

        const pdfBytes = await pdf.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        setResultUrl(URL.createObjectURL(blob));
        setResultFileName(`metadata-updated-${files[0].name}`);

        setViewedMetadata({
          fileName: files[0].name,
          fileSize: `${(files[0].size / 1024).toFixed(1)} KB`,
          pageCount: pdf.getPageCount(),
          title: pdf.getTitle() || 'None',
          author: pdf.getAuthor() || 'None',
          subject: pdf.getSubject() || 'None',
          creator: pdf.getCreator() || 'None',
          producer: pdf.getProducer() || 'None',
          creationDate: pdf.getCreationDate() ? pdf.getCreationDate()!.toLocaleString() : 'None',
          modificationDate: pdf.getModificationDate() ? pdf.getModificationDate()!.toLocaleString() : 'None',
        });

        setStatusMessage('Metadata updated successfully! Download your updated PDF below.');
      }

      // Default fallback
      else {
        const buffer = await files[0].arrayBuffer();
        const pdf = await PDFDocument.load(buffer);

        if (pdfMeta.title) pdf.setTitle(pdfMeta.title);
        if (pdfMeta.author) pdf.setAuthor(pdfMeta.author);
        if (pdfMeta.subject) pdf.setSubject(pdfMeta.subject);

        const pdfBytes = await pdf.save({ useObjectStreams: true });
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

  const copyExtractedText = () => {
    if (!extractedText) return;
    navigator.clipboard.writeText(extractedText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {/* Hidden File Input - PERMANENTLY MOUNTED so ref is never lost */}
      <input
        ref={fileInputRef}
        type="file"
        multiple={isMultiFile}
        accept={
          tool.slug === 'images-to-pdf' || tool.slug === 'image-to-pdf'
            ? 'image/jpeg,image/png,image/webp,image/gif,image/*'
            : 'application/pdf,.pdf'
        }
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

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
              {isMultiFile
                ? tool.slug.includes('image')
                  ? 'Click to select images to convert into PDF'
                  : 'Click to select multiple PDF files to merge'
                : 'Click to select PDF document'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Zero server uploads • Fast client-side manipulation • Recommended: up to 50MB
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" style={{ pointerEvents: 'none' }}>
            {isMultiFile ? 'Choose Files' : 'Choose PDF File'}
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* File list */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>
                Selected File{files.length > 1 ? 's' : ''} ({files.length})
              </span>
              <button
                onClick={() => {
                  setFiles([]);
                  setResultUrl(null);
                  setError(null);
                  setStatusMessage(null);
                  setExtractedText(null);
                  setViewedMetadata(null);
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, overflow: 'hidden' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 600, flexShrink: 0 }}>{i + 1}.</span>
                    <span style={{ fontWeight: 500, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {f.name}
                    </span>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: 12, flexShrink: 0 }}>
                      ({(f.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {i > 0 && isMultiFile && (
                      <button
                        onClick={() => moveFile(i, i - 1)}
                        className="btn btn-ghost"
                        style={{ padding: '4px 6px', fontSize: 11 }}
                        title="Move up"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="18 15 12 9 6 15" />
                        </svg>
                      </button>
                    )}
                    {i < files.length - 1 && isMultiFile && (
                      <button
                        onClick={() => moveFile(i, i + 1)}
                        className="btn btn-ghost"
                        style={{ padding: '4px 6px', fontSize: 11 }}
                        title="Move down"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    )}
                    <button
                      onClick={() => removeFile(i)}
                      className="btn btn-ghost"
                      style={{ padding: '4px 6px', fontSize: 11, color: 'var(--color-error)' }}
                      title="Remove"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {isMultiFile && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-secondary"
                style={{ marginTop: 12, fontSize: 13, alignSelf: 'flex-start' }}
              >
                + Add More {tool.slug.includes('image') ? 'Images' : 'PDFs'}
              </button>
            )}
          </div>

          {/* Metadata Inspector Card */}
          {tool.slug === 'pdf-metadata' && viewedMetadata && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                Document Properties & Metadata
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                }}
              >
                {[
                  { label: 'File Name', val: viewedMetadata.fileName },
                  { label: 'File Size', val: viewedMetadata.fileSize },
                  { label: 'Total Pages', val: String(viewedMetadata.pageCount) },
                  { label: 'Creator', val: viewedMetadata.creator },
                  { label: 'Producer', val: viewedMetadata.producer },
                  { label: 'Created', val: viewedMetadata.creationDate },
                  { label: 'Modified', val: viewedMetadata.modificationDate },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-bg-alt)',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginTop: 2, wordBreak: 'break-word' }}>
                      {item.val}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 16, marginTop: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
                  Edit Document Metadata:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Title</label>
                    <input
                      type="text"
                      value={pdfMeta.title}
                      onChange={(e) => setPdfMeta({ ...pdfMeta, title: e.target.value })}
                      placeholder="e.g. Annual Financial Report"
                      className="input"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Author</label>
                    <input
                      type="text"
                      value={pdfMeta.author}
                      onChange={(e) => setPdfMeta({ ...pdfMeta, author: e.target.value })}
                      placeholder="e.g. John Doe"
                      className="input"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Subject</label>
                    <input
                      type="text"
                      value={pdfMeta.subject}
                      onChange={(e) => setPdfMeta({ ...pdfMeta, subject: e.target.value })}
                      placeholder="e.g. Finance, Q4"
                      className="input"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Options Panel (for other tools) */}
          {tool.slug !== 'pdf-metadata' && (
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
                  <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginTop: 4 }}>
                    Enter single pages or page ranges separated by commas.
                  </span>
                </div>
              )}

              {/* Rotate options */}
              {tool.slug === 'pdf-rotate' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Rotation Angle:</label>
                  {[90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      type="button"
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
                    Pages to Delete (e.g. 1, 3-5, 8):
                  </label>
                  <input
                    type="text"
                    value={deletePages}
                    onChange={(e) => setDeletePages(e.target.value)}
                    className="input"
                    style={{ maxWidth: 300 }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginTop: 4 }}>
                    Supports individual pages and page ranges (e.g. 1-3, 5). At least one page must remain.
                  </span>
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

              {/* PDF to Text description */}
              {tool.slug === 'pdf-text-extract' && (
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  Extracts all digital text from every page of your PDF document directly inside your browser. Scanned documents without OCR text layer will return empty text.
                </div>
              )}
            </div>
          )}

          {/* Execute Button */}
          <button
            onClick={processPdf}
            disabled={isProcessing}
            className="btn btn-primary"
            style={{ alignSelf: 'center', padding: '12px 32px', fontSize: 14 }}
          >
            {isProcessing
              ? 'Processing Document...'
              : tool.slug === 'pdf-text-extract'
              ? 'Extract Text Now'
              : tool.slug === 'pdf-metadata'
              ? 'Save & Download Updated PDF'
              : `Execute ${tool.name}`}
          </button>

          {/* Success / Status result view */}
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

          {/* Extracted Text Area for PDF to Text */}
          {tool.slug === 'pdf-text-extract' && extractedText !== null && (
            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Extracted Content</span>
                <button
                  type="button"
                  onClick={copyExtractedText}
                  className="btn btn-secondary"
                  style={{ fontSize: 12, padding: '4px 12px' }}
                >
                  {copiedText ? 'Copied to Clipboard!' : 'Copy Text'}
                </button>
              </div>
              <textarea
                readOnly
                value={extractedText}
                rows={12}
                className="input"
                style={{
                  width: '100%',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 13,
                  lineHeight: 1.5,
                  resize: 'vertical',
                }}
              />
            </div>
          )}

          {/* Download Action with ResultPanel & SupportButton */}
          {resultUrl && (
            <ResultPanel
              downloadUrl={resultUrl}
              filename={resultFileName}
              downloadLabel={
                tool.slug === 'pdf-text-extract'
                  ? 'Download Extracted Text (.txt)'
                  : 'Download PDF'
              }
              stats={
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                  Your Output Document is Ready
                </div>
              }
            />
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
