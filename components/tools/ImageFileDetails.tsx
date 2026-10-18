'use client';

import React, { useState, useEffect } from 'react';
import exifr from 'exifr';
import { Copy, Check, AlertTriangle, Image as ImageIcon } from 'lucide-react';

interface ImageFileDetailsProps {
  file: File;
}

interface ImageDetailsData {
  fileName: string;
  fileSizeHuman: string;
  fileSizeBytes: number;
  mimeType: string;
  format: string;
  dimensions: string;
  aspectRatio: string;
  megapixels: string | null;
  isSvg: boolean;
  svgViewBox: string | null;
  svgWidth: string | null;
  svgHeight: string | null;
  colorMode: string;
  hasTransparency: 'Yes' | 'No' | 'N/A';
  lastModified: string;
  exif: {
    makeModel: string | null;
    dateTaken: string | null;
    orientation: string | null;
    hasGps: boolean;
  } | null;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

function calculateAspectRatio(width: number, height: number): string {
  if (!width || !height) return 'N/A';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(width), Math.round(height));
  const rw = Math.round(width) / d;
  const rh = Math.round(height) / d;

  // Recognizable common aspect ratios
  const ratio = width / height;
  if (Math.abs(ratio - 16 / 9) < 0.02) return '16:9';
  if (Math.abs(ratio - 9 / 16) < 0.02) return '9:16';
  if (Math.abs(ratio - 4 / 3) < 0.02) return '4:3';
  if (Math.abs(ratio - 3 / 2) < 0.02) return '3:2';
  if (Math.abs(ratio - 1) < 0.01) return '1:1';
  if (Math.abs(ratio - 21 / 9) < 0.03) return '21:9';
  if (Math.abs(ratio - 5 / 4) < 0.02) return '5:4';

  if (rw <= 20 && rh <= 20) return `${rw}:${rh}`;
  return `${ratio.toFixed(2)}:1`;
}

export function ImageFileDetails({ file }: ImageFileDetailsProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<ImageDetailsData | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function extractDetails() {
      setLoading(true);
      setError(null);
      setDetails(null);

      try {
        const isSvg =
          file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
        const rawExt = file.name.split('.').pop()?.toUpperCase() || 'UNKNOWN';
        const formatName = isSvg
          ? 'SVG (Scalable Vector Graphics)'
          : rawExt === 'JPEG' || rawExt === 'JPG'
          ? 'JPEG'
          : rawExt === 'PNG'
          ? 'PNG'
          : rawExt === 'WEBP'
          ? 'WebP'
          : rawExt === 'GIF'
          ? 'GIF'
          : rawExt === 'AVIF'
          ? 'AVIF'
          : rawExt === 'BMP'
          ? 'BMP'
          : file.type ? file.type.replace('image/', '').toUpperCase() : rawExt;

        let width = 0;
        let height = 0;
        let svgViewBox: string | null = null;
        let svgWidth: string | null = null;
        let svgHeight: string | null = null;
        let hasTransparency: 'Yes' | 'No' | 'N/A' = 'N/A';
        let colorMode = '8-bit sRGB';

        if (isSvg) {
          const text = await file.text();
          const parser = new DOMParser();
          const doc = parser.parseFromString(text, 'image/svg+xml');
          const parserError = doc.querySelector('parsererror');
          if (parserError) {
            throw new Error('Invalid or corrupted SVG file.');
          }
          const svgEl = doc.querySelector('svg');
          if (!svgEl) {
            throw new Error('No <svg> root element found in document.');
          }

          svgViewBox = svgEl.getAttribute('viewBox') || 'None';
          svgWidth = svgEl.getAttribute('width') || 'auto';
          svgHeight = svgEl.getAttribute('height') || 'auto';
          hasTransparency = 'Yes';
          colorMode = 'Vector (Resolution-Independent)';
        } else {
          // Read pixel dimensions
          const url = URL.createObjectURL(file);
          const img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Corrupted or unsupported image file.'));
            img.src = url;
          });
          URL.revokeObjectURL(url);

          width = img.naturalWidth;
          height = img.naturalHeight;

          if (width === 0 || height === 0) {
            throw new Error('Unable to read valid image dimensions.');
          }

          // Check transparency for raster formats that support alpha
          if (file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif') {
            try {
              const canvas = document.createElement('canvas');
              const sampleW = Math.min(240, width);
              const sampleH = Math.min(240, height);
              canvas.width = sampleW;
              canvas.height = sampleH;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, sampleW, sampleH);
                const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
                let foundAlpha = false;
                for (let i = 3; i < data.length; i += 4) {
                  if (data[i] < 250) {
                    foundAlpha = true;
                    break;
                  }
                }
                hasTransparency = foundAlpha ? 'Yes' : 'No';
                colorMode = foundAlpha ? '8-bit RGBA (32-bit color)' : '8-bit sRGB (24-bit color)';
              }
            } catch {
              hasTransparency = 'N/A';
            }
          } else if (file.type === 'image/jpeg' || file.type === 'image/bmp') {
            hasTransparency = 'No';
            colorMode = '8-bit sRGB (24-bit color)';
          }
        }

        // Read EXIF for JPEG / TIFF / WebP
        let exifData: ImageDetailsData['exif'] = null;
        if (
          file.type === 'image/jpeg' ||
          file.name.toLowerCase().endsWith('.jpg') ||
          file.name.toLowerCase().endsWith('.jpeg') ||
          file.type === 'image/webp'
        ) {
          try {
            const rawExif = await exifr.parse(file, {
              tiff: true,
              exif: true,
              gps: true,
              pick: ['Make', 'Model', 'DateTimeOriginal', 'CreateDate', 'Orientation', 'latitude', 'longitude', 'GPSLatitude'],
            });

            if (rawExif) {
              const make = rawExif.Make ? String(rawExif.Make).trim() : '';
              const model = rawExif.Model ? String(rawExif.Model).trim() : '';
              const makeModel = make || model ? [make, model].filter(Boolean).join(' ') : null;

              const dateRaw = rawExif.DateTimeOriginal || rawExif.CreateDate;
              let dateTaken: string | null = null;
              if (dateRaw) {
                dateTaken = dateRaw instanceof Date ? dateRaw.toLocaleString() : String(dateRaw);
              }

              const orientation = rawExif.Orientation ? String(rawExif.Orientation) : null;
              const hasGps = Boolean(
                rawExif.latitude !== undefined ||
                rawExif.longitude !== undefined ||
                rawExif.GPSLatitude !== undefined
              );

              exifData = {
                makeModel,
                dateTaken,
                orientation,
                hasGps,
              };
            }
          } catch {
            // Ignore EXIF parsing failures on header-less images
          }
        }

        const megapixels = !isSvg && width > 0 && height > 0
          ? ((width * height) / 1000000).toFixed(1) + ' MP'
          : null;

        const data: ImageDetailsData = {
          fileName: file.name,
          fileSizeHuman: formatBytes(file.size),
          fileSizeBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
          format: formatName,
          dimensions: isSvg ? 'Vector Graphic' : `${width} × ${height} px`,
          aspectRatio: isSvg ? 'Vector ViewBox' : calculateAspectRatio(width, height),
          megapixels,
          isSvg,
          svgViewBox,
          svgWidth,
          svgHeight,
          colorMode,
          hasTransparency,
          lastModified: file.lastModified
            ? new Date(file.lastModified).toLocaleString()
            : 'Not available',
          exif: exifData,
        };

        if (!cancelled) {
          setDetails(data);
          setLoading(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Failed to read image properties.');
          setLoading(false);
        }
      }
    }

    extractDetails();

    return () => {
      cancelled = true;
    };
  }, [file]);

  const handleCopyDetails = () => {
    if (!details) return;

    let text = `FILE DETAILS: ${details.fileName}\n`;
    text += `• File Size: ${details.fileSizeHuman} (${details.fileSizeBytes.toLocaleString()} bytes)\n`;
    text += `• Format: ${details.format} (${details.mimeType})\n`;
    if (details.isSvg) {
      text += `• ViewBox: ${details.svgViewBox || 'N/A'}\n`;
      text += `• Dimensions: ${details.svgWidth || 'auto'} × ${details.svgHeight || 'auto'}\n`;
    } else {
      text += `• Dimensions: ${details.dimensions}\n`;
      text += `• Aspect Ratio: ${details.aspectRatio}\n`;
      if (details.megapixels) text += `• Resolution: ${details.megapixels}\n`;
    }
    text += `• Color Mode: ${details.colorMode}\n`;
    text += `• Transparency: ${details.hasTransparency}\n`;
    text += `• Last Modified: ${details.lastModified}\n`;

    if (details.exif) {
      text += `• Camera: ${details.exif.makeModel || 'Not recorded'}\n`;
      text += `• Date Taken: ${details.exif.dateTaken || 'Not recorded'}\n`;
      text += `• GPS Data Present: ${details.exif.hasGps ? 'Yes' : 'No'}\n`;
    }

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div
        className="card"
        style={{
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ width: 140, height: 20, backgroundColor: 'var(--color-bg-alt)', borderRadius: 4 }} />
          <div style={{ width: 90, height: 28, backgroundColor: 'var(--color-bg-alt)', borderRadius: 4 }} />
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                height: 52,
                backgroundColor: 'var(--color-bg-alt)',
                borderRadius: 'var(--radius-sm)',
                opacity: 0.6,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: '16px 20px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'rgba(220, 38, 38, 0.08)',
          border: '1px solid rgba(220, 38, 38, 0.25)',
          color: 'var(--color-error)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          fontSize: 13,
        }}
      >
        <AlertTriangle size={18} strokeWidth={2} style={{ flexShrink: 0 }} />
        <div>
          <strong>Unable to read image details:</strong> {error}
        </div>
      </div>
    );
  }

  if (!details) return null;

  return (
    <div
      className="card"
      style={{
        padding: '22px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          borderBottom: '1px solid var(--color-border)',
          paddingBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ImageIcon size={20} style={{ color: 'var(--color-accent)' }} />
          <h3
            style={{
              fontSize: 16,
              fontWeight: 700,
              fontFamily: 'var(--font-heading)',
              color: 'var(--color-text)',
              margin: 0,
            }}
          >
            File Details
          </h3>
          <span
            style={{
              fontSize: 12,
              fontFamily: 'var(--font-mono)',
              color: 'var(--color-text-secondary)',
            }}
          >
            {details.fileName}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyDetails}
          className="btn btn-secondary btn-sm"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            padding: '5px 12px',
          }}
        >
          {copied ? <Check size={14} color="var(--color-success)" /> : <Copy size={14} />}
          <span>{copied ? 'Copied Details' : 'Copy Details'}</span>
        </button>
      </div>

      {/* Grid of properties */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 12,
        }}
      >
        {/* File Size */}
        <div
          title={`${details.fileSizeBytes.toLocaleString()} bytes`}
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            File Size
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
            {details.fileSizeHuman}
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)', marginTop: 1 }}>
            {details.fileSizeBytes.toLocaleString()} bytes
          </div>
        </div>

        {/* Format & MIME */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Format & MIME Type
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2 }}>
            {details.format}
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)', marginTop: 1 }}>
            {details.mimeType}
          </div>
        </div>

        {/* Dimensions or SVG info */}
        {details.isSvg ? (
          <>
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                SVG ViewBox
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                {details.svgViewBox || 'Not set'}
              </div>
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Width / Height Attributes
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                {details.svgWidth || 'auto'} × {details.svgHeight || 'auto'}
              </div>
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Dimensions
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                {details.dimensions}
              </div>
              {details.megapixels && (
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)', marginTop: 1 }}>
                  {details.megapixels}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Aspect Ratio
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                {details.aspectRatio}
              </div>
            </div>
          </>
        )}

        {/* Color Mode */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Color Mode & Depth
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginTop: 2 }}>
            {details.colorMode}
          </div>
        </div>

        {/* Has Transparency */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Transparency
          </div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: details.hasTransparency === 'Yes' ? 'var(--color-success)' : 'var(--color-text)',
              marginTop: 2,
            }}
          >
            {details.hasTransparency === 'Yes' ? 'Yes (Alpha Channel)' : details.hasTransparency === 'No' ? 'No (Opaque)' : 'Not available'}
          </div>
        </div>

        {/* Last Modified */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Last Modified Date
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text)', marginTop: 2 }}>
            {details.lastModified}
          </div>
        </div>
      </div>

      {/* EXIF Details (if present) */}
      {details.exif && (
        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
            Camera & EXIF Metadata
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 12,
            }}
          >
            {details.exif.makeModel && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Camera</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{details.exif.makeModel}</div>
              </div>
            )}

            {details.exif.dateTaken && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Date Taken</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{details.exif.dateTaken}</div>
              </div>
            )}

            <div
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>GPS Location Data</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2, color: details.exif.hasGps ? 'var(--color-warning)' : 'var(--color-text-muted)' }}>
                {details.exif.hasGps ? 'Present in EXIF' : 'None detected'}
              </div>
            </div>
          </div>

          {details.exif.hasGps && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(234, 88, 12, 0.08)',
                border: '1px solid rgba(234, 88, 12, 0.25)',
                fontSize: 12,
                color: 'var(--color-accent-text, #C2410C)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>
                <strong>Privacy Note:</strong> GPS location data is embedded in this file and will be preserved in output files unless stripped. Coordinates are hidden for privacy.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
