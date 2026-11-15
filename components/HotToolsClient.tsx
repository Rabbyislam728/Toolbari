'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import type { ToolDefinition } from '@/config/tools';
import { ToolCard } from '@/components/ToolCard';

interface HotToolsClientProps {
  tools: ToolDefinition[];
}

export function HotToolsClient({ tools }: HotToolsClientProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = useMemo(() => {
    if (!searchQuery.trim()) return tools;
    const q = searchQuery.toLowerCase().trim();
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [tools, searchQuery]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36, paddingBottom: 64, paddingTop: 20 }}>
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-muted)' }}>
        <Link href="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
          Home
        </Link>
        <span style={{ opacity: 0.5 }}>/</span>
        <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>Hot Tools</span>
      </nav>

      {/* Header Card */}
      <div
        className="card"
        style={{
          padding: '38px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          maxWidth: 860,
          margin: '0 auto',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <div
            style={{
              padding: '4px 12px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(217, 67, 15, 0.1)',
              color: 'var(--color-accent, #D9430F)',
              fontSize: 12,
              fontWeight: 700,
              border: '1px solid var(--color-accent, #D9430F)',
              letterSpacing: '-0.01em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
              <path d="M12 2c.5 3 2.5 5 4.5 7 1.5 1.5 2.5 3.5 2.5 6a7 7 0 0 1-14 0c0-2.5 1-4.5 2.5-6 1-1 2-2.5 2.5-4 .5 2 1.5 3 2 4z"/>
            </svg>
            {tools.length} Hot Utilities
          </div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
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
            100% In-Browser Execution
          </div>
        </div>

        <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)', fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.03em' }}>
          Hot Tools
        </h1>

        <p style={{ fontSize: 15, color: 'var(--color-text-secondary)', margin: 0, maxWidth: 620, lineHeight: 1.6 }}>
          Our most popular, high-utility tools for everyday tasks. Fast, private, and free online utilities running 100% locally in your web browser.
        </p>

        {/* Search bar inside hot tools */}
        <div style={{ maxWidth: 440, width: '100%', marginTop: 6 }}>
          <input
            type="text"
            placeholder="Filter hot tools..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input"
            style={{ height: 46, fontSize: 14, textAlign: 'center' }}
          />
        </div>
      </div>

      {/* Tool Grid */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--color-text)' }}>
            Trending Utilities ({filteredTools.length})
          </h2>
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="btn btn-ghost btn-sm">
              Clear filter
            </button>
          )}
        </div>

        {filteredTools.length === 0 ? (
          <div className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
            <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>
              No hot tools match &quot;{searchQuery}&quot;.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
              gap: 16,
            }}
          >
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}
      </section>

      {/* Hot Tools SEO & Info block */}
      <div
        className="card"
        style={{
          padding: '36px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          marginTop: 12,
        }}
      >
        <h3 style={{ fontSize: 17, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.01em' }}>
          Why Use ToolBari Hot Tools?
        </h3>
        <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
          ToolBari&apos;s featured hot utilities represent our most frequently used tools for PDF conversion, image manipulation, archive management, data formatting, and developer workflows. Every tool operates entirely within your browser using modern WebAssembly and client APIs. No files or data ever cross a network connection.
        </p>
      </div>
    </div>
  );
}
