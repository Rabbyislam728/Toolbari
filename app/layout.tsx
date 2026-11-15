import type { Metadata } from "next";
import "./globals.css";
import { ClientLayout } from "@/components/ClientLayout";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: {
    default: "ToolBari — Everyday Tools. Zero Hassle.",
    template: "%s | ToolBari",
  },
  description:
    "Free online tools to compress images, manage PDFs, convert files, format text, and simplify developer tasks—all in one place. No signup required.",
  keywords: [
    "online tools",
    "image compressor",
    "pdf merger",
    "json formatter",
    "file converter",
    "text tools",
    "developer utilities",
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.toolbari.bond"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "ToolBari",
    title: "ToolBari — Everyday Tools. Zero Hassle.",
    description:
      "Free online tools to compress images, manage PDFs, convert files, format text, and simplify developer tasks.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ToolBari — Everyday Tools. Zero Hassle.",
    description:
      "Free online tools to compress images, manage PDFs, convert files, format text, and simplify developer tasks.",
  },
  robots: {
    index: true,
    follow: true,
  },
  other: {
    "google-adsense-account": "ca-pub-1305292141729821",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Fraunces:ital,opsz,wght@0,9..144,400..800;1,9..144,400..800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const t = localStorage.getItem('toolbari-theme');
                if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.setAttribute('data-theme', 'dark');
                } else {
                  document.documentElement.setAttribute('data-theme', 'light');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body>
        <ClientLayout>{children}</ClientLayout>
        <Analytics />
      </body>
    </html>
  );
}
