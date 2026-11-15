'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ToolDefinition } from '@/config/tools';
import {
  Upload,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Download,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FileImage,
  ShieldCheck,
  Printer,
  Stamp,
  UserCheck,
  Check,
} from 'lucide-react';

interface PassportPhotoMakerProps {
  tool: ToolDefinition;
}

export type PhotoMode = 'passport' | 'stamp' | 'custom';

export interface PhotoPreset {
  id: string;
  category: 'passport' | 'stamp' | 'custom';
  name: string;
  badge: string;
  country: string;
  widthMm: number;
  heightMm: number;
  description: string;
}

const PRESETS: PhotoPreset[] = [
  // --- STAMP SIZE PRESETS ---
  {
    id: 'stamp-standard',
    category: 'stamp',
    name: 'Standard Stamp Size',
    badge: '25 × 30 mm',
    country: 'Standard / BD & India',
    widthMm: 25,
    heightMm: 30,
    description: '25 × 30 mm standard official stamp size for job applications, admit cards, forms & certificates',
  },
  {
    id: 'stamp-compact',
    category: 'stamp',
    name: 'Compact / Mini Stamp',
    badge: '20 × 25 mm',
    country: 'Compact / Student ID',
    widthMm: 20,
    heightMm: 25,
    description: '20 × 25 mm compact stamp format for student admission forms, library cards & small photo boxes',
  },
  {
    id: 'stamp-square',
    category: 'stamp',
    name: 'Square Stamp Size',
    badge: '25 × 25 mm',
    country: 'Square Stamp',
    widthMm: 25,
    heightMm: 25,
    description: '25 × 25 mm 1:1 square official stamp format for banking forms & ID verification',
  },
  {
    id: 'stamp-admit',
    category: 'stamp',
    name: 'Exam Admit Card Stamp',
    badge: '22 × 28 mm',
    country: 'Admit Card / Exam',
    widthMm: 22,
    heightMm: 28,
    description: '22 × 28 mm college admission test and government exam registration photo specification',
  },

  // --- PASSPORT SIZE PRESETS ---
  {
    id: 'bangladesh-passport',
    category: 'passport',
    name: 'Bangladesh Passport & Visa',
    badge: '40 × 50 mm',
    country: 'Bangladesh',
    widthMm: 40,
    heightMm: 50,
    description: '40 × 50 mm official Bangladesh MRP, e-Passport, and NID card standard',
  },
  {
    id: 'india-passport',
    category: 'passport',
    name: 'India Passport & Visa',
    badge: '35 × 45 mm',
    country: 'India',
    widthMm: 35,
    heightMm: 45,
    description: '35 × 45 mm standard Indian passport, visa & OCI card specification',
  },
  {
    id: 'uk-eu-schengen',
    category: 'passport',
    name: 'UK / EU / Schengen',
    badge: '35 × 45 mm',
    country: 'UK & Europe',
    widthMm: 35,
    heightMm: 45,
    description: '35 × 45 mm standard biometric visa & European passport format',
  },
  {
    id: 'us-passport',
    category: 'passport',
    name: 'US Passport & Visa',
    badge: '2 × 2 inch',
    country: 'United States',
    widthMm: 50.8, // 2 x 2 inches
    heightMm: 50.8,
    description: '2 × 2 inches (51 × 51 mm) standard photo requirement for US Passport, Visa & Green Card',
  },
  {
    id: 'canada-passport',
    category: 'passport',
    name: 'Canada Passport',
    badge: '50 × 70 mm',
    country: 'Canada',
    widthMm: 50,
    heightMm: 70,
    description: '50 × 70 mm official Canadian passport dimension',
  },
  {
    id: 'gulf-visa',
    category: 'passport',
    name: 'Middle East & Gulf Visa',
    badge: '40 × 60 mm',
    country: 'UAE, Saudi, Qatar',
    widthMm: 40,
    heightMm: 60,
    description: '40 × 60 mm visa specification for UAE, Saudi Arabia, Qatar, Kuwait & Oman',
  },

  // --- CUSTOM ---
  {
    id: 'custom',
    category: 'custom',
    name: 'Custom Dimensions',
    badge: 'Custom',
    country: 'Custom',
    widthMm: 35,
    heightMm: 45,
    description: 'Set custom width, height, unit (mm, cm, inch, px) and print DPI',
  },
];

const BACKGROUND_OPTIONS = [
  { id: 'original', name: 'Original', color: 'transparent' },
  { id: 'white', name: 'Plain White', color: '#FFFFFF' },
  { id: 'offwhite', name: 'Off-White', color: '#F3F4F6' },
  { id: 'lightblue', name: 'Light Blue', color: '#DCEEFF' },
  { id: 'lightgray', name: 'Light Gray', color: '#E5E7EB' },
  { id: 'blue', name: 'Standard Blue', color: '#2563EB' },
];

export function PassportPhotoMaker({ tool }: PassportPhotoMakerProps) {
  const [file, setFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);

  // Active Mode: 'passport' | 'stamp' | 'custom'
  const [activeMode, setActiveMode] = useState<PhotoMode>('passport');

  // Preset & Dimensions
  const [selectedPresetId, setSelectedPresetId] = useState<string>('bangladesh-passport');
  const [customWidth, setCustomWidth] = useState<number>(35);
  const [customHeight, setCustomHeight] = useState<number>(45);
  const [customUnit, setCustomUnit] = useState<'mm' | 'cm' | 'inch' | 'px'>('mm');
  const [dpi, setDpi] = useState<number>(300);

  // Background
  const [bgColor, setBgColor] = useState<string>('transparent');

  // Crop / View controls
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showBiometricGuide, setShowBiometricGuide] = useState(true);

  // Touch tracking for mobile
  const touchStartDistRef = useRef<number | null>(null);
  const touchStartZoomRef = useRef<number>(1);

  // Export results
  const [isExporting, setIsExporting] = useState(false);
  const [singleDownloadUrl, setSingleDownloadUrl] = useState<string | null>(null);
  const [singleFileName, setSingleFileName] = useState<string>('passport_photo.jpg');
  const [a4DownloadUrl, setA4DownloadUrl] = useState<string | null>(null);
  const [a4FileName, setA4FileName] = useState<string>('passport_photos_a4_sheet.jpg');
  const [a4PhotoCount, setA4PhotoCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Switch between Stamp, Passport, or Custom mode
  const handleModeChange = (mode: PhotoMode) => {
    setActiveMode(mode);
    setSingleDownloadUrl(null);
    setA4DownloadUrl(null);

    if (mode === 'stamp') {
      const isCurrentStamp = PRESETS.find((p) => p.id === selectedPresetId && p.category === 'stamp');
      if (!isCurrentStamp) {
        setSelectedPresetId('stamp-standard');
      }
    } else if (mode === 'passport') {
      const isCurrentPassport = PRESETS.find((p) => p.id === selectedPresetId && p.category === 'passport');
      if (!isCurrentPassport) {
        setSelectedPresetId('bangladesh-passport');
      }
    } else if (mode === 'custom') {
      setSelectedPresetId('custom');
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setSingleDownloadUrl(null);
    setA4DownloadUrl(null);
    const found = PRESETS.find((p) => p.id === presetId);
    if (found) {
      setActiveMode(found.category);
    }
  };

  // Current target dimensions in Millimeters
  const currentDimensionsMm = useCallback((): { width: number; height: number } => {
    if (selectedPresetId === 'custom') {
      let wMm = customWidth;
      let hMm = customHeight;
      if (customUnit === 'cm') {
        wMm *= 10;
        hMm *= 10;
      } else if (customUnit === 'inch') {
        wMm *= 25.4;
        hMm *= 25.4;
      } else if (customUnit === 'px') {
        wMm = (customWidth / dpi) * 25.4;
        hMm = (customHeight / dpi) * 25.4;
      }
      return { width: Math.max(10, wMm), height: Math.max(10, hMm) };
    }
    const preset = PRESETS.find((p) => p.id === selectedPresetId) || PRESETS[0];
    return { width: preset.widthMm, height: preset.heightMm };
  }, [selectedPresetId, customWidth, customHeight, customUnit, dpi]);

  // Current target dimensions in Pixels
  const currentDimensionsPx = useCallback((): { width: number; height: number } => {
    const { width: wMm, height: hMm } = currentDimensionsMm();
    const pxPerMm = dpi / 25.4;
    return {
      width: Math.round(wMm * pxPerMm),
      height: Math.round(hMm * pxPerMm),
    };
  }, [currentDimensionsMm, dpi]);

  // Estimate photo count on an A4 sheet (210 x 297 mm)
  const estimateA4Count = useCallback(() => {
    const { width: wMm, height: hMm } = currentDimensionsMm();
    const marginMm = 12;
    const gapMm = 4;
    const availW = 210 - marginMm * 2;
    const availH = 297 - marginMm * 2;
    const cols = Math.max(1, Math.floor((availW + gapMm) / (wMm + gapMm)));
    const rows = Math.max(1, Math.floor((availH + gapMm) / (hMm + gapMm)));
    return cols * rows;
  }, [currentDimensionsMm]);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, WebP).');
      return;
    }

    setError(null);
    setSingleDownloadUrl(null);
    setA4DownloadUrl(null);
    setFile(selectedFile);

    const url = URL.createObjectURL(selectedFile);
    setImageSrc(url);

    const img = new Image();
    img.onload = () => {
      setImgElement(img);
      setZoom(1);
      setRotation(0);
      setPan({ x: 0, y: 0 });
    };
    img.src = url;
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Render the interactive preview on canvas
  useEffect(() => {
    if (!canvasRef.current || !imgElement) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: targetW, height: targetH } = currentDimensionsPx();
    const aspectRatio = targetW / targetH;

    // Viewport preview size in pixels
    const previewHeight = 360;
    const previewWidth = Math.round(previewHeight * aspectRatio);

    canvas.width = previewWidth;
    canvas.height = previewHeight;

    ctx.save();
    ctx.clearRect(0, 0, previewWidth, previewHeight);

    // 1. Draw background color
    if (bgColor !== 'transparent') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, previewWidth, previewHeight);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, previewWidth, previewHeight);
    }

    // 2. Draw image with pan, zoom, rotation
    ctx.translate(previewWidth / 2 + pan.x, previewHeight / 2 + pan.y);
    ctx.rotate((rotation * Math.PI) / 180);

    const baseScale = Math.max(previewWidth / imgElement.naturalWidth, previewHeight / imgElement.naturalHeight);
    const drawW = imgElement.naturalWidth * baseScale * zoom;
    const drawH = imgElement.naturalHeight * baseScale * zoom;

    ctx.drawImage(imgElement, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }, [imgElement, currentDimensionsPx, bgColor, zoom, rotation, pan]);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch pan & pinch-to-zoom handlers for mobile devices
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
      touchStartDistRef.current = null;
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      touchStartDistRef.current = dist;
      touchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging) {
      const touch = e.touches[0];
      setPan({
        x: touch.clientX - dragStart.x,
        y: touch.clientY - dragStart.y,
      });
    } else if (e.touches.length === 2 && touchStartDistRef.current !== null) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const scale = dist / touchStartDistRef.current;
      const newZoom = Math.min(3, Math.max(0.5, touchStartZoomRef.current * scale));
      setZoom(Number(newZoom.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    touchStartDistRef.current = null;
  };

  // Generate Single Photo and A4 Sheet
  const handleExport = async () => {
    if (!imgElement || !file) return;

    setIsExporting(true);
    setError(null);

    try {
      const { width: targetW, height: targetH } = currentDimensionsPx();
      const { width: wMm, height: hMm } = currentDimensionsMm();
      const isStamp = activeMode === 'stamp' || selectedPresetId.startsWith('stamp');
      const prefix = isStamp ? 'stamp' : (selectedPresetId === 'custom' ? 'photo' : 'passport');

      // 1. High-Resolution Single Photo Canvas
      const singleCanvas = document.createElement('canvas');
      singleCanvas.width = targetW;
      singleCanvas.height = targetH;
      const sCtx = singleCanvas.getContext('2d');
      if (!sCtx) throw new Error('Could not create export canvas');

      if (bgColor !== 'transparent') {
        sCtx.fillStyle = bgColor;
        sCtx.fillRect(0, 0, targetW, targetH);
      } else {
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillRect(0, 0, targetW, targetH);
      }

      sCtx.save();
      const previewHeight = 360;
      const scaleMultiplier = targetH / previewHeight;

      sCtx.translate(targetW / 2 + pan.x * scaleMultiplier, targetH / 2 + pan.y * scaleMultiplier);
      sCtx.rotate((rotation * Math.PI) / 180);

      const baseScale = Math.max(targetW / imgElement.naturalWidth, targetH / imgElement.naturalHeight);
      const drawW = imgElement.naturalWidth * baseScale * zoom;
      const drawH = imgElement.naturalHeight * baseScale * zoom;

      sCtx.drawImage(imgElement, -drawW / 2, -drawH / 2, drawW, drawH);
      sCtx.restore();

      // 2. Generate Single Photo Blob
      const singleBlob = await new Promise<Blob | null>((resolve) =>
        singleCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.95)
      );
      if (!singleBlob) throw new Error('Failed to generate single photo image');

      const sUrl = URL.createObjectURL(singleBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const sName = `${baseName}_${prefix}_${Math.round(wMm)}x${Math.round(hMm)}mm.jpg`;

      // 3. High-Resolution A4 Print Sheet Canvas (A4 = 210 x 297 mm at current DPI)
      const a4WidthPx = Math.round((210 * dpi) / 25.4);
      const a4HeightPx = Math.round((297 * dpi) / 25.4);

      const a4Canvas = document.createElement('canvas');
      a4Canvas.width = a4WidthPx;
      a4Canvas.height = a4HeightPx;
      const a4Ctx = a4Canvas.getContext('2d');
      if (!a4Ctx) throw new Error('Could not create A4 sheet canvas');

      // Crisp white photo paper background
      a4Ctx.fillStyle = '#FFFFFF';
      a4Ctx.fillRect(0, 0, a4WidthPx, a4HeightPx);

      // Margins and gap
      const marginMm = isStamp ? 12 : 15;
      const gapMm = isStamp ? 4 : 5;
      const pxPerMm = dpi / 25.4;

      const photoWPx = targetW;
      const photoHPx = targetH;
      const gapPx = Math.round(gapMm * pxPerMm);
      const marginXPx = Math.round(marginMm * pxPerMm);
      const marginYPx = Math.round(marginMm * pxPerMm);

      const availableWidth = a4WidthPx - marginXPx * 2;
      const availableHeight = a4HeightPx - marginYPx * 2;

      const cols = Math.max(1, Math.floor((availableWidth + gapPx) / (photoWPx + gapPx)));
      const rows = Math.max(1, Math.floor((availableHeight + gapPx) / (photoHPx + gapPx)));
      const totalPhotos = cols * rows;

      // Center the grid on the sheet
      const gridWidth = cols * photoWPx + (cols - 1) * gapPx;
      const gridHeight = rows * photoHPx + (rows - 1) * gapPx;
      const startX = Math.round((a4WidthPx - gridWidth) / 2);
      const startY = Math.round((a4HeightPx - gridHeight) / 2);

      // Draw photos and cut guidelines
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const posX = startX + c * (photoWPx + gapPx);
          const posY = startY + r * (photoHPx + gapPx);

          a4Ctx.drawImage(singleCanvas, posX, posY, photoWPx, photoHPx);

          // Subtle photo border guide for clean cutting
          a4Ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
          a4Ctx.lineWidth = 1;
          a4Ctx.strokeRect(posX, posY, photoWPx, photoHPx);
        }
      }

      // Sheet Header info watermark for printing
      const sheetTitle = isStamp
        ? 'Stamp Size Photo Sheet'
        : selectedPresetId === 'custom'
        ? 'Custom Photo Sheet'
        : 'Passport Photo Sheet';

      a4Ctx.font = `500 ${Math.round(11 * pxPerMm)}px "Inter", Arial, sans-serif`;
      a4Ctx.fillStyle = '#888888';
      a4Ctx.textAlign = 'center';
      a4Ctx.fillText(
        `ToolBari ${sheetTitle} — ${totalPhotos} Photos (${Math.round(wMm)}x${Math.round(hMm)}mm @ ${dpi} DPI) — Print on A4 Photo Paper at 100% scale`,
        a4WidthPx / 2,
        startY - Math.round(6 * pxPerMm)
      );

      const a4Blob = await new Promise<Blob | null>((resolve) =>
        a4Canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.95)
      );
      if (!a4Blob) throw new Error('Failed to generate A4 sheet image');

      const aUrl = URL.createObjectURL(a4Blob);
      const aName = `${baseName}_${prefix}_A4_sheet_${totalPhotos}_photos.jpg`;

      setSingleDownloadUrl(sUrl);
      setSingleFileName(sName);
      setA4DownloadUrl(aUrl);
      setA4FileName(aName);
      setA4PhotoCount(totalPhotos);
      setIsExporting(false);
    } catch (err: any) {
      console.error('Passport/Stamp export error:', err);
      setError(err.message || 'Error generating photo files.');
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    if (imageSrc) URL.revokeObjectURL(imageSrc);
    if (singleDownloadUrl) URL.revokeObjectURL(singleDownloadUrl);
    if (a4DownloadUrl) URL.revokeObjectURL(a4DownloadUrl);

    setFile(null);
    setImageSrc(null);
    setImgElement(null);
    setSingleDownloadUrl(null);
    setA4DownloadUrl(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const currentPreset = PRESETS.find((p) => p.id === selectedPresetId);
  const dimsMm = currentDimensionsMm();
  const dimsPx = currentDimensionsPx();
  const isStamp = activeMode === 'stamp' || selectedPresetId.startsWith('stamp');
  const availablePresetsForMode = PRESETS.filter((p) => p.category === activeMode);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 960, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      {/* Top Level Mode Selector (Passport Size vs Stamp Size vs Custom) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          width: '100%',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            padding: 4,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-sm)',
            gap: 6,
            width: '100%',
            maxWidth: 620,
            boxSizing: 'border-box',
          }}
        >
          {/* Stamp Size Button */}
          <button
            type="button"
            onClick={() => handleModeChange('stamp')}
            style={{
              flex: '1 1 auto',
              minWidth: 140,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              border: activeMode === 'stamp' ? '1px solid var(--color-accent)' : '1px solid transparent',
              backgroundColor: activeMode === 'stamp' ? 'var(--color-accent)' : 'transparent',
              color: activeMode === 'stamp' ? 'var(--color-on-accent, #111111)' : 'var(--color-text)',
              fontWeight: activeMode === 'stamp' ? 700 : 500,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
              wordBreak: 'break-word',
            }}
          >
            <Stamp size={16} style={{ flexShrink: 0 }} />
            <span>Stamp Size Photo</span>
            <span
              style={{
                fontSize: 10,
                opacity: 0.9,
                padding: '2px 5px',
                borderRadius: 4,
                backgroundColor: activeMode === 'stamp' ? 'rgba(0,0,0,0.12)' : 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                whiteSpace: 'nowrap',
              }}
            >
              25×30mm
            </span>
          </button>

          {/* Passport Size Button */}
          <button
            type="button"
            onClick={() => handleModeChange('passport')}
            style={{
              flex: '1 1 auto',
              minWidth: 140,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              border: activeMode === 'passport' ? '1px solid var(--color-accent)' : '1px solid transparent',
              backgroundColor: activeMode === 'passport' ? 'var(--color-accent)' : 'transparent',
              color: activeMode === 'passport' ? 'var(--color-on-accent, #111111)' : 'var(--color-text)',
              fontWeight: activeMode === 'passport' ? 700 : 500,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
              wordBreak: 'break-word',
            }}
          >
            <UserCheck size={16} style={{ flexShrink: 0 }} />
            <span>Passport Size Photo</span>
            <span
              style={{
                fontSize: 10,
                opacity: 0.9,
                padding: '2px 5px',
                borderRadius: 4,
                backgroundColor: activeMode === 'passport' ? 'rgba(0,0,0,0.12)' : 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                whiteSpace: 'nowrap',
              }}
            >
              40×50mm
            </span>
          </button>

          {/* Custom Size Button */}
          <button
            type="button"
            onClick={() => handleModeChange('custom')}
            style={{
              flex: '1 1 auto',
              minWidth: 110,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              border: activeMode === 'custom' ? '1px solid var(--color-accent)' : '1px solid transparent',
              backgroundColor: activeMode === 'custom' ? 'var(--color-accent)' : 'transparent',
              color: activeMode === 'custom' ? 'var(--color-on-accent, #111111)' : 'var(--color-text)',
              fontWeight: activeMode === 'custom' ? 700 : 500,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
              wordBreak: 'break-word',
            }}
          >
            <Maximize2 size={16} style={{ flexShrink: 0 }} />
            <span>Custom Size</span>
          </button>
        </div>

        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'center', padding: '0 8px', wordBreak: 'break-word' }}>
          {activeMode === 'stamp' ? (
            <span>🏷️ <strong>Stamp Size Mode Active:</strong> Create official 25×30mm, 20×25mm & 25×25mm stamp photos (fits 48+ photos per A4 print sheet).</span>
          ) : activeMode === 'passport' ? (
            <span>🛂 <strong>Passport Size Mode Active:</strong> Create official 40×50mm, 35×45mm & 2×2 inch biometric passport and visa photos.</span>
          ) : (
            <span>⚙️ <strong>Custom Size Mode Active:</strong> Enter any custom width, height, and unit in millimeters, centimeters, or inches.</span>
          )}
        </div>
      </div>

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
            padding: '40px 18px',
            textAlign: 'center',
            backgroundColor: isDragOver ? 'var(--color-bg-alt)' : 'var(--color-bg-card)',
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            boxSizing: 'border-box',
            maxWidth: '100%',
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
          <div style={{ maxWidth: '100%', padding: '0 8px' }}>
            <h3 style={{ margin: '0 0 6px 0', fontSize: 18, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word' }}>
              Choose a Portrait or Selfie Photo
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
              {activeMode === 'stamp'
                ? 'Upload JPG, PNG, or WebP to create exact Stamp Size (25×30mm or 20×25mm) photos'
                : activeMode === 'passport'
                ? 'Upload JPG, PNG, or WebP to create exact Passport & Visa photos with biometric face guides'
                : 'Upload JPG, PNG, or WebP to create custom-dimension print photos'}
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
              marginTop: 4,
              textAlign: 'center',
              wordBreak: 'break-word',
              maxWidth: '100%',
              padding: '0 8px',
            }}
          >
            <ShieldCheck size={14} style={{ flexShrink: 0 }} />
            <span>100% In-Browser. Your facial photo never touches a server.</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>
      )}

      {/* Editor & Configuration */}
      {file && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 20,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
          }}
        >
          {/* Left Column: Interactive Canvas & Reposition */}
          <div
            className="card"
            style={{
              padding: 20,
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
              boxSizing: 'border-box',
              maxWidth: '100%',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
                {isStamp ? '🏷️ Touch or drag to align face' : '🛂 Touch or drag to align eyes & chin'}
              </span>
              <button
                type="button"
                onClick={() => setShowBiometricGuide(!showBiometricGuide)}
                className="btn btn-ghost"
                style={{ fontSize: 12, padding: '4px 8px', color: 'var(--color-accent)' }}
              >
                {showBiometricGuide ? 'Hide Guide' : 'Show Guide'}
              </button>
            </div>

            {/* Canvas Viewport Frame with Touch Interaction */}
            <div
              style={{
                position: 'relative',
                border: '2px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                backgroundColor: '#EEEEEE',
                boxShadow: 'var(--shadow-sm)',
                cursor: isDragging ? 'grabbing' : 'grab',
                userSelect: 'none',
                touchAction: 'none', // Prevents touch drag from scrolling the webpage on mobile!
                maxWidth: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
            >
              <canvas
                ref={canvasRef}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  height: 'auto',
                  objectFit: 'contain',
                }}
              />

              {/* Biometric Oval Head Alignment Overlay */}
              {showBiometricGuide && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {/* Head Oval */}
                  <div
                    style={{
                      width: isStamp ? '66%' : '60%',
                      height: isStamp ? '72%' : '70%',
                      borderRadius: '50% 50% 45% 45%',
                      border: '2px dashed rgba(217, 67, 15, 0.75)',
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.25)',
                      position: 'relative',
                    }}
                  >
                    {/* Eye level line */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '42%',
                        left: 0,
                        right: 0,
                        borderTop: '1px dashed rgba(217, 67, 15, 0.8)',
                      }}
                    />
                    {/* Chin guideline */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: '20%',
                        right: '20%',
                        borderBottom: '1px solid rgba(217, 67, 15, 0.8)',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 8,
                      fontSize: 10,
                      fontWeight: 600,
                      color: '#FFFFFF',
                      backgroundColor: 'rgba(0,0,0,0.65)',
                      padding: '2px 8px',
                      borderRadius: 4,
                      fontFamily: 'var(--font-mono)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isStamp ? 'Stamp Photo Face Guide' : 'Eyes at dashed line, chin at guide'}
                  </div>
                </div>
              )}
            </div>

            {/* Reposition & Zoom Controls */}
            <div style={{ display: 'flex', gap: 12, width: '100%', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 140 }}>
                <ZoomOut size={16} color="var(--color-text-secondary)" style={{ flexShrink: 0 }} />
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                />
                <ZoomIn size={16} color="var(--color-text-secondary)" style={{ flexShrink: 0 }} />
              </div>

              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="btn btn-secondary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  border: '1px solid var(--color-border)',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <RotateCw size={14} />
                <span>Rotate</span>
              </button>
            </div>
          </div>

          {/* Right Column: Presets, Background & Export */}
          <div
            className="card"
            style={{
              padding: 20,
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              boxSizing: 'border-box',
              maxWidth: '100%',
              overflow: 'hidden',
            }}
          >
            {/* Header with Change File */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word', marginTop: 2 }}>
                  {Math.round(dimsMm.width)} × {Math.round(dimsMm.height)} mm ({dimsPx.width}×{dimsPx.height}px @ {dpi} DPI)
                </div>
              </div>
              <button
                onClick={handleReset}
                className="btn btn-ghost"
                style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
              >
                <RefreshCw size={12} />
                <span>Change</span>
              </button>
            </div>

            {/* Presets Cards for Current Mode */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 4 }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                  {activeMode === 'stamp' ? '🏷️ Select Stamp Size Preset' : activeMode === 'passport' ? '🛂 Select Passport Preset' : '⚙️ Custom Dimensions'}
                </label>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                  Fits ~{estimateA4Count()} photos on A4
                </span>
              </div>

              {/* Quick Select Buttons Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))',
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                {availablePresetsForMode.map((p) => {
                  const isSelected = selectedPresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p.id)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: isSelected ? '2px solid var(--color-accent)' : '1px solid var(--color-border)',
                        backgroundColor: isSelected ? 'var(--color-bg-alt)' : 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        transition: 'all var(--transition-fast)',
                        minWidth: 0,
                        wordBreak: 'break-word',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: isSelected ? 'var(--color-accent)' : 'var(--color-text)' }}>
                          {p.badge}
                        </span>
                        {isSelected && <Check size={14} color="var(--color-accent)" style={{ flexShrink: 0 }} />}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.2 }}>
                        {p.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Dropdown for All Presets */}
              <select
                value={selectedPresetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg)',
                  color: 'var(--color-text)',
                  fontSize: 13,
                  fontWeight: 500,
                  outline: 'none',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <optgroup label="🏷️ Stamp Size Photos">
                  {PRESETS.filter((p) => p.category === 'stamp').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.badge}) — {p.country}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="🛂 Passport & Visa Photos">
                  {PRESETS.filter((p) => p.category === 'passport').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.badge}) — {p.country}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="⚙️ Custom Dimensions">
                  <option value="custom">Custom Dimensions (mm, cm, inch, px)</option>
                </optgroup>
              </select>

              {currentPreset && (
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 6, lineHeight: 1.4, wordBreak: 'break-word' }}>
                  {currentPreset.description}
                </div>
              )}
            </div>

            {/* Custom Dimensions if selected */}
            {selectedPresetId === 'custom' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 80px), 1fr))',
                  gap: 10,
                  padding: 12,
                  backgroundColor: 'var(--color-bg-alt)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  boxSizing: 'border-box',
                }}
              >
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 2 }}>Width</label>
                  <input
                    type="number"
                    min="5"
                    max="500"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(parseFloat(e.target.value) || 35)}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 4,
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg)',
                      color: 'var(--color-text)',
                      fontSize: 13,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 2 }}>Height</label>
                  <input
                    type="number"
                    min="5"
                    max="500"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(parseFloat(e.target.value) || 45)}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 4,
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg)',
                      color: 'var(--color-text)',
                      fontSize: 13,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 2 }}>Unit</label>
                  <select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value as any)}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 4,
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg)',
                      color: 'var(--color-text)',
                      fontSize: 13,
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="inch">inch</option>
                    <option value="px">px</option>
                  </select>
                </div>
              </div>
            )}

            {/* DPI Selector */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                Print Resolution (DPI)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 85px), 1fr))', gap: 6 }}>
                {[
                  { label: '300 DPI (Standard)', val: 300 },
                  { label: '600 DPI (Sharp)', val: 600 },
                  { label: '150 DPI (Draft)', val: 150 },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setDpi(item.val)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: dpi === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: dpi === item.val ? 'var(--color-bg-card)' : 'transparent',
                      color: dpi === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 11,
                      fontWeight: dpi === item.val ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'center',
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Background Color Palette */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 8 }}>
                Background Color Tint
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {BACKGROUND_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBgColor(opt.color)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: bgColor === opt.color ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: opt.color === 'transparent' ? 'var(--color-bg-alt)' : opt.color,
                      color: opt.id === 'blue' ? '#FFFFFF' : '#111111',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>{opt.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Generate & Export Button */}
            <div style={{ paddingTop: 4 }}>
              <button
                type="button"
                onClick={handleExport}
                disabled={isExporting}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent, #111111)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: isExporting ? 'not-allowed' : 'pointer',
                  opacity: isExporting ? 0.7 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  wordBreak: 'break-word',
                  textAlign: 'center',
                }}
              >
                {isExporting ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Rendering Photos...</span>
                  </>
                ) : (
                  <>
                    {isStamp ? <Stamp size={16} /> : <FileImage size={16} />}
                    <span>
                      {isStamp
                        ? `Generate Stamp Photos (${Math.round(dimsMm.width)}×${Math.round(dimsMm.height)}mm)`
                        : selectedPresetId === 'custom'
                        ? 'Generate Custom Photos'
                        : `Generate Passport Photos (${Math.round(dimsMm.width)}×${Math.round(dimsMm.height)}mm)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Notice */}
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
            wordBreak: 'break-word',
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{error}</div>
        </div>
      )}

      {/* Results Section: Single Photo + A4 Print Sheet */}
      {singleDownloadUrl && a4DownloadUrl && (
        <div
          className="card"
          style={{
            padding: 20,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            maxWidth: '100%',
            overflow: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={20} color="var(--color-success, #10b981)" style={{ flexShrink: 0 }} />
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word' }}>
              {isStamp ? 'Stamp Size Photos Ready to Download & Print' : 'Passport Photos Ready to Download & Print'}
            </h4>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
              gap: 14,
            }}
          >
            {/* Option 1: Single Photo */}
            <div
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 14,
                backgroundColor: 'var(--color-bg)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                minWidth: 0,
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {isStamp ? <Stamp size={20} color="var(--color-accent)" style={{ flexShrink: 0 }} /> : <FileImage size={20} color="var(--color-accent)" style={{ flexShrink: 0 }} />}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word' }}>
                    {isStamp ? 'Single Stamp Photo' : 'Single Photo'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>
                    {dimsPx.width} × {dimsPx.height} px ({Math.round(dimsMm.width)}×{Math.round(dimsMm.height)}mm @ {dpi} DPI)
                  </div>
                </div>
              </div>
              <a
                href={singleDownloadUrl}
                download={singleFileName}
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  fontSize: 13,
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                  textDecoration: 'none',
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent, #111111)',
                  borderRadius: 'var(--radius-sm)',
                  wordBreak: 'break-word',
                  textAlign: 'center',
                }}
              >
                <Download size={14} style={{ flexShrink: 0 }} />
                <span>{isStamp ? 'Download Stamp Photo' : 'Download Single Photo'}</span>
              </a>
            </div>

            {/* Option 2: Full A4 Printable Sheet */}
            <div
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 14,
                backgroundColor: 'var(--color-bg)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                minWidth: 0,
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Printer size={20} color="var(--color-accent)" style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word' }}>
                    A4 Printable Sheet ({a4PhotoCount} Photos)
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>
                    {isStamp
                      ? `Sheet with ${a4PhotoCount} stamp photos & cut lines`
                      : `Sheet with ${a4PhotoCount} passport photos & cut lines`}
                  </div>
                </div>
              </div>
              <a
                href={a4DownloadUrl}
                download={a4FileName}
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  fontSize: 13,
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                  textDecoration: 'none',
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent, #111111)',
                  borderRadius: 'var(--radius-sm)',
                  wordBreak: 'break-word',
                  textAlign: 'center',
                }}
              >
                <Printer size={14} style={{ flexShrink: 0 }} />
                <span>Download A4 Sheet ({a4PhotoCount} Photos)</span>
              </a>
            </div>
          </div>

          <div
            style={{
              fontSize: 12,
              color: 'var(--color-text-muted)',
              borderTop: '1px solid var(--color-border)',
              paddingTop: 12,
              wordBreak: 'break-word',
            }}
          >
            <strong>Note on Printing & Compliance:</strong> When printing the A4 Sheet on photo paper, set printer scaling to <strong>100% (Actual Size)</strong> to maintain the exact {Math.round(dimsMm.width)} × {Math.round(dimsMm.height)} mm physical measurements.
          </div>
        </div>
      )}
    </div>
  );
}
