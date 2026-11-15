'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { ToolDefinition, CategoryDefinition } from '@/config/tools';
import { ToolWorkspace } from '@/components/tools/ToolWorkspace';
import { ToolCard } from '@/components/ToolCard';

interface ToolViewClientProps {
  tool: ToolDefinition;
  category?: CategoryDefinition;
  relatedTools: ToolDefinition[];
}

function getFileSizeLimitNotice(tool: ToolDefinition): string {
  if (tool.slug === 'zip-compressor' || tool.slug === 'zip-editor') {
    return 'Recommended archive size up to 100MB (Processed in-memory to prevent browser freezing)';
  }
  if (tool.category === 'pdf' || tool.slug.includes('pdf') || tool.slug === 'word-to-pdf' || tool.slug.includes('ppt')) {
    return 'Recommended file size up to 50MB (Processed 100% locally in browser RAM)';
  }
  if (tool.category === 'video-audio' || tool.slug.includes('video') || tool.slug.includes('audio')) {
    return 'Recommended file size up to 100MB (Processed 100% locally in browser RAM)';
  }
  if (tool.category === 'image' || tool.slug === 'heic-to-jpg' || tool.slug === 'background-remover') {
    return 'Recommended file size up to 35MB–50MB (Optimal for client-side Canvas and memory)';
  }
  if (tool.category === 'svg-design') {
    return 'Recommended file size up to 15MB for vector files';
  }
  if (tool.category === 'text' || tool.category === 'developer') {
    return 'Recommended input size up to 10MB text stream';
  }
  return 'Recommended file size up to 50MB (Processed 100% inside local device RAM)';
}

export function ToolViewClient({ tool, category, relatedTools }: ToolViewClientProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  return (
    <div className="container-tool" style={{ display: 'flex', flexDirection: 'column', gap: 36, paddingBottom: 64, paddingTop: 20 }}>
      {/* Breadcrumb Navigation - Centered */}
      <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-muted)', flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
          Home
        </Link>
        <span style={{ opacity: 0.5 }}>/</span>
        {category && (
          <>
            <Link href={`/categories/${category.slug}`} style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
              {category.name}
            </Link>
            <span style={{ opacity: 0.5 }}>/</span>
          </>
        )}
        <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{tool.name}</span>
      </nav>

      {/* Tool Hero Header - Centered & Modern */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
          maxWidth: 720,
          margin: '0 auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          {category && (
            <Link
              href={`/categories/${category.slug}`}
              className="badge"
              style={{
                backgroundColor: 'var(--color-accent-light)',
                color: 'var(--color-accent)',
                textDecoration: 'none',
                fontWeight: 600,
                border: '1px solid var(--color-accent-muted)',
              }}
            >
              {category.name}
            </Link>
          )}

          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--color-success)',
              backgroundColor: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              padding: '4px 10px',
              borderRadius: '9999px',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            In-Browser Processing
          </span>

          {tool.isHot && (
            <span
              className="badge"
              style={{
                backgroundColor: 'rgba(217, 67, 15, 0.1)',
                color: 'var(--color-accent, #D9430F)',
                border: '1px solid var(--color-accent)',
                fontWeight: 700,
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: '9999px',
              }}
            >
              Hot
            </span>
          )}
          {tool.isNew && <span className="badge badge-new">New</span>}
        </div>

        <h1
          style={{
            fontSize: 'clamp(2rem, 4vw, 3rem)',
            fontWeight: 800,
            letterSpacing: '-0.025em',
            margin: 0,
            lineHeight: 1.15,
            color: 'var(--color-text)',
          }}
        >
          {tool.name}
        </h1>

        <p
          style={{
            fontSize: 'clamp(1rem, 1.8vw, 1.125rem)',
            color: 'var(--color-text-secondary)',
            margin: 0,
            lineHeight: 1.6,
          }}
        >
          {tool.description}
        </p>

        {/* 1-Line Recommended File Size / RAM Limit Notice */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            fontFamily: 'var(--font-mono)',
            color: 'var(--color-text-secondary)',
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            padding: '6px 14px',
            borderRadius: 'var(--radius-sm, 6px)',
            maxWidth: '100%',
            flexWrap: 'wrap',
            wordBreak: 'break-word',
            textAlign: 'left',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: 'var(--color-accent)',
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          <span style={{ wordBreak: 'break-word' }}>
            <strong style={{ color: 'var(--color-text)', fontWeight: 600 }}>Size Limit:</strong>{' '}
            {getFileSizeLimitNotice(tool)}
          </span>
        </div>
      </div>

      {/* Main Interactive Tool Workspace */}
      <section aria-label="Tool Workspace" style={{ width: '100%' }}>
        <React.Suspense fallback={<div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading tool workspace...</div>}>
          <ToolWorkspace tool={tool} />
        </React.Suspense>
      </section>

      {/* Informative Guidance & How-to */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
          gap: 20,
          marginTop: 12,
        }}
      >
        {/* About this tool */}
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--color-text)' }}>
              About {tool.name}
            </h2>
          </div>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
            {tool.longDescription}
          </p>
          {tool.supportedFormats && tool.supportedFormats.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-muted)', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: 6 }}>
                Supported Formats
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {tool.supportedFormats.map((fmt) => (
                  <span
                    key={fmt}
                    style={{
                      fontSize: 12,
                      padding: '3px 8px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-bg-alt)',
                      color: 'var(--color-text)',
                      fontWeight: 500,
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-muted)', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: 4 }}>
              File Size Limit / Recommended Size
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
              {getFileSizeLimitNotice(tool)}
            </div>
          </div>
        </div>

        {/* How to use */}
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 11 12 14 22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--color-text)' }}>
              How to Use
            </h2>
          </div>
          <ol style={{ paddingLeft: 20, margin: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            <li>Upload or enter your input into the workspace above.</li>
            <li>Configure options or sliders to your requirements.</li>
            <li>Preview the output in real time directly in your browser.</li>
            <li>Download or copy the processed result instantly.</li>
          </ol>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      {tool.faqs && tool.faqs.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <div style={{ textAlign: 'center', marginBottom: 4 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
              Frequently Asked Questions
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tool.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="card"
                  style={{
                    padding: '16px 20px',
                    cursor: 'pointer',
                  }}
                  onClick={() => toggleFaq(idx)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}>
                      {faq.question}
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform var(--transition-fast)',
                        color: 'var(--color-text-muted)',
                        flexShrink: 0,
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>

                  {isOpen && (
                    <div style={{ marginTop: 12, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.6, borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Related Tools */}
      {relatedTools.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <div style={{ textAlign: 'center', marginBottom: 4 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
              Related Tools
            </h2>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 16,
            }}
          >
            {relatedTools.map((rel) => (
              <ToolCard key={rel.id} tool={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
