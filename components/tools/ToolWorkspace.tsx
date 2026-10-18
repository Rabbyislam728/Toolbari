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

interface ToolWorkspaceProps {
  tool: ToolDefinition;
}

export function ToolWorkspace({ tool }: ToolWorkspaceProps) {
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
