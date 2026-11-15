import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how ToolBari protects your privacy with 100% client-side browser processing.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPage() {
  return (
    <div className="container" style={{ maxWidth: 800, paddingBottom: 64, paddingTop: 32 }}>
      <div className="card" style={{ padding: '40px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0, color: 'var(--color-text)' }}>
          Privacy Policy
        </h1>
        <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          Last updated: October 2026
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>1. The Core Principle: Zero Server Processing</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            At ToolBari, our architecture is built on a single, uncompromising principle: <strong>your files and data never leave your browser</strong>.
            Unlike traditional online utility websites that transmit your images, PDFs, passwords, tokens, or documents to remote cloud servers for conversion,
            ToolBari executes all operations locally in your device&apos;s memory using standard browser APIs (HTML5 Canvas, WebAssembly, Web Crypto, and JavaScript).
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>2. No Account or Registration Required</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            You do not need to create an account, log in, or provide an email address, phone number, or payment information to use ToolBari.
            We do not maintain user databases, credentials, or tracking profiles.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>3. Local Storage & Preferences</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            We only use your browser&apos;s local storage to remember your client-side visual preferences (such as your chosen Light/Dark theme).
            This data remains entirely on your personal machine and is never synchronized to any external server.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>4. Third-Party Hosting & CDN</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            Our static website bundles are delivered via high-performance Content Delivery Networks. Standard server access logs (such as IP address and user-agent) may be recorded by hosting providers solely for DDoS mitigation, security, and traffic routing.
          </p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>5. Contact Us</h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            If you have questions or feedback regarding our privacy practices, you can contact the ToolBari team at{' '}
            <span style={{ fontFamily: 'monospace', color: 'var(--color-accent)' }}>privacy@toolbari.bond</span>.
          </p>
        </section>
      </div>
    </div>
  );
}
