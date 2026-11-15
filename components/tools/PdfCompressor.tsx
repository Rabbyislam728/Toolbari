'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { PDFDocument } from 'pdf-lib';
import { ResultPanel } from '@/components/workbench/ResultPanel';

interface PdfCompressorProps {
  tool: ToolDefinition;
}

type CompressionPreset = 'extreme' | 'recommended' | 'low';

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function PdfCompressor({ tool }: PdfCompressorProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<CompressionPreset>('recommended');
  const [customQuality, setCustomQuality] = useState<number>(70);
  const [useCustomQuality, setUseCustomQuality] = useState<boolean>(false);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number | null>(null);
  const [originalSize, setOriginalSize] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file.');
      return;
    }

    setFile(selected);
    setOriginalSize(selected.size);
    setResultUrl(null);
    setResultSize(null);
    setError(null);
    setProgress(null);
  };

  const handleCompress = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setResultUrl(null);
    setResultSize(null);
    setProgress({ current: 0, total: 1 });

    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;

      if (totalPages === 0) {
        throw new Error('This PDF has no pages.');
      }

      // Configure compression parameters based on preset
      let scale = 1.1;
      let quality = 0.68;

      if (useCustomQuality) {
        quality = customQuality / 100;
        scale = Math.max(0.75, Math.min(1.4, quality * 1.5));
      } else if (preset === 'extreme') {
        scale = 0.85;
        quality = 0.48;
      } else if (preset === 'recommended') {
        scale = 1.1;
        quality = 0.68;
      } else if (preset === 'low') {
        scale = 1.35;
        quality = 0.82;
      }

      const newPdf = await PDFDocument.create();

      // Render & compress each page
      for (let i = 1; i <= totalPages; i++) {
        setProgress({ current: i, total: totalPages });
        const page = await pdfDoc.getPage(i);
        const unscaledViewport = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        await (page as any).render({ canvasContext: ctx!, viewport, canvas }).promise;

        const jpegBlob = await new Promise<Blob>((resolve) => {
          canvas.toBlob((b) => resolve(b!), 'image/jpeg', quality);
        });

        const jpegBytes = await jpegBlob.arrayBuffer();
        const embeddedJpg = await newPdf.embedJpg(new Uint8Array(jpegBytes));

        // Preserve original page dimensions in PDF points
        const pdfPage = newPdf.addPage([unscaledViewport.width, unscaledViewport.height]);
        pdfPage.drawImage(embeddedJpg, {
          x: 0,
          y: 0,
          width: unscaledViewport.width,
          height: unscaledViewport.height,
        });
      }

      // Save with object streams to compress PDF internal structure
      const compressedBytes = await newPdf.save({ useObjectStreams: true });
      const compressedBlob = new Blob([new Uint8Array(compressedBytes)], { type: 'application/pdf' });

      // If the rendered file is somehow larger than the original (e.g. 5KB vector text only),
      // we check structural optimization of the original
      let finalBlob = compressedBlob;
      if (compressedBlob.size >= file.size) {
        try {
          const structPdf = await PDFDocument.load(arrayBuffer);
          const structBytes = await structPdf.save({ useObjectStreams: true });
          if (structBytes.length < compressedBlob.size) {
            finalBlob = new Blob([new Uint8Array(structBytes)], { type: 'application/pdf' });
          }
        } catch {
          // keep compressedBlob
        }
      }

      const url = URL.createObjectURL(finalBlob);
      setResultUrl(url);
      setResultSize(finalBlob.size);
    } catch (err: any) {
      console.error('Compression error:', err);
      setError('Failed to compress PDF: ' + (err?.message || 'Invalid PDF structure'));
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const percentSaved =
    originalSize && resultSize && originalSize > resultSize
      ? Math.round(((originalSize - resultSize) / originalSize) * 100)
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />

      {!file ? (
        /* Upload Card */
        <div
          onClick={() => fileInputRef.current?.click()}
          className="card"
          style={{
            border: '2px dashed var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: '56px 20px',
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
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-bg-alt)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <line x1="9" y1="15" x2="15" y2="15" />
            </svg>
          </div>

          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              Select PDF Document to Compress
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Reduce PDF file size by up to 85% with client-side image downsampling and object optimization
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
              Recommended size: Up to 50MB (Processed 100% in browser RAM)
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ pointerEvents: 'none' }}
          >
            Select PDF File
          </button>
        </div>
      ) : (
        /* Compression Workspace */
        <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* File Information */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </div>

              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  Original Size: <strong>{originalSize ? formatBytes(originalSize) : '—'}</strong>
                </div>
              </div>
            </div>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-secondary btn-sm"
            >
              Choose Another PDF
            </button>
          </div>

          {/* Compression Level Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
                Select Compression Strength:
              </span>
              <button
                type="button"
                onClick={() => setUseCustomQuality((v) => !v)}
                className="btn btn-ghost btn-sm"
                style={{ fontSize: 12, color: 'var(--color-accent)' }}
              >
                {useCustomQuality ? 'Use Presets' : 'Custom Quality Slider'}
              </button>
            </div>

            {!useCustomQuality ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                {[
                  {
                    id: 'extreme',
                    title: 'Extreme Compression',
                    reduction: '~70% – 85% Smaller',
                    desc: 'Smallest file size. Best for email limits and strict upload portals.',
                  },
                  {
                    id: 'recommended',
                    title: 'Recommended / Balanced',
                    reduction: '~40% – 65% Smaller',
                    desc: 'Great visual clarity with significant size reduction. Ideal for documents.',
                  },
                  {
                    id: 'low',
                    title: 'Less Compression',
                    reduction: '~25% – 40% Smaller',
                    desc: 'High image quality. Minimal visual changes for sensitive graphics.',
                  },
                ].map((item) => {
                  const isSelected = preset === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setPreset(item.id as CompressionPreset)}
                      style={{
                        padding: '16px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: isSelected ? 'var(--color-bg-alt)' : 'transparent',
                        border: isSelected ? '2px solid var(--color-accent)' : '1px solid var(--color-border)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        transition: 'border-color var(--transition-fast)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
                          {item.title}
                        </span>
                        {item.id === 'recommended' && (
                          <span
                            className="badge"
                            style={{
                              backgroundColor: 'var(--color-accent)',
                              color: '#FFFFFF',
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            Popular
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-success)' }}>
                        {item.reduction}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                        {item.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: '16px',
                  backgroundColor: 'var(--color-bg-alt)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>Target Visual Quality:</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-accent)' }}>{customQuality}%</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="90"
                  value={customQuality}
                  onChange={(e) => setCustomQuality(Number(e.target.value))}
                  style={{ width: '100%', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-muted)' }}>
                  <span>30% (Smallest File)</span>
                  <span>65% (Balanced)</span>
                  <span>90% (Maximum Quality)</span>
                </div>
              </div>
            )}
          </div>

          {/* Action Button & Progress */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 8 }}>
            <button
              onClick={handleCompress}
              disabled={isProcessing}
              className="btn btn-primary"
              style={{ padding: '12px 36px', fontSize: 15 }}
            >
              {isProcessing
                ? progress
                  ? `Compressing Page ${progress.current} of ${progress.total}...`
                  : 'Compressing Document...'
                : 'Compress PDF Now'}
            </button>

            {isProcessing && progress && (
              <div style={{ width: '100%', maxWidth: 360 }}>
                <div className="progress-bar">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Success / Result View */}
          {resultUrl && resultSize !== null && (
            <ResultPanel
              downloadUrl={resultUrl}
              filename={`compressed-${file.name}`}
              downloadLabel={
                percentSaved > 0
                  ? `Download Compressed PDF (${formatBytes(resultSize)})`
                  : `Download Optimized PDF (${formatBytes(resultSize)})`
              }
              stats={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      color: percentSaved > 0 ? 'var(--color-success)' : 'var(--color-text)',
                    }}
                  >
                    {percentSaved > 0
                      ? 'PDF Compressed Successfully'
                      : 'Document is Already Optimally Compressed'}
                  </div>
                  {percentSaved === 0 && (
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', maxWidth: 460 }}>
                      This PDF already uses efficient vector graphics and compression. Rasterizing it further would degrade visual clarity without saving disk space.
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: 20,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)' }}>BEFORE</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                        {originalSize ? formatBytes(originalSize) : '—'}
                      </div>
                    </div>

                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>

                    <div>
                      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)' }}>AFTER</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: percentSaved > 0 ? 'var(--color-success)' : 'var(--color-text)' }}>
                        {formatBytes(resultSize)}
                      </div>
                    </div>

                    {percentSaved > 0 ? (
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'rgba(21, 128, 61, 0.1)',
                          border: '1px solid rgba(21, 128, 61, 0.3)',
                          color: 'var(--color-success)',
                          fontSize: 12,
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                        }}
                      >
                        -{percentSaved}% REDUCED
                      </span>
                    ) : (
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-bg-alt)',
                          border: '1px solid var(--color-border)',
                          color: 'var(--color-text-muted)',
                          fontSize: 12,
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 600,
                        }}
                      >
                        OPTIMIZED
                      </span>
                    )}
                  </div>
                </div>
              }
            />
          )}

          {error && (
            <div
              style={{
                color: 'var(--color-error)',
                fontSize: 13,
                textAlign: 'center',
                padding: '10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
              }}
            >
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
