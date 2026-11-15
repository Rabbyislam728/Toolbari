'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { FileImage, Upload, RefreshCw, AlertCircle, CheckCircle2, Download, Archive, ShieldCheck } from 'lucide-react';
import JSZip from 'jszip';
import { parsePptx, renderSlideToCanvas, type PptxPresentation } from './pptxParser';

interface PptToImageProps {
  tool: ToolDefinition;
}

interface RenderedSlideImage {
  index: number;
  url: string;
  blob: Blob;
  filename: string;
}

export function PptToImage({ tool }: PptToImageProps) {
  const [file, setFile] = useState<File | null>(null);
  const [presentation, setPresentation] = useState<PptxPresentation | null>(null);
  const [outputFormat, setOutputFormat] = useState<'png' | 'jpeg'>('png');
  const [scale, setScale] = useState<number>(2); // 1 = 1x, 2 = 2x HD, 3 = 3x Ultra HD
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [renderedSlides, setRenderedSlides] = useState<RenderedSlideImage[]>([]);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [zipFileName, setZipFileName] = useState<string>('slides.zip');
  const [zipFileSize, setZipFileSize] = useState<string>('');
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
    setZipUrl(null);
    setRenderedSlides([]);
    setFile(selectedFile);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressText('Reading presentation slides...');

    try {
      const pres = await parsePptx(selectedFile);
      setPresentation(pres);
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
    setProgressPercent(5);
    setProgressText('Preparing slide rendering engine...');

    try {
      const zip = new JSZip();
      const slides = presentation.slides;
      const totalSlides = slides.length;
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const ext = outputFormat === 'png' ? 'png' : 'jpg';
      const mime = outputFormat === 'png' ? 'image/png' : 'image/jpeg';
      const quality = outputFormat === 'png' ? undefined : 0.92;

      const rendered: RenderedSlideImage[] = [];

      for (let i = 0; i < totalSlides; i++) {
        const slide = slides[i];
        const percent = Math.round(10 + ((i + 1) / totalSlides) * 75);
        setProgressPercent(percent);
        setProgressText(`Rendering slide ${i + 1} of ${totalSlides} (${ext.toUpperCase()})...`);

        const canvas = await renderSlideToCanvas(slide, presentation.width, presentation.height, scale);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));

        if (!blob) throw new Error(`Could not render slide ${i + 1}`);

        const slideFileName = `${baseName}_Slide_${i + 1}.${ext}`;
        const url = URL.createObjectURL(blob);

        rendered.push({
          index: i + 1,
          url,
          blob,
          filename: slideFileName,
        });

        // Add to ZIP archive
        zip.file(slideFileName, blob);
      }

      setProgressPercent(90);
      setProgressText('Packaging ZIP archive...');

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zUrl = URL.createObjectURL(zipBlob);
      const zName = `${baseName}_all_slides.zip`;

      setRenderedSlides(rendered);
      setZipUrl(zUrl);
      setZipFileName(zName);
      setZipFileSize(`${(zipBlob.size / 1024 / 1024).toFixed(2)} MB`);
      setIsProcessing(false);
      setProgressPercent(100);
      setProgressText('All slides converted successfully!');
    } catch (err: any) {
      console.error('Slide conversion error:', err);
      setError(err.message || 'Error converting presentation slides to images.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (presentation) presentation.cleanup();
    renderedSlides.forEach((s) => URL.revokeObjectURL(s.url));
    if (zipUrl) URL.revokeObjectURL(zipUrl);

    setFile(null);
    setPresentation(null);
    setRenderedSlides([]);
    setZipUrl(null);
    setError(null);
    setIsProcessing(false);
    setProgressPercent(0);
    setProgressText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 880, margin: '0 auto', width: '100%' }}>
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
              Drag & drop your .pptx file here to extract all slides as individual images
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
            <span>100% In-Browser RAM execution. Preserves presentation privacy.</span>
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

      {/* Presentation Settings & Options */}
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
                <FileImage size={22} />
              </div>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                  {presentation && ` • ${presentation.slides.length} slides ready`}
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

          {/* Configuration Controls */}
          {!zipUrl && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 16,
                padding: '16px',
                backgroundColor: 'var(--color-bg-alt)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border)',
              }}
            >
              {/* Output Format */}
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                  Output Format
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setOutputFormat('png')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: outputFormat === 'png' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: outputFormat === 'png' ? 'var(--color-bg-card)' : 'transparent',
                      color: outputFormat === 'png' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: outputFormat === 'png' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    PNG (Crisp)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputFormat('jpeg')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: outputFormat === 'jpeg' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: outputFormat === 'jpeg' ? 'var(--color-bg-card)' : 'transparent',
                      color: outputFormat === 'jpeg' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: outputFormat === 'jpeg' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    JPG (Compact)
                  </button>
                </div>
              </div>

              {/* Resolution Scale */}
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                  Resolution Quality
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[
                    { label: 'Standard (1x)', val: 1 },
                    { label: 'High (2x)', val: 2 },
                    { label: 'Ultra (3x)', val: 3 },
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => setScale(item.val)}
                      style={{
                        flex: 1,
                        padding: '8px 8px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid',
                        borderColor: scale === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                        backgroundColor: scale === item.val ? 'var(--color-bg-card)' : 'transparent',
                        color: scale === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                        fontSize: 12,
                        fontWeight: scale === item.val ? 600 : 500,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Convert Action Button */}
          {!zipUrl && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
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
                    <span>Rendering Slides...</span>
                  </>
                ) : (
                  <>
                    <FileImage size={16} />
                    <span>Convert {presentation?.slides.length} Slides to Images</span>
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

      {/* Result Panel: Bulk ZIP Download */}
      {zipUrl && (
        <ResultPanel
          downloadUrl={zipUrl}
          filename={zipFileName}
          downloadLabel="Download All Slides (ZIP)"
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
                Generated: {zipFileName} ({zipFileSize}) • {renderedSlides.length} Images
              </span>
            </div>
          }
        />
      )}

      {/* Rendered Slides Gallery with Individual Downloads */}
      {renderedSlides.length > 0 && (
        <div
          className="card"
          style={{
            padding: 24,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text)' }}>
              Individual Slide Images ({renderedSlides.length})
            </h4>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
              Click any image to save directly
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 16,
            }}
          >
            {renderedSlides.map((slide) => (
              <div
                key={slide.index}
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  overflow: 'hidden',
                  backgroundColor: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <img src={slide.url} alt={`Slide ${slide.index}`} style={{ width: '100%', display: 'block' }} />
                  <span
                    style={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      backgroundColor: 'rgba(0,0,0,0.7)',
                      color: '#FFF',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      padding: '2px 6px',
                      borderRadius: 3,
                    }}
                  >
                    Slide {slide.index}
                  </span>
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'var(--color-bg-card)',
                    borderTop: '1px solid var(--color-border)',
                  }}
                >
                  <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    {(slide.blob.size / 1024).toFixed(0)} KB
                  </span>
                  <a
                    href={slide.url}
                    download={slide.filename}
                    className="btn btn-ghost"
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: 'var(--color-accent)',
                      textDecoration: 'none',
                    }}
                  >
                    <Download size={14} />
                    <span>Save</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
