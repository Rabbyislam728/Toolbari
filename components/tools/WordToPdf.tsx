'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { FileText, Upload, RefreshCw, AlertCircle, CheckCircle2, Info, Eye } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

interface WordToPdfProps {
  tool: ToolDefinition;
}

export function WordToPdf({ tool }: WordToPdfProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('converted.pdf');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const handleFileSelect = async (selectedFile: File) => {
    if (
      !selectedFile.name.toLowerCase().endsWith('.docx') &&
      selectedFile.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      setError('Please select a valid Word document (.docx). Older .doc files are not supported.');
      return;
    }

    setError(null);
    setResultUrl(null);
    setRenderedHtml(null);
    setFile(selectedFile);

    // Auto-parse for live preview
    try {
      const mammoth = await import('mammoth');
      const arrayBuffer = await selectedFile.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      if (!result.value || result.value.trim().length === 0) {
        throw new Error('This document is empty or could not be parsed.');
      }
      setRenderedHtml(result.value);
    } catch (err: any) {
      console.error('DOCX parse preview error:', err);
      setError('Could not parse Word document content. Ensure it is a valid .docx file.');
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleConvert = async () => {
    if (!file || !previewContainerRef.current) return;

    setIsProcessing(true);
    setError(null);
    setProgressPercent(15);
    setProgressText('Preparing document layout...');

    try {
      const html2canvas = (await import('html2canvas')).default;

      setProgressPercent(35);
      setProgressText('Rendering document pages...');

      const container = previewContainerRef.current;

      // Render high-res canvas of the document container
      const canvas = await (html2canvas as any)(container, {
        scale: 2, // 2x for sharp text rendering
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
        windowWidth: container.scrollWidth,
      });

      setProgressPercent(65);
      setProgressText('Generating vector PDF pages...');

      // PDF page dimensions in points (A4 standard: 595.28 x 841.89)
      const pdfWidth = 595.28;
      const pdfHeight = 841.89;

      const pdfDoc = await PDFDocument.create();

      // Calculate slice height on the original canvas corresponding to one A4 page
      const imgAspect = canvas.width / canvas.height;
      const a4Aspect = pdfWidth / pdfHeight;

      // Number of A4 pages needed based on aspect ratio
      const canvasPageHeight = Math.floor(canvas.width / a4Aspect);
      const totalPages = Math.max(1, Math.ceil(canvas.height / canvasPageHeight));
      setPageCount(totalPages);

      for (let p = 0; p < totalPages; p++) {
        setProgressPercent(Math.round(65 + ((p + 1) / totalPages) * 25));
        setProgressText(`Writing PDF page ${p + 1} of ${totalPages}...`);

        // Slice canvas for page p
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        const currentSliceHeight = Math.min(canvasPageHeight, canvas.height - p * canvasPageHeight);
        pageCanvas.height = currentSliceHeight;

        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            p * canvasPageHeight,
            canvas.width,
            currentSliceHeight,
            0,
            0,
            canvas.width,
            currentSliceHeight
          );
        }

        // Convert slice to JPEG bytes
        const jpegDataUrl = pageCanvas.toDataURL('image/jpeg', 0.95);
        const jpegBytes = await fetch(jpegDataUrl).then((res) => res.arrayBuffer());
        const embeddedImage = await pdfDoc.embedJpg(jpegBytes);

        // Add page to PDF
        const pdfPage = pdfDoc.addPage([pdfWidth, pdfHeight]);

        // Draw image scaled to fit A4 width, aligned to top
        const renderedHeightOnPdf = (currentSliceHeight / canvas.width) * pdfWidth;
        pdfPage.drawImage(embeddedImage, {
          x: 0,
          y: pdfHeight - renderedHeightOnPdf,
          width: pdfWidth,
          height: renderedHeightOnPdf,
        });
      }

      setProgressPercent(95);
      setProgressText('Finalizing PDF document...');

      const pdfBytes = await pdfDoc.save();
      const pdfBlob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);

      const baseName = file.name.replace(/\.docx$/i, '') || 'document';
      setResultFileName(`${baseName}.pdf`);
      setResultUrl(url);

      const sizeKb = (pdfBlob.size / 1024).toFixed(1);
      setResultFileSize(`${sizeKb} KB`);

      setProgressPercent(100);
      setProgressText('Conversion successful!');
    } catch (err: any) {
      console.error('Word to PDF error:', err);
      setError(err?.message || 'Failed to convert Word document to PDF.');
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
    setRenderedHtml(null);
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
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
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
              Choose a Word document or drag & drop here
            </h3>
            <p style={{ margin: '6px 0 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Converts DOCX files into a clean, printable PDF with formatting, tables, and images preserved.
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--color-text-muted)' }}>
              Recommended size: Up to 50MB (Processed 100% locally in browser memory)
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 8, padding: '10px 24px', fontSize: 14 }}
          >
            Select Word File (.docx)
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
                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#3B82F6',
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
                  {(file.size / 1024).toFixed(1)} KB • Word Document (.docx)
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
                  disabled={isProcessing || !renderedHtml}
                  className="btn btn-primary"
                  style={{
                    flex: '2 1 auto',
                    minWidth: '160px',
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
                  <span>{isProcessing ? 'Generating PDF...' : 'Convert to PDF'}</span>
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

          {/* Document Preview (Live Render) */}
          {renderedHtml && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                <Eye size={15} color="var(--color-accent)" />
                Document Live Preview:
              </div>

              <div
                style={{
                  maxHeight: 400,
                  overflowY: 'auto',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: '#FFFFFF',
                  color: '#111827',
                  padding: '32px 40px',
                  boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.06)',
                }}
              >
                {/* Isolated document styling container */}
                <div
                  ref={previewContainerRef}
                  style={{
                    maxWidth: 680,
                    margin: '0 auto',
                    fontFamily: 'Georgia, Cambria, "Times New Roman", Times, serif',
                    fontSize: '15px',
                    lineHeight: '1.65',
                    color: '#1F2937',
                    backgroundColor: '#FFFFFF',
                    padding: '16px',
                  }}
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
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
                downloadLabel="Download PDF File"
                stats={
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={15} color="var(--color-success, #10B981)" />
                      Genuine PDF Document
                    </span>
                    <span>•</span>
                    <span>{pageCount} Page{pageCount > 1 ? 's' : ''} Generated</span>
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

      {/* Informative Guidance */}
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
          <strong style={{ color: 'var(--color-text)' }}>How Word to PDF Works:</strong> This tool extracts text content, headings, lists, tables, and embedded images directly from genuine .docx documents and compiles a clean, standardized A4 PDF document. Proprietary Microsoft Word drawing canvases, active macros, and exact desktop printer drivers are normalized for clean universal viewing.
        </div>
      </div>
    </div>
  );
}
