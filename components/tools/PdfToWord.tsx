'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { FileText, Upload, RefreshCw, AlertCircle, CheckCircle2, Info, FileCheck } from 'lucide-react';

import type { Paragraph } from 'docx';

interface PdfToWordProps {
  tool: ToolDefinition;
}

interface TextItem {
  str: string;
  x: number;
  y: number;
  height: number;
  width: number;
}

export function PdfToWord({ tool }: PdfToWordProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('converted.docx');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [extractedStats, setExtractedStats] = useState<{ pages: number; words: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.name.toLowerCase().endsWith('.pdf') && selectedFile.type !== 'application/pdf') {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }
    setError(null);
    setResultUrl(null);
    setExtractedStats(null);
    setFile(selectedFile);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleConvert = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setProgressPercent(10);
    setProgressText('Loading PDF engine...');

    try {
      // 1. Dynamic import of pdfjs-dist and docx to keep bundle lean
      const pdfjs = await import('pdfjs-dist');
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }

      const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');

      setProgressPercent(25);
      setProgressText('Parsing PDF document...');

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
      const pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;

      if (totalPages === 0) {
        throw new Error('This PDF has 0 pages or could not be read.');
      }

      const docxParagraphs: Paragraph[] = [];
      let totalWordCount = 0;
      let hasAnySelectableText = false;

      // 2. Extract text page by page
      for (let p = 1; p <= totalPages; p++) {
        setProgressPercent(Math.round(25 + (p / totalPages) * 55));
        setProgressText(`Extracting text from page ${p} of ${totalPages}...`);

        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();

        const rawItems: TextItem[] = [];
        for (const item of textContent.items) {
          if ('str' in item && typeof item.str === 'string') {
            const tx = item.transform; // [scaleX, skewY, skewX, scaleY, tx, ty]
            rawItems.push({
              str: item.str,
              x: tx[4],
              y: tx[5],
              height: Math.abs(tx[3]) || 12,
              width: item.width || 0,
            });
          }
        }

        if (rawItems.length === 0) {
          docxParagraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `[Page ${p} — No selectable text found. Scanned or image-only page.]`,
                  italics: true,
                  color: '888888',
                }),
              ],
            })
          );
          continue;
        }

        hasAnySelectableText = true;

        // Sort items by Y descending (top to bottom), then X ascending (left to right)
        rawItems.sort((a, b) => {
          const yDiff = b.y - a.y;
          if (Math.abs(yDiff) > 3) {
            return yDiff;
          }
          return a.x - b.x;
        });

        // Group into lines based on Y-proximity
        const lines: { y: number; height: number; text: string }[] = [];
        let currentLineText = '';
        let currentLineY = rawItems[0].y;
        let currentLineHeight = rawItems[0].height;

        for (const item of rawItems) {
          if (Math.abs(item.y - currentLineY) > 4) {
            // New line
            if (currentLineText.trim().length > 0) {
              lines.push({ y: currentLineY, height: currentLineHeight, text: currentLineText.trim() });
            }
            currentLineText = item.str;
            currentLineY = item.y;
            currentLineHeight = item.height;
          } else {
            // Append with space if needed
            if (currentLineText && !currentLineText.endsWith(' ') && !item.str.startsWith(' ')) {
              currentLineText += ' ' + item.str;
            } else {
              currentLineText += item.str;
            }
            currentLineHeight = Math.max(currentLineHeight, item.height);
          }
        }
        if (currentLineText.trim().length > 0) {
          lines.push({ y: currentLineY, height: currentLineHeight, text: currentLineText.trim() });
        }

        // Calculate average font height to detect headings
        const avgHeight =
          lines.reduce((acc, l) => acc + l.height, 0) / (lines.length || 1);

        // Group lines into paragraphs based on line spacing
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const words = line.text.split(/\s+/).filter(Boolean);
          totalWordCount += words.length;

          const isHeading = line.height > avgHeight * 1.35 && line.text.length < 80;
          const isLargeHeading = line.height > avgHeight * 1.65 && line.text.length < 60;

          if (isLargeHeading) {
            docxParagraphs.push(
              new Paragraph({
                text: line.text,
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 240, after: 120 },
              })
            );
          } else if (isHeading) {
            docxParagraphs.push(
              new Paragraph({
                text: line.text,
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
              })
            );
          } else {
            docxParagraphs.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: line.text,
                    size: 24, // 12pt in half-points
                  }),
                ],
                spacing: { after: 120 },
              })
            );
          }
        }

        // Add page break between pages (except last page)
        if (p < totalPages) {
          docxParagraphs.push(
            new Paragraph({
              children: [],
              pageBreakBefore: true,
            })
          );
        }
      }

      if (!hasAnySelectableText) {
        throw new Error(
          'No selectable text was found in this PDF. It appears to be a scanned document or pure image file. Scanned PDFs require an OCR engine.'
        );
      }

      setProgressPercent(88);
      setProgressText('Assembling genuine DOCX document...');

      // 3. Create the genuine Word Document
      const doc = new Document({
        creator: 'ToolBari (https://www.toolbari.bond)',
        title: file.name.replace(/\.pdf$/i, ''),
        description: 'Converted from PDF by ToolBari',
        sections: [
          {
            properties: {},
            children: docxParagraphs,
          },
        ],
      });

      // 4. Pack into binary blob
      const docxBlob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(docxBlob);

      const baseName = file.name.replace(/\.pdf$/i, '') || 'document';
      setResultFileName(`${baseName}.docx`);
      setResultUrl(url);

      const sizeKb = (docxBlob.size / 1024).toFixed(1);
      setResultFileSize(`${sizeKb} KB`);
      setExtractedStats({ pages: totalPages, words: totalWordCount });

      setProgressPercent(100);
      setProgressText('Conversion complete!');
    } catch (err: any) {
      console.error('PDF to Word error:', err);
      setError(err?.message || 'Failed to convert PDF to Word. Please ensure the file is not corrupted or password-protected.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
    }
    setFile(null);
    setResultUrl(null);
    setExtractedStats(null);
    setError(null);
    setProgressPercent(0);
    setProgressText('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 840, margin: '0 auto', width: '100%' }}>
      {/* Upload & Dropzone Area */}
      {!file && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${isDragOver ? 'var(--color-accent)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-lg, 16px)',
            backgroundColor: isDragOver ? 'var(--color-accent-light, rgba(217, 67, 15, 0.05))' : 'var(--color-bg-card)',
            padding: '48px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />

          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              backgroundColor: 'var(--color-bg-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
            }}
          >
            <Upload size={28} />
          </div>

          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--color-text)' }}>
              Choose a PDF file or drag & drop here
            </h3>
            <p style={{ margin: '6px 0 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Converts PDF pages into an editable Word (.docx) document right in your browser.
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--color-text-muted)' }}>
              Recommended size: Up to 50MB (Processed locally in browser RAM)
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 8, padding: '10px 24px', fontSize: 14 }}
          >
            Select PDF File
          </button>
        </div>
      )}

      {/* Selected File Card */}
      {file && (
        <div
          className="card"
          style={{
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 200px' }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm, 8px)',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#EF4444',
                  flexShrink: 0,
                }}
              >
                <FileText size={24} />
              </div>
              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB • PDF Document
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '1 1 260px', width: '100%' }}>
              <button
                type="button"
                onClick={handleReset}
                disabled={isProcessing}
                className="btn btn-ghost"
                style={{ flex: '1 1 auto', minWidth: '110px', padding: '10px 14px', fontSize: 13, gap: 6, justifyContent: 'center', whiteSpace: 'nowrap' }}
              >
                <RefreshCw size={14} />
                <span>Change File</span>
              </button>

              {!resultUrl && (
                <button
                  type="button"
                  onClick={handleConvert}
                  disabled={isProcessing}
                  className="btn btn-primary"
                  style={{
                    flex: '2 1 auto',
                    minWidth: '180px',
                    padding: '10px 20px',
                    fontSize: 14,
                    gap: 6,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <FileText size={16} />
                  <span>{isProcessing ? 'Converting...' : 'Convert to Word (.docx)'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Progress Indicator */}
          {isProcessing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                <span>{progressText}</span>
                <span>{progressPercent}%</span>
              </div>
              <div style={{ width: '100%', height: 6, backgroundColor: 'var(--color-bg-alt)', borderRadius: 3, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    backgroundColor: 'var(--color-accent)',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>
          )}

          {/* Result Card */}
          {resultUrl && (
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 20 }}>
              <ResultPanel
                downloadUrl={resultUrl}
                filename={resultFileName}
                downloadLabel="Download Word (.docx)"
                stats={
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={15} color="var(--color-success, #10B981)" />
                      Genuine DOCX
                    </span>
                    {extractedStats && (
                      <>
                        <span>•</span>
                        <span>{extractedStats.pages} Pages Processed</span>
                        <span>•</span>
                        <span>~{extractedStats.words.toLocaleString()} Words</span>
                      </>
                    )}
                    {resultFileSize && (
                      <>
                        <span>•</span>
                        <span>Size: {resultFileSize}</span>
                      </>
                    )}
                  </div>
                }
              />
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-error, #EF4444)',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Honest Technical Disclosure Callout */}
      <div
        style={{
          padding: '16px 20px',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          gap: 12,
          fontSize: 13,
          lineHeight: 1.6,
          color: 'var(--color-text-secondary)',
        }}
      >
        <Info size={18} style={{ flexShrink: 0, marginTop: 2, color: 'var(--color-accent)' }} />
        <div>
          <strong style={{ color: 'var(--color-text)' }}>Format Preservation Notice:</strong> This tool extracts real text, paragraphs, and headings directly from the PDF into an authentic Microsoft Word (.docx) document. However, complex multi-column layouts, nested tabular data, and scanned image PDFs (which contain no selectable text layer) will not reproduce identical visual typesetting. All processing occurs 100% locally in your browser for total privacy.
        </div>
      </div>
    </div>
  );
}
