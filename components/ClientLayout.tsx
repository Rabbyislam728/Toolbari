'use client';

import { ThemeProvider } from '@/components/ThemeProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <Header />
      <main style={{ minHeight: 'calc(100vh - 60px)' }}>
        {children}
      </main>
      <Footer />
    </ThemeProvider>
  );
}
