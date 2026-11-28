'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useReducedMotion } from 'framer-motion';
import { categories, tools } from '@/config/tools';

export function WorkbenchFooter() {
  const shouldReduceMotion = useReducedMotion();
  const [isWordmarkHovered, setIsWordmarkHovered] = useState(false);
  const totalTools = tools.filter((t) => t.status === 'active').length;

  return (
    <footer
      style={{
        borderTop: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-bg-card)',
        padding: 'clamp(48px, 6vw, 72px) 20px 32px',
        width: '100%',
      }}
    >
      <div
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '48px',
        }}
      >
        {/* Navigation & Directory Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '32px',
          }}
        >
          {/* Brand Col */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--color-text)',
                  letterSpacing: '-0.03em',
                }}
              >
                ToolBari
              </span>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-accent)',
                }}
              />
            </div>
            <p
              style={{
                fontSize: '13px',
                color: 'var(--color-text-secondary)',
                lineHeight: 1.6,
                maxWidth: '320px',
                margin: 0,
              }}
            >
              The precision workbench for everyday digital tasks. {totalTools}+ private client-side utilities with zero server transmission.
            </p>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--color-text-muted)',
                marginTop: '6px',
              }}
            >
              BUILD: 2026.10 // 100% CLIENT_RAM
            </div>
          </div>

          {/* Categories Col */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--color-text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Categories
            </div>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/categories/${c.slug}`}
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                  textDecoration: 'none',
                  transition: 'color var(--transition-fast)',
                }}
              >
                {c.name}
              </Link>
            ))}
          </div>

          {/* Popular Tools Col */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--color-text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Key Tools
            </div>
            <Link
              href="/tools/pdf-compress"
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              PDF Compressor
            </Link>
            <Link
              href="/tools/image-compressor"
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              Image Compressor
            </Link>
            <Link
              href="/tools/pdf-merge"
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              PDF Merge
            </Link>
            <Link
              href="/tools/json-formatter"
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              JSON Formatter
            </Link>
            <Link
              href="/tools/svg-optimizer"
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              SVG Optimizer
            </Link>
          </div>

          {/* Legal / Architecture Col */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--color-text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Company
            </div>
            <Link href="/about" style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
              About
            </Link>
            <Link href="/privacy" style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
              Privacy Statement
            </Link>
            <Link href="/terms" style={{ fontSize: '13px', color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
              Terms of Service
            </Link>
          </div>
        </div>

        {/* Large Editorial Wordmark with letter-spacing hover animation */}
        <div
          onMouseEnter={() => setIsWordmarkHovered(true)}
          onMouseLeave={() => setIsWordmarkHovered(false)}
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: '32px',
            overflow: 'hidden',
            cursor: 'default',
            userSelect: 'none',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.4rem, 8.2vw, 6.8rem)',
              fontWeight: 800,
              lineHeight: 0.95,
              color: 'var(--color-text)',
              opacity: isWordmarkHovered ? 0.95 : 0.82,
              letterSpacing: isWordmarkHovered && !shouldReduceMotion ? '0.04em' : '-0.04em',
              transition: 'letter-spacing 0.5s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease',
              textAlign: 'center',
              width: '100%',
            }}
          >
            TOOLBARI
          </div>
        </div>

        {/* Colophon & Copyright */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            fontFamily: 'var(--font-mono)',
            fontSize: '12px',
            color: 'var(--color-text-muted)',
            borderTop: '1px solid var(--color-border)',
            paddingTop: '20px',
          }}
        >
          <div>
            &copy; 2026 ToolBari &bull; Zero Hassle. Zero Uploads.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Developed by
              <a
                href="https://bongoorbit.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  color: 'var(--color-text)',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <img
                  src="/bongoorbit-logo.png"
                  alt="BongoOrbit"
                  width={16}
                  height={16}
                  style={{ display: 'block', objectFit: 'contain' }}
                />
                <span>BongoOrbit</span>
              </a>
            </span>
            <span>&bull;</span>
            <span>PRIVACY ARCHITECTURE: ZERO-KNOWLEDGE RAM ISOLATION</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
