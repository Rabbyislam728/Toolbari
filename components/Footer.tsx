import Link from 'next/link';
import { categories } from '@/config/tools';

export function Footer() {
  return (
    <footer style={{
      backgroundColor: 'var(--color-bg-alt)',
      borderTop: '1px solid var(--color-border)',
      padding: '48px 0 32px',
      marginTop: 64,
    }}>
      <div className="container-main">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 32,
          marginBottom: 40,
        }}>
          {/* Brand */}
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-text)', marginBottom: 12 }}>
              Tool<span style={{ color: 'var(--color-accent)' }}>Bari</span>
            </div>
            <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
              Everyday Tools. Zero Hassle.<br />
              Free online utilities for images, PDFs, text, and code.
            </p>
          </div>

          {/* Categories */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
              Categories
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          </div>

          {/* Popular */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
              Popular Tools
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link href="/tools/image-compressor" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Image Compressor</Link>
              <Link href="/tools/pdf-merge" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Merge PDF</Link>
              <Link href="/tools/json-formatter" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>JSON Formatter</Link>
              <Link href="/tools/jpg-to-webp" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>JPG to WebP</Link>
              <Link href="/tools/word-counter" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Word Counter</Link>
            </nav>
          </div>

          {/* Company */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
              Company
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link href="/about" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>About</Link>
              <Link href="/contact" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Contact</Link>
              <Link href="/privacy" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Privacy Policy</Link>
              <Link href="/terms" style={{ fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Terms of Service</Link>
            </nav>
          </div>
        </div>

        {/* Bottom bar */}
        <div style={{
          borderTop: '1px solid var(--color-border)',
          paddingTop: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>
            © 2026 ToolBari. All rights reserved.
          </p>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>
            All file processing happens locally in your browser.
          </p>
        </div>
      </div>
    </footer>
  );
}
