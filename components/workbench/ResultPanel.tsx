'use client';

import React from 'react';
import { Download } from 'lucide-react';
import { SupportButton } from './SupportButton';

export interface ResultPanelProps {
  downloadUrl: string;
  filename: string;
  downloadLabel?: string;
  stats?: React.ReactNode;
  extraActions?: React.ReactNode;
  preview?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}

export function ResultPanel({
  downloadUrl,
  filename,
  downloadLabel = 'Download File',
  stats,
  extraActions,
  preview,
  style,
  className = '',
}: ResultPanelProps) {
  // Only render when a downloadable result exists
  if (!downloadUrl) return null;

  return (
    <div
      className={`card result-panel ${className}`}
      style={{
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: '18px',
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-sm)',
        width: '100%',
        ...style,
      }}
    >
      {/* Optional Preview Slot */}
      {preview && (
        <div style={{ maxWidth: '100%', display: 'flex', justifyContent: 'center' }}>
          {preview}
        </div>
      )}

      {/* Optional Metadata / Stats Slot */}
      {stats && (
        <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
          {stats}
        </div>
      )}

      {/* Action Row: Primary Download + Support + Optional Extra Actions */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          width: '100%',
        }}
      >
        {/* Primary Download Action */}
        <a
          href={downloadUrl}
          download={filename}
          className="btn btn-primary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '11px 24px',
            fontSize: '14px',
            fontWeight: 600,
            fontFamily: 'var(--font-mono)',
            textDecoration: 'none',
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-on-accent, #111111)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            transition: 'background-color var(--transition-fast), transform var(--transition-fast)',
            minWidth: 'min(200px, 100%)',
          }}
        >
          <Download size={16} strokeWidth={1.5} />
          <span>{downloadLabel}</span>
        </a>

        {/* Secondary Support Action */}
        <SupportButton />

        {/* Optional Extra Actions (e.g. Copy) */}
        {extraActions}
      </div>
    </div>
  );
}
