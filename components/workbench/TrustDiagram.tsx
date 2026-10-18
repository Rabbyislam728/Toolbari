'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Monitor, CloudOff, Lock, CheckCircle2, AlertOctagon } from 'lucide-react';

export function TrustDiagram() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      style={{
        maxWidth: '1240px',
        margin: '0 auto',
        padding: 'clamp(48px, 8vw, 84px) 20px',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '36px',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      {/* Honest Editorial Statement */}
      <div style={{ maxWidth: '720px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '3px 10px',
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            ARCHITECTURE // ISOLATION_MODEL
          </span>
        </div>

        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2rem, 3.8vw, 3.2rem)',
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: '-0.03em',
            color: 'var(--color-text)',
            margin: 0,
          }}
        >
          Your files never touch our servers. Because we don’t have them.
        </h2>

        <p
          style={{
            fontSize: '15px',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Every byte processed on ToolBari executes within your browser’s V8 JavaScript engine and WebAssembly workers. Even if our hosting goes offline, the utility in your open tab continues to work without interruption.
        </p>
      </div>

      {/* Animated Circuit Diagram: Browser Box ⇥ Server Box (Intentionally Cut Short) */}
      <motion.div
        initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{
          width: '100%',
          maxWidth: '820px',
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          padding: 'clamp(24px, 4vw, 40px)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
            alignItems: 'center',
            gap: '24px',
            position: 'relative',
          }}
        >
          {/* Node 1: User's Local Browser */}
          <div
            style={{
              padding: '20px',
              backgroundColor: 'var(--color-bg)',
              border: '1px solid var(--color-accent)',
              borderRadius: 'var(--radius-sm)',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-card)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-accent)',
                }}
              >
                <Monitor size={17} strokeWidth={1.5} />
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  color: 'var(--color-success)',
                  fontWeight: 700,
                  backgroundColor: 'rgba(21, 128, 61, 0.1)',
                  padding: '1px 6px',
                  borderRadius: '2px',
                }}
              >
                SECURE
              </span>
            </div>

            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>
                Your Local Device
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                Client RAM // Web Workers
              </div>
            </div>

            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                color: 'var(--color-text-secondary)',
                borderTop: '1px solid var(--color-border)',
                paddingTop: '8px',
              }}
            >
              • File buffers stay in memory
              <br />• Instant cleanup upon tab close
            </div>
          </div>

          {/* Middle: Dashed Line that Stops Short and Circuit Cutoff */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px 0',
            }}
          >
            {/* SVG Animated Dashed Line with intentional air-gap */}
            <svg width="100%" height="32" viewBox="0 0 160 32" style={{ maxWidth: '160px', overflow: 'visible' }}>
              {/* Line 1: From browser toward middle */}
              <motion.line
                x1="0"
                y1="16"
                x2="65"
                y2="16"
                stroke="var(--color-accent)"
                strokeWidth="2"
                strokeDasharray="4 4"
                initial={{ pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
              {/* Cutoff Marker / Airgap */}
              <circle cx="80" cy="16" r="10" fill="var(--color-bg)" stroke="var(--color-border)" strokeWidth="1.5" />
              <line x1="75" y1="11" x2="85" y2="21" stroke="var(--color-error)" strokeWidth="1.5" />
              <line x1="85" y1="11" x2="75" y2="21" stroke="var(--color-error)" strokeWidth="1.5" />
            </svg>

            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                fontWeight: 700,
                color: 'var(--color-error)',
                letterSpacing: '0.04em',
              }}
            >
              AIR_GAP // NO_ROUTE
            </span>
          </div>

          {/* Node 2: Remote Server (0 Bytes Received) */}
          <div
            style={{
              padding: '20px',
              backgroundColor: 'var(--color-bg-alt)',
              border: '1px dashed var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              opacity: 0.75,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-card)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-text-muted)',
                }}
              >
                <CloudOff size={17} strokeWidth={1.5} />
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  color: 'var(--color-text-muted)',
                  border: '1px solid var(--color-border)',
                  padding: '1px 6px',
                  borderRadius: '2px',
                }}
              >
                DISCONNECTED
              </span>
            </div>

            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>
                External Server
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                Storage // Cloud Databases
              </div>
            </div>

            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                color: 'var(--color-text-muted)',
                borderTop: '1px solid var(--color-border)',
                paddingTop: '8px',
              }}
            >
              • 0 bytes transmitted
              <br />• 0 log entries created
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
