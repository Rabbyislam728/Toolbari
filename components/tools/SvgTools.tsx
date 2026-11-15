'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { ToolDefinition } from '@/config/tools';
import JSZip from 'jszip';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { SupportButton } from '@/components/workbench/SupportButton';
import { Download, Copy, Check, FileJson, FileCode, Image as ImageIcon } from 'lucide-react';

interface SvgToolsProps {
  tool: ToolDefinition;
}

interface FaviconItem {
  size: number;
  url: string;
  blob: Blob;
  filename: string;
  label: string;
  purpose: string;
  htmlTag: string;
}

interface SvgFaviconItem {
  url: string;
  blob: Blob;
  filename: string;
  content: string;
  purpose: string;
  htmlTag: string;
}

interface CsvMetadataItem {
  url: string;
  blob: Blob;
  filename: string;
  content: string;
}

const FAVICON_SPECS = [
  {
    size: 16,
    filename: 'favicon-16x16.png',
    label: '16×16',
    purpose: 'Classic browser tab icon',
    htmlTag: '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
  },
  {
    size: 32,
    filename: 'favicon-32x32.png',
    label: '32×32',
    purpose: 'Retina / High-DPI browser tab',
    htmlTag: '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
  },
  {
    size: 48,
    filename: 'favicon-48x48.png',
    label: '48×48',
    purpose: 'Windows desktop shortcut / taskbar',
    htmlTag: '<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">',
  },
  {
    size: 180,
    filename: 'apple-touch-icon.png',
    label: '180×180',
    purpose: 'Apple iOS home screen touch icon',
    htmlTag: '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
  },
  {
    size: 192,
    filename: 'android-chrome-192x192.png',
    label: '192×192',
    purpose: 'Android Chrome / PWA home screen icon',
    htmlTag: '<link rel="icon" type="image/png" sizes="192x192" href="/android-chrome-192x192.png">',
  },
  {
    size: 512,
    filename: 'android-chrome-512x512.png',
    label: '512×512',
    purpose: 'PWA splash screen / high-resolution display',
    htmlTag: '<link rel="icon" type="image/png" sizes="512x512" href="/android-chrome-512x512.png">',
  },
];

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
  const [favicons, setFavicons] = useState<FaviconItem[]>([]);
  const [svgFavicon, setSvgFavicon] = useState<SvgFaviconItem | null>(null);
  const [csvMetadata, setCsvMetadata] = useState<CsvMetadataItem | null>(null);
  const [isGeneratingFavicons, setIsGeneratingFavicons] = useState<boolean>(false);
  const [copiedTags, setCopiedTags] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);

  // Color palette state
  const [palette, setPalette] = useState<string[]>([]);
  const [copiedColor, setCopiedColor] = useState<string | null>(null);
  const [copiedPaletteAll, setCopiedPaletteAll] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean up object URLs on unmount or file reset
  useEffect(() => {
    return () => {
      if (rasterUrl) URL.revokeObjectURL(rasterUrl);
      favicons.forEach((f) => URL.revokeObjectURL(f.url));
      if (svgFavicon) URL.revokeObjectURL(svgFavicon.url);
      if (csvMetadata) URL.revokeObjectURL(csvMetadata.url);
    };
  }, [favicons, svgFavicon, csvMetadata, rasterUrl]);

  const clearFaviconState = () => {
    favicons.forEach((f) => URL.revokeObjectURL(f.url));
    setFavicons([]);
    if (svgFavicon) URL.revokeObjectURL(svgFavicon.url);
    setSvgFavicon(null);
    if (csvMetadata) URL.revokeObjectURL(csvMetadata.url);
    setCsvMetadata(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    if (rasterUrl) URL.revokeObjectURL(rasterUrl);
    setRasterUrl(null);
    clearFaviconState();
    setPalette([]);

    const isSvgFile =
      file.type.includes('svg') ||
      file.name.toLowerCase().endsWith('.svg');

    if (tool.slug === 'favicon-generator') {
      if (isSvgFile) {
        // Read SVG content, validate markup, create SVG favicon and rasterize PNG sizes
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const text = ev.target?.result as string;
            setSvgContent(text);

            const parser = new DOMParser();
            const doc = parser.parseFromString(text, 'image/svg+xml');
            const parserError = doc.querySelector('parsererror');
            if (parserError) {
              throw new Error('Invalid SVG markup: ' + (parserError.textContent || 'syntax error.'));
            }
            const svgEl = doc.querySelector('svg');
            if (!svgEl) {
              throw new Error('Invalid SVG markup: Missing root <svg> element.');
            }

            // Ensure valid namespace and dimensions
            if (!svgEl.getAttribute('xmlns')) {
              svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            }

            const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
              generateFaviconBundle(img, text);
              URL.revokeObjectURL(url);
            };
            img.onerror = () => {
              URL.revokeObjectURL(url);
              setError('Failed to render SVG onto canvas. Please verify the SVG contents.');
            };
            img.src = url;
          } catch (err: any) {
            setError(err?.message || 'Failed to process uploaded SVG file.');
          }
        };
        reader.onerror = () => setError('Failed to read the selected file.');
        reader.readAsText(file);
      } else {
        // Bitmap image for Favicon Generator
        if (!file.type.startsWith('image/')) {
          setError('Please upload a valid image file (PNG, JPG, WebP, SVG, etc.).');
          return;
        }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          generateFaviconBundle(img);
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          setError('Failed to load image file. The file may be corrupt.');
        };
        img.src = url;
      }
    } else if (tool.slug === 'color-palette-extractor') {
      const reader = new FileReader();
      if (isSvgFile) {
        reader.onload = (ev) => {
          const text = ev.target?.result as string;
          setSvgContent(text);
          extractPaletteFromSvg(text);
        };
        reader.readAsText(file);
      } else {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          extractPaletteFromImage(img);
          URL.revokeObjectURL(url);
        };
        img.src = url;
      }
    } else {
      // SVG text for optimizer, converter, viewer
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

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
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

  // Export Palette as PNG Swatch Image
  const exportPaletteImage = () => {
    if (palette.length === 0) return;
    const canvas = document.createElement('canvas');
    const cols = palette.length;
    const swatchWidth = 140;
    const swatchHeight = 160;
    const padding = 32;
    const headerHeight = 70;
    const canvasWidth = Math.max(640, cols * swatchWidth + padding * 2);
    const canvasHeight = swatchHeight + headerHeight + padding * 2;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#18181D';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Title & subtitle
    ctx.fillStyle = '#F4F1EA';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Color Palette', padding, padding + 24);

    ctx.fillStyle = '#9E998E';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText(`Extracted ${palette.length} Dominant Colors • ToolBari`, padding, padding + 48);

    // Swatches
    const dynamicSwatchWidth = (canvasWidth - padding * 2) / cols;
    palette.forEach((color, i) => {
      const x = padding + i * dynamicSwatchWidth;
      const y = padding + headerHeight;
      const w = dynamicSwatchWidth - 10;
      const h = 100;

      // Color Box
      ctx.fillStyle = color;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, 8);
      } else {
        ctx.rect(x, y, w, h);
      }
      ctx.fill();

      // Border around swatch
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Hex Text
      ctx.fillStyle = '#F4F1EA';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillText(color.toUpperCase(), x + 2, y + h + 24);

      // Convert Hex to RGB
      const r = parseInt(color.slice(1, 3), 16) || 0;
      const g = parseInt(color.slice(3, 5), 16) || 0;
      const b = parseInt(color.slice(5, 7), 16) || 0;
      ctx.fillStyle = '#9E998E';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`rgb(${r},${g},${b})`, x + 2, y + h + 42);
    });

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName ? fileName.replace(/\.[^/.]+$/, '') : 'extracted'}-palette.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  // Export Palette as JSON File
  const exportPaletteJson = () => {
    if (palette.length === 0) return;
    const data = {
      paletteName: fileName ? fileName.replace(/\.[^/.]+$/, '') : 'Extracted Color Palette',
      totalColors: palette.length,
      colors: palette.map((hex) => {
        const r = parseInt(hex.slice(1, 3), 16) || 0;
        const g = parseInt(hex.slice(3, 5), 16) || 0;
        const b = parseInt(hex.slice(5, 7), 16) || 0;
        return {
          hex: hex.toUpperCase(),
          rgb: `rgb(${r}, ${g}, ${b})`,
          r,
          g,
          b,
        };
      }),
      source: 'ToolBari (https://www.toolbari.bond)',
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName ? fileName.replace(/\.[^/.]+$/, '') : 'palette'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Export Palette as CSS File
  const exportPaletteCss = () => {
    if (palette.length === 0) return;
    let css = `/* ToolBari Color Palette */\n:root {\n`;
    palette.forEach((color, idx) => {
      css += `  --color-${idx + 1}: ${color.toUpperCase()};\n`;
    });
    css += `}\n`;

    const blob = new Blob([css], { type: 'text/css' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName ? fileName.replace(/\.[^/.]+$/, '') : 'palette'}.css`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Copy all Hex values
  const copyAllPaletteHex = () => {
    if (palette.length === 0) return;
    navigator.clipboard.writeText(palette.map((c) => c.toUpperCase()).join(', '));
    setCopiedPaletteAll(true);
    setTimeout(() => setCopiedPaletteAll(false), 2000);
  };

  const handleCopySingleColor = (color: string) => {
    navigator.clipboard.writeText(color.toUpperCase());
    setCopiedColor(color);
    setTimeout(() => setCopiedColor(null), 1800);
  };

  // Comprehensive Favicon Generator (PNGs + SVG Favicon + CSV Metadata Manifest)
  const generateFaviconBundle = async (
    img: HTMLImageElement,
    existingSvgText?: string
  ) => {
    setIsGeneratingFavicons(true);
    setError(null);

    try {
      // 1. Generate PNG Favicons across all standard sizes
      const generatedPngs: FaviconItem[] = [];

      for (const spec of FAVICON_SPECS) {
        const canvas = document.createElement('canvas');
        canvas.width = spec.size;
        canvas.height = spec.size;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Center and square fit
        const scaleFactor = Math.min(spec.size / img.naturalWidth, spec.size / img.naturalHeight);
        const drawW = img.naturalWidth * scaleFactor;
        const drawH = img.naturalHeight * scaleFactor;
        const dx = (spec.size - drawW) / 2;
        const dy = (spec.size - drawH) / 2;

        ctx.drawImage(img, dx, dy, drawW, drawH);

        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((b) => resolve(b), 'image/png');
        });

        if (blob) {
          generatedPngs.push({
            size: spec.size,
            filename: spec.filename,
            label: spec.label,
            purpose: spec.purpose,
            htmlTag: spec.htmlTag,
            blob,
            url: URL.createObjectURL(blob),
          });
        }
      }

      // 2. Generate Valid SVG Favicon
      let finalSvgText = '';

      if (existingSvgText) {
        // Sanitize and ensure valid SVG markup with correct dimensions & viewBox
        const parser = new DOMParser();
        const doc = parser.parseFromString(existingSvgText, 'image/svg+xml');
        const svgEl = doc.querySelector('svg');

        if (!svgEl) {
          throw new Error('Invalid SVG markup: Missing root <svg> element.');
        }

        if (!svgEl.getAttribute('xmlns')) {
          svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        }

        let vb = svgEl.getAttribute('viewBox');
        let w = parseFloat(svgEl.getAttribute('width') || '');
        let h = parseFloat(svgEl.getAttribute('height') || '');

        if (!vb && w && h) {
          svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
        } else if (!vb) {
          svgEl.setAttribute('viewBox', '0 0 512 512');
        }

        if (!svgEl.getAttribute('width')) {
          svgEl.setAttribute('width', '512');
        }
        if (!svgEl.getAttribute('height')) {
          svgEl.setAttribute('height', '512');
        }

        const serializer = new XMLSerializer();
        finalSvgText = serializer.serializeToString(svgEl);
      } else {
        // Generate a vector SVG embedding the source image centered in a square viewBox
        const maxDim = Math.max(img.naturalWidth, img.naturalHeight);
        const svgDim = Math.min(512, Math.max(128, maxDim));

        const sCanvas = document.createElement('canvas');
        sCanvas.width = svgDim;
        sCanvas.height = svgDim;
        const sCtx = sCanvas.getContext('2d');

        if (!sCtx) {
          throw new Error('Failed to create canvas for SVG conversion.');
        }

        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';

        const scaleFactor = Math.min(svgDim / img.naturalWidth, svgDim / img.naturalHeight);
        const drawW = img.naturalWidth * scaleFactor;
        const drawH = img.naturalHeight * scaleFactor;
        const dx = (svgDim - drawW) / 2;
        const dy = (svgDim - drawH) / 2;

        sCtx.drawImage(img, dx, dy, drawW, drawH);
        const dataUrl = sCanvas.toDataURL('image/png');

        finalSvgText = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${svgDim}" height="${svgDim}" viewBox="0 0 ${svgDim} ${svgDim}">\n  <image width="${svgDim}" height="${svgDim}" href="${dataUrl}" />\n</svg>`;
      }

      const svgBlob = new Blob([finalSvgText], { type: 'image/svg+xml;charset=utf-8' });
      const svgItem: SvgFaviconItem = {
        filename: 'favicon.svg',
        blob: svgBlob,
        url: URL.createObjectURL(svgBlob),
        content: finalSvgText,
        purpose: 'Modern browsers scalable vector favicon',
        htmlTag: '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
      };

      // 3. Generate Valid RFC-4180 CSV Metadata Manifest
      const csvHeader = ['Filename', 'Size', 'Width', 'Height', 'Format', 'MIME_Type', 'Purpose', 'HTML_Tag'];

      const csvRows = [
        csvHeader,
        ...generatedPngs.map((p) => [
          p.filename,
          p.label,
          String(p.size),
          String(p.size),
          'PNG',
          'image/png',
          p.purpose,
          p.htmlTag,
        ]),
        [
          svgItem.filename,
          'Scalable',
          'Vector',
          'Vector',
          'SVG',
          'image/svg+xml',
          svgItem.purpose,
          svgItem.htmlTag,
        ],
      ];

      const escapeCsvField = (val: string): string => {
        if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };

      const csvString = csvRows.map((row) => row.map(escapeCsvField).join(',')).join('\r\n');
      const csvBlob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const csvItem: CsvMetadataItem = {
        filename: 'favicon-metadata.csv',
        blob: csvBlob,
        url: URL.createObjectURL(csvBlob),
        content: csvString,
      };

      setFavicons(generatedPngs);
      setSvgFavicon(svgItem);
      setCsvMetadata(csvItem);
      setIsGeneratingFavicons(false);
    } catch (err: any) {
      setError(err?.message || 'Favicon generation failed.');
      setIsGeneratingFavicons(false);
    }
  };

  // Bundle all assets into a downloadable ZIP archive
  const handleDownloadZip = async () => {
    if (favicons.length === 0 && !svgFavicon) return;
    setIsZipping(true);

    try {
      const zip = new JSZip();

      for (const fav of favicons) {
        zip.file(fav.filename, fav.blob);
      }
      if (svgFavicon) {
        zip.file(svgFavicon.filename, svgFavicon.blob);
      }
      if (csvMetadata) {
        zip.file(csvMetadata.filename, csvMetadata.blob);
      }

      const htmlSnippet = [
        svgFavicon ? svgFavicon.htmlTag : '',
        ...favicons.map((f) => f.htmlTag),
      ]
        .filter(Boolean)
        .join('\n');

      zip.file('favicon-html-tags.html', `<!-- ToolBari Favicon Meta Tags -->\n${htmlSnippet}\n`);

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = 'toolbari-favicons.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(zipUrl);
    } catch (err: any) {
      setError('Failed to generate ZIP archive: ' + err?.message);
    } finally {
      setIsZipping(false);
    }
  };

  const htmlTagsSnippet = [
    svgFavicon ? svgFavicon.htmlTag : '',
    ...favicons.map((f) => f.htmlTag),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Upload Zone */}
      {!svgContent && !rasterUrl && favicons.length === 0 && !svgFavicon && palette.length === 0 ? (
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
            accept={
              tool.slug === 'favicon-generator' || tool.slug === 'color-palette-extractor'
                ? 'image/*,.svg,image/svg+xml'
                : '.svg,image/svg+xml'
            }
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
              Supports SVG, PNG, JPG, WebP • Recommended size: up to 15MB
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
                if (rasterUrl) URL.revokeObjectURL(rasterUrl);
                setRasterUrl(null);
                clearFaviconState();
                setPalette([]);
                setError(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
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

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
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
          {tool.slug === 'favicon-generator' && (favicons.length > 0 || svgFavicon) && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Header and Quick Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: 'var(--color-text)' }}>
                    Generated Favicon Assets
                  </h3>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    Standard PNG favicons, Scalable Vector SVG, and CSV metadata manifest
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {csvMetadata && (
                    <a
                      href={csvMetadata.url}
                      download={csvMetadata.filename}
                      className="btn btn-secondary"
                      style={{ fontSize: 12, padding: '7px 14px', textDecoration: 'none' }}
                    >
                      Download CSV Metadata
                    </a>
                  )}
                  {svgFavicon && (
                    <a
                      href={svgFavicon.url}
                      download={svgFavicon.filename}
                      className="btn btn-secondary"
                      style={{ fontSize: 12, padding: '7px 14px', textDecoration: 'none' }}
                    >
                      Download SVG Favicon
                    </a>
                  )}
                  <button
                    onClick={handleDownloadZip}
                    disabled={isZipping}
                    className="btn btn-primary"
                    style={{ fontSize: 12, padding: '7px 16px' }}
                  >
                    {isZipping ? 'Creating ZIP...' : 'Download All (.ZIP)'}
                  </button>
                  <SupportButton />
                </div>
              </div>

              {/* Grid of Generated Favicons */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: 16,
                  alignItems: 'stretch',
                }}
              >
                {/* Scalable SVG Favicon Card */}
                {svgFavicon && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: 16,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-alt)',
                      border: '1px solid var(--color-border)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={svgFavicon.url}
                        alt="SVG Favicon"
                        style={{ maxWidth: 48, maxHeight: 48, objectFit: 'contain' }}
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>SVG Favicon</div>
                      <span className="badge" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)', fontSize: 10, marginTop: 4 }}>
                        Scalable Vector
                      </span>
                    </div>
                    <a
                      href={svgFavicon.url}
                      download={svgFavicon.filename}
                      className="btn btn-secondary"
                      style={{ fontSize: 11, padding: '4px 10px', textDecoration: 'none', width: '100%', textAlign: 'center' }}
                    >
                      Download SVG
                    </a>
                  </div>
                )}

                {/* PNG Favicons Cards */}
                {favicons.map((fav) => (
                  <div
                    key={fav.size}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: 16,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-alt)',
                      border: '1px solid var(--color-border)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={fav.url}
                        alt={`${fav.size}x${fav.size}`}
                        style={{
                          maxWidth: Math.min(48, fav.size),
                          maxHeight: Math.min(48, fav.size),
                          objectFit: 'contain',
                        }}
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{fav.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        {fav.size <= 32 ? 'Browser Tab' : fav.size <= 48 ? 'Taskbar' : fav.size <= 180 ? 'Apple Touch' : 'Android / PWA'}
                      </div>
                    </div>
                    <a
                      href={fav.url}
                      download={fav.filename}
                      className="btn btn-secondary"
                      style={{ fontSize: 11, padding: '4px 10px', textDecoration: 'none', width: '100%', textAlign: 'center' }}
                    >
                      Download PNG
                    </a>
                  </div>
                ))}
              </div>

              {/* HTML Meta Tags Section */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                    HTML Meta Tags (Copy into &lt;head&gt;):
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(htmlTagsSnippet);
                      setCopiedTags(true);
                      setTimeout(() => setCopiedTags(false), 2000);
                    }}
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '4px 10px' }}
                  >
                    {copiedTags ? 'Copied to Clipboard!' : 'Copy Tags'}
                  </button>
                </div>
                <pre
                  style={{
                    margin: 0,
                    padding: 12,
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-bg-card)',
                    border: '1px solid var(--color-border)',
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    overflowX: 'auto',
                    whiteSpace: 'pre',
                  }}
                >
                  {htmlTagsSnippet}
                </pre>
              </div>

              {/* CSV Metadata Manifest Table Preview */}
              {csvMetadata && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-bg-alt)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                        CSV Metadata Manifest
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        Asset file inventory with MIME types and HTML embed links
                      </div>
                    </div>
                    <a
                      href={csvMetadata.url}
                      download={csvMetadata.filename}
                      className="btn btn-secondary"
                      style={{ fontSize: 11, padding: '4px 12px', textDecoration: 'none' }}
                    >
                      Download {csvMetadata.filename}
                    </a>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: 12,
                        textAlign: 'left',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg-card)' }}>
                          <th style={{ padding: '8px 12px' }}>Filename</th>
                          <th style={{ padding: '8px 12px' }}>Size</th>
                          <th style={{ padding: '8px 12px' }}>Format</th>
                          <th style={{ padding: '8px 12px' }}>MIME Type</th>
                          <th style={{ padding: '8px 12px' }}>Purpose</th>
                        </tr>
                      </thead>
                      <tbody>
                        {svgFavicon && (
                          <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '8px 12px', fontWeight: 600 }}>{svgFavicon.filename}</td>
                            <td style={{ padding: '8px 12px' }}>Scalable</td>
                            <td style={{ padding: '8px 12px' }}>SVG</td>
                            <td style={{ padding: '8px 12px' }}>image/svg+xml</td>
                            <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)' }}>{svgFavicon.purpose}</td>
                          </tr>
                        )}
                        {favicons.map((fav) => (
                          <tr key={fav.size} style={{ borderBottom: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '8px 12px', fontWeight: 600 }}>{fav.filename}</td>
                            <td style={{ padding: '8px 12px' }}>{fav.label}</td>
                            <td style={{ padding: '8px 12px' }}>PNG</td>
                            <td style={{ padding: '8px 12px' }}>image/png</td>
                            <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)' }}>{fav.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Color Palette View */}
          {tool.slug === 'color-palette-extractor' && palette.length > 0 && (
            <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Header and Export Toolbar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  borderBottom: '1px solid var(--color-border)',
                  paddingBottom: 16,
                }}
              >
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 4px 0', color: 'var(--color-text)' }}>
                    Extracted Dominant Palette ({palette.length} Colors)
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    Click any color swatch to copy its HEX code, or use the export actions below
                  </div>
                </div>

                {/* Export Options Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={exportPaletteImage}
                    className="btn btn-primary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                    title="Download high-resolution palette swatch image as PNG"
                  >
                    <ImageIcon size={14} />
                    <span>Download Image (PNG)</span>
                  </button>

                  <button
                    type="button"
                    onClick={exportPaletteCss}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                    title="Export as CSS custom properties stylesheet"
                  >
                    <FileCode size={14} />
                    <span>Export CSS</span>
                  </button>

                  <button
                    type="button"
                    onClick={exportPaletteJson}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                    title="Export palette as JSON file"
                  >
                    <FileJson size={14} />
                    <span>Export JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={copyAllPaletteHex}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                    title="Copy all HEX codes to clipboard"
                  >
                    {copiedPaletteAll ? <Check size={14} color="var(--color-success)" /> : <Copy size={14} />}
                    <span>{copiedPaletteAll ? 'Copied All!' : 'Copy All HEX'}</span>
                  </button>
                </div>
              </div>

              {/* Swatch Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))', gap: 12 }}>
                {palette.map((color) => {
                  const isCopied = copiedColor === color;
                  return (
                    <div
                      key={color}
                      onClick={() => handleCopySingleColor(color)}
                      className="card card-interactive"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        cursor: 'pointer',
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        border: isCopied ? '1px solid var(--color-accent)' : '1px solid var(--color-border)',
                        transition: 'transform 0.15s ease, border-color 0.15s ease',
                      }}
                      title="Click to copy HEX code"
                    >
                      <div style={{ height: 80, backgroundColor: color, position: 'relative' }}>
                        {isCopied && (
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              backgroundColor: 'rgba(0, 0, 0, 0.45)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#FFFFFF',
                              fontSize: 11,
                              fontWeight: 700,
                              gap: 4,
                            }}
                          >
                            <Check size={13} strokeWidth={2.5} />
                            <span>COPIED</span>
                          </div>
                        )}
                      </div>
                      <div
                        style={{
                          padding: '8px 10px',
                          fontSize: 12,
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 600,
                          textAlign: 'center',
                          backgroundColor: 'var(--color-bg-card)',
                          color: isCopied ? 'var(--color-accent)' : 'var(--color-text)',
                        }}
                      >
                        {color.toUpperCase()}
                      </div>
                    </div>
                  );
                })}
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
