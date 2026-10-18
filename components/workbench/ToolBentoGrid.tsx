'use client';

import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, SlidersHorizontal, Terminal, Command } from 'lucide-react';
import { tools, type ToolDefinition } from '@/config/tools';
import { ToolWorkbenchCard } from './ToolWorkbenchCard';
import { CategoryTabs } from './CategoryTabs';

interface ToolBentoGridProps {
  onOpenCommandPalette: () => void;
}

export function ToolBentoGrid({ onOpenCommandPalette }: ToolBentoGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Ticker tools list (scrolling ticker between sections)
  const tickerTools = useMemo(() => {
    return tools.slice(0, 24);
  }, []);

  // Filtered tools
  const filteredTools = useMemo(() => {
    let list = tools.filter((t) => t.status === 'active');
    if (selectedCategory !== 'all') {
      list = list.filter((t) => t.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    return list;
  }, [selectedCategory, searchQuery]);

  // Designate top 2 featured tools when in 'all' view
  const featuredIds = useMemo(() => {
    if (selectedCategory !== 'all' || searchQuery.trim()) return new Set<string>();
    return new Set(['pdf-compress', 'image-compressor']);
  }, [selectedCategory, searchQuery]);

  return (
    <div id="tools-grid" style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>
      {/* ─── INFINITE MARQUEE TICKER ───────────────────────── */}
      <div
        className="marquee-container"
        style={{
          padding: '12px 0',
          borderTop: '1px solid var(--color-border)',
          borderBottom: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg-alt)',
        }}
      >
        <div className="marquee-content">
          {[...tickerTools, ...tickerTools].map((t, idx) => (
            <div
              key={`${t.id}-${idx}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
                letterSpacing: '0.04em',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ color: 'var(--color-accent)' }}>+</span>
              <span>{t.name.toUpperCase()}</span>
              <span style={{ color: 'var(--color-text-muted)', fontSize: '10px' }}>[{t.category}]</span>
            </div>
          ))}
        </div>
      </div>

      {/* ─── CONTROLS: SEARCH & CATEGORY SWITCHER ────────── */}
      <div
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          padding: '0 20px',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          {/* Category Tabs with Framer Motion layoutId */}
          <CategoryTabs
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              setSearchQuery('');
            }}
          />

          {/* Quick Filter Search Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              width: 'min(360px, 100%)',
            }}
          >
            <Search size={15} strokeWidth={1.5} color="var(--color-text-muted)" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick filter..."
              aria-label="Filter utilities"
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontSize: '13px',
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-text)',
                width: '100%',
              }}
            />
            <button
              onClick={onOpenCommandPalette}
              style={{
                background: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                borderRadius: '3px',
                padding: '2px 6px',
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
              }}
              title="Open full command palette"
            >
              ⌘K
            </button>
          </div>
        </div>

        {/* Status line */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            borderBottom: '1px solid var(--color-border)',
            paddingBottom: '10px',
          }}
        >
          <span>
            SHOWING {filteredTools.length} OF {tools.filter((t) => t.status === 'active').length} ACTIVE UTILITIES
          </span>
          <span>SANDBOXED // 0 DATA TRANSMISSION</span>
        </div>

        {/* ─── BENTO ASYMMETRIC GRID ───────────────────────── */}
        {filteredTools.length === 0 ? (
          <div
            style={{
              padding: '64px 20px',
              textAlign: 'center',
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              fontFamily: 'var(--font-mono)',
              fontSize: '13px',
              color: 'var(--color-text-muted)',
            }}
          >
            NO_MATCHES_FOR &quot;{searchQuery}&quot;. TRY CLEARING FILTERS.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
              gap: '16px',
            }}
          >
            <AnimatePresence mode="popLayout">
              {filteredTools.map((tool) => {
                const isFeatured = featuredIds.has(tool.id);
                return (
                  <ToolWorkbenchCard
                    key={tool.id}
                    tool={tool}
                    isFeatured={isFeatured}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
