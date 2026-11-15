import JSZip from 'jszip';

export interface PptxTextRun {
  text: string;
  fontSize: number; // in pixels
  bold: boolean;
  italic: boolean;
  color: string;
}

export interface PptxParagraph {
  align: 'left' | 'center' | 'right';
  runs: PptxTextRun[];
}

export interface PptxElement {
  type: 'shape' | 'image' | 'text';
  x: number;
  y: number;
  w: number;
  h: number;
  fillColor?: string;
  paragraphs?: PptxParagraph[];
  imageUrl?: string;
}

export interface PptxSlide {
  index: number;
  bgColor: string;
  elements: PptxElement[];
}

export interface PptxPresentation {
  width: number;
  height: number;
  slides: PptxSlide[];
  cleanup: () => void;
}

/**
 * Parses a PPTX file and returns presentation structure ready for canvas rendering.
 */
export async function parsePptx(file: File): Promise<PptxPresentation> {
  // Check if file is a legacy binary .ppt
  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer.slice(0, 8));
  if (
    header[0] === 0xd0 &&
    header[1] === 0xcf &&
    header[2] === 0x11 &&
    header[3] === 0xe0 &&
    header[4] === 0xa1 &&
    header[5] === 0xb1 &&
    header[6] === 0x1a &&
    header[7] === 0xe1
  ) {
    throw new Error(
      'This file is in legacy binary PowerPoint 97-2003 (.ppt) format. To convert without external servers, please save or re-export it as PowerPoint Presentation (.pptx) first.'
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Unable to read PowerPoint file. Please ensure it is a valid, uncorrupted .pptx presentation.');
  }

  const parser = new DOMParser();
  const objectUrls: string[] = [];

  // 1. Determine presentation dimensions
  let sldWidth = 960;
  let sldHeight = 540;

  const presXmlFile = zip.file('ppt/presentation.xml');
  const slideFileNames: string[] = [];

  if (presXmlFile) {
    const presXmlStr = await presXmlFile.async('text');
    const presDoc = parser.parseFromString(presXmlStr, 'application/xml');
    const sldSz = presDoc.querySelector('sldSz') || presDoc.querySelector('p\\:sldSz');
    if (sldSz) {
      const cx = parseInt(sldSz.getAttribute('cx') || '9144000', 10);
      const cy = parseInt(sldSz.getAttribute('cy') || '5143500', 10);
      sldWidth = 960;
      sldHeight = Math.round((960 * cy) / cx);
    }

    // Try reading presentation relationships for slide order
    const presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
    if (presRelsFile) {
      const relsStr = await presRelsFile.async('text');
      const relsDoc = parser.parseFromString(relsStr, 'application/xml');
      const rels = relsDoc.querySelectorAll('Relationship');
      const relMap: Record<string, string> = {};
      rels.forEach((r) => {
        const id = r.getAttribute('Id');
        const target = r.getAttribute('Target');
        if (id && target) relMap[id] = target.replace(/^(\.\.\/)+/, '').replace(/^ppt\//, '');
      });

      const sldIds = presDoc.querySelectorAll('sldId, p\\:sldId');
      sldIds.forEach((s) => {
        const rId = s.getAttribute('r:id') || s.getAttribute('id');
        if (rId && relMap[rId]) {
          let path = relMap[rId];
          if (!path.startsWith('ppt/')) path = 'ppt/' + path;
          slideFileNames.push(path);
        }
      });
    }
  }

  // Fallback slide discovery if relationships are absent or empty
  if (slideFileNames.length === 0) {
    const allFiles = Object.keys(zip.files);
    const discovered = allFiles
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        return numA - numB;
      });
    slideFileNames.push(...discovered);
  }

  if (slideFileNames.length === 0) {
    throw new Error('No slides found inside this PowerPoint presentation.');
  }

  const emuToPxX = sldWidth / 9144000;
  const emuToPxY = sldHeight / 5143500;

  const slides: PptxSlide[] = [];

  for (let i = 0; i < slideFileNames.length; i++) {
    const sldFileName = slideFileNames[i];
    const sldFile = zip.file(sldFileName);
    if (!sldFile) continue;

    const sldXmlStr = await sldFile.async('text');
    const sldDoc = parser.parseFromString(sldXmlStr, 'application/xml');

    // Load relationships for this slide (images)
    const relsFileName = sldFileName.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    const relsFile = zip.file(relsFileName);
    const mediaMap: Record<string, string> = {};

    if (relsFile) {
      const relsStr = await relsFile.async('text');
      const relsDoc = parser.parseFromString(relsStr, 'application/xml');
      const relElements = relsDoc.querySelectorAll('Relationship');
      for (let r = 0; r < relElements.length; r++) {
        const rel = relElements[r];
        const id = rel.getAttribute('Id');
        let target = rel.getAttribute('Target');
        if (id && target) {
          // Normalize to ppt/media/filename
          target = target.replace(/^\.\.\//, 'ppt/');
          if (!target.startsWith('ppt/')) target = 'ppt/' + target;
          const mediaFile = zip.file(target);
          if (mediaFile) {
            const blob = await mediaFile.async('blob');
            const url = URL.createObjectURL(blob);
            objectUrls.push(url);
            mediaMap[id] = url;
          }
        }
      }
    }

    // Slide background
    let bgColor = '#FFFFFF';
    const bgClr = sldDoc.querySelector('bg srgbClr, p\\:bg a\\:srgbClr, bgPr srgbClr, p\\:bgPr a\\:srgbClr');
    if (bgClr) {
      const val = bgClr.getAttribute('val');
      if (val) bgColor = '#' + val;
    }

    const elements: PptxElement[] = [];

    // Parse Pictures (<p:pic>)
    const pics = sldDoc.querySelectorAll('pic, p\\:pic');
    pics.forEach((pic) => {
      const xfrm = pic.querySelector('xfrm, a\\:xfrm');
      const off = xfrm?.querySelector('off, a\\:off');
      const ext = xfrm?.querySelector('ext, a\\:ext');
      const blip = pic.querySelector('blip, a\\:blip');
      const embedId = blip?.getAttribute('r:embed') || blip?.getAttribute('embed');

      if (off && ext && embedId && mediaMap[embedId]) {
        const x = parseInt(off.getAttribute('x') || '0', 10) * emuToPxX;
        const y = parseInt(off.getAttribute('y') || '0', 10) * emuToPxY;
        const w = parseInt(ext.getAttribute('cx') || '0', 10) * emuToPxX;
        const h = parseInt(ext.getAttribute('cy') || '0', 10) * emuToPxY;

        elements.push({
          type: 'image',
          x,
          y,
          w,
          h,
          imageUrl: mediaMap[embedId],
        });
      }
    });

    // Parse Shapes & Text (<p:sp>)
    const shapes = sldDoc.querySelectorAll('sp, p\\:sp');
    shapes.forEach((sp) => {
      const xfrm = sp.querySelector('spPr xfrm, p\\:spPr a\\:xfrm');
      const off = xfrm?.querySelector('off, a\\:off');
      const ext = xfrm?.querySelector('ext, a\\:ext');

      if (!off || !ext) return;

      const x = parseInt(off.getAttribute('x') || '0', 10) * emuToPxX;
      const y = parseInt(off.getAttribute('y') || '0', 10) * emuToPxY;
      const w = parseInt(ext.getAttribute('cx') || '0', 10) * emuToPxX;
      const h = parseInt(ext.getAttribute('cy') || '0', 10) * emuToPxY;

      // Shape Fill
      let fillColor: string | undefined;
      const solidFill = sp.querySelector('spPr solidFill, p\\:spPr a\\:solidFill');
      if (solidFill) {
        const clr = solidFill.querySelector('srgbClr, a\\:srgbClr');
        if (clr?.getAttribute('val')) {
          fillColor = '#' + clr.getAttribute('val');
        }
      }

      // Paragraphs & Runs
      const paragraphs: PptxParagraph[] = [];
      const pElements = sp.querySelectorAll('txBody p, p\\:txBody a\\:p');

      pElements.forEach((p) => {
        let align: 'left' | 'center' | 'right' = 'left';
        const pPr = p.querySelector('pPr, a\\:pPr');
        const algn = pPr?.getAttribute('algn');
        if (algn === 'ctr') align = 'center';
        else if (algn === 'r') align = 'right';

        const runs: PptxTextRun[] = [];
        const rElements = p.querySelectorAll('r, a\\:r');

        rElements.forEach((r) => {
          const t = r.querySelector('t, a\\:t')?.textContent || '';
          if (!t) return;

          const rPr = r.querySelector('rPr, a\\:rPr');
          const szRaw = parseInt(rPr?.getAttribute('sz') || '1600', 10);
          const fontSize = Math.max(11, Math.round((szRaw / 100) * 1.33));
          const bold = rPr?.getAttribute('b') === '1';
          const italic = rPr?.getAttribute('i') === '1';

          let color = '#222222';
          const clr = rPr?.querySelector('srgbClr, a\\:srgbClr');
          if (clr?.getAttribute('val')) {
            color = '#' + clr.getAttribute('val');
          }

          runs.push({
            text: t,
            fontSize,
            bold,
            italic,
            color,
          });
        });

        // If no explicit runs but paragraph has text
        if (runs.length === 0) {
          const directText = p.querySelector('t, a\\:t')?.textContent || '';
          if (directText.trim()) {
            runs.push({
              text: directText,
              fontSize: 16,
              bold: false,
              italic: false,
              color: '#222222',
            });
          }
        }

        if (runs.length > 0) {
          paragraphs.push({ align, runs });
        }
      });

      if (fillColor || paragraphs.length > 0) {
        elements.push({
          type: paragraphs.length > 0 ? 'text' : 'shape',
          x,
          y,
          w,
          h,
          fillColor,
          paragraphs,
        });
      }
    });

    slides.push({
      index: i + 1,
      bgColor,
      elements,
    });
  }

  const cleanup = () => {
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
  };

  return {
    width: sldWidth,
    height: sldHeight,
    slides,
    cleanup,
  };
}

/**
 * Renders a single slide to an HTML Canvas at the specified scale.
 */
export async function renderSlideToCanvas(
  slide: PptxSlide,
  slideWidth: number,
  slideHeight: number,
  scale: number = 2
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(slideWidth * scale);
  canvas.height = Math.round(slideHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create canvas context');

  // Fill slide background
  ctx.fillStyle = slide.bgColor || '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Load any images for this slide first
  const imageElements = slide.elements.filter((el) => el.type === 'image' && el.imageUrl);
  const loadedImages: Record<string, HTMLImageElement> = {};

  await Promise.all(
    imageElements.map(
      (el) =>
        new Promise<void>((resolve) => {
          if (!el.imageUrl) return resolve();
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            loadedImages[el.imageUrl!] = img;
            resolve();
          };
          img.onerror = () => resolve();
          img.src = el.imageUrl;
        })
    )
  );

  // Render elements in order
  for (const el of slide.elements) {
    const x = el.x * scale;
    const y = el.y * scale;
    const w = el.w * scale;
    const h = el.h * scale;

    // Draw background shape if present
    if (el.fillColor) {
      ctx.fillStyle = el.fillColor;
      ctx.fillRect(x, y, w, h);
    }

    // Draw image
    if (el.type === 'image' && el.imageUrl && loadedImages[el.imageUrl]) {
      const img = loadedImages[el.imageUrl];
      ctx.drawImage(img, x, y, w, h);
    }

    // Draw text
    if (el.paragraphs && el.paragraphs.length > 0) {
      let currentY = y + 16 * scale;
      const padding = 10 * scale;

      for (const p of el.paragraphs) {
        if (p.runs.length === 0) continue;

        // Line-based text wrapping
        const maxLineWidth = Math.max(w - padding * 2, 40 * scale);
        const fullText = p.runs.map((r) => r.text).join('');
        const baseRun = p.runs[0] || { fontSize: 16, bold: false, italic: false, color: '#222222' };
        const fontPx = Math.round(baseRun.fontSize * scale);

        ctx.font = `${baseRun.bold ? 'bold ' : ''}${baseRun.italic ? 'italic ' : ''}${fontPx}px "Inter", "Helvetica Neue", Arial, sans-serif`;
        ctx.fillStyle = baseRun.color || '#222222';
        ctx.textBaseline = 'top';

        // Word wrap
        const words = fullText.split(' ');
        let currentLine = '';

        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const testLine = currentLine ? currentLine + ' ' + words[wIdx] : words[wIdx];
          const metrics = ctx.measureText(testLine);

          if (metrics.width > maxLineWidth && currentLine.length > 0) {
            let startX = x + padding;
            if (p.align === 'center') {
              const lineW = ctx.measureText(currentLine).width;
              startX = x + (w - lineW) / 2;
            } else if (p.align === 'right') {
              const lineW = ctx.measureText(currentLine).width;
              startX = x + w - padding - lineW;
            }
            ctx.fillText(currentLine, startX, currentY);
            currentY += fontPx * 1.35;
            currentLine = words[wIdx];
          } else {
            currentLine = testLine;
          }
        }

        if (currentLine) {
          let startX = x + padding;
          if (p.align === 'center') {
            const lineW = ctx.measureText(currentLine).width;
            startX = x + (w - lineW) / 2;
          } else if (p.align === 'right') {
            const lineW = ctx.measureText(currentLine).width;
            startX = x + w - padding - lineW;
          }
          ctx.fillText(currentLine, startX, currentY);
          currentY += fontPx * 1.45;
        }
      }
    }
  }

  return canvas;
}
