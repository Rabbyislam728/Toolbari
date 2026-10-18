import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About — Fast, Private, In-Browser Utilities',
  description: 'The story and architecture behind ToolBari: why client-side utilities are the future of digital tools.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <div className="container" style={{ maxWidth: 840, paddingBottom: 64, paddingTop: 32 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div className="card" style={{ padding: '40px 32px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-accent-light)',
              color: 'var(--color-accent)',
              fontSize: 13,
              fontWeight: 600,
              alignSelf: 'flex-start',
            }}
          >
            Our Mission
          </div>

          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)', fontWeight: 800, margin: 0, color: 'var(--color-text)' }}>
            Everyday Tools. Zero Hassle.
          </h1>

          <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            Every week, millions of users need to perform simple digital tasks: compress an image for a form, merge two PDF documents, format a JSON payload, or convert case styles.
            Yet, the web is filled with utility websites bloated with invasive popups, forced account signups, credit card paywalls, and—worst of all—the requirement to upload personal, sensitive documents to unknown servers.
          </p>

          <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            <strong>ToolBari was built to fix this.</strong> We believe common digital tasks should be instant, free, and completely private.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Privacy First</h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
              Zero server uploads. Everything runs locally in your browser memory via modern Web APIs, ensuring 100% confidentiality.
            </p>
          </div>

          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Blazing Fast</h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
              No upload queues, network lag, or server bottlenecks. Processing executes directly on your device CPU/GPU.
            </p>
          </div>

          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Zero Clutter</h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
              No forced logins, paywalls, watermark traps, or annoying countdown timers. Designed for maximum focus and productivity.
            </p>
          </div>
        </div>

        <div className="card" style={{ padding: 32, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Ready to get things done?</h2>
          <p style={{ fontSize: 15, color: 'var(--color-text-secondary)', margin: 0 }}>
            Explore our extensive library of utilities for images, PDFs, text, SVGs, and code.
          </p>
          <Link href="/" className="btn btn-primary" style={{ padding: '10px 24px', fontSize: 15, textDecoration: 'none' }}>
            Explore All Tools
          </Link>
        </div>
      </div>
    </div>
  );
}
