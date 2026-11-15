'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { ImageFileDetails } from './ImageFileDetails';
import { ImageCropper } from './ImageCropper';

interface ImageToolsProps {
  tool: ToolDefinition;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

// Fast analysis to detect true alpha transparency vs fake checkerboard
function analyzeImageTransparency(img: HTMLImageElement): 'transparent' | 'fake-checkerboard' | 'solid-opaque' {
  try {
    const canvas = document.createElement('canvas');
    const sampleW = Math.min(200, img.naturalWidth);
    const sampleH = Math.min(200, img.naturalHeight);
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'solid-opaque';
    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

    // 1. Check for real alpha transparency
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 240) {
        return 'transparent';
      }
    }

    // 2. Check for fake checkerboard pattern (alternating neutral light squares along borders)
    const getPixel = (x: number, y: number) => {
      const idx = (y * sampleW + x) * 4;
      return [data[idx], data[idx + 1], data[idx + 2]];
    };

    const isNeutralLight = (r: number, g: number, b: number) => {
      return Math.abs(r - g) <= 15 && Math.abs(g - b) <= 15 && (r + g + b) / 3 >= 140;
    };

    let neutralCount = 0;
    let minR = 255;
    let maxR = 0;
    const step = Math.max(1, Math.floor(sampleW / 30));

    for (let x = 0; x < sampleW; x += step) {
      const [r, g, b] = getPixel(x, 0);
      if (isNeutralLight(r, g, b)) {
        neutralCount++;
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
      }
    }

    if (neutralCount > (sampleW / step) * 0.6 && maxR - minR >= 18) {
      return 'fake-checkerboard';
    }

    return 'solid-opaque';
  } catch {
    return 'solid-opaque';
  }
}

// Flood fill and composite background color for both real alpha and fake checkerboard/solid backgrounds
function applyBackgroundColorToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  targetHexColor: string,
  replaceFakeCheckerboard: boolean,
  tolerance: number = 30
) {
  let rTarget = 255;
  let gTarget = 255;
  let bTarget = 255;
  const match = targetHexColor.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (match) {
    rTarget = parseInt(match[1], 16);
    gTarget = parseInt(match[2], 16);
    bTarget = parseInt(match[3], 16);
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;

  // 1. Check for real alpha transparency
  let hasRealAlpha = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      hasRealAlpha = true;
      break;
    }
  }

  if (hasRealAlpha) {
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3] / 255;
      if (alpha < 1) {
        data[i] = Math.round(data[i] * alpha + rTarget * (1 - alpha));
        data[i + 1] = Math.round(data[i + 1] * alpha + gTarget * (1 - alpha));
        data[i + 2] = Math.round(data[i + 2] * alpha + bTarget * (1 - alpha));
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  // 2. If no real alpha, but replaceFakeCheckerboard is enabled:
  if (replaceFakeCheckerboard) {
    const getRGB = (x: number, y: number) => {
      const idx = (y * width + x) * 4;
      return [data[idx], data[idx + 1], data[idx + 2]];
    };

    const isNeutralLight = (r: number, g: number, b: number) => {
      return Math.abs(r - g) <= 22 && Math.abs(g - b) <= 22 && Math.abs(r - b) <= 22 && (r + g + b) / 3 >= 120;
    };

    const borderSamples: [number, number, number][] = [];
    const stepX = Math.max(1, Math.floor(width / 40));
    const stepY = Math.max(1, Math.floor(height / 40));

    for (let x = 0; x < width; x += stepX) {
      borderSamples.push(getRGB(x, 0) as [number, number, number]);
      borderSamples.push(getRGB(x, height - 1) as [number, number, number]);
    }
    for (let y = 0; y < height; y += stepY) {
      borderSamples.push(getRGB(0, y) as [number, number, number]);
      borderSamples.push(getRGB(width - 1, y) as [number, number, number]);
    }

    const neutralSamples = borderSamples.filter(([r, g, b]) => isNeutralLight(r, g, b));

    if (neutralSamples.length > borderSamples.length * 0.35) {
      neutralSamples.sort((a, b) => b[0] + b[1] + b[2] - (a[0] + a[1] + a[2]));
      const color1 = neutralSamples[0];
      const color2 = neutralSamples[neutralSamples.length - 1];

      const matchesBg = (r: number, g: number, b: number) => {
        const d1 = Math.max(Math.abs(r - color1[0]), Math.abs(g - color1[1]), Math.abs(b - color1[2]));
        const d2 = Math.max(Math.abs(r - color2[0]), Math.abs(g - color2[1]), Math.abs(b - color2[2]));
        return d1 <= tolerance || d2 <= tolerance;
      };

      const visited = new Uint8Array(totalPixels);
      const queue = new Int32Array(totalPixels);
      let head = 0;
      let tail = 0;

      // Seed from borders
      for (let x = 0; x < width; x++) {
        const idxTop = x;
        const [rT, gT, bT] = getRGB(x, 0);
        if (matchesBg(rT, gT, bT)) {
          visited[idxTop] = 1;
          queue[tail++] = idxTop;
        }

        const idxBottom = (height - 1) * width + x;
        const [rB, gB, bB] = getRGB(x, height - 1);
        if (matchesBg(rB, gB, bB)) {
          visited[idxBottom] = 1;
          queue[tail++] = idxBottom;
        }
      }

      for (let y = 1; y < height - 1; y++) {
        const idxLeft = y * width;
        const [rL, gL, bL] = getRGB(0, y);
        if (matchesBg(rL, gL, bL)) {
          visited[idxLeft] = 1;
          queue[tail++] = idxLeft;
        }

        const idxRight = y * width + (width - 1);
        const [rR, gR, bR] = getRGB(width - 1, y);
        if (matchesBg(rR, gR, bR)) {
          visited[idxRight] = 1;
          queue[tail++] = idxRight;
        }
      }

      // BFS flood fill
      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % width;
        const cy = Math.floor(curr / width);

        const pIdx = curr * 4;
        data[pIdx] = rTarget;
        data[pIdx + 1] = gTarget;
        data[pIdx + 2] = bTarget;

        const n1 = cx > 0 ? curr - 1 : -1;
        const n2 = cx < width - 1 ? curr + 1 : -1;
        const n3 = cy > 0 ? curr - width : -1;
        const n4 = cy < height - 1 ? curr + width : -1;

        if (n1 !== -1 && !visited[n1]) {
          const idx = n1 * 4;
          if (matchesBg(data[idx], data[idx + 1], data[idx + 2])) {
            visited[n1] = 1;
            queue[tail++] = n1;
          }
        }
        if (n2 !== -1 && !visited[n2]) {
          const idx = n2 * 4;
          if (matchesBg(data[idx], data[idx + 1], data[idx + 2])) {
            visited[n2] = 1;
            queue[tail++] = n2;
          }
        }
        if (n3 !== -1 && !visited[n3]) {
          const idx = n3 * 4;
          if (matchesBg(data[idx], data[idx + 1], data[idx + 2])) {
            visited[n3] = 1;
            queue[tail++] = n3;
          }
        }
        if (n4 !== -1 && !visited[n4]) {
          const idx = n4 * 4;
          if (matchesBg(data[idx], data[idx + 1], data[idx + 2])) {
            visited[n4] = 1;
            queue[tail++] = n4;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }
  }
}

export function ImageTools({ tool }: ImageToolsProps) {
  if (tool.slug === 'image-cropper') {
    return <ImageCropper tool={tool} />;
  }

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dimensions
  const [width, setWidth] = useState<number>(0);
  const [height, setHeight] = useState<number>(0);
  const [origWidth, setOrigWidth] = useState<number>(0);
  const [origHeight, setOrigHeight] = useState<number>(0);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);
  const [scalePercent, setScalePercent] = useState<number>(100);

  // Result metadata
  const [resultSize, setResultSize] = useState<number>(0);
  const [resultDimensions, setResultDimensions] = useState<{ width: number; height: number } | null>(null);
  const [resultExtension, setResultExtension] = useState<string>('jpg');

  // Compressor specific states
  const [compressMode, setCompressMode] = useState<'quality' | 'target'>('quality');
  const [quality, setQuality] = useState<number>(75);
  const [targetKb, setTargetKb] = useState<number>(200);
  const [compressFormat, setCompressFormat] = useState<'auto' | 'jpeg' | 'webp' | 'png'>('auto');
  const [maxDimension, setMaxDimension] = useState<number | 'original'>('original');

  // Resizer specific states
  const [resizerFormat, setResizerFormat] = useState<'same' | 'jpeg' | 'png' | 'webp'>('same');
  const [resizerQuality, setResizerQuality] = useState<number>(85);

  // Rotator specific states
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Conversion / Background
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [replaceBgPattern, setReplaceBgPattern] = useState<boolean>(true);
  const [bgTolerance, setBgTolerance] = useState<number>(30);
  const [detectedBgType, setDetectedBgType] = useState<'transparent' | 'fake-checkerboard' | 'solid-opaque' | null>(null);
  const [metadata, setMetadata] = useState<Record<string, string | number>>({});
  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
    setResultDimensions(null);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      setOrigWidth(img.naturalWidth);
      setOrigHeight(img.naturalHeight);
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setScalePercent(100);

      // Default target size suggested as ~50% of original
      const fileKb = Math.round(file.size / 1024);
      setTargetKb(Math.max(20, Math.round(fileKb * 0.5)));

      // Analyze background
      const bgType = analyzeImageTransparency(img);
      setDetectedBgType(bgType);
      if (bgType === 'fake-checkerboard') {
        setReplaceBgPattern(true);
      }

      const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      setResultExtension(rawExt === 'jpeg' ? 'jpg' : rawExt);

      // Extract metadata
      setMetadata({
        'File Name': file.name,
        'File Size': formatBytes(file.size),
        'MIME Type': file.type,
        'Dimensions': `${img.naturalWidth} × ${img.naturalHeight} px`,
        'Aspect Ratio': `${(img.naturalWidth / img.naturalHeight).toFixed(2)}:1`,
        'Last Modified': new Date(file.lastModified).toLocaleDateString(),
      });
    };
    img.src = url;
  };

  const handleWidthChange = (val: number) => {
    setWidth(val);
    if (keepAspect && origWidth > 0) {
      const calculatedH = Math.max(1, Math.round(val * (origHeight / origWidth)));
      setHeight(calculatedH);
      setScalePercent(Math.round((val / origWidth) * 100));
    }
  };

  const handleHeightChange = (val: number) => {
    setHeight(val);
    if (keepAspect && origHeight > 0) {
      const calculatedW = Math.max(1, Math.round(val * (origWidth / origHeight)));
      setWidth(calculatedW);
      setScalePercent(Math.round((calculatedW / origWidth) * 100));
    }
  };

  const handleScaleChange = (percent: number) => {
    setScalePercent(percent);
    setWidth(Math.max(1, Math.round((origWidth * percent) / 100)));
    setHeight(Math.max(1, Math.round((origHeight * percent) / 100)));
  };

  const applyDimensionPreset = (targetW: number, targetH: number) => {
    setWidth(targetW);
    setHeight(targetH);
    if (origWidth > 0) {
      setScalePercent(Math.round((targetW / origWidth) * 100));
    }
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

      // 1. Calculate Target Dimensions
      let targetW = width || img.naturalWidth;
      let targetH = height || img.naturalHeight;

      if (tool.slug === 'image-compressor') {
        targetW = img.naturalWidth;
        targetH = img.naturalHeight;
        if (maxDimension !== 'original') {
          const maxDim = Number(maxDimension);
          if (img.naturalWidth > maxDim || img.naturalHeight > maxDim) {
            if (img.naturalWidth >= img.naturalHeight) {
              targetW = maxDim;
              targetH = Math.max(1, Math.round(img.naturalHeight * (maxDim / img.naturalWidth)));
            } else {
              targetH = maxDim;
              targetW = Math.max(1, Math.round(img.naturalWidth * (maxDim / img.naturalHeight)));
            }
          }
        }
      } else if (tool.slug === 'image-resizer') {
        targetW = Math.max(1, width || img.naturalWidth);
        targetH = Math.max(1, height || img.naturalHeight);
      }

      // 2. Determine Output MIME type and Extension
      let mimeType = 'image/jpeg';
      let extension = 'jpg';

      if (tool.slug === 'image-compressor') {
        if (compressFormat === 'auto') {
          // If PNG, use WebP to preserve transparency while allowing true lossy compression
          if (selectedFile.type === 'image/png') {
            mimeType = 'image/webp';
            extension = 'webp';
          } else if (selectedFile.type === 'image/webp') {
            mimeType = 'image/webp';
            extension = 'webp';
          } else {
            mimeType = 'image/jpeg';
            extension = 'jpg';
          }
        } else if (compressFormat === 'webp') {
          mimeType = 'image/webp';
          extension = 'webp';
        } else if (compressFormat === 'png') {
          mimeType = 'image/png';
          extension = 'png';
        } else {
          mimeType = 'image/jpeg';
          extension = 'jpg';
        }
      } else if (tool.slug === 'image-resizer') {
        if (resizerFormat === 'same') {
          if (selectedFile.type === 'image/png') {
            mimeType = 'image/png';
            extension = 'png';
          } else if (selectedFile.type === 'image/webp') {
            mimeType = 'image/webp';
            extension = 'webp';
          } else {
            mimeType = 'image/jpeg';
            extension = 'jpg';
          }
        } else if (resizerFormat === 'png') {
          mimeType = 'image/png';
          extension = 'png';
        } else if (resizerFormat === 'webp') {
          mimeType = 'image/webp';
          extension = 'webp';
        } else {
          mimeType = 'image/jpeg';
          extension = 'jpg';
        }
      } else if (tool.slug === 'jpg-to-png' || tool.slug === 'webp-to-png') {
        mimeType = 'image/png';
        extension = 'png';
      } else if (tool.slug === 'jpg-to-webp' || tool.slug === 'png-to-webp') {
        mimeType = 'image/webp';
        extension = 'webp';
      } else if (tool.slug === 'png-to-jpg' || tool.slug === 'webp-to-jpg') {
        mimeType = 'image/jpeg';
        extension = 'jpg';
      } else if (selectedFile.type === 'image/png') {
        mimeType = 'image/png';
        extension = 'png';
      } else if (selectedFile.type === 'image/webp') {
        mimeType = 'image/webp';
        extension = 'webp';
      }

      // Helper to render canvas to Blob
      const renderBlob = (
        renderW: number,
        renderH: number,
        qValue?: number
      ): Promise<Blob | null> => {
        return new Promise((resolve) => {
          const c = document.createElement('canvas');
          const cCtx = c.getContext('2d');
          if (!cCtx) return resolve(null);

          cCtx.imageSmoothingEnabled = true;
          cCtx.imageSmoothingQuality = 'high';

          if (tool.slug === 'image-rotator') {
            const isRotated90or270 = Math.abs(rotation % 180) === 90;
            c.width = isRotated90or270 ? renderH : renderW;
            c.height = isRotated90or270 ? renderW : renderH;

            cCtx.translate(c.width / 2, c.height / 2);
            cCtx.rotate((rotation * Math.PI) / 180);
            cCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
            cCtx.drawImage(img, -renderW / 2, -renderH / 2, renderW, renderH);

            if (mimeType === 'image/jpeg' || replaceBgPattern) {
              applyBackgroundColorToCanvas(
                cCtx,
                c.width,
                c.height,
                bgColor,
                replaceBgPattern,
                bgTolerance
              );
            }
          } else {
            c.width = renderW;
            c.height = renderH;

            cCtx.drawImage(img, 0, 0, renderW, renderH);

            if (mimeType === 'image/jpeg' || replaceBgPattern) {
              applyBackgroundColorToCanvas(
                cCtx,
                renderW,
                renderH,
                bgColor,
                replaceBgPattern,
                bgTolerance
              );
            }

            // If output is PNG in compressor and quality < 90, quantize colors to shrink file size
            if (mimeType === 'image/png' && tool.slug === 'image-compressor' && (qValue ?? 1) < 0.9) {
              try {
                const imgData = cCtx.getImageData(0, 0, renderW, renderH);
                const data = imgData.data;
                const step = Math.max(2, Math.round((1 - (qValue ?? 0.75)) * 16));
                for (let i = 0; i < data.length; i += 4) {
                  data[i] = Math.round(data[i] / step) * step;
                  data[i + 1] = Math.round(data[i + 1] / step) * step;
                  data[i + 2] = Math.round(data[i + 2] / step) * step;
                }
                cCtx.putImageData(imgData, 0, 0);
              } catch (_) {
                // Ignore if security restriction
              }
            }
          }

          c.toBlob((b) => resolve(b), mimeType, mimeType === 'image/png' ? undefined : qValue);
        });
      };

      // 3. Process Execution
      let finalBlob: Blob | null = null;
      let finalW = targetW;
      let finalH = targetH;

      if (tool.slug === 'image-compressor' && compressMode === 'target' && targetKb > 0) {
        // Target file size binary search
        const targetBytes = targetKb * 1024;
        let lowQ = 0.05;
        let highQ = 0.95;
        let currW = targetW;
        let currH = targetH;

        for (let iter = 0; iter < 6; iter++) {
          const midQ = (lowQ + highQ) / 2;
          const candidate = await renderBlob(currW, currH, midQ);
          if (!candidate) break;
          finalBlob = candidate;
          if (candidate.size > targetBytes) {
            highQ = midQ;
          } else {
            lowQ = midQ;
          }
        }

        // If at lowest quality it's still bigger than target, downscale dimensions slightly
        let downscaleIter = 0;
        while (finalBlob && finalBlob.size > targetBytes && currW > 240 && currH > 240 && downscaleIter < 5) {
          currW = Math.max(1, Math.round(currW * 0.82));
          currH = Math.max(1, Math.round(currH * 0.82));
          const scaledCandidate = await renderBlob(currW, currH, 0.4);
          if (scaledCandidate) {
            finalBlob = scaledCandidate;
            finalW = currW;
            finalH = currH;
          }
          downscaleIter++;
        }
      } else {
        // Quality Mode or standard resize / convert
        const qParam =
          tool.slug === 'image-compressor'
            ? quality / 100
            : tool.slug === 'image-resizer'
            ? resizerQuality / 100
            : 0.85;

        finalBlob = await renderBlob(targetW, targetH, qParam);
      }

      if (!finalBlob) {
        throw new Error('Image generation failed.');
      }

      const resUrl = URL.createObjectURL(finalBlob);
      setResultUrl(resUrl);
      setResultSize(finalBlob.size);
      setResultDimensions({ width: finalW, height: finalH });
      setResultExtension(extension);
      setIsProcessing(false);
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

  const resetAll = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResultUrl(null);
    setResultSize(0);
    setResultDimensions(null);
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
    const percent = Math.round((Math.abs(diff) / selectedFile.size) * 100);
    return {
      bytes: Math.abs(diff),
      percent,
      isReduction: diff > 0,
      diff,
    };
  };

  const savings = getSavings();

  const getCleanBaseName = () => {
    if (!selectedFile) return 'image';
    return selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  };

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
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                {selectedFile.name}
              </span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                {formatBytes(selectedFile.size)}
              </span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)' }}>
                {origWidth} × {origHeight} px
              </span>
            </div>

            <button onClick={resetAll} className="btn btn-secondary" style={{ fontSize: 13, padding: '6px 14px' }}>
              Choose Another Image
            </button>
          </div>

          {/* File Details Panel above tool controls */}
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
            {/* Image Compressor Controls */}
            {tool.slug === 'image-compressor' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* Mode Selector */}
                <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--color-border)', paddingBottom: 12 }}>
                  <button
                    onClick={() => setCompressMode('quality')}
                    className={`btn ${compressMode === 'quality' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: 13, padding: '6px 14px' }}
                  >
                    Quality Slider Mode
                  </button>
                  <button
                    onClick={() => setCompressMode('target')}
                    className={`btn ${compressMode === 'target' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: 13, padding: '6px 14px' }}
                  >
                    Target File Size Mode (KB)
                  </button>
                </div>

                {compressMode === 'quality' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <label style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                        Compression Quality: {quality}%
                      </label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[
                          { label: 'Max (40%)', val: 40 },
                          { label: 'Balanced (70%)', val: 70 },
                          { label: 'High (85%)', val: 85 },
                        ].map((p) => (
                          <button
                            key={p.val}
                            onClick={() => setQuality(p.val)}
                            className="btn btn-secondary"
                            style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderColor: quality === p.val ? 'var(--color-accent)' : undefined,
                            }}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="95"
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-secondary)' }}>
                      <span>Smallest File Size (High Compression)</span>
                      <span>Best Visual Quality</span>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <label style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                        Target File Size (KB):
                      </label>
                      <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                        Original: {formatBytes(selectedFile.size)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          min="10"
                          max={Math.max(50, Math.round(selectedFile.size / 1024))}
                          value={targetKb}
                          onChange={(e) => setTargetKb(Math.max(5, Number(e.target.value)))}
                          className="input"
                          style={{ width: 130 }}
                        />
                        <span style={{ fontSize: 13, fontWeight: 600 }}>KB</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {[50, 100, 200, 500].map((kb) => (
                          <button
                            key={kb}
                            onClick={() => setTargetKb(kb)}
                            className="btn btn-secondary"
                            style={{
                              fontSize: 11,
                              padding: '4px 10px',
                              borderColor: targetKb === kb ? 'var(--color-accent)' : undefined,
                            }}
                          >
                            {kb} KB
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Output Format and Max Dimensions Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, paddingTop: 8 }}>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Output Format:
                    </label>
                    <select
                      value={compressFormat}
                      onChange={(e) => setCompressFormat(e.target.value as any)}
                      className="input"
                      style={{ width: '100%' }}
                    >
                      <option value="auto">Auto (Smart Compress: WebP / JPG)</option>
                      <option value="jpeg">JPG (Universal format)</option>
                      <option value="webp">WebP (Smallest file, transparency preserved)</option>
                      <option value="png">PNG (Lossless / Color optimized)</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Max Resolution Scaling:
                    </label>
                    <select
                      value={maxDimension}
                      onChange={(e) => setMaxDimension(e.target.value === 'original' ? 'original' : Number(e.target.value))}
                      className="input"
                      style={{ width: '100%' }}
                    >
                      <option value="original">Original ({origWidth} × {origHeight})</option>
                      <option value="1920">Full HD (Max 1920px)</option>
                      <option value="1280">HD (Max 1280px)</option>
                      <option value="1024">Web (Max 1024px)</option>
                      <option value="800">Compact (Max 800px)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Image Resizer Controls */}
            {tool.slug === 'image-resizer' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* Scale Percent Presets */}
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>
                    Quick Scale Presets:
                  </label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[25, 50, 75, 100, 150, 200, 300].map((p) => (
                      <button
                        key={p}
                        onClick={() => handleScaleChange(p)}
                        className={`btn ${scalePercent === p ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '5px 12px', fontSize: 12, borderRadius: 'var(--radius-sm)' }}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Common Dimension Presets */}
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>
                    Standard Dimension Presets:
                  </label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[
                      { label: 'Full HD (1920×1080)', w: 1920, h: 1080 },
                      { label: 'HD (1280×720)', w: 1280, h: 720 },
                      { label: 'Square (1080×1080)', w: 1080, h: 1080 },
                      { label: 'Web (800×600)', w: 800, h: 600 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => applyDimensionPreset(preset.w, preset.h)}
                        className="btn btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 11,
                          borderColor: width === preset.w && height === preset.h ? 'var(--color-accent)' : undefined,
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Width and Height Inputs */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Target Width (px)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={width}
                      onChange={(e) => handleWidthChange(Math.max(1, Number(e.target.value)))}
                      className="input"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Target Height (px)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={height}
                      onChange={(e) => handleHeightChange(Math.max(1, Number(e.target.value)))}
                      className="input"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <label className="checkbox-wrapper" style={{ fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={keepAspect}
                      onChange={(e) => setKeepAspect(e.target.checked)}
                    />
                    <span>Lock Aspect Ratio ({origWidth > 0 ? (origWidth / origHeight).toFixed(2) : '1'}:1)</span>
                  </label>

                  {origWidth > 0 && width > 0 && (
                    <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      Scaling: {Math.round((width / origWidth) * 100)}% of original
                    </span>
                  )}
                </div>

                {/* Output Format & Quality Options in Resizer */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, paddingTop: 6 }}>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                      Output Format:
                    </label>
                    <select
                      value={resizerFormat}
                      onChange={(e) => setResizerFormat(e.target.value as any)}
                      className="input"
                      style={{ width: '100%' }}
                    >
                      <option value="same">Same as Input ({selectedFile.type.replace('image/', '').toUpperCase()})</option>
                      <option value="jpeg">JPG (Smaller file size)</option>
                      <option value="png">PNG (Lossless pixel clarity)</option>
                      <option value="webp">WebP (Optimized)</option>
                    </select>
                  </div>

                  {resizerFormat !== 'png' && (
                    <div>
                      <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                        Image Quality: {resizerQuality}%
                      </label>
                      <input
                        type="range"
                        min="20"
                        max="100"
                        value={resizerQuality}
                        onChange={(e) => setResizerQuality(Number(e.target.value))}
                        style={{ width: '100%', accentColor: 'var(--color-accent)', marginTop: 8 }}
                      />
                    </div>
                  )}
                </div>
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

            {/* Background color picker for transparent / background replacement */}
            {(tool.slug === 'png-to-jpg' ||
              tool.slug === 'webp-to-jpg' ||
              (tool.slug === 'image-compressor' && compressFormat === 'jpeg') ||
              (tool.slug === 'image-resizer' && resizerFormat === 'jpeg')) && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  padding: '16px 20px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                      Background Color:
                    </label>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', cursor: 'pointer', border: 'none' }}
                    />
                    <input
                      type="text"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="input"
                      style={{ width: 90, fontFamily: 'var(--font-mono)', fontSize: 13, padding: '4px 8px' }}
                    />
                  </div>

                  {detectedBgType === 'fake-checkerboard' && (
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'rgba(234, 88, 12, 0.12)',
                        border: '1px solid rgba(234, 88, 12, 0.3)',
                        color: 'var(--color-accent-text, #C2410C)',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Checkerboard Pattern Detected
                    </span>
                  )}

                  {detectedBgType === 'transparent' && (
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'rgba(22, 163, 74, 0.12)',
                        border: '1px solid rgba(22, 163, 74, 0.3)',
                        color: 'var(--color-success)',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Transparent Alpha Detected
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    borderTop: '1px solid var(--color-border)',
                    paddingTop: 10,
                  }}
                >
                  <label className="checkbox-wrapper" style={{ fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={replaceBgPattern}
                      onChange={(e) => setReplaceBgPattern(e.target.checked)}
                    />
                    <span>Replace Fake Checkerboard / Solid Background with Selected Color</span>
                  </label>

                  {replaceBgPattern && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Tolerance: {bgTolerance}</span>
                      <input
                        type="range"
                        min="10"
                        max="80"
                        value={bgTolerance}
                        onChange={(e) => setBgTolerance(Number(e.target.value))}
                        style={{ width: 90, accentColor: 'var(--color-accent)' }}
                      />
                    </div>
                  )}
                </div>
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
            {/* Original Preview */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Original Image</span>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {formatBytes(selectedFile.size)}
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
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Dimensions: {origWidth} × {origHeight} px</span>
                <span>{selectedFile.type.replace('image/', '').toUpperCase()}</span>
              </div>
            </div>

            {/* Result Preview & Download */}
            {resultUrl && (
              <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-success)' }}>
                    Processed Result
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                      {formatBytes(resultSize)}
                    </span>
                    {savings && savings.isReduction ? (
                      <span className="badge" style={{ backgroundColor: 'rgba(22, 163, 74, 0.15)', color: 'var(--color-success)', fontWeight: 700 }}>
                        -{savings.percent}% Saved ({formatBytes(savings.bytes)})
                      </span>
                    ) : savings && !savings.isReduction && savings.percent > 0 ? (
                      <span className="badge" style={{ backgroundColor: 'rgba(234, 88, 12, 0.12)', color: 'var(--color-accent-text, #C2410C)', fontWeight: 600 }}>
                        +{savings.percent}% ({formatBytes(savings.bytes)} larger)
                      </span>
                    ) : null}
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

                {/* Dimensions and Format Summary */}
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-bg-alt)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  {resultDimensions && (
                    <span>
                      Dimensions: <strong>{resultDimensions.width} × {resultDimensions.height} px</strong>
                      {origWidth > 0 && resultDimensions.width !== origWidth && (
                        <span style={{ marginLeft: 6, color: 'var(--color-accent-text, #C2410C)' }}>
                          ({Math.round((resultDimensions.width / origWidth) * 100)}%)
                        </span>
                      )}
                    </span>
                  )}
                  <span>Format: <strong>{resultExtension.toUpperCase()}</strong></span>
                </div>

                <ResultPanel
                  downloadUrl={resultUrl}
                  filename={`toolbari-${getCleanBaseName()}-${tool.slug === 'image-resizer' && resultDimensions ? `${resultDimensions.width}x${resultDimensions.height}` : 'output'}.${resultExtension}`}
                  downloadLabel={`Download ${resultExtension.toUpperCase()} (${formatBytes(resultSize)})`}
                  style={{ marginTop: 8 }}
                />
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
