'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { SupportButton } from '@/components/workbench/SupportButton';

interface SvgToolsProps {
  tool: ToolDefinition;
}

export function SvgTools({ tool }: SvgToolsProps) {
  const [svgContent, setSvgContent] = useState<string>('');
  const [optimizedSvg, setOptimizedSvg] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [scale, setScale] = useState<number>(2);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [transparentBg, setTransparentBg] = useState<boolean>(true);
  const [rasterUrl, setRasterUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Favicon generator state
  const [favicons, setFavicons] = useState<{ size: number; url: string }[]>([]);

  // Color palette state
  const [palette, setPalette] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    setRasterUrl(null);
    setFavicons([]);
    setPalette([]);

    if (tool.slug === 'color-palette-extractor' || tool.slug === 'favicon-generator') {
      const reader = new FileReader();
      if (file.type.includes('svg')) {
        reader.onload = (ev) => {
          const text = ev.target?.result as string;
          setSvgContent(text);
          if (tool.slug === 'color-palette-extractor') extractPaletteFromSvg(text);
        };
        reader.readAsText(file);
      } else {
        // Bitmap image for palette or favicon
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          if (tool.slug === 'color-palette-extractor') extractPaletteFromImage(img);
          if (tool.slug === 'favicon-generator') generateFaviconsFromImage(img);
        };
        img.src = url;
      }
    } else {
      // SVG text
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        setSvgContent(text);
      };
      reader.readAsText(file);
    }
  };

  // Convert SVG to PNG or JPG
  const convertSvg = async () => {
    if (!svgContent) return;
    setError(null);

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgContent, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (!svgEl) throw new Error('Invalid SVG markup.');

      const viewBox = svgEl.getAttribute('viewBox')?.split(/\s+|,/).map(Number);
      let w = parseFloat(svgEl.getAttribute('width') || '');
      let h = parseFloat(svgEl.getAttribute('height') || '');

      if ((!w || !h) && viewBox && viewBox.length === 4) {
        w = viewBox[2];
        h = viewBox[3];
      }
      if (!w || !h) {
        w = 800;
        h = 800;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Failed to create canvas context.');

      if (tool.slug === 'svg-to-jpg' || !transparentBg) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Failed to render SVG onto canvas.'));
        img.src = url;
      });

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const mime = tool.slug === 'svg-to-jpg' ? 'image/jpeg' : 'image/png';
      canvas.toBlob((b) => {
        if (!b) return;
        setRasterUrl(URL.createObjectURL(b));
      }, mime, 0.95);
    } catch (err: any) {
      setError(err?.message || 'Failed to convert SVG.');
    }
  };

  // Optimize SVG
  const optimizeSvg = () => {
    if (!svgContent) return;
    try {
      let cleaned = svgContent
        // Strip XML comments
        .replace(/<!--[\s\S]*?-->/g, '')
        // Strip metadata and doctype
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        // Strip editor metadata tags (inkscape, sodipodi, sketch, etc)
        .replace(/<(?:metadata|rdf:RDF)[\s\S]*?<\/(?:metadata|rdf:RDF)>/gi, '')
        // Remove empty lines and redundant whitespace
        .replace(/\s+/g, ' ')
        .replace(/> </g, '><')
        .trim();

      setOptimizedSvg(cleaned);
    } catch (err: any) {
      setError('Optimization failed: ' + err.message);
    }
  };

  // Extract color palette from image canvas
  const extractPaletteFromImage = (img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0, 100, 100);
    const data = ctx.getImageData(0, 0, 100, 100).data;

    const colors: Record<string, number> = {};
    for (let i = 0; i < data.length; i += 16) {
      const r = Math.round(data[i] / 32) * 32;
      const g = Math.round(data[i + 1] / 32) * 32;
      const b = Math.round(data[i + 2] / 32) * 32;
      const hex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
      colors[hex] = (colors[hex] || 0) + 1;
    }

    const sorted = Object.entries(colors)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([hex]) => hex);

    setPalette(sorted);
  };

  const extractPaletteFromSvg = (svgText: string) => {
    const hexRegex = /#(?:[0-9a-fA-F]{3}){1,2}\b/g;
    const matches = Array.from(new Set(svgText.match(hexRegex) || []));
    setPalette(matches.slice(0, 10));
  };

  // Generate favicons
  const generateFaviconsFromImage = (img: HTMLImageElement) => {
    const sizes = [16, 32, 48, 180];
    const generated: { size: number; url: string }[] = [];

    sizes.forEach((s) => {
      const canvas = document.createElement('canvas');
      canvas.width = s;
      canvas.height = s;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, s, s);
        canvas.toBlob((b) => {
          if (b) {
            generated.push({ size: s, url: URL.createObjectURL(b) });
            if (generated.length === sizes.length) {
              setFavicons([...generated.sort((a, b) => a.size - b.size)]);
            }
          }
        }, 'image/png');
      }
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Upload Zone */}
      {!svgContent && !rasterUrl && favicons.length === 0 && palette.length === 0 ? (
        <div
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
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={tool.slug === 'favicon-generator' || tool.slug === 'color-palette-extractor' ? 'image/*,.svg' : '.svg,image/svg+xml'}
            onChange={handleFileUpload}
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
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              Select file to inspect & process
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Supports SVG and image files
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Action Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{fileName || 'Loaded Asset'}</span>
            <button
              onClick={() => {
                setSvgContent('');
                setOptimizedSvg('');
                setRasterUrl(null);
                setFavicons([]);
                setPalette([]);
                setError(null);
              }}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              Reset
            </button>
          </div>

          {/* SVG Optimizer View */}
          {tool.slug === 'svg-optimizer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <button onClick={optimizeSvg} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                Run SVG Optimization
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                <div className="card" style={{ padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                    Original ({new Blob([svgContent]).size} bytes)
                  </div>
                  <textarea
                    readOnly
                    value={svgContent}
                    className="input"
                    style={{ height: 260, fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
                  />
                </div>

                {optimizedSvg && (
                  <div className="card" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-success)' }}>
                        Optimized ({new Blob([optimizedSvg]).size} bytes)
                      </span>
                      <button
                        onClick={() => navigator.clipboard.writeText(optimizedSvg)}
                        className="btn btn-secondary"
                        style={{ fontSize: 12, padding: '4px 8px' }}
                      >
                        Copy SVG
                      </button>
                    </div>
                    <textarea
                      readOnly
                      value={optimizedSvg}
                      className="input"
                      style={{ height: 260, fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SVG to PNG / JPG View */}
          {(tool.slug === 'svg-to-png' || tool.slug === 'svg-to-jpg') && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Scale Multiplier:</label>
                {[1, 2, 4, 8].map((s) => (
                  <button
                    key={s}
                    onClick={() => setScale(s)}
                    className={`btn ${scale === s ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '4px 10px', fontSize: 12 }}
                  >
                    {s}x ({s === 1 ? 'Standard' : s === 2 ? 'Retina' : 'Ultra HD'})
                  </button>
                ))}
              </div>

              {tool.slug === 'svg-to-jpg' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Background Color:</label>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    style={{ width: 32, height: 32, border: 'none', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: 12, fontFamily: 'monospace' }}>{bgColor}</span>
                </div>
              )}

              <button onClick={convertSvg} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                Render & Convert
              </button>

              {rasterUrl && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                  <img
                    src={rasterUrl}
                    alt="Converted output"
                    style={{ maxWidth: 400, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}
                  />
                  <ResultPanel
                    downloadUrl={rasterUrl}
                    filename={`converted-${scale}x.${tool.slug === 'svg-to-jpg' ? 'jpg' : 'png'}`}
                    downloadLabel="Download Raster Image"
                  />
                </div>
              )}
            </div>
          )}

          {/* Favicon Generator View */}
          {tool.slug === 'favicon-generator' && favicons.length > 0 && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Generated Favicon Sizes</h3>
                <SupportButton />
              </div>
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                {favicons.map((fav) => (
                  <div
                    key={fav.size}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-alt)',
                    }}
                  >
                    <img src={fav.url} alt={`${fav.size}x${fav.size}`} width={fav.size} height={fav.size} />
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{fav.size}×{fav.size}</span>
                    <a
                      href={fav.url}
                      download={`favicon-${fav.size}x${fav.size}.png`}
                      className="btn btn-secondary"
                      style={{ fontSize: 11, padding: '2px 8px', textDecoration: 'none' }}
                    >
                      Download
                    </a>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>HTML Meta Tags:</div>
                <pre
                  style={{
                    padding: 12,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-bg-alt)',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    overflowX: 'auto',
                  }}
                >
                  {`<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`}
                </pre>
              </div>
            </div>
          )}

          {/* Color Palette View */}
          {tool.slug === 'color-palette-extractor' && palette.length > 0 && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Extracted Dominant Palette</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
                {palette.map((color) => (
                  <div
                    key={color}
                    onClick={() => navigator.clipboard.writeText(color)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    <div style={{ height: 80, backgroundColor: color }} />
                    <div style={{ padding: '8px 12px', fontSize: 13, fontFamily: 'monospace', fontWeight: 600, textAlign: 'center' }}>
                      {color}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SVG Viewer View */}
          {tool.slug === 'svg-viewer' && svgContent && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Live SVG Rendering:</div>
              <div
                style={{
                  padding: 24,
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-alt)',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  minHeight: 250,
                }}
                dangerouslySetInnerHTML={{ __html: svgContent }}
              />
              <button
                onClick={() => navigator.clipboard.writeText(svgContent)}
                className="btn btn-secondary"
                style={{ alignSelf: 'flex-start', fontSize: 13 }}
              >
                Copy Raw SVG
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', backgroundColor: 'rgba(220, 38, 38, 0.1)', color: 'var(--color-error)', fontSize: 14 }}>
          {error}
        </div>
      )}
    </div>
  );
}
