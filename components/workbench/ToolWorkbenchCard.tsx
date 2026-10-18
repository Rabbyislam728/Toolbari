'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Zap, FileText, Image as ImageIcon, Code, Sparkles } from 'lucide-react';
import type { ToolDefinition } from '@/config/tools';

interface ToolWorkbenchCardProps {
  tool: ToolDefinition;
  isFeatured?: boolean;
}

export function ToolWorkbenchCard({ tool, isFeatured = false }: ToolWorkbenchCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <motion.div
      layout={shouldReduceMotion ? undefined : 'position'}
      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{
        gridColumn: isFeatured ? 'span 2' : 'span 1',
      }}
    >
      <Link
        href={`/tools/${tool.slug}`}
        className="tool-workbench-card-link"
        style={{ textDecoration: 'none', color: 'inherit', display: 'block', height: '100%' }}
      >
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          style={{
            position: 'relative',
            backgroundColor: isHovered ? 'var(--card-hover-bg)' : 'var(--color-bg-card)',
            border: '1px solid',
            borderColor: isHovered ? 'var(--card-hover-border)' : 'var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: isFeatured ? '24px' : '18px',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
            overflow: 'hidden',
            transition: shouldReduceMotion
              ? 'none'
              : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease',
            transform: isHovered && !shouldReduceMotion ? 'translateY(-2px)' : 'none',
            boxShadow: isHovered ? 'var(--shadow-md)' : 'var(--shadow-sm)',
          }}
        >
          {/* 1. Spotlight Glow Fill Overlay */}
          <div
            className="tool-card-spotlight"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              borderRadius: 'inherit',
              opacity: isHovered ? 1 : 0,
              transition: shouldReduceMotion ? 'none' : 'opacity 0.2s ease',
              background: `radial-gradient(var(--card-spotlight-radius) circle at ${mousePos.x}px ${mousePos.y}px, var(--card-spotlight-color), transparent 60%)`,
              zIndex: 0,
            }}
          />

          {/* 2. Cursor-Following 1px Border Highlight */}
          <div
            className="tool-card-border-glow"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              borderRadius: 'inherit',
              padding: '1px',
              background: `radial-gradient(var(--card-spotlight-radius) circle at ${mousePos.x}px ${mousePos.y}px, var(--card-border-glow-color), transparent 60%)`,
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              maskComposite: 'exclude',
              opacity: isHovered ? 1 : 0,
              transition: shouldReduceMotion ? 'none' : 'opacity 0.2s ease',
              zIndex: 2,
            }}
          />

          {/* Top Row: Meta Badge & Category Tag & Arrow */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', zIndex: 3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  padding: '2px 6px',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '2px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {tool.category}
              </span>

              {tool.isNew && (
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '9px',
                    fontWeight: 700,
                    color: 'var(--color-accent)',
                    border: '1px solid var(--color-accent)',
                    padding: '1px 5px',
                    borderRadius: '2px',
                  }}
                >
                  NEW
                </span>
              )}
            </div>

            {/* Slide-in Arrow on Hover */}
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: isHovered ? 'var(--color-bg-alt)' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isHovered ? 'var(--color-accent)' : 'var(--color-text-muted)',
                transition: 'all 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                transform: isHovered && !shouldReduceMotion ? 'translate(2px, -2px)' : 'none',
              }}
            >
              <ArrowUpRight size={15} strokeWidth={1.5} />
            </div>
          </div>

          {/* Middle: Title & Description */}
          <div style={{ zIndex: 3 }}>
            <h3
              style={{
                fontFamily: isFeatured ? 'var(--font-display)' : 'inherit',
                fontSize: isFeatured ? '1.4rem' : '1.05rem',
                fontWeight: 700,
                color: 'var(--color-text)',
                margin: '0 0 6px 0',
                lineHeight: 1.25,
                letterSpacing: '-0.02em',
              }}
            >
              {tool.name}
            </h3>
            <p
              style={{
                fontSize: '12.5px',
                color: 'var(--color-text-secondary)',
                lineHeight: 1.5,
                margin: 0,
              }}
            >
              {tool.description}
            </p>
          </div>

          {/* Featured Mini Interactive Preview Block */}
          {isFeatured && (
            <div
              style={{
                marginTop: '8px',
                padding: '12px',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--color-text-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                zIndex: 3,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-accent)' }} />
                <span>BENCHMARK: 0ms LATENCY (LOCAL WORKER)</span>
              </div>
              <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>RUN_TOOL →</span>
            </div>
          )}

          {/* Footer Metadata */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              color: 'var(--color-text-muted)',
              borderTop: '1px solid var(--color-border)',
              paddingTop: '10px',
              marginTop: '4px',
              zIndex: 3,
            }}
          >
            <span>OFFLINE_CAPABLE</span>
            <span>NO_LIMITS</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
