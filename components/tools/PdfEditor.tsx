'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

interface PdfEditorProps {
  tool: ToolDefinition;
}

interface TextAnnotation {
  id: string;
  page: number;
  x: number; // in unscaled PDF points
  y: number; // in unscaled PDF points
  text: string;
  fontSize: number;
  color: string;
  isBold: boolean;
}

interface ImageAnnotation {
  id: string;
  page: number;
  x: number; // in unscaled PDF points
  y: number; // in unscaled PDF points
  width: number; // in unscaled PDF points
  height: number; // in unscaled PDF points
  dataUrl: string;
  aspectRatio: number;
}

interface DrawAnnotation {
  id: string;
  page: number;
  points: { x: number; y: number }[]; // in unscaled PDF points
  color: string;
  lineWidth: number;
  isHighlight: boolean;
}

interface WhiteoutAnnotation {
  id: string;
  page: number;
  x: number; // in unscaled PDF points
  y: number; // in unscaled PDF points
  width: number;
  height: number;
  color: string;
}

type AnnotationType = 'text' | 'image' | 'draw' | 'whiteout' | 'stamp';

interface HistoryItem {
  id: string;
  type: AnnotationType;
  page: number;
  data: TextAnnotation | ImageAnnotation | DrawAnnotation | WhiteoutAnnotation;
}

// Convert any image format to PNG bytes for reliable embedding in pdf-lib
async function toPngBytes(dataUrlOrFile: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width || 300;
      c.height = img.naturalHeight || img.height || 300;
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context failed'));
      ctx.drawImage(img, 0, 0);
      c.toBlob(async (blob) => {
        if (!blob) return reject(new Error('Blob generation failed'));
        const buffer = await blob.arrayBuffer();
        resolve(new Uint8Array(buffer));
      }, 'image/png');
    };
    img.onerror = (err) => reject(err);
    img.src = dataUrlOrFile;
  });
}

// Render page drawings and highlights into a PNG image for embedding into PDF
async function renderDrawingsToPng(
  drawings: DrawAnnotation[],
  pageWidth: number,
  pageHeight: number
): Promise<Uint8Array | null> {
  if (!drawings.length) return null;
  const c = document.createElement('canvas');
  const scale = 2; // 2x for sharp retina rendering
  c.width = Math.round(pageWidth * scale);
  c.height = Math.round(pageHeight * scale);
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  drawings.forEach((d) => {
    if (!d.points.length) return;
    ctx.save();
    ctx.strokeStyle = d.color;
    ctx.lineWidth = d.lineWidth * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (d.isHighlight) {
      ctx.globalAlpha = 0.38;
    }
    ctx.beginPath();
    ctx.moveTo(d.points[0].x * scale, d.points[0].y * scale);
    for (let i = 1; i < d.points.length; i++) {
      ctx.lineTo(d.points[i].x * scale, d.points[i].y * scale);
    }
    ctx.stroke();
    ctx.restore();
  });

  return new Promise((resolve) => {
    c.toBlob(async (blob) => {
      if (!blob) return resolve(null);
      const buf = await blob.arrayBuffer();
      resolve(new Uint8Array(buf));
    }, 'image/png');
  });
}

export function PdfEditor({ tool }: PdfEditorProps) {
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.25);
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number }>({ width: 595, height: 842 });

  // Active Tool Mode
  const [activeTool, setActiveTool] = useState<'select' | 'text' | 'image' | 'draw' | 'highlight' | 'whiteout' | 'stamp'>('select');

  // Annotation options
  const [textColor, setTextColor] = useState<string>('#0f172a');
  const [textSize, setTextSize] = useState<number>(16);
  const [textBold, setTextBold] = useState<boolean>(false);
  const [drawColor, setDrawColor] = useState<string>('#4f46e5');
  const [drawWidth, setDrawWidth] = useState<number>(3);
  const [stampText, setStampText] = useState<string>('APPROVED');

  // Unified Annotation Store
  const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
  const [imageAnnotations, setImageAnnotations] = useState<ImageAnnotation[]>([]);
  const [drawAnnotations, setDrawAnnotations] = useState<DrawAnnotation[]>([]);
  const [whiteouts, setWhiteouts] = useState<WhiteoutAnnotation[]>([]);

  // Unified Chronological Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<HistoryItem[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryItem[]>([]);

  // Selected Element State (for dragging, resizing, or deletion)
  const [selectedElement, setSelectedElement] = useState<{ type: 'image' | 'text'; id: string } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState<boolean>(false);

  // Text placement dialog state
  const [activeTextInput, setActiveTextInput] = useState<{ x: number; y: number; text: string } | null>(null);

  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([]);

  // Whiteout drawing state
  const [whiteoutStart, setWhiteoutStart] = useState<{ x: number; y: number } | null>(null);
  const [whiteoutCurrent, setWhiteoutCurrent] = useState<{ x: number; y: number } | null>(null);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  // Cached image loader for canvas rendering
  const getCachedImage = useCallback((dataUrl: string, onReady?: () => void): HTMLImageElement => {
    if (imageCacheRef.current.has(dataUrl)) {
      return imageCacheRef.current.get(dataUrl)!;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = dataUrl;
    img.onload = () => {
      if (onReady) onReady();
    };
    imageCacheRef.current.set(dataUrl, img);
    return img;
  }, []);

  // Initialize PDF.js on file load
  useEffect(() => {
    if (!file) return;

    let isMounted = true;
    const loadPdf = async () => {
      try {
        setError(null);
        setStatusMessage(null);
        setDownloadUrl(null);

        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
        const loadedDoc = await loadingTask.promise;

        if (!isMounted) return;
        setPdfDoc(loadedDoc);
        setTotalPages(loadedDoc.numPages);
        setCurrentPage(1);

        // Fetch first page unscaled dimensions
        const page1 = await loadedDoc.getPage(1);
        const unscaledViewport = page1.getViewport({ scale: 1 });
        setPageDimensions({ width: unscaledViewport.width, height: unscaledViewport.height });
      } catch (err: any) {
        if (isMounted) {
          setError('Failed to load PDF: ' + (err?.message || 'Invalid format'));
        }
      }
    };

    loadPdf();
    return () => {
      isMounted = false;
    };
  }, [file]);

  // Render current page onto background canvas
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !overlayCanvasRef.current) return;

    try {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: zoom });

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const overlayCanvas = overlayCanvasRef.current;
      overlayCanvas.width = viewport.width;
      overlayCanvas.height = viewport.height;

      setPageDimensions({ width: viewport.width / zoom, height: viewport.height / zoom });

      const renderContext = {
        canvasContext: ctx,
        viewport,
      };

      await page.render(renderContext).promise;
      drawOverlayAnnotations();
    } catch (err: any) {
      console.error('Error rendering page:', err);
    }
  }, [pdfDoc, currentPage, zoom]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  // Redraw all annotations on overlay canvas
  const drawOverlayAnnotations = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw whiteouts
    whiteouts
      .filter((w) => w.page === currentPage)
      .forEach((w) => {
        ctx.fillStyle = w.color;
        ctx.fillRect(w.x * zoom, w.y * zoom, w.width * zoom, w.height * zoom);
      });

    // 2. Draw user images / pictures
    imageAnnotations
      .filter((img) => img.page === currentPage)
      .forEach((img) => {
        const cached = getCachedImage(img.dataUrl, () => drawOverlayAnnotations());
        if (cached && cached.complete && cached.naturalWidth > 0) {
          ctx.drawImage(
            cached,
            img.x * zoom,
            img.y * zoom,
            img.width * zoom,
            img.height * zoom
          );

          // If this image is currently selected, draw selection outline & resize handle
          if (selectedElement?.type === 'image' && selectedElement.id === img.id) {
            ctx.save();
            ctx.strokeStyle = '#6366f1';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(
              img.x * zoom,
              img.y * zoom,
              img.width * zoom,
              img.height * zoom
            );

            // Draw corner resize handle (bottom-right)
            ctx.setLineDash([]);
            ctx.fillStyle = '#6366f1';
            const handleSize = 10;
            const hx = (img.x + img.width) * zoom - handleSize / 2;
            const hy = (img.y + img.height) * zoom - handleSize / 2;
            ctx.fillRect(hx, hy, handleSize, handleSize);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(hx, hy, handleSize, handleSize);
            ctx.restore();
          }
        }
      });

    // 3. Draw freehand drawings & highlights
    drawAnnotations
      .filter((d) => d.page === currentPage)
      .forEach((d) => {
        if (!d.points.length) return;
        ctx.save();
        ctx.strokeStyle = d.color;
        ctx.lineWidth = d.lineWidth * zoom;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (d.isHighlight) {
          ctx.globalAlpha = 0.38;
        }

        ctx.beginPath();
        ctx.moveTo(d.points[0].x * zoom, d.points[0].y * zoom);
        for (let i = 1; i < d.points.length; i++) {
          ctx.lineTo(d.points[i].x * zoom, d.points[i].y * zoom);
        }
        ctx.stroke();
        ctx.restore();
      });

    // 4. Draw placed text annotations
    textAnnotations
      .filter((t) => t.page === currentPage)
      .forEach((t) => {
        ctx.save();
        ctx.font = `${t.isBold ? 'bold ' : ''}${Math.round(t.fontSize * zoom)}px Inter, sans-serif`;
        ctx.fillStyle = t.color;
        ctx.textBaseline = 'top';
        ctx.fillText(t.text, t.x * zoom, t.y * zoom);

        // If selected, draw indicator box
        if (selectedElement?.type === 'text' && selectedElement.id === t.id) {
          const metrics = ctx.measureText(t.text);
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(
            t.x * zoom - 3,
            t.y * zoom - 2,
            metrics.width + 6,
            t.fontSize * zoom + 4
          );
        }
        ctx.restore();
      });

    // 5. Temporary whiteout preview while dragging
    if (whiteoutStart && whiteoutCurrent) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5;
      const rectX = Math.min(whiteoutStart.x, whiteoutCurrent.x);
      const rectY = Math.min(whiteoutStart.y, whiteoutCurrent.y);
      const rectW = Math.abs(whiteoutCurrent.x - whiteoutStart.x);
      const rectH = Math.abs(whiteoutCurrent.y - whiteoutStart.y);
      ctx.fillRect(rectX, rectY, rectW, rectH);
      ctx.strokeRect(rectX, rectY, rectW, rectH);
    }
  }, [
    currentPage,
    whiteouts,
    imageAnnotations,
    drawAnnotations,
    textAnnotations,
    zoom,
    selectedElement,
    whiteoutStart,
    whiteoutCurrent,
    getCachedImage,
  ]);

  useEffect(() => {
    drawOverlayAnnotations();
  }, [drawOverlayAnnotations]);

  // Pointer event handlers on overlay canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const unscaledX = x / zoom;
    const unscaledY = y / zoom;

    // 1. Check if clicking on bottom-right resize handle of selected image
    if (selectedElement?.type === 'image') {
      const img = imageAnnotations.find((i) => i.id === selectedElement.id);
      if (img && img.page === currentPage) {
        const handleX = (img.x + img.width) * zoom;
        const handleY = (img.y + img.height) * zoom;
        const dist = Math.hypot(x - handleX, y - handleY);
        if (dist <= 14) {
          setIsResizing(true);
          return;
        }
      }
    }

    // 2. Check if clicked on any image on current page (topmost first)
    const imagesOnPage = imageAnnotations.filter((i) => i.page === currentPage);
    for (let i = imagesOnPage.length - 1; i >= 0; i--) {
      const img = imagesOnPage[i];
      if (
        unscaledX >= img.x &&
        unscaledX <= img.x + img.width &&
        unscaledY >= img.y &&
        unscaledY <= img.y + img.height
      ) {
        setSelectedElement({ type: 'image', id: img.id });
        setIsDragging(true);
        setDragOffset({ x: unscaledX - img.x, y: unscaledY - img.y });
        setActiveTool('select');
        return;
      }
    }

    // 3. Check if clicked on any text on current page (if in select or text mode)
    if (activeTool === 'select') {
      const textsOnPage = textAnnotations.filter((t) => t.page === currentPage);
      for (let i = textsOnPage.length - 1; i >= 0; i--) {
        const t = textsOnPage[i];
        const approxWidth = t.text.length * (t.fontSize * 0.6);
        const approxHeight = t.fontSize * 1.2;
        if (
          unscaledX >= t.x - 4 &&
          unscaledX <= t.x + approxWidth + 4 &&
          unscaledY >= t.y - 2 &&
          unscaledY <= t.y + approxHeight + 2
        ) {
          setSelectedElement({ type: 'text', id: t.id });
          setIsDragging(true);
          setDragOffset({ x: unscaledX - t.x, y: unscaledY - t.y });
          return;
        }
      }
    }

    // Deselect if clicked empty area
    if (activeTool === 'select') {
      setSelectedElement(null);
      return;
    }

    // 4. Handle other tool modes
    if (activeTool === 'text') {
      // Deselect any element and open clear high-contrast text input
      setSelectedElement(null);
      setActiveTextInput({ x, y, text: '' });
    } else if (activeTool === 'stamp') {
      const newStamp: TextAnnotation = {
        id: crypto.randomUUID(),
        page: currentPage,
        x: unscaledX,
        y: unscaledY,
        text: `[${stampText}]`,
        fontSize: 22,
        color: stampText === 'APPROVED' ? '#10b981' : '#ef4444',
        isBold: true,
      };
      setTextAnnotations((prev) => [...prev, newStamp]);
      setUndoStack((prev) => [
        ...prev,
        { id: newStamp.id, type: 'stamp', page: currentPage, data: newStamp },
      ]);
      setRedoStack([]);
      setSelectedElement({ type: 'text', id: newStamp.id });
    } else if (activeTool === 'draw' || activeTool === 'highlight') {
      setIsDrawing(true);
      setCurrentPath([{ x: unscaledX, y: unscaledY }]);
    } else if (activeTool === 'whiteout') {
      setWhiteoutStart({ x, y });
      setWhiteoutCurrent({ x, y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const unscaledX = x / zoom;
    const unscaledY = y / zoom;

    if (isResizing && selectedElement?.type === 'image') {
      // Resize image maintaining aspect ratio
      setImageAnnotations((prev) =>
        prev.map((img) => {
          if (img.id !== selectedElement.id) return img;
          const newWidth = Math.max(30, Math.min(unscaledX - img.x, pageDimensions.width - img.x));
          const newHeight = newWidth / img.aspectRatio;
          return { ...img, width: newWidth, height: newHeight };
        })
      );
      drawOverlayAnnotations();
    } else if (isDragging && selectedElement) {
      if (selectedElement.type === 'image') {
        setImageAnnotations((prev) =>
          prev.map((img) => {
            if (img.id !== selectedElement.id) return img;
            const newX = Math.max(0, Math.min(unscaledX - dragOffset.x, pageDimensions.width - img.width));
            const newY = Math.max(0, Math.min(unscaledY - dragOffset.y, pageDimensions.height - img.height));
            return { ...img, x: newX, y: newY };
          })
        );
      } else if (selectedElement.type === 'text') {
        setTextAnnotations((prev) =>
          prev.map((t) => {
            if (t.id !== selectedElement.id) return t;
            const newX = Math.max(0, Math.min(unscaledX - dragOffset.x, pageDimensions.width - 20));
            const newY = Math.max(0, Math.min(unscaledY - dragOffset.y, pageDimensions.height - 20));
            return { ...t, x: newX, y: newY };
          })
        );
      }
      drawOverlayAnnotations();
    } else if (isDrawing) {
      const next = [...currentPath, { x: unscaledX, y: unscaledY }];
      setCurrentPath(next);

      // Render live drawing stroke directly
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.strokeStyle = activeTool === 'highlight' ? '#fde047' : drawColor;
      ctx.lineWidth = (activeTool === 'highlight' ? 20 : drawWidth) * zoom;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (activeTool === 'highlight') ctx.globalAlpha = 0.38;

      ctx.beginPath();
      ctx.moveTo(next[next.length - 2].x * zoom, next[next.length - 2].y * zoom);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
    } else if (whiteoutStart) {
      setWhiteoutCurrent({ x, y });
      drawOverlayAnnotations();
    }
  };

  const handlePointerUp = () => {
    if (isResizing) {
      setIsResizing(false);
    }
    if (isDragging) {
      setIsDragging(false);
    }
    if (isDrawing && currentPath.length > 1) {
      const newDraw: DrawAnnotation = {
        id: crypto.randomUUID(),
        page: currentPage,
        points: currentPath,
        color: activeTool === 'highlight' ? '#fde047' : drawColor,
        lineWidth: activeTool === 'highlight' ? 20 : drawWidth,
        isHighlight: activeTool === 'highlight',
      };
      setDrawAnnotations((prev) => [...prev, newDraw]);
      setUndoStack((prev) => [
        ...prev,
        { id: newDraw.id, type: 'draw', page: currentPage, data: newDraw },
      ]);
      setRedoStack([]);
      setIsDrawing(false);
      setCurrentPath([]);
    } else if (whiteoutStart && whiteoutCurrent) {
      const x = Math.min(whiteoutStart.x, whiteoutCurrent.x) / zoom;
      const y = Math.min(whiteoutStart.y, whiteoutCurrent.y) / zoom;
      const width = Math.abs(whiteoutCurrent.x - whiteoutStart.x) / zoom;
      const height = Math.abs(whiteoutCurrent.y - whiteoutStart.y) / zoom;

      if (width > 4 && height > 4) {
        const newWhiteout: WhiteoutAnnotation = {
          id: crypto.randomUUID(),
          page: currentPage,
          x,
          y,
          width,
          height,
          color: '#ffffff',
        };
        setWhiteouts((prev) => [...prev, newWhiteout]);
        setUndoStack((prev) => [
          ...prev,
          { id: newWhiteout.id, type: 'whiteout', page: currentPage, data: newWhiteout },
        ]);
        setRedoStack([]);
      }
      setWhiteoutStart(null);
      setWhiteoutCurrent(null);
    }
  };

  // Add Image / Picture from user file input
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const imgFile = e.target.files?.[0];
    if (!imgFile) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const testImg = new Image();
      testImg.crossOrigin = 'anonymous';
      testImg.onload = () => {
        const naturalW = testImg.naturalWidth || 300;
        const naturalH = testImg.naturalHeight || 300;
        const ratio = naturalW / naturalH;

        // Default width to around 180 points or 35% of page width
        const defaultWidth = Math.min(220, Math.round(pageDimensions.width * 0.4));
        const defaultHeight = Math.round(defaultWidth / ratio);

        // Position near center of page
        const startX = Math.max(20, Math.round((pageDimensions.width - defaultWidth) / 2));
        const startY = Math.max(20, Math.round((pageDimensions.height - defaultHeight) / 2));

        const newImage: ImageAnnotation = {
          id: crypto.randomUUID(),
          page: currentPage,
          x: startX,
          y: startY,
          width: defaultWidth,
          height: defaultHeight,
          dataUrl,
          aspectRatio: ratio,
        };

        setImageAnnotations((prev) => [...prev, newImage]);
        setUndoStack((prev) => [
          ...prev,
          { id: newImage.id, type: 'image', page: currentPage, data: newImage },
        ]);
        setRedoStack([]);
        setSelectedElement({ type: 'image', id: newImage.id });
        setActiveTool('select');
        setStatusMessage('Picture added! Drag to place anywhere, or use handles/slider to resize.');
      };
      testImg.src = dataUrl;
    };
    reader.readAsDataURL(imgFile);

    // Reset input value so same image can be re-selected if needed
    e.target.value = '';
  };

  // Commit text input to annotations
  const commitTextInput = () => {
    if (activeTextInput && activeTextInput.text.trim()) {
      const newText: TextAnnotation = {
        id: crypto.randomUUID(),
        page: currentPage,
        x: activeTextInput.x / zoom,
        y: activeTextInput.y / zoom,
        text: activeTextInput.text.trim(),
        fontSize: textSize,
        color: textColor,
        isBold: textBold,
      };

      setTextAnnotations((prev) => [...prev, newText]);
      setUndoStack((prev) => [
        ...prev,
        { id: newText.id, type: 'text', page: currentPage, data: newText },
      ]);
      setRedoStack([]);
      setSelectedElement({ type: 'text', id: newText.id });
      setActiveTool('select');
    }
    setActiveTextInput(null);
  };

  // Unified Chronological Undo (undoes the EXACT last action made on this page)
  const handleUndo = () => {
    setUndoStack((prevUndo) => {
      // Find the last action made on current page
      const idx = prevUndo.findLastIndex((item) => item.page === currentPage);
      if (idx === -1) return prevUndo;

      const action = prevUndo[idx];

      // Remove from active state based on action type
      if (action.type === 'text' || action.type === 'stamp') {
        setTextAnnotations((prev) => prev.filter((t) => t.id !== action.id));
      } else if (action.type === 'image') {
        setImageAnnotations((prev) => prev.filter((img) => img.id !== action.id));
      } else if (action.type === 'draw') {
        setDrawAnnotations((prev) => prev.filter((d) => d.id !== action.id));
      } else if (action.type === 'whiteout') {
        setWhiteouts((prev) => prev.filter((w) => w.id !== action.id));
      }

      // Deselect if undone element was selected
      if (selectedElement?.id === action.id) {
        setSelectedElement(null);
      }

      // Push to redo stack
      setRedoStack((prevRedo) => [...prevRedo, action]);

      // Return remaining undo stack
      return prevUndo.filter((_, i) => i !== idx);
    });
  };

  // Chronological Redo
  const handleRedo = () => {
    setRedoStack((prevRedo) => {
      const idx = prevRedo.findLastIndex((item) => item.page === currentPage);
      if (idx === -1) return prevRedo;

      const action = prevRedo[idx];

      // Re-add to active state
      if (action.type === 'text' || action.type === 'stamp') {
        setTextAnnotations((prev) => [...prev, action.data as TextAnnotation]);
      } else if (action.type === 'image') {
        setImageAnnotations((prev) => [...prev, action.data as ImageAnnotation]);
      } else if (action.type === 'draw') {
        setDrawAnnotations((prev) => [...prev, action.data as DrawAnnotation]);
      } else if (action.type === 'whiteout') {
        setWhiteouts((prev) => [...prev, action.data as WhiteoutAnnotation]);
      }

      // Push back to undo stack
      setUndoStack((prevUndo) => [...prevUndo, action]);

      return prevRedo.filter((_, i) => i !== idx);
    });
  };

  // Delete currently selected element (Image or Text)
  const handleDeleteSelected = () => {
    if (!selectedElement) return;

    if (selectedElement.type === 'image') {
      const item = imageAnnotations.find((i) => i.id === selectedElement.id);
      if (item) {
        setImageAnnotations((prev) => prev.filter((i) => i.id !== selectedElement.id));
        setUndoStack((prev) => [
          ...prev,
          { id: item.id, type: 'image', page: currentPage, data: item },
        ]);
        setRedoStack([]);
      }
    } else if (selectedElement.type === 'text') {
      const item = textAnnotations.find((t) => t.id === selectedElement.id);
      if (item) {
        setTextAnnotations((prev) => prev.filter((t) => t.id !== selectedElement.id));
        setUndoStack((prev) => [
          ...prev,
          { id: item.id, type: 'text', page: currentPage, data: item },
        ]);
        setRedoStack([]);
      }
    }

    setSelectedElement(null);
  };

  // Clear all annotations on current page
  const handleClearPage = () => {
    setTextAnnotations((prev) => prev.filter((t) => t.page !== currentPage));
    setImageAnnotations((prev) => prev.filter((img) => img.page !== currentPage));
    setDrawAnnotations((prev) => prev.filter((d) => d.page !== currentPage));
    setWhiteouts((prev) => prev.filter((w) => w.page !== currentPage));
    setUndoStack((prev) => prev.filter((a) => a.page !== currentPage));
    setRedoStack((prev) => prev.filter((a) => a.page !== currentPage));
    setSelectedElement(null);
  };

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElement) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedElement(null);
        setActiveTextInput(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElement, currentPage]);

  // Burn in annotations with pdf-lib and export
  const exportEditedPdf = async () => {
    if (!file) return;
    setIsExporting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
      const pages = pdf.getPages();

      // Apply annotations page by page
      for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
        const page = pages[pageIdx];
        const pageNum = pageIdx + 1;
        const { width, height } = page.getSize();

        // 1. Whiteouts (burn in white rectangles)
        whiteouts
          .filter((w) => w.page === pageNum)
          .forEach((w) => {
            const yInPdf = height - w.y - w.height;
            page.drawRectangle({
              x: w.x,
              y: yInPdf,
              width: w.width,
              height: w.height,
              color: rgb(1, 1, 1),
            });
          });

        // 2. Images & Pictures (embed as PNG and draw onto PDF)
        const pageImages = imageAnnotations.filter((img) => img.page === pageNum);
        for (const img of pageImages) {
          try {
            const pngBytes = await toPngBytes(img.dataUrl);
            const embeddedImg = await pdf.embedPng(pngBytes);
            const yInPdf = height - img.y - img.height;
            page.drawImage(embeddedImg, {
              x: img.x,
              y: yInPdf,
              width: img.width,
              height: img.height,
            });
          } catch (imgErr) {
            console.error('Failed to embed image on page', pageNum, imgErr);
          }
        }

        // 3. Freehand Drawings and Highlights
        const pageDrawings = drawAnnotations.filter((d) => d.page === pageNum);
        if (pageDrawings.length > 0) {
          try {
            const drawPngBytes = await renderDrawingsToPng(pageDrawings, width, height);
            if (drawPngBytes) {
              const embeddedDraw = await pdf.embedPng(drawPngBytes);
              page.drawImage(embeddedDraw, {
                x: 0,
                y: 0,
                width,
                height,
              });
            }
          } catch (drawErr) {
            console.error('Failed to embed drawings on page', pageNum, drawErr);
          }
        }

        // 4. Text Annotations & Stamps
        textAnnotations
          .filter((t) => t.page === pageNum)
          .forEach((t) => {
            const hex = t.color.replace('#', '');
            const r = parseInt(hex.substring(0, 2), 16) / 255 || 0;
            const g = parseInt(hex.substring(2, 4), 16) / 255 || 0;
            const b = parseInt(hex.substring(4, 6), 16) / 255 || 0;

            // In canvas, y is top edge of text box
            const yInPdf = height - t.y - t.fontSize;
            page.drawText(t.text, {
              x: t.x,
              y: yInPdf,
              size: t.fontSize,
              font: t.isBold ? fontBold : font,
              color: rgb(r, g, b),
            });
          });
      }

      const pdfBytes = await pdf.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      setDownloadUrl(URL.createObjectURL(blob));
      setStatusMessage('Document exported successfully with all pictures, texts, whiteouts, and drawings baked in!');
    } catch (err: any) {
      setError('Export failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsExporting(false);
    }
  };

  const selectedImage = selectedElement?.type === 'image'
    ? imageAnnotations.find((i) => i.id === selectedElement.id)
    : null;

  const selectedText = selectedElement?.type === 'text'
    ? textAnnotations.find((t) => t.id === selectedElement.id)
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {!file ? (
        /* PDF Upload Zone */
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
            accept="application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
            }}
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
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M16 13H8" />
              <path d="M16 17H8" />
              <path d="M10 9H8" />
            </svg>
          </div>

          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>
              Select PDF Document to Edit
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Add pictures at any position, place clean text, draw signatures, highlight, and whiteout with zero server uploads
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
            Processed 100% on your device &bull; Zero Server Uploads
          </div>
        </div>
      ) : (
        /* PDF Editor Workspace */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Hidden Image Input for Add Picture Feature */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ display: 'none' }}
          />

          {/* Top Bar Navigation & Actions */}
          <div
            className="card"
            style={{
              padding: '12px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            {/* File info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>{file.name}</span>
              <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)', border: '1px solid var(--color-border)' }}>
                {totalPages} {totalPages === 1 ? 'Page' : 'Pages'}
              </span>
            </div>

            {/* Page Navigation - Centered */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="btn btn-secondary btn-sm"
              >
                Previous
              </button>
              <span style={{ fontSize: 13, fontWeight: 600, padding: '0 8px' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="btn btn-secondary btn-sm"
              >
                Next
              </button>
            </div>

            {/* Zoom & New file */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))} className="btn btn-ghost btn-sm" title="Zoom Out">
                -
              </button>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} className="btn btn-ghost btn-sm" title="Zoom In">
                +
              </button>
              <button
                onClick={() => {
                  setFile(null);
                  setPdfDoc(null);
                  setTextAnnotations([]);
                  setImageAnnotations([]);
                  setDrawAnnotations([]);
                  setWhiteouts([]);
                  setUndoStack([]);
                  setRedoStack([]);
                  setDownloadUrl(null);
                }}
                className="btn btn-secondary btn-sm"
                style={{ marginLeft: 6 }}
              >
                Open Another
              </button>
            </div>
          </div>

          {/* Centered Editing Tools Toolbar */}
          <div
            className="card"
            style={{
              padding: '14px 20px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'var(--color-bg-alt)',
            }}
          >
            {/* Mode selection buttons */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  setActiveTool('select');
                }}
                className={`btn btn-sm ${activeTool === 'select' ? 'btn-primary' : 'btn-secondary'}`}
                title="Select and reposition elements"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m3 3 7 18 3-7 7-3L3 3z" />
                </svg>
                Select / Move
              </button>

              <button
                onClick={() => {
                  setActiveTool('text');
                  setSelectedElement(null);
                }}
                className={`btn btn-sm ${activeTool === 'text' ? 'btn-primary' : 'btn-secondary'}`}
                title="Click anywhere to add clear text"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="4 7 4 4 20 4 20 7" />
                  <line x1="9" y1="20" x2="15" y2="20" />
                  <line x1="12" y1="4" x2="12" y2="20" />
                </svg>
                Add Text
              </button>

              <button
                onClick={() => imageInputRef.current?.click()}
                className={`btn btn-sm ${activeTool === 'image' ? 'btn-primary' : 'btn-secondary'}`}
                title="Insert photo, logo, signature or picture"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                Add Picture
              </button>

              <button
                onClick={() => {
                  setActiveTool('draw');
                  setSelectedElement(null);
                }}
                className={`btn btn-sm ${activeTool === 'draw' ? 'btn-primary' : 'btn-secondary'}`}
                title="Draw or sign freehand"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                Draw / Sign
              </button>

              <button
                onClick={() => {
                  setActiveTool('highlight');
                  setSelectedElement(null);
                }}
                className={`btn btn-sm ${activeTool === 'highlight' ? 'btn-primary' : 'btn-secondary'}`}
                title="Highlight document text"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m9 11-6 6v3h3l6-6" />
                  <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
                </svg>
                Highlight
              </button>

              <button
                onClick={() => {
                  setActiveTool('whiteout');
                  setSelectedElement(null);
                }}
                className={`btn btn-sm ${activeTool === 'whiteout' ? 'btn-primary' : 'btn-secondary'}`}
                title="Redact or whiteout area"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                </svg>
                Whiteout
              </button>

              <button
                onClick={() => {
                  setActiveTool('stamp');
                  setSelectedElement(null);
                }}
                className={`btn btn-sm ${activeTool === 'stamp' ? 'btn-primary' : 'btn-secondary'}`}
                title="Click page to stamp"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 14 14" />
                </svg>
                Stamp
              </button>
            </div>

            {/* Sub-options for Text */}
            {activeTool === 'text' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderLeft: '1px solid var(--color-border)', paddingLeft: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Color:</span>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  style={{ width: 28, height: 28, border: 'none', cursor: 'pointer', borderRadius: 4 }}
                  title="Text Color"
                />
                <select
                  value={textSize}
                  onChange={(e) => setTextSize(Number(e.target.value))}
                  className="input"
                  style={{ width: 78, height: 32, fontSize: 12, padding: '2px 6px' }}
                >
                  {[12, 14, 16, 18, 20, 24, 28, 32, 40].map((s) => (
                    <option key={s} value={s}>{s}px</option>
                  ))}
                </select>
                <button
                  onClick={() => setTextBold((b) => !b)}
                  className={`btn btn-sm ${textBold ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '4px 10px', fontWeight: 'bold' }}
                  title="Toggle Bold"
                >
                  B
                </button>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Click page to place</span>
              </div>
            )}

            {/* Sub-options for Draw */}
            {activeTool === 'draw' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderLeft: '1px solid var(--color-border)', paddingLeft: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Pen:</span>
                <input
                  type="color"
                  value={drawColor}
                  onChange={(e) => setDrawColor(e.target.value)}
                  style={{ width: 28, height: 28, border: 'none', cursor: 'pointer', borderRadius: 4 }}
                  title="Pen Color"
                />
                <select
                  value={drawWidth}
                  onChange={(e) => setDrawWidth(Number(e.target.value))}
                  className="input"
                  style={{ width: 72, height: 32, fontSize: 12, padding: '2px 6px' }}
                >
                  {[1, 2, 3, 5, 8].map((w) => (
                    <option key={w} value={w}>{w}px</option>
                  ))}
                </select>
              </div>
            )}

            {/* Sub-options for Stamp */}
            {activeTool === 'stamp' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderLeft: '1px solid var(--color-border)', paddingLeft: 12 }}>
                <select
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  className="input"
                  style={{ height: 32, fontSize: 12, padding: '2px 8px' }}
                >
                  <option value="APPROVED">APPROVED</option>
                  <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="FINAL">FINAL</option>
                  <option value="SIGN HERE">SIGN HERE</option>
                </select>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Click page to stamp</span>
              </div>
            )}

            {/* Chronological Undo / Redo & Clear Actions */}
            <div style={{ display: 'flex', gap: 6, borderLeft: '1px solid var(--color-border)', paddingLeft: 12 }}>
              <button
                onClick={handleUndo}
                disabled={!undoStack.some((item) => item.page === currentPage)}
                className="btn btn-secondary btn-sm"
                title="Undo last change on this page (Ctrl+Z)"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M3 7v6h6" />
                  <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                </svg>
                Undo
              </button>

              <button
                onClick={handleRedo}
                disabled={!redoStack.some((item) => item.page === currentPage)}
                className="btn btn-secondary btn-sm"
                title="Redo last change (Ctrl+Y)"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 7v6h-6" />
                  <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
                </svg>
                Redo
              </button>

              <button
                onClick={handleClearPage}
                className="btn btn-ghost btn-sm"
                title="Clear all annotations on this page"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Clear Page
              </button>
            </div>
          </div>

          {/* Contextual Action Bar when an element is selected */}
          {selectedImage && (
            <div
              className="card"
              style={{
                padding: '10px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
                flexWrap: 'wrap',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                border: '1px solid rgba(99, 102, 241, 0.25)',
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-accent)' }}>
                Selected Picture:
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Size:</span>
                <input
                  type="range"
                  min="40"
                  max="500"
                  value={Math.round(selectedImage.width)}
                  onChange={(e) => {
                    const newW = Number(e.target.value);
                    setImageAnnotations((prev) =>
                      prev.map((img) =>
                        img.id === selectedImage.id
                          ? { ...img, width: newW, height: newW / img.aspectRatio }
                          : img
                      )
                    );
                    drawOverlayAnnotations();
                  }}
                  style={{ width: 140, cursor: 'pointer' }}
                />
                <span style={{ fontSize: 12, fontWeight: 600 }}>{Math.round(selectedImage.width)}px</span>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={() => {
                    setImageAnnotations((prev) =>
                      prev.map((img) =>
                        img.id === selectedImage.id
                          ? { ...img, x: Math.round((pageDimensions.width - img.width) / 2) }
                          : img
                      )
                    );
                    drawOverlayAnnotations();
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: 12 }}
                >
                  Center Horizontally
                </button>
                <button
                  onClick={handleDeleteSelected}
                  className="btn btn-danger btn-sm"
                  style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  Delete Picture
                </button>
                <button
                  onClick={() => setSelectedElement(null)}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: 12 }}
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {selectedText && (
            <div
              className="card"
              style={{
                padding: '10px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
                flexWrap: 'wrap',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                border: '1px solid rgba(99, 102, 241, 0.25)',
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-accent)' }}>
                Selected Text:
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={selectedText.color}
                  onChange={(e) => {
                    const c = e.target.value;
                    setTextAnnotations((prev) =>
                      prev.map((t) => (t.id === selectedText.id ? { ...t, color: c } : t))
                    );
                    drawOverlayAnnotations();
                  }}
                  style={{ width: 26, height: 26, border: 'none', cursor: 'pointer', borderRadius: 4 }}
                />
                <select
                  value={selectedText.fontSize}
                  onChange={(e) => {
                    const fs = Number(e.target.value);
                    setTextAnnotations((prev) =>
                      prev.map((t) => (t.id === selectedText.id ? { ...t, fontSize: fs } : t))
                    );
                    drawOverlayAnnotations();
                  }}
                  className="input"
                  style={{ width: 74, height: 28, fontSize: 12, padding: '2px 4px' }}
                >
                  {[12, 14, 16, 18, 20, 24, 28, 32, 40].map((s) => (
                    <option key={s} value={s}>{s}px</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    setTextAnnotations((prev) =>
                      prev.map((t) => (t.id === selectedText.id ? { ...t, isBold: !t.isBold } : t))
                    );
                    drawOverlayAnnotations();
                  }}
                  className={`btn btn-sm ${selectedText.isBold ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '2px 8px', height: 28, fontWeight: 'bold' }}
                >
                  B
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={handleDeleteSelected}
                  className="btn btn-danger btn-sm"
                  style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  Delete Text
                </button>
                <button
                  onClick={() => setSelectedElement(null)}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: 12 }}
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Interactive Document Canvas Viewport */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-xl)',
              padding: '24px 16px',
              overflowX: 'auto',
              minHeight: 520,
              border: '1px solid var(--color-border)',
            }}
          >
            <div
              style={{
                position: 'relative',
                boxShadow: 'var(--shadow-lg)',
                borderRadius: 'var(--radius-sm)',
                overflow: 'visible',
                backgroundColor: '#ffffff',
                cursor:
                  isResizing
                    ? 'nwse-resize'
                    : isDragging
                    ? 'move'
                    : activeTool === 'text'
                    ? 'text'
                    : activeTool === 'draw' || activeTool === 'highlight' || activeTool === 'whiteout'
                    ? 'crosshair'
                    : 'default',
              }}
            >
              {/* Background PDF Page Canvas */}
              <canvas ref={canvasRef} style={{ display: 'block' }} />

              {/* Interactive Foreground Overlay Canvas */}
              <canvas
                ref={overlayCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  display: 'block',
                  touchAction: 'none',
                }}
              />

              {/* Clear, High-Contrast Floating Text Input Dialog */}
              {activeTextInput && (
                <div
                  style={{
                    position: 'absolute',
                    top: Math.max(10, activeTextInput.y - 40),
                    left: Math.max(10, Math.min(activeTextInput.x, (canvasRef.current?.width || 500) - 280)),
                    zIndex: 50,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    backgroundColor: '#ffffff',
                    color: '#09090b',
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
                    border: '2px solid var(--color-accent)',
                    minWidth: 280,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                      Add Text to PDF
                    </span>
                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      {textSize}px &bull; {textBold ? 'Bold' : 'Regular'}
                    </span>
                  </div>

                  {/* Crystal-clear input with explicit contrast background and text */}
                  <input
                    autoFocus
                    type="text"
                    placeholder="Type your text here..."
                    value={activeTextInput.text}
                    onChange={(e) => setActiveTextInput({ ...activeTextInput, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTextInput();
                      if (e.key === 'Escape') setActiveTextInput(null);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1.5px solid #cbd5e1',
                      outline: 'none',
                      fontSize: Math.max(14, textSize),
                      fontWeight: textBold ? 'bold' : 'normal',
                      color: textColor,
                      backgroundColor: '#f8fafc',
                      boxSizing: 'border-box',
                    }}
                  />

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 2 }}>
                    <button
                      onClick={() => setActiveTextInput(null)}
                      className="btn btn-secondary btn-sm"
                      style={{
                        fontSize: 12,
                        padding: '4px 10px',
                        height: 28,
                        color: '#475569',
                        backgroundColor: '#f1f5f9',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={commitTextInput}
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 12, padding: '4px 14px', height: 28 }}
                    >
                      Add Text
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Export Action Card - Centered */}
          <div
            className="card"
            style={{
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 16,
            }}
          >
            <div style={{ maxWidth: 540 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)' }}>
                Save and Download Modified Document
              </div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                Bakes all pictures, texts, whiteouts, freehand drawings, signatures, and stamps directly into the final PDF.
              </div>
            </div>

            <button
              onClick={exportEditedPdf}
              disabled={isExporting}
              className="btn btn-primary"
              style={{ padding: '12px 32px', fontSize: 15 }}
            >
              {isExporting ? 'Baking Edits into PDF...' : 'Save & Export PDF'}
            </button>

            {statusMessage && (
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--color-success)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {statusMessage}
              </div>
            )}

            {downloadUrl && (
              <a
                href={downloadUrl}
                download={`edited-${file.name}`}
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 28px',
                  textDecoration: 'none',
                  fontSize: 14,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download Edited PDF
              </a>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '12px 18px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-error)',
            fontSize: 13,
            fontWeight: 500,
            textAlign: 'center',
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
