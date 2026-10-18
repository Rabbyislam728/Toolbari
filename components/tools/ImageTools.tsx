'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { ToolDefinition } from '@/config/tools';

interface ImageToolsProps {
  tool: ToolDefinition;
}

export function ImageTools({ tool }: ImageToolsProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tool specific states
  const [quality, setQuality] = useState<number>(80);
  const [width, setWidth] = useState<number>(0);
  const [height, setHeight] = useState<number>(0);
  const [origWidth, setOrigWidth] = useState<number>(0);
  const [origHeight, setOrigHeight] = useState<number>(0);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);
  const [scalePercent, setScalePercent] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [resultSize, setResultSize] = useState<number>(0);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [metadata, setMetadata] = useState<Record<string, string | number>>({});
  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
      setError('Please select a valid image file (JPEG, PNG, WebP, etc.).');
      return;
    }

    setError(null);
    setSelectedFile(file);
    setResultUrl(null);
    setResultSize(0);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      setOrigWidth(img.naturalWidth);
      setOrigHeight(img.naturalHeight);
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setScalePercent(100);

      // Extract metadata
      setMetadata({
        'File Name': file.name,
        'File Size': `${(file.size / 1024).toFixed(1)} KB`,
        'MIME Type': file.type,
        'Dimensions': `${img.naturalWidth} × ${img.naturalHeight} px`,
        'Aspect Ratio': `${(img.naturalWidth / img.naturalHeight).toFixed(2)}:1`,
        'Last Modified': new Date(file.lastModified).toLocaleDateString(),
      });
    };
    img.src = url;
  };

  // Convert or Process image using HTML5 Canvas
  const processImage = async () => {
    if (!previewUrl || !selectedFile) return;
    setIsProcessing(true);
    setError(null);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Failed to load image into canvas.'));
        img.src = previewUrl;
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize canvas context.');

      // Determine dimensions
      let targetW = width || img.naturalWidth;
      let targetH = height || img.naturalHeight;

      if (tool.slug === 'image-rotator') {
        const isRotated90or270 = Math.abs(rotation % 180) === 90;
        canvas.width = isRotated90or270 ? targetH : targetW;
        canvas.height = isRotated90or270 ? targetW : targetH;

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      } else {
        canvas.width = targetW;
        canvas.height = targetH;

        // If target output is JPG or user selected custom background color
        if (
          tool.slug === 'png-to-jpg' ||
          tool.slug === 'webp-to-jpg' ||
          tool.slug === 'image-compressor'
        ) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
      }

      // Determine output MIME type
      let mimeType = 'image/jpeg';
      let extension = 'jpg';

      if (tool.slug === 'jpg-to-png' || tool.slug === 'webp-to-png') {
        mimeType = 'image/png';
        extension = 'png';
      } else if (
        tool.slug === 'jpg-to-webp' ||
        tool.slug === 'png-to-webp'
      ) {
        mimeType = 'image/webp';
        extension = 'webp';
      } else if (selectedFile.type === 'image/png' && tool.slug !== 'png-to-jpg') {
        mimeType = 'image/png';
        extension = 'png';
      } else if (selectedFile.type === 'image/webp' && tool.slug !== 'webp-to-jpg') {
        mimeType = 'image/webp';
        extension = 'webp';
      }

      const q = quality / 100;
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setError('Image generation failed.');
            setIsProcessing(false);
            return;
          }
          const resUrl = URL.createObjectURL(blob);
          setResultUrl(resUrl);
          setResultSize(blob.size);
          setIsProcessing(false);
        },
        mimeType,
        mimeType === 'image/png' ? undefined : q
      );
    } catch (err: any) {
      setError(err?.message || 'An error occurred while processing the image.');
      setIsProcessing(false);
    }
  };

  // Color picker on canvas click
  const handleCanvasClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (tool.slug !== 'color-picker' || !previewUrl) return;

    const img = e.currentTarget;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0);

    const rect = img.getBoundingClientRect();
    const scaleX = img.naturalWidth / rect.width;
    const scaleY = img.naturalHeight / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const r = pixel[0];
    const g = pixel[1];
    const b = pixel[2];

    const hex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    const rgb = `rgb(${r}, ${g}, ${b})`;

    // Convert to HSL
    const rNorm = r / 255;
    const gNorm = g / 255;
    const bNorm = b / 255;
    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    let h = 0, s = 0, l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
        case gNorm: h = (bNorm - rNorm) / d + 2; break;
        case bNorm: h = (rNorm - gNorm) / d + 4; break;
      }
      h /= 6;
    }

    const hsl = `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
    setPickedColor({ hex, rgb, hsl });
  };

  const handleWidthChange = (val: number) => {
    setWidth(val);
    if (keepAspect && origWidth > 0) {
      setHeight(Math.round(val * (origHeight / origWidth)));
    }
  };

  const handleHeightChange = (val: number) => {
    setHeight(val);
    if (keepAspect && origHeight > 0) {
      setWidth(Math.round(val * (origWidth / origHeight)));
    }
  };

  const handleScaleChange = (percent: number) => {
    setScalePercent(percent);
    setWidth(Math.round((origWidth * percent) / 100));
    setHeight(Math.round((origHeight * percent) / 100));
  };

  const resetAll = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResultUrl(null);
    setResultSize(0);
    setError(null);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPickedColor(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getSavings = () => {
    if (!selectedFile || resultSize === 0) return null;
    const diff = selectedFile.size - resultSize;
    const percent = Math.round((diff / selectedFile.size) * 100);
    return {
      bytes: diff,
      percent,
      isReduction: diff > 0,
    };
  };

  const savings = getSavings();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Upload Box */}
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
            transition: 'border-color var(--transition-fast)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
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
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>

          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              Click to upload or drag & drop image
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Supports JPG, PNG, WebP, GIF, SVG (up to 50MB)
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
              backgroundColor: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.2)',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Processed 100% on your device
          </div>
        </div>
      ) : (
        /* Workspace */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Top Bar Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                {selectedFile.name}
              </span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                {(selectedFile.size / 1024).toFixed(1)} KB
              </span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                {origWidth} × {origHeight} px
              </span>
            </div>

            <button onClick={resetAll} className="btn btn-secondary" style={{ fontSize: 13, padding: '6px 14px' }}>
              Choose Another Image
            </button>
          </div>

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
            {/* Image Compressor Controls */}
            {tool.slug === 'image-compressor' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                    Compression Quality: {quality}%
                  </label>
                  <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    {quality > 85 ? 'High Quality (Larger size)' : quality > 60 ? 'Balanced' : 'High Compression (Smaller size)'}
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                />
              </div>
            )}

            {/* Image Resizer Controls */}
            {tool.slug === 'image-resizer' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[25, 50, 75, 100, 150, 200].map((p) => (
                    <button
                      key={p}
                      onClick={() => handleScaleChange(p)}
                      className={`btn ${scalePercent === p ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '4px 10px', fontSize: 12, borderRadius: 'var(--radius-sm)' }}
                    >
                      {p}%
                    </button>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Width (px)
                    </label>
                    <input
                      type="number"
                      value={width}
                      onChange={(e) => handleWidthChange(Number(e.target.value))}
                      className="input"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Height (px)
                    </label>
                    <input
                      type="number"
                      value={height}
                      onChange={(e) => handleHeightChange(Number(e.target.value))}
                      className="input"
                    />
                  </div>
                </div>

                <label className="checkbox-wrapper" style={{ fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={keepAspect}
                    onChange={(e) => setKeepAspect(e.target.checked)}
                  />
                  <span>Lock Aspect Ratio</span>
                </label>
              </div>
            )}

            {/* Image Rotator Controls - Centered */}
            {tool.slug === 'image-rotator' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                <button
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                  className="btn btn-secondary"
                  style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                  Rotate Left 90°
                </button>
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="btn btn-secondary"
                  style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="23 4 23 10 17 10" />
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                  </svg>
                  Rotate Right 90°
                </button>
                <button
                  onClick={() => setFlipH((f) => !f)}
                  className={`btn ${flipH ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="7 8 3 12 7 16" />
                    <polyline points="17 8 21 12 17 16" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                  </svg>
                  Flip Horizontal
                </button>
                <button
                  onClick={() => setFlipV((f) => !f)}
                  className={`btn ${flipV ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="8 7 12 3 16 7" />
                    <polyline points="8 17 12 21 16 17" />
                    <line x1="12" y1="3" x2="12" y2="21" />
                  </svg>
                  Flip Vertical
                </button>
              </div>
            )}

            {/* PNG/WebP to JPG background color */}
            {(tool.slug === 'png-to-jpg' || tool.slug === 'webp-to-jpg') && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Background Color for Transparency:</label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', cursor: 'pointer', border: 'none' }}
                />
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontFamily: 'monospace' }}>
                  {bgColor}
                </span>
              </div>
            )}

            {/* Action Button - Centered */}
            {tool.slug !== 'image-metadata' && tool.slug !== 'color-picker' && (
              <button
                onClick={processImage}
                disabled={isProcessing}
                className="btn btn-primary"
                style={{ padding: '12px 28px', fontSize: 14, alignSelf: 'center' }}
              >
                {isProcessing ? 'Processing Image...' : `Run ${tool.name}`}
              </button>
            )}
          </div>

          {/* Color Picker Inspector */}
          {tool.slug === 'color-picker' && (
            <div className="card" style={{ padding: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                Click anywhere on the preview image below to sample a color:
              </div>
              {pickedColor ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                  <div
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: pickedColor.hex,
                      border: '2px solid var(--color-border)',
                    }}
                  />
                  <div style={{ display: 'flex', gap: 12 }}>
                    {['hex', 'rgb', 'hsl'].map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => navigator.clipboard.writeText(pickedColor[fmt as keyof typeof pickedColor])}
                        className="btn btn-secondary"
                        style={{ fontSize: 12, fontFamily: 'monospace' }}
                      >
                        Copy {fmt.toUpperCase()}: {pickedColor[fmt as keyof typeof pickedColor]}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  No color picked yet. Click on the image.
                </div>
              )}
            </div>
          )}

          {/* Metadata Display */}
          {tool.slug === 'image-metadata' && (
            <div className="card" style={{ padding: 24 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 16px 0' }}>Image Metadata</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                {Object.entries(metadata).map(([k, v]) => (
                  <div key={k} style={{ padding: 12, borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-bg-alt)' }}>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{k}</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)', marginTop: 4 }}>
                      {String(v)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Image Previews Side-by-Side */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
            {/* Original Preview */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Original Image</span>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--color-bg-alt)',
                  borderRadius: 'var(--radius-md)',
                  minHeight: 260,
                  overflow: 'hidden',
                  cursor: tool.slug === 'color-picker' ? 'crosshair' : 'default',
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    onClick={handleCanvasClick}
                    style={{
                      maxWidth: '100%',
                      maxHeight: 380,
                      objectFit: 'contain',
                      transform: tool.slug === 'image-rotator' ? `rotate(${rotation}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})` : undefined,
                    }}
                  />
                )}
              </div>
            </div>

            {/* Result Preview & Download */}
            {resultUrl && (
              <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-success)' }}>
                    Processed Result
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                      {(resultSize / 1024).toFixed(1)} KB
                    </span>
                    {savings && savings.isReduction && (
                      <span className="badge" style={{ backgroundColor: 'rgba(22, 163, 74, 0.15)', color: 'var(--color-success)' }}>
                        -{savings.percent}% Saved
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'var(--color-bg-alt)',
                    borderRadius: 'var(--radius-md)',
                    minHeight: 260,
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={resultUrl}
                    alt="Result"
                    style={{
                      maxWidth: '100%',
                      maxHeight: 380,
                      objectFit: 'contain',
                    }}
                  />
                </div>

                <a
                  href={resultUrl}
                  download={`toolbari-${selectedFile.name.replace(/\.[^/.]+$/, '')}-output`}
                  className="btn btn-primary"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '12px',
                    fontSize: 14,
                    textDecoration: 'none',
                    marginTop: 8,
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Download Output Image
                </a>
              </div>
            )}
          </div>
        </div>
      )}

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
