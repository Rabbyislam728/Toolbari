'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { ImageFileDetails } from './ImageFileDetails';

interface ImageCropperProps {
  tool: ToolDefinition;
}

interface CropRect {
  x: number; // 0 to 1
  y: number; // 0 to 1
  width: number; // 0 to 1
  height: number; // 0 to 1
}

interface DragState {
  type: 'move' | 'nw' | 'ne' | 'se' | 'sw' | 'n' | 's' | 'w' | 'e';
  startX: number;
  startY: number;
  initialCrop: CropRect;
  containerRect: DOMRect;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

const ASPECT_RATIO_PRESETS = [
  { label: 'Free', value: null },
  { label: '1:1 Square', value: 1 },
  { label: '4:3 Standard', value: 4 / 3 },
  { label: '16:9 Widescreen', value: 16 / 9 },
  { label: '3:2 Classic', value: 3 / 2 },
  { label: '9:16 Story/Reel', value: 9 / 16 },
  { label: '2:3 Portrait', value: 2 / 3 },
];

export function ImageCropper({ tool }: ImageCropperProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  // Normalized crop coordinates [0..1]
  const [crop, setCrop] = useState<CropRect>({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);

  // Output settings
  const [outputFormat, setOutputFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [quality, setQuality] = useState<number>(90);

  // Result state
  const [isCropping, setIsCropping] = useState<boolean>(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number>(0);
  const [resultDimensions, setResultDimensions] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<DragState | null>(null);

  // Clean up object URLs on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [previewUrl, resultUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadImage(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    loadImage(file);
  };

  const loadImage = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, WebP, GIF, SVG, etc.).');
      return;
    }

    setError(null);
    setSelectedFile(file);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
    setResultSize(0);
    setResultDimensions(null);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      setNaturalSize({ width: nw, height: nh });

      // Detect preferred initial format based on input
      if (file.type === 'image/jpeg') {
        setOutputFormat('jpeg');
      } else if (file.type === 'image/webp') {
        setOutputFormat('webp');
      } else {
        setOutputFormat('png');
      }

      // Initial centered 80% crop
      setCrop({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
      setAspectRatio(null);
    };
    img.onerror = () => {
      setError('Failed to load image. The file may be corrupt or an unsupported format.');
    };
    img.src = url;
  };

  const resetAll = () => {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
    setResultSize(0);
    setResultDimensions(null);
    setNaturalSize(null);
    setError(null);
    setAspectRatio(null);
    setCrop({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Helper to adjust crop rect to an aspect ratio preset
  const applyAspectRatio = useCallback((ratio: number | null) => {
    setAspectRatio(ratio);
    if (!naturalSize) return;

    if (ratio === null) return; // Free mode, keep current crop

    const nw = naturalSize.width;
    const nh = naturalSize.height;
    const imgRatio = nw / nh;

    let targetW: number;
    let targetH: number;

    // k is the ratio of crop.width to crop.height in normalized [0..1] coordinates
    const k = ratio / imgRatio;

    if (k <= 1) {
      targetH = 0.8;
      targetW = targetH * k;
    } else {
      targetW = 0.8;
      targetH = targetW / k;
    }

    // Ensure within bounds
    if (targetW > 0.95) {
      targetW = 0.95;
      targetH = targetW / k;
    }
    if (targetH > 0.95) {
      targetH = 0.95;
      targetW = targetH * k;
    }

    const targetX = Math.max(0, (1 - targetW) / 2);
    const targetY = Math.max(0, (1 - targetH) / 2);

    setCrop({
      x: Math.max(0, Math.min(1 - targetW, targetX)),
      y: Math.max(0, Math.min(1 - targetH, targetY)),
      width: Math.min(1, targetW),
      height: Math.min(1, targetH),
    });
  }, [naturalSize]);

  // Pointer drag handling for moving and resizing crop box
  const handlePointerDown = (
    e: React.PointerEvent,
    type: DragState['type']
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();

    dragRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      initialCrop: { ...crop },
      containerRect,
    };

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !naturalSize) return;
    e.preventDefault();

    const { type, startX, startY, initialCrop, containerRect } = dragRef.current;
    const dx = (e.clientX - startX) / containerRect.width;
    const dy = (e.clientY - startY) / containerRect.height;

    const minNormalizedW = Math.max(20 / containerRect.width, 10 / naturalSize.width);
    const minNormalizedH = Math.max(20 / containerRect.height, 10 / naturalSize.height);

    const imgRatio = naturalSize.width / naturalSize.height;
    const k = aspectRatio !== null ? aspectRatio / imgRatio : null;

    let newCrop = { ...initialCrop };

    if (type === 'move') {
      const maxLeft = 1 - initialCrop.width;
      const maxTop = 1 - initialCrop.height;
      newCrop.x = Math.max(0, Math.min(maxLeft, initialCrop.x + dx));
      newCrop.y = Math.max(0, Math.min(maxTop, initialCrop.y + dy));
    } else {
      let left = initialCrop.x;
      let top = initialCrop.y;
      let right = initialCrop.x + initialCrop.width;
      let bottom = initialCrop.y + initialCrop.height;

      // Handle edge/corner resizing
      if (type.includes('e')) {
        right = Math.min(1, Math.max(left + minNormalizedW, initialCrop.x + initialCrop.width + dx));
      }
      if (type.includes('w')) {
        left = Math.max(0, Math.min(right - minNormalizedW, initialCrop.x + dx));
      }
      if (type.includes('s')) {
        bottom = Math.min(1, Math.max(top + minNormalizedH, initialCrop.y + initialCrop.height + dy));
      }
      if (type.includes('n')) {
        top = Math.max(0, Math.min(bottom - minNormalizedH, initialCrop.y + dy));
      }

      let w = right - left;
      let h = bottom - top;

      // Enforce aspect ratio constraint during resize if set
      if (k !== null) {
        if (type === 'n' || type === 's') {
          w = h * k;
          if (left + w > 1) {
            w = 1 - left;
            h = w / k;
          }
        } else if (type === 'e' || type === 'w') {
          h = w / k;
          if (top + h > 1) {
            h = 1 - top;
            w = h * k;
          }
        } else {
          // Corners: maintain ratio anchored to opposite corner
          const candidateH = w / k;
          if (top + candidateH <= 1 && bottom - candidateH >= 0) {
            h = candidateH;
            if (type.includes('n')) {
              top = bottom - h;
            } else {
              bottom = top + h;
            }
          } else {
            w = h * k;
            if (type.includes('w')) {
              left = right - w;
            } else {
              right = left + w;
            }
          }
        }
      }

      newCrop = {
        x: Math.max(0, Math.min(1 - minNormalizedW, left)),
        y: Math.max(0, Math.min(1 - minNormalizedH, top)),
        width: Math.max(minNormalizedW, Math.min(1 - left, w)),
        height: Math.max(minNormalizedH, Math.min(1 - top, h)),
      };
    }

    setCrop(newCrop);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignored
      }
      dragRef.current = null;
    }
  };

  // Pixel coordinates in natural original image
  const cropPixelX = naturalSize ? Math.max(0, Math.round(crop.x * naturalSize.width)) : 0;
  const cropPixelY = naturalSize ? Math.max(0, Math.round(crop.y * naturalSize.height)) : 0;
  const cropPixelW = naturalSize
    ? Math.max(1, Math.min(naturalSize.width - cropPixelX, Math.round(crop.width * naturalSize.width)))
    : 0;
  const cropPixelH = naturalSize
    ? Math.max(1, Math.min(naturalSize.height - cropPixelY, Math.round(crop.height * naturalSize.height)))
    : 0;

  // Execute Crop Operation
  const executeCrop = async () => {
    if (!previewUrl || !selectedFile || !naturalSize) return;

    setIsCropping(true);
    setError(null);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image for cropping.'));
        img.src = previewUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = cropPixelW;
      canvas.height = cropPixelH;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Could not initialize canvas context for cropping.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Draw ONLY the selected sub-rectangle from original image
      ctx.drawImage(
        img,
        cropPixelX,
        cropPixelY,
        cropPixelW,
        cropPixelH,
        0,
        0,
        cropPixelW,
        cropPixelH
      );

      const mimeType =
        outputFormat === 'png'
          ? 'image/png'
          : outputFormat === 'webp'
          ? 'image/webp'
          : 'image/jpeg';

      const qValue = outputFormat === 'png' ? undefined : quality / 100;

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), mimeType, qValue);
      });

      if (!blob) {
        throw new Error('Cropped image generation failed.');
      }

      if (resultUrl) URL.revokeObjectURL(resultUrl);
      const newResultUrl = URL.createObjectURL(blob);

      setResultUrl(newResultUrl);
      setResultSize(blob.size);
      setResultDimensions({ width: cropPixelW, height: cropPixelH });
      setIsCropping(false);
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred while cropping.');
      setIsCropping(false);
    }
  };

  const getCleanBaseName = () => {
    if (!selectedFile) return 'image';
    return selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Upload Zone */}
      {!selectedFile ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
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
            transition: 'border-color var(--transition-fast)',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/svg+xml"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: 'var(--color-accent-light)',
              color: 'var(--color-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 2v14a2 2 0 0 0 2 2h14" />
              <path d="M18 22V8a2 2 0 0 0-2-2H2" />
            </svg>
          </div>

          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              Click to upload or drag & drop image to crop
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Supports JPG, PNG, WebP, GIF, SVG, BMP (Processed locally in browser)
            </div>
          </div>

          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--color-success)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 12px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(21, 128, 61, 0.08)',
              border: '1px solid rgba(21, 128, 61, 0.2)',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            100% Client-Side Processing • Your image never leaves your device
          </div>
        </div>
      ) : (
        /* Active Workspace */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Header Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                {selectedFile.name}
              </span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                {formatBytes(selectedFile.size)}
              </span>
              {naturalSize && (
                <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                  Original: {naturalSize.width} × {naturalSize.height} px
                </span>
              )}
            </div>

            <button onClick={resetAll} className="btn btn-secondary" style={{ fontSize: 13, padding: '6px 14px' }}>
              Choose Another Image
            </button>
          </div>

          {/* Image File Details */}
          <ImageFileDetails file={selectedFile} />

          {/* Controls Panel */}
          <div
            className="card"
            style={{
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
              backgroundColor: 'var(--color-bg-card)',
            }}
          >
            {/* Aspect Ratio Presets */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 8, color: 'var(--color-text)' }}>
                Aspect Ratio:
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {ASPECT_RATIO_PRESETS.map((preset) => {
                  const isActive = aspectRatio === preset.value;
                  return (
                    <button
                      key={preset.label}
                      onClick={() => applyAspectRatio(preset.value)}
                      className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        padding: '6px 14px',
                        fontSize: 12,
                        borderRadius: 'var(--radius-sm)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dimension Indicators and Presets */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>
                  Selected Crop Width
                </label>
                <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {cropPixelW} px
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>
                  Selected Crop Height
                </label>
                <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {cropPixelH} px
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>
                  Offset (X, Y)
                </label>
                <div style={{ fontSize: 14, fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)' }}>
                  X: {cropPixelX} px, Y: {cropPixelY} px
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>
                  Crop Ratio
                </label>
                <div style={{ fontSize: 14, fontFamily: 'var(--font-mono)', color: 'var(--color-accent-text)' }}>
                  {(cropPixelW / Math.max(1, cropPixelH)).toFixed(2)}:1
                </div>
              </div>
            </div>

            {/* Output Format and Quality */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 16,
                paddingTop: 12,
                borderTop: '1px solid var(--color-border)',
              }}
            >
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Output Format:
                </label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as any)}
                  className="input"
                  style={{ width: '100%' }}
                >
                  <option value="png">PNG (Lossless, Transparency Preserved)</option>
                  <option value="jpeg">JPG (Universal, Compact Size)</option>
                  <option value="webp">WebP (Modern, High Efficiency)</option>
                </select>
              </div>

              {outputFormat !== 'png' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <label style={{ fontSize: 13, fontWeight: 600 }}>Image Quality: {quality}%</label>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--color-accent)', marginTop: 4 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    <span>Smaller File</span>
                    <span>Highest Quality</span>
                  </div>
                </div>
              )}
            </div>

            {/* Crop Button */}
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}>
              <button
                onClick={executeCrop}
                disabled={isCropping}
                className="btn btn-primary"
                style={{ padding: '12px 36px', fontSize: 15, fontWeight: 600 }}
              >
                {isCropping ? 'Cropping Region...' : 'Crop Image'}
              </button>
            </div>
          </div>

          {/* Interactive Crop Workspace */}
          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
                Interactive Crop Area
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                Drag inside box to move • Drag border handles to resize (Mouse & Touch supported)
              </div>
            </div>

            <div
              style={{
                position: 'relative',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: '#1E1E24',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                minHeight: 360,
                maxHeight: 650,
                userSelect: 'none',
                touchAction: 'none',
              }}
            >
              {previewUrl && (
                <div
                  ref={containerRef}
                  style={{
                    position: 'relative',
                    display: 'inline-block',
                    lineHeight: 0,
                    maxWidth: '100%',
                    maxHeight: 620,
                  }}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  {/* Image */}
                  <img
                    ref={imageRef}
                    src={previewUrl}
                    alt="Crop preview"
                    style={{
                      display: 'block',
                      maxWidth: '100%',
                      maxHeight: 620,
                      objectFit: 'contain',
                      pointerEvents: 'none',
                      userSelect: 'none',
                    }}
                  />

                  {/* Dark Backdrop Mask & Crop Region */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.width * 100}%`,
                      height: `${crop.height * 100}%`,
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
                      border: '2px solid var(--color-accent, #FF5B1F)',
                      cursor: 'move',
                      boxSizing: 'border-box',
                      touchAction: 'none',
                    }}
                    onPointerDown={(e) => handlePointerDown(e, 'move')}
                  >
                    {/* Rule of Thirds Grid Lines */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr 1fr',
                        gridTemplateRows: '1fr 1fr 1fr',
                      }}
                    >
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)', borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)', borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)', borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)', borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderBottom: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div style={{ borderRight: '1px dashed rgba(255, 255, 255, 0.35)' }} />
                      <div />
                    </div>

                    {/* Dimensions Pill inside Crop Box */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 6,
                        left: 6,
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        color: '#FFFFFF',
                        padding: '2px 6px',
                        borderRadius: 3,
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        pointerEvents: 'none',
                        lineHeight: 1.2,
                        zIndex: 2,
                      }}
                    >
                      {cropPixelW} × {cropPixelH} px
                    </div>

                    {/* Resize Handles */}
                    {/* Corners */}
                    <div
                      style={{
                        position: 'absolute',
                        top: -8,
                        left: -8,
                        width: 16,
                        height: 16,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'nwse-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'nw')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: -8,
                        right: -8,
                        width: 16,
                        height: 16,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'nesw-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'ne')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: -8,
                        right: -8,
                        width: 16,
                        height: 16,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'nwse-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'se')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: -8,
                        left: -8,
                        width: 16,
                        height: 16,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'nesw-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'sw')}
                    />

                    {/* Edges */}
                    <div
                      style={{
                        position: 'absolute',
                        top: -6,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 24,
                        height: 12,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'ns-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'n')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: -6,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 24,
                        height: 12,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'ns-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 's')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '50%',
                        left: -6,
                        transform: 'translateY(-50%)',
                        width: 12,
                        height: 24,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'ew-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'w')}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '50%',
                        right: -6,
                        transform: 'translateY(-50%)',
                        width: 12,
                        height: 24,
                        backgroundColor: '#FFFFFF',
                        border: '2px solid var(--color-accent, #FF5B1F)',
                        cursor: 'ew-resize',
                        borderRadius: 2,
                        zIndex: 3,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => handlePointerDown(e, 'e')}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cropped Output Result Preview */}
          {resultUrl && resultDimensions && (
            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-success)' }}>
                  Cropped Result Ready
                </span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)', fontFamily: 'var(--font-mono)' }}>
                    {resultDimensions.width} × {resultDimensions.height} px
                  </span>
                  <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)', fontFamily: 'var(--font-mono)' }}>
                    {formatBytes(resultSize)}
                  </span>
                  <span className="badge" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)' }}>
                    {outputFormat.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Preview Box */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--color-bg-alt)',
                  borderRadius: 'var(--radius-md)',
                  minHeight: 240,
                  maxHeight: 450,
                  overflow: 'hidden',
                  padding: 16,
                }}
              >
                <img
                  src={resultUrl}
                  alt="Cropped output"
                  style={{
                    maxWidth: '100%',
                    maxHeight: 400,
                    objectFit: 'contain',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                />
              </div>

              {/* Result Download Panel */}
              <ResultPanel
                downloadUrl={resultUrl}
                filename={`toolbari-cropped-${getCleanBaseName()}-${resultDimensions.width}x${resultDimensions.height}.${outputFormat === 'jpeg' ? 'jpg' : outputFormat}`}
                downloadLabel={`Download Cropped Image (${formatBytes(resultSize)})`}
              />
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(220, 38, 38, 0.1)',
            color: 'var(--color-error)',
            fontSize: 14,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
