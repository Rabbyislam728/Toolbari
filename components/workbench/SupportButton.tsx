'use client';

import React from 'react';
import { Coffee, ExternalLink } from 'lucide-react';
import { SUPPORT_URL } from '@/config/site';

interface SupportButtonProps {
  className?: string;
  style?: React.CSSProperties;
}

export function SupportButton({ className = '', style }: SupportButtonProps) {
  return (
    <a
      href={SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Support ToolBari (opens in a new tab)"
      className={`support-btn ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding: '11px 18px',
        fontSize: '13px',
        fontWeight: 600,
        fontFamily: 'var(--font-mono)',
        color: 'var(--color-text)',
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-sm)',
        textDecoration: 'none',
        cursor: 'pointer',
        transition: 'border-color var(--transition-fast), background-color var(--transition-fast), transform var(--transition-fast)',
        ...style,
      }}
    >
      <Coffee size={15} strokeWidth={1.5} color="var(--color-accent-text, #D9430F)" />
      <span>Support</span>
      <ExternalLink size={12} strokeWidth={1.5} style={{ opacity: 0.6 }} />
    </a>
  );
}
