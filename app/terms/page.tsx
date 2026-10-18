import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of service governing the usage of ToolBari free utilities.',
  alternates: {
    canonical: '/terms',
  },
};

export default function TermsPage() {
  return (
    <div className="container" style={{ maxWidth: 800, paddingBottom: 64, paddingTop: 32 }}>
      <div className="card" style={{ padding: '40px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0, color: 'var(--color-text)' }}>
          Terms of Service
        </h1>
        <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          Last updated: October 2026
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>1. Acceptance of Terms</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            By accessing and using ToolBari, you agree to comply with and be bound by these Terms of Service. If you do not agree with any part of these terms, please do not use the website.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>2. Permitted Use</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            ToolBari utilities are provided free of charge for personal, educational, commercial, and professional purposes. You may process as many files as your device hardware comfortably supports.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>3. Disclaimer of Warranty</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            ToolBari is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis without warranties of any kind. While our tools undergo rigorous testing, we recommend retaining backups of important source files before performing destructive modifications or conversions.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>4. Limitation of Liability</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            Under no circumstances shall ToolBari or its creators be held liable for any direct, indirect, incidental, or consequential damages resulting from the use or inability to use this platform.
          </p>
        </section>
      </div>
    </div>
  );
}
