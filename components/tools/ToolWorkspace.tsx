'use client';

import React from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ImageTools } from './ImageTools';
import { SvgTools } from './SvgTools';
import { PdfTools } from './PdfTools';
import { PdfEditor } from './PdfEditor';
import { TextTools } from './TextTools';
import { DevTools } from './DevTools';
import { ZipTools } from './ZipTools';
import { PdfCompressor } from './PdfCompressor';
import { QrCodeGenerator } from './QrCodeGenerator';
import { PdfToWord } from './PdfToWord';
import { WordToPdf } from './WordToPdf';
import { BackgroundRemover } from './BackgroundRemover';
import { HeicToJpg } from './HeicToJpg';
import { UnitConverter } from './UnitConverter';
import { ImageCropper } from './ImageCropper';
import { PptToPdf } from './PptToPdf';
import { PptToImage } from './PptToImage';
import { PassportPhotoMaker } from './PassportPhotoMaker';
import { VideoToMp3 } from './VideoToMp3';
import { VideoToGif } from './VideoToGif';
import { AudioCutter } from './AudioCutter';

interface ToolWorkspaceProps {
  tool: ToolDefinition;
}

export function ToolWorkspace({ tool }: ToolWorkspaceProps) {
  if (tool.slug === 'ppt-to-pdf') {
    return <PptToPdf tool={tool} />;
  }
  if (tool.slug === 'ppt-to-image') {
    return <PptToImage tool={tool} />;
  }
  if (tool.slug === 'passport-photo-maker') {
    return <PassportPhotoMaker tool={tool} />;
  }
  if (tool.slug === 'video-to-mp3') {
    return <VideoToMp3 tool={tool} />;
  }
  if (tool.slug === 'video-to-gif') {
    return <VideoToGif tool={tool} />;
  }
  if (tool.slug === 'audio-cutter') {
    return <AudioCutter tool={tool} />;
  }

  if (tool.slug === 'image-cropper') {
    return <ImageCropper tool={tool} />;
  }
  if (tool.slug === 'pdf-to-word') {
    return <PdfToWord tool={tool} />;
  }
  if (tool.slug === 'word-to-pdf') {
    return <WordToPdf tool={tool} />;
  }
  if (tool.slug === 'background-remover') {
    return <BackgroundRemover tool={tool} />;
  }
  if (tool.slug === 'heic-to-jpg') {
    return <HeicToJpg tool={tool} />;
  }
  if (tool.slug === 'unit-converter') {
    return <UnitConverter tool={tool} />;
  }

  if (tool.slug === 'qr-code-generator') {
    return <QrCodeGenerator tool={tool} />;
  }
  if (tool.slug === 'pdf-editor' || tool.slug === 'pdf-viewer') {
    return <PdfEditor tool={tool} />;
  }

  if (tool.slug === 'pdf-compress') {
    return <PdfCompressor tool={tool} />;
  }

  if (tool.slug === 'image-to-pdf' || tool.slug === 'images-to-pdf') {
    return <PdfTools tool={tool} />;
  }

  if (tool.slug === 'zip-compressor' || tool.slug === 'zip-editor') {
    return <ZipTools tool={tool} />;
  }

  switch (tool.category) {
    case 'image':
      return <ImageTools tool={tool} />;
    case 'svg-design':
      return <SvgTools tool={tool} />;
    case 'pdf':
      return <PdfTools tool={tool} />;
    case 'text':
      return <TextTools tool={tool} />;
    case 'developer':
      return <DevTools tool={tool} />;
    default:
      return (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
            This tool is currently being optimized. Please check back shortly.
          </p>
        </div>
      );
  }
}
