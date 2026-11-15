'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { categories, tools, type ToolCategory } from '@/config/tools';

interface CategoryTabsProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export function CategoryTabs({ selectedCategory, onSelectCategory }: CategoryTabsProps) {
  const shouldReduceMotion = useReducedMotion();

  // Category counts
  const categoryCounts = React.useMemo(() => {
    const active = tools.filter((t) => t.status === 'active');
    const counts: Record<string, number> = { all: active.length };
    active.forEach((t) => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    return counts;
  }, []);

  const hotCount = React.useMemo(() => {
    return tools.filter((t) => t.status === 'active' && t.isHot === true).length;
  }, []);

  const allTabs = [
    { id: 'all', name: 'All Utilities', count: categoryCounts.all || 80 },
    { id: 'hot', name: 'Hot Tools', count: hotCount },
    { id: 'image', name: 'Image', count: categoryCounts.image || 0 },
    { id: 'pdf', name: 'PDF', count: categoryCounts.pdf || 0 },
    { id: 'video-audio', name: 'Video & Audio', count: categoryCounts['video-audio'] || 0 },
    { id: 'svg-design', name: 'SVG & Design', count: categoryCounts['svg-design'] || 0 },
    { id: 'text', name: 'Text', count: categoryCounts.text || 0 },
    { id: 'developer', name: 'Developer', count: categoryCounts.developer || 0 },
  ];

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        overflowX: 'auto',
        padding: '4px',
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-sm)',
        width: 'fit-content',
        maxWidth: '100%',
        scrollbarWidth: 'none',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {allTabs.map((tab) => {
        const isActive = selectedCategory === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onSelectCategory(tab.id)}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              backgroundColor: 'transparent',
              color: isActive ? 'var(--color-text)' : 'var(--color-text-secondary)',
              fontSize: '13px',
              fontWeight: isActive ? 600 : 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              zIndex: 1,
              transition: 'color 0.15s ease',
            }}
          >
            {/* Sliding Pill Indicator */}
            {isActive && (
              <motion.div
                layoutId={shouldReduceMotion ? undefined : 'active-tab-indicator'}
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  zIndex: -1,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 34,
                }}
              />
            )}

            <span>{tab.name}</span>

            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                fontWeight: 600,
                color: isActive ? 'var(--color-accent)' : 'var(--color-text-muted)',
                backgroundColor: isActive ? 'var(--color-accent-light)' : 'var(--color-bg)',
                border: `1px solid ${isActive ? 'var(--color-accent)' : 'var(--color-border)'}`,
                padding: '1px 5px',
                borderRadius: '2px',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
