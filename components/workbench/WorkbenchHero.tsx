'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, Cpu, ArrowDownRight, Terminal, CheckCircle2, FileArchive, Zap } from 'lucide-react';
import Link from 'next/link';

interface WorkbenchHeroProps {
  onOpenCommandPalette?: () => void;
  totalTools?: number;
}

export function WorkbenchHero({ onOpenCommandPalette, totalTools = 75 }: WorkbenchHeroProps) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Mouse move listener for subtle dot grid parallax response
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current || shouldReduceMotion) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * 16;
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [shouldReduceMotion]);

  // Looping Simulation State Machine for Live Demo
  // Stages: 0 = 'drop', 1 = 'hashing', 2 = 'compressing', 3 = 'complete'
  const [demoStage, setDemoStage] = useState<0 | 1 | 2 | 3>(0);
  const [demoProgress, setDemoProgress] = useState(0);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (demoStage === 0) {
      setDemoProgress(0);
      timer = setTimeout(() => setDemoStage(1), 1600);
    } else if (demoStage === 1) {
      setDemoProgress(35);
      timer = setTimeout(() => setDemoStage(2), 1400);
    } else if (demoStage === 2) {
      const interval = setInterval(() => {
        setDemoProgress((p) => {
          if (p >= 95) {
            clearInterval(interval);
            setDemoStage(3);
            return 100;
          }
          return p + 15;
        });
      }, 150);
      return () => clearInterval(interval);
    } else if (demoStage === 3) {
      timer = setTimeout(() => setDemoStage(0), 3800);
    }
    return () => clearTimeout(timer);
  }, [demoStage]);

  // Animated counters on mount
  const [toolCount, setToolCount] = useState(0);
  useEffect(() => {
    if (shouldReduceMotion) {
      setToolCount(totalTools);
      return;
    }
    let current = 0;
    const step = Math.ceil(totalTools / 30);
    const interval = setInterval(() => {
      current += step;
      if (current >= totalTools) {
        setToolCount(totalTools);
        clearInterval(interval);
      } else {
        setToolCount(current);
      }
    }, 35);
    return () => clearInterval(interval);
  }, [totalTools, shouldReduceMotion]);

  // Headline words for staggered reveal
  const headlinePart1 = ['The', 'precision', 'workbench'];
  const headlinePart2 = ['for', 'everyday', 'digital', 'tasks.'];

  return (
    <section
      ref={containerRef}
      style={{
        position: 'relative',
        paddingTop: 'clamp(32px, 6vw, 64px)',
        paddingBottom: 'clamp(40px, 7vw, 72px)',
        overflow: 'hidden',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      {/* Responsive subtle dot grid background */}
      <div
        className="workbench-grid-bg"
        style={{
          position: 'absolute',
          inset: '-24px',
          opacity: 0.75,
          pointerEvents: 'none',
          transform: shouldReduceMotion ? 'none' : `translate3d(${mousePos.x}px, ${mousePos.y}px, 0)`,
          transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      <div
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          padding: '0 20px',
          position: 'relative',
          zIndex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 500px), 1fr))',
          gap: 'clamp(32px, 5vw, 64px)',
          alignItems: 'center',
        }}
      >
        {/* Left Column: Headline, Specs & Telemetry */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Top Status Stamp */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '3px 8px',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-secondary)',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-accent)',
                  display: 'inline-block',
                }}
              />
              CLIENT_RUNTIME // 100% OFFLINE
            </span>
          </div>

          {/* Staggered Word-by-Word Headline */}
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.4rem, 5.2vw, 4.4rem)',
              lineHeight: 1.05,
              fontWeight: 700,
              letterSpacing: '-0.035em',
              color: 'var(--color-text)',
              margin: 0,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.28em' }}>
              {headlinePart1.map((word, i) => (
                <motion.span
                  key={word}
                  initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: i * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ display: 'inline-block' }}
                >
                  {word}
                </motion.span>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.28em', color: 'var(--color-text-secondary)' }}>
              {headlinePart2.map((word, i) => (
                <motion.span
                  key={word}
                  initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: (headlinePart1.length + i) * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ display: 'inline-block' }}
                >
                  {word}
                </motion.span>
              ))}
            </div>
          </h1>

          {/* Narrative Annotation */}
          <motion.p
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            style={{
              fontSize: 'clamp(1rem, 1.3vw, 1.15rem)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.6,
              maxWidth: '540px',
              margin: 0,
            }}
          >
            A physical toolkit for your browser. Compress images, merge PDFs, format code, and optimize vectors entirely inside your machine’s RAM. No tracking, no waiting, and zero remote servers.
          </motion.p>

          {/* Telemetry Monospace Counter Bar */}
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
              padding: '16px',
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              maxWidth: '480px',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'clamp(1.4rem, 2.2vw, 1.8rem)',
                  fontWeight: 600,
                  color: 'var(--color-text)',
                  lineHeight: 1,
                }}
              >
                {toolCount}+
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-muted)',
                  textTransform: 'uppercase',
                  marginTop: '4px',
                }}
              >
                Utilities
              </div>
            </div>

            <div style={{ borderLeft: '1px solid var(--color-border)', paddingLeft: '12px' }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'clamp(1.4rem, 2.2vw, 1.8rem)',
                  fontWeight: 600,
                  color: 'var(--color-accent)',
                  lineHeight: 1,
                }}
              >
                0
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-muted)',
                  textTransform: 'uppercase',
                  marginTop: '4px',
                }}
              >
                Uploads
              </div>
            </div>

            <div style={{ borderLeft: '1px solid var(--color-border)', paddingLeft: '12px' }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'clamp(1.4rem, 2.2vw, 1.8rem)',
                  fontWeight: 600,
                  color: 'var(--color-text)',
                  lineHeight: 1,
                }}
              >
                100%
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-muted)',
                  textTransform: 'uppercase',
                  marginTop: '4px',
                }}
              >
                Local RAM
              </div>
            </div>
          </motion.div>

          {/* Quick CTA Actions */}
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}
          >
            <button
              onClick={onOpenCommandPalette}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 18px',
                backgroundColor: 'var(--color-text)',
                color: 'var(--color-bg)',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
                transition: 'opacity var(--transition-fast)',
              }}
              aria-label="Open command search"
            >
              <Terminal size={15} strokeWidth={1.5} />
              Open Command Palette
              <kbd
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  padding: '2px 6px',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderRadius: '3px',
                }}
              >
                ⌘K
              </kbd>
            </button>

            <a
              href="#tools-grid"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 16px',
                backgroundColor: 'transparent',
                color: 'var(--color-text)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 500,
                fontSize: '13px',
                textDecoration: 'none',
                transition: 'border-color var(--transition-fast), background-color var(--transition-fast)',
              }}
            >
              Explore Utilities
              <ArrowDownRight size={14} strokeWidth={1.5} />
            </a>
          </motion.div>
        </div>

        {/* Right Column: Live Mock File Card Animation */}
        <motion.div
          initial={{ opacity: 0, scale: shouldReduceMotion ? 1 : 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: '520px',
            justifySelf: 'center',
          }}
        >
          {/* Card Frame */}
          <div
            style={{
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-md)',
              overflow: 'hidden',
            }}
          >
            {/* Window Header */}
            <div
              style={{
                padding: '10px 16px',
                borderBottom: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-bg-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-accent)',
                  }}
                />
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--color-text-secondary)',
                    letterSpacing: '0.04em',
                  }}
                >
                  ENGINE // CLIENT_PIPELINE
                </span>
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  color: 'var(--color-text-muted)',
                }}
              >
                OFFLINE_MODE
              </span>
            </div>

            {/* Inner Interactive Card */}
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* File Status Box */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 16px',
                  backgroundColor: 'var(--color-bg)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  flexWrap: 'wrap',
                  gap: 10,
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-bg-card)',
                      border: '1px solid var(--color-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--color-accent)',
                    }}
                  >
                    <FileArchive size={18} strokeWidth={1.5} />
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                      presentation_q3.pdf
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      MIME: application/pdf &bull; 8 pages
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: demoStage === 3 ? 'var(--color-success)' : 'var(--color-text)',
                    }}
                  >
                    {demoStage === 3 ? '680 KB' : '2.4 MB'}
                  </div>
                  {demoStage === 3 && (
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '10px',
                        color: 'var(--color-success)',
                        fontWeight: 700,
                        backgroundColor: 'rgba(21, 128, 61, 0.1)',
                        padding: '1px 6px',
                        borderRadius: '3px',
                      }}
                    >
                      -72% REDUCED
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar & Stage Indicator */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--color-text-secondary)',
                    marginBottom: '8px',
                  }}
                >
                  <span>
                    {demoStage === 0 && 'STATUS: WAITING_INPUT'}
                    {demoStage === 1 && 'STATUS: SHA-256 HASH & DECODE'}
                    {demoStage === 2 && 'STATUS: CLIENT SUBSAMPLING'}
                    {demoStage === 3 && 'STATUS: COMPLETE (ZERO TRANSMISSION)'}
                  </span>
                  <span>{demoProgress}%</span>
                </div>

                <div
                  style={{
                    width: '100%',
                    height: '6px',
                    backgroundColor: 'var(--color-border)',
                    borderRadius: '999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${demoProgress}%`,
                      backgroundColor: demoStage === 3 ? 'var(--color-success)' : 'var(--color-accent)',
                      transition: 'width 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </div>
              </div>

              {/* Monospace Execution Terminal Log */}
              <div
                style={{
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '12px 14px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>&gt;</span>
                  <span>memory_buffer: allocation 2,457,600 bytes [RAM]</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>&gt;</span>
                  <span>network_transmission: 0 bytes (blocked by sandbox)</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>&gt;</span>
                  <span style={{ color: demoStage === 3 ? 'var(--color-success)' : 'inherit' }}>
                    {demoStage === 3 ? 'pipeline_exit: code 0 (saved locally)' : 'pipeline_active: processing stream...'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
