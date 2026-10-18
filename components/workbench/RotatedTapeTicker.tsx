'use client';

import React, { useMemo } from 'react';
import { tools } from '@/config/tools';

export function RotatedTapeTicker() {
  // Extract active tool names from config/tools.ts
  const toolNames = useMemo(() => {
    return tools.filter((t) => t.status === 'active').map((t) => t.name.toUpperCase());
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'relative',
        width: '100%',
        overflow: 'hidden',
        padding: '12px 0 28px 0',
        marginTop: '-36px',
      }}
    >
      <style>{`
        @keyframes tapeMarqueeInfinite {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .tape-hover-container:hover .tape-track-animated {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .tape-track-animated {
            animation: none !important;
          }
        }
      `}</style>

      {/* Tilted -2deg Accent Tape Band */}
      <div
        className="tape-hover-container"
        style={{
          position: 'relative',
          width: '110%',
          left: '-5%',
          backgroundColor: 'var(--color-accent, #FF5B1F)',
          color: 'var(--color-on-accent, #111111)',
          transform: 'rotate(-2deg)',
          transformOrigin: 'center center',
          padding: '15px 0',
          display: 'flex',
          overflow: 'hidden',
          userSelect: 'none',
          boxShadow: '0 4px 20px -2px rgba(255, 91, 31, 0.28)',
          maskImage: 'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
        }}
      >
        <div
          className="tape-track-animated"
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            whiteSpace: 'nowrap',
            width: 'max-content',
            alignItems: 'center',
            gap: '32px',
            animation: 'tapeMarqueeInfinite 95s linear infinite',
            willChange: 'transform',
          }}
        >
          {/* Duplicate the list for seamless -50% translation */}
          {[...toolNames, ...toolNames].map((name, idx) => (
            <React.Fragment key={`${name}-${idx}`}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '14px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  lineHeight: 1,
                  display: 'inline-block',
                }}
              >
                {name}
              </span>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: 'currentColor',
                  opacity: 0.6,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
