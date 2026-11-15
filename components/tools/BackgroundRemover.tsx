'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { Image as ImageIcon, Upload, RefreshCw, AlertCircle, CheckCircle2, Sparkles, Sliders } from 'lucide-react';

interface BackgroundRemoverProps {
  tool: ToolDefinition;
}

export function BackgroundRemover({ tool }: BackgroundRemoverProps) {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('cutout-transparent.png');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [previewBg, setPreviewBg] = useState<'checker' | 'white' | 'black' | 'color'>('checker');
  const [customBgColor, setCustomBgColor] = useState<string>('#3B82F6');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, JPEG, or WebP).');
      return;
    }

    if (selectedFile.size > 20 * 1024 * 1024) {
      setError('Image file is too large (>20 MB). Please select an image under 20 MB.');
      return;
    }

    setError(null);
    setResultUrl(null);
    setFile(selectedFile);
    const url = URL.createObjectURL(selectedFile);
    setOriginalUrl(url);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const isMobileDevice = () => {
    if (typeof navigator === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  };

  // Safe pre-scaling for mobile devices to prevent WebAssembly / WebGL OOM crashes on high-res camera photos
  const prepareImageForSegmentation = async (sourceFile: File, maxDim: number): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(sourceFile);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim) {
          resolve(sourceFile);
          return;
        }

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceFile);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          resolve(blob || sourceFile);
        }, 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(sourceFile);
      };
      img.src = objectUrl;
    });
  };

  const handleRemoveBackground = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setProgressPercent(5);

    const isMobile = isMobileDevice();
    const maxDimension = isMobile ? 1400 : 2048;

    try {
      setProgressStatus(isMobile ? 'Optimizing camera photo for mobile memory...' : 'Preparing image...');
      const imageToProcess = await prepareImageForSegmentation(file, maxDimension);
      setProgressPercent(15);

      // Lazy load the AI library
      const { removeBackground } = await import('@imgly/background-removal');

      setProgressPercent(25);
      setProgressStatus('Loading neural network model...');

      const makeProgress = (pctBase: number, pctRange: number) => {
        return (key: string, current: number, total: number) => {
          if (total > 0) {
            const ratio = Math.min(1, current / total);
            const pct = Math.min(95, Math.round(pctBase + ratio * pctRange));
            setProgressPercent(pct);
            if (key.includes('fetch')) {
              setProgressStatus(`Downloading model assets (${pct}%)...`);
            } else if (key.includes('compute')) {
              setProgressStatus(`Running AI segmentation (${pct}%)...`);
            } else {
              setProgressStatus(`Processing image (${pct}%)...`);
            }
          }
        };
      };

      // Model choice: on mobile, isnet_fp16 cuts memory and download size by ~50%
      const model = isMobile ? 'isnet_fp16' : 'isnet';
      let outputBlob: Blob;

      try {
        outputBlob = await removeBackground(imageToProcess, {
          model,
          device: isMobile ? 'cpu' : 'gpu',
          progress: makeProgress(25, 65),
        });
      } catch (primaryErr: any) {
        console.warn('Primary execution failed, attempting safe CPU fallback:', primaryErr);
        setProgressStatus('Retrying with safe CPU mode...');
        outputBlob = await removeBackground(imageToProcess, {
          model: 'isnet_fp16',
          device: 'cpu',
          progress: makeProgress(40, 50),
        });
      }

      setProgressPercent(95);
      setProgressStatus('Generating transparent PNG...');

      const url = URL.createObjectURL(outputBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
      setResultFileName(`${baseName}-transparent.png`);
      setResultUrl(url);

      const sizeKb = (outputBlob.size / 1024).toFixed(1);
      setResultFileSize(`${sizeKb} KB`);

      setProgressPercent(100);
      setProgressStatus('Background successfully removed!');
    } catch (err: any) {
      console.error('Background removal error:', err);
      setError(
        err?.message ||
          'Failed to remove background. On mobile browsers, try closing other tabs to free device memory, or use an image under 15MB.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setOriginalUrl(null);
    setResultUrl(null);
    setError(null);
    setProgressPercent(0);
    setProgressStatus('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900, margin: '0 auto', width: '100%' }}>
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
            padding: '52px 24px',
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
            accept="image/png,image/jpeg,image/webp,image/jpg"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />

          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              backgroundColor: 'var(--color-bg-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
            }}
          >
            <Sparkles size={32} />
          </div>

          <div>
            <h3 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: 'var(--color-text)' }}>
              Upload an image to remove background
            </h3>
            <p style={{ margin: '6px 0 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              100% automatic AI cutout for people, products, animals, and objects. No signup required.
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--color-text-muted)' }}>
              Recommended image size: Up to 25MB (PNG, JPG, WebP)
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="btn btn-primary"
            style={{ marginTop: 8, padding: '11px 26px', fontSize: 14 }}
          >
            Select Image (PNG, JPG, WebP)
          </button>
        </div>
      )}

      {/* Workspace Area */}
      {file && (
        <div
          className="card"
          style={{
            padding: '20px 16px',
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
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#10B981',
                  flexShrink: 0,
                }}
              >
                <ImageIcon size={24} />
              </div>
              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB • {file.type || 'Image'}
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
                <span>New Image</span>
              </button>

              {!resultUrl && (
                <button
                  type="button"
                  onClick={handleRemoveBackground}
                  disabled={isProcessing}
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
                  <Sparkles size={16} />
                  <span>{isProcessing ? 'Removing...' : 'Remove Background'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          {isProcessing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                <span>{progressStatus}</span>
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

          {/* Image Comparison Preview Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: resultUrl ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
              gap: 20,
              marginTop: 8,
            }}
          >
            {/* Original Preview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                Original Image
              </div>
              <div
                style={{
                  height: 'clamp(240px, 40vh, 340px)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: 12,
                }}
              >
                {originalUrl && (
                  <img
                    src={originalUrl}
                    alt="Original Upload"
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: 4 }}
                  />
                )}
              </div>
            </div>

            {/* Cutout Preview */}
            {resultUrl && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                    Background Removed (Transparent Alpha)
                  </div>

                  {/* Backdrop Selector */}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      title="Checkerboard (Transparent)"
                      onClick={() => setPreviewBg('checker')}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 3,
                        border: previewBg === 'checker' ? '2px solid var(--color-accent)' : '1px solid #ccc',
                        background:
                          'repeating-conic-gradient(#bbb 0% 25%, #fff 0% 50%) 50% / 8px 8px',
                        cursor: 'pointer',
                      }}
                    />
                    <button
                      type="button"
                      title="White Background"
                      onClick={() => setPreviewBg('white')}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 3,
                        border: previewBg === 'white' ? '2px solid var(--color-accent)' : '1px solid #ccc',
                        backgroundColor: '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    />
                    <button
                      type="button"
                      title="Black Background"
                      onClick={() => setPreviewBg('black')}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 3,
                        border: previewBg === 'black' ? '2px solid var(--color-accent)' : '1px solid #555',
                        backgroundColor: '#000000',
                        cursor: 'pointer',
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    height: 'clamp(240px, 40vh, 340px)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor:
                      previewBg === 'white'
                        ? '#FFFFFF'
                        : previewBg === 'black'
                        ? '#000000'
                        : 'transparent',
                    backgroundImage:
                      previewBg === 'checker'
                        ? 'repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 16px 16px'
                        : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    padding: 12,
                    boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)',
                  }}
                >
                  <img
                    src={resultUrl}
                    alt="Cutout Result"
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Download Action */}
          {resultUrl && (
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 20 }}>
              <ResultPanel
                downloadUrl={resultUrl}
                filename={resultFileName}
                downloadLabel="Download Transparent PNG"
                stats={
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={15} color="var(--color-success, #10B981)" />
                      True RGBA Alpha Channel
                    </span>
                    <span>•</span>
                    <span>Format: PNG</span>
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

      {/* Features & Privacy Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 16,
          fontSize: 13,
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <strong style={{ color: 'var(--color-text)', display: 'block', marginBottom: 4 }}>
            🔒 100% In-Browser Privacy
          </strong>
          Your photos are never uploaded to any remote server or cloud. The entire neural segmentation runs locally inside your browser via WebGL and WebAssembly.
        </div>
        <div className="card" style={{ padding: 18 }}>
          <strong style={{ color: 'var(--color-text)', display: 'block', marginBottom: 4 }}>
            ⚡ Instant Transparent PNG
          </strong>
          Generates a genuine PNG image with real alpha channel cutout (no white background overlay or fake checkerboard).
        </div>
      </div>
    </div>
  );
}
