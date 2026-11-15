'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { FileText, Upload, RefreshCw, AlertCircle, CheckCircle2, Eye, ShieldCheck } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { parsePptx, renderSlideToCanvas, type PptxPresentation } from './pptxParser';

interface PptToPdfProps {
  tool: ToolDefinition;
}

export function PptToPdf({ tool }: PptToPdfProps) {
  const [file, setFile] = useState<File | null>(null);
  const [presentation, setPresentation] = useState<PptxPresentation | null>(null);
  const [slidePreviews, setSlidePreviews] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('converted.pdf');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (selectedFile: File) => {
    const fileName = selectedFile.name.toLowerCase();
    if (!fileName.endsWith('.pptx') && !fileName.endsWith('.ppt')) {
      setError('Please select a valid PowerPoint presentation (.pptx or .ppt).');
      return;
    }

    setError(null);
    setResultUrl(null);
    setSlidePreviews([]);
    setFile(selectedFile);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressText('Reading presentation contents...');

    try {
      const pres = await parsePptx(selectedFile);
      setPresentation(pres);
      setProgressPercent(60);
      setProgressText(`Discovered ${pres.slides.length} slides. Generating quick previews...`);

      // Generate previews for first 4 slides
      const previews: string[] = [];
      const previewLimit = Math.min(pres.slides.length, 4);
      for (let i = 0; i < previewLimit; i++) {
        const canvas = await renderSlideToCanvas(pres.slides[i], pres.width, pres.height, 1);
        previews.push(canvas.toDataURL('image/jpeg', 0.8));
      }
      setSlidePreviews(previews);
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressText('');
    } catch (err: any) {
      console.error('PPTX parse error:', err);
      setError(err.message || 'Failed to parse PowerPoint file.');
      setIsProcessing(false);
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
    if (!presentation || !file) return;

    setIsProcessing(true);
    setError(null);
    setProgressPercent(10);
    setProgressText('Initializing PDF document...');

    try {
      const pdfDoc = await PDFDocument.create();
      const totalSlides = presentation.slides.length;

      // Convert slide dimensions from pixels to PDF points (1 pt = 1.33 px at 96 DPI)
      const widthPt = (presentation.width * 72) / 96;
      const heightPt = (presentation.height * 72) / 96;

      for (let i = 0; i < totalSlides; i++) {
        const slide = presentation.slides[i];
        const percent = Math.round(15 + ((i + 1) / totalSlides) * 75);
        setProgressPercent(percent);
        setProgressText(`Rendering slide ${i + 1} of ${totalSlides}...`);

        // Render at 2x scale for sharp output
        const canvas = await renderSlideToCanvas(slide, presentation.width, presentation.height, 2);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
        );

        if (!blob) throw new Error(`Could not render slide ${i + 1}`);

        const imageBytes = await blob.arrayBuffer();
        const embeddedImage = await pdfDoc.embedJpg(imageBytes);

        const page = pdfDoc.addPage([widthPt, heightPt]);
        page.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width: widthPt,
          height: heightPt,
        });
      }

      setProgressPercent(95);
      setProgressText('Saving PDF document...');

      const pdfBytes = await pdfDoc.save();
      const outputBlob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const url = URL.createObjectURL(outputBlob);

      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const outName = `${baseName}.pdf`;

      setResultUrl(url);
      setResultFileName(outName);
      setResultFileSize(`${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);
      setIsProcessing(false);
      setProgressPercent(100);
      setProgressText('Complete!');
    } catch (err: any) {
      console.error('PDF conversion error:', err);
      setError(err.message || 'Error converting presentation to PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (presentation) presentation.cleanup();
    setFile(null);
    setPresentation(null);
    setSlidePreviews([]);
    setResultUrl(null);
    setError(null);
    setIsProcessing(false);
    setProgressPercent(0);
    setProgressText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 840, margin: '0 auto', width: '100%' }}>
      {/* Upload Box */}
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
            borderRadius: 'var(--radius-md)',
            padding: '52px 24px',
            textAlign: 'center',
            backgroundColor: isDragOver ? 'var(--color-bg-alt)' : 'var(--color-bg-card)',
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: 'var(--color-bg-alt)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
            }}
          >
            <Upload size={26} strokeWidth={1.8} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: 18, fontWeight: 700, color: 'var(--color-text)' }}>
              Choose a PowerPoint Presentation
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Drag & drop your .pptx file here, or click to browse
            </p>
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--color-text-muted)',
              fontFamily: 'var(--font-mono)',
              marginTop: 6,
            }}
          >
            <ShieldCheck size={14} />
            <span>100% Private in-browser client RAM conversion. Zero server uploads.</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>
      )}

      {/* File & Presentation Info */}
      {file && (
        <div
          className="card"
          style={{
            padding: 24,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-accent)',
                }}
              >
                <FileText size={22} />
              </div>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                  {presentation && ` • ${presentation.slides.length} slides • ${presentation.width}x${presentation.height} aspect`}
                </div>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="btn btn-ghost"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                color: 'var(--color-text-secondary)',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={14} />
              <span>Change File</span>
            </button>
          </div>

          {/* Slide Previews */}
          {slidePreviews.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
                Slide Previews ({presentation?.slides.length} total):
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 12,
                }}
              >
                {slidePreviews.map((src, idx) => (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      overflow: 'hidden',
                      backgroundColor: '#FFFFFF',
                      position: 'relative',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <img src={src} alt={`Slide ${idx + 1}`} style={{ width: '100%', display: 'block' }} />
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        right: 4,
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        color: '#FFF',
                        fontSize: 10,
                        fontFamily: 'var(--font-mono)',
                        padding: '1px 5px',
                        borderRadius: 2,
                      }}
                    >
                      #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Convert Action Button */}
          {!resultUrl && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}>
              <button
                onClick={handleConvert}
                disabled={isProcessing || !presentation}
                className="btn btn-primary"
                style={{
                  padding: '12px 32px',
                  fontSize: 15,
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent, #111111)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: isProcessing ? 'not-allowed' : 'pointer',
                  opacity: isProcessing ? 0.7 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {isProcessing ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <FileText size={16} />
                    <span>Convert to PDF</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Progress Indicator */}
      {isProcessing && (
        <div
          className="card"
          style={{
            padding: 20,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
            <span style={{ color: 'var(--color-text)' }}>{progressText}</span>
            <span style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>{progressPercent}%</span>
          </div>
          <div
            style={{
              width: '100%',
              height: 8,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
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

      {/* Error Message */}
      {error && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-error, #ef4444)',
            fontSize: 14,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{error}</div>
        </div>
      )}

      {/* Result Panel */}
      {resultUrl && (
        <ResultPanel
          downloadUrl={resultUrl}
          filename={resultFileName}
          downloadLabel="Download Converted PDF"
          stats={
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                color: 'var(--color-text-secondary)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              <CheckCircle2 size={16} color="var(--color-success, #10b981)" />
              <span>
                Generated: {resultFileName} ({resultFileSize}) • {presentation?.slides.length} Pages
              </span>
            </div>
          }
        />
      )}
    </div>
  );
}
