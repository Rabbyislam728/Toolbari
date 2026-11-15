'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { Image as ImageIcon, Upload, RefreshCw, AlertCircle, CheckCircle2, Sliders, ArrowRight } from 'lucide-react';

interface HeicToJpgProps {
  tool: ToolDefinition;
}

export function HeicToJpg({ tool }: HeicToJpgProps) {
  const [file, setFile] = useState<File | null>(null);
  const [quality, setQuality] = useState<number>(0.92);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('converted.jpg');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [originalFileSize, setOriginalFileSize] = useState<string>('');
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isHeicFile = (f: File) => {
    const name = f.name.toLowerCase();
    const type = f.type.toLowerCase();
    return (
      name.endsWith('.heic') ||
      name.endsWith('.heif') ||
      type.includes('heic') ||
      type.includes('heif')
    );
  };

  const handleFileSelect = (selectedFile: File) => {
    if (!isHeicFile(selectedFile)) {
      setError('Please upload a valid HEIC or HEIF image file (.heic, .heif).');
      return;
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setError('File size exceeds 50 MB limit. Please select a smaller HEIC image.');
      return;
    }

    setError(null);
    setResultUrl(null);
    setDimensions(null);
    setFile(selectedFile);
    setOriginalFileSize(`${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`);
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
    setProgressStatus('Decoding HEIC container in browser...');

    try {
      const heic2anyModule = await import('heic2any');
      const heic2any = heic2anyModule.default || heic2anyModule;

      setProgressStatus('Decompressing High Efficiency Image data...');

      const conversionResult = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: quality,
      });

      const outputBlob: Blob = Array.isArray(conversionResult)
        ? conversionResult[0]
        : conversionResult;

      if (!outputBlob || outputBlob.size === 0) {
        throw new Error('Conversion produced an empty file. The HEIC file may be corrupted.');
      }

      setProgressStatus('Generating JPEG image...');

      const url = URL.createObjectURL(outputBlob);
      const baseName = file.name.replace(/\.(heic|heif)$/i, '') || 'image';
      setResultFileName(`${baseName}.jpg`);
      setResultUrl(url);

      // Measure dimensions
      const img = new Image();
      img.onload = () => {
        setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = url;

      const sizeKb = (outputBlob.size / 1024).toFixed(1);
      setResultFileSize(`${sizeKb} KB`);

      setProgressStatus('Conversion complete!');
    } catch (err: any) {
      console.error('HEIC to JPG error:', err);
      setError(
        err?.message ||
          'Failed to decode HEIC file. Please ensure the file was taken with a supported camera and is not corrupted.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setResultUrl(null);
    setDimensions(null);
    setError(null);
    setProgressStatus('');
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
            accept=".heic,.heif,image/heic,image/heif"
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
            <ImageIcon size={32} />
          </div>

          <div>
            <h3 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: 'var(--color-text)' }}>
              Choose a HEIC / HEIF image or drag & drop here
            </h3>
            <p style={{ margin: '6px 0 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Converts Apple iPhone HEIC photos into standard, universally compatible JPEG images.
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--color-text-muted)' }}>
              Recommended size: Up to 40MB per HEIC photo
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 8, padding: '11px 26px', fontSize: 14 }}
          >
            Select HEIC Image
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
                  backgroundColor: 'rgba(217, 67, 15, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-accent)',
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
                  {originalFileSize} • Apple HEIC / HEIF Format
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
                  <ImageIcon size={16} />
                  <span>{isProcessing ? 'Converting...' : 'Convert to JPG'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Quality Slider Control */}
          {!resultUrl && (
            <div
              style={{
                backgroundColor: 'var(--color-bg-alt)',
                padding: '16px 20px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sliders size={14} color="var(--color-accent)" />
                  JPEG Output Quality:
                </label>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-accent)' }}>
                  {Math.round(quality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.0"
                step="0.01"
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--color-accent)' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-muted)' }}>
                <span>Smaller File (50%)</span>
                <span>Balanced (85%-92%)</span>
                <span>Maximum Fidelity (100%)</span>
              </div>
            </div>
          )}

          {/* Processing Status */}
          {isProcessing && (
            <div style={{ padding: '14px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 14 }}>
              {progressStatus}
            </div>
          )}

          {/* Result Preview & Download */}
          {resultUrl && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, borderTop: '1px solid var(--color-border)', paddingTop: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <div
                  style={{
                    maxHeight: 420,
                    maxWidth: '100%',
                    borderRadius: 'var(--radius-sm)',
                    overflow: 'hidden',
                    border: '1px solid var(--color-border)',
                    backgroundColor: '#000000',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={resultUrl}
                    alt="Converted JPG Preview"
                    style={{ maxHeight: 420, maxWidth: '100%', objectFit: 'contain' }}
                  />
                </div>
              </div>

              <ResultPanel
                downloadUrl={resultUrl}
                filename={resultFileName}
                downloadLabel="Download JPEG Image"
                stats={
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={15} color="var(--color-success, #10B981)" />
                      Standard JPEG Format
                    </span>
                    {dimensions && (
                      <>
                        <span>•</span>
                        <span>{dimensions.width} × {dimensions.height} px</span>
                      </>
                    )}
                    <span>•</span>
                    <span>Output Size: {resultFileSize}</span>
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

      {/* Technical FAQ / Guidance */}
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
            What is HEIC?
          </strong>
          HEIC (High Efficiency Image Container) is the default image format used on modern iPhones (iOS 11+) to save space. While efficient, it is often unreadable on Windows PCs, Android phones, and web browsers.
        </div>
        <div className="card" style={{ padding: 18 }}>
          <strong style={{ color: 'var(--color-text)', display: 'block', marginBottom: 4 }}>
            Zero Cloud Uploads
          </strong>
          ToolBari decodes HEIC image bytes completely inside your web browser using WebAssembly. Your personal photos are never transferred across the network.
        </div>
      </div>
    </div>
  );
}
