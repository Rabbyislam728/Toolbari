'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { tools, categories, type ToolCategory } from '@/config/tools';
import { ToolCard } from '@/components/ToolCard';

export function HomeClient() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = useMemo(() => {
    let result = tools.filter((t) => t.status === 'active');

    if (selectedCategory !== 'all') {
      result = result.filter((t) => t.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }

    return result;
  }, [selectedCategory, searchQuery]);

  const featuredTools = useMemo(() => {
    return tools.filter((t) => t.featured && t.status === 'active');
  }, []);

  const totalToolCount = tools.filter((t) => t.status === 'active').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 56, paddingBottom: 64 }}>
      {/* ─── HERO SECTION ─────────────────────────────────── */}
      <section
        style={{
          paddingTop: '40px',
          paddingBottom: '20px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          position: 'relative',
        }}
      >
        {/* Subtle Ambient Radial Lighting */}
        <div
          style={{
            position: 'absolute',
            top: '-20px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '600px',
            height: '240px',
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.12) 0%, transparent 70%)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            borderRadius: '9999px',
            backgroundColor: 'var(--color-bg-card)',
            color: 'var(--color-accent)',
            fontSize: 13,
            fontWeight: 600,
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--shadow-sm)',
            position: 'relative',
            zIndex: 1,
          }}
        >
          <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', backgroundColor: 'var(--color-success)' }} />
          100% In-Browser Execution &bull; Zero Server Uploads &bull; Free Forever
        </div>

        <h1
          style={{
            fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
            fontWeight: 800,
            letterSpacing: '-0.035em',
            lineHeight: 1.1,
            color: 'var(--color-text)',
            maxWidth: 860,
            margin: 0,
            position: 'relative',
            zIndex: 1,
          }}
        >
          Everyday Utilities.{' '}
          <span
            style={{
              background: 'linear-gradient(135deg, var(--color-accent) 0%, #A855F7 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Zero Hassle.
          </span>
        </h1>

        <p
          style={{
            fontSize: 'clamp(1rem, 2vw, 1.2rem)',
            color: 'var(--color-text-secondary)',
            maxWidth: 640,
            lineHeight: 1.6,
            margin: 0,
            position: 'relative',
            zIndex: 1,
          }}
        >
          High-performance, private digital tools for images, PDFs, text, SVGs, and code. No logins, no tracking, and zero files touching external servers.
        </p>

        {/* Search input with live filter */}
        <div
          style={{
            width: '100%',
            maxWidth: 580,
            marginTop: 8,
            position: 'relative',
            zIndex: 1,
          }}
        >
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 16,
                color: 'var(--color-text-muted)',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <input
              type="text"
              placeholder={`Search ${totalToolCount} utilities (e.g. compress image, pdf merge, json, uuid)...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input"
              style={{
                paddingLeft: 46,
                paddingRight: searchQuery ? 40 : 16,
                height: 52,
                fontSize: 15,
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-md)',
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: 14,
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Category Pills - Centered */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
            marginTop: 6,
            position: 'relative',
            zIndex: 1,
          }}
        >
          <button
            onClick={() => setSelectedCategory('all')}
            className={`btn ${selectedCategory === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ borderRadius: '9999px', fontSize: 13, padding: '7px 18px' }}
          >
            All Tools ({totalToolCount})
          </button>
          {categories.map((cat) => {
            const count = tools.filter((t) => t.category === cat.id && t.status === 'active').length;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: '9999px', fontSize: 13, padding: '7px 18px' }}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── FILTERED TOOLS OR SECTIONAL VIEW ───────────── */}
      {searchQuery || selectedCategory !== 'all' ? (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
              {searchQuery ? `Search Results for "${searchQuery}"` : categories.find((c) => c.id === selectedCategory)?.name}
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-muted)', marginLeft: 10 }}>
                ({filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'})
              </span>
            </h2>
            {(searchQuery || selectedCategory !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="btn btn-ghost btn-sm"
              >
                Reset filters
              </button>
            )}
          </div>

          {filteredTools.length === 0 ? (
            <div
              className="card"
              style={{
                padding: '48px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-bg-alt)',
                  color: 'var(--color-text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>No tools found</h3>
              <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14, maxWidth: 420 }}>
                We couldn&apos;t find any utilities matching &quot;{searchQuery}&quot;. Try searching with broader keywords.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="btn btn-primary btn-sm"
                style={{ marginTop: 4 }}
              >
                View all utilities
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: 16,
              }}
            >
              {filteredTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* ─── FEATURED TOOLS ───────────────────────────── */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-accent-light)',
                    color: 'var(--color-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                </div>
                <div>
                  <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
                    Featured Utilities
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
                    Everyday utilities commonly used by creators, engineers, and designers.
                  </p>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: 16,
              }}
            >
              {featuredTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </section>

          {/* ─── TOOLS BY CATEGORY ────────────────────────── */}
          {categories.map((category) => {
            const categoryTools = tools.filter((t) => t.category === category.id && t.status === 'active');
            return (
              <section key={category.id} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
                      {category.name}
                    </h2>
                    <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
                      {category.description}
                    </p>
                  </div>
                  <Link
                    href={`/categories/${category.slug}`}
                    className="btn btn-ghost btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
                  >
                    View all ({categoryTools.length})
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </Link>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                    gap: 16,
                  }}
                >
                  {categoryTools.slice(0, 6).map((tool) => (
                    <ToolCard key={tool.id} tool={tool} />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {/* ─── WHY TOOLBARI / PRIVACY PROMISE ──────────────── */}
      <section
        className="card"
        style={{
          padding: '44px 32px',
          background: 'linear-gradient(135deg, var(--color-bg-card) 0%, var(--color-bg-alt) 100%)',
          borderRadius: 'var(--radius-xl)',
          display: 'flex',
          flexDirection: 'column',
          gap: 32,
        }}
      >
        <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto' }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: 'var(--color-text)', letterSpacing: '-0.02em' }}>
            Built for Privacy, Speed, and Zero Friction
          </h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginTop: 8, lineHeight: 1.6 }}>
            Engineered from first principles with modern browser capabilities.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                color: 'var(--color-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Client-Side Isolation</h3>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.6 }}>
              All file parsing and transformations run exclusively in your browser memory. Data never leaves your personal device.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--color-success)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Hardware Accelerated</h3>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.6 }}>
              Zero network upload delays. Conversions execute at native device speeds using modern Canvas and WebAssembly engines.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(168, 85, 247, 0.12)',
                color: '#A855F7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Zero Paywalls or Signups</h3>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.6 }}>
              No accounts, no email gates, no credit cards, and no watermarks. Open any utility and complete your task immediately.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
