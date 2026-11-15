import type { Metadata } from 'next';
import { tools } from '@/config/tools';
import { HotToolsClient } from '@/components/HotToolsClient';

export const metadata: Metadata = {
  title: 'Hot Tools — Popular & Trending Online Utilities',
  description:
    'Discover the most popular and trending tools on ToolBari. 100% private in-browser utilities for PDF management, image conversion, developer tools, and everyday tasks.',
  keywords: [
    'hot tools',
    'trending tools',
    'popular online tools',
    'free utilities',
    'pdf tools',
    'image converter',
    'unit converter',
    'background remover',
    'word to pdf',
    'pdf to word',
  ],
  alternates: {
    canonical: '/hot-tools',
  },
  openGraph: {
    title: 'Hot Tools — Popular & Trending Online Utilities | ToolBari',
    description:
      'Discover the most popular and trending tools on ToolBari. 100% private in-browser utilities for PDF management, image conversion, developer tools, and everyday tasks.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hot Tools — Popular & Trending Online Utilities | ToolBari',
    description:
      'Discover the most popular and trending tools on ToolBari. 100% private in-browser utilities for PDF management, image conversion, developer tools, and everyday tasks.',
  },
};

export default function HotToolsPage() {
  const hotTools = tools.filter((t) => t.status === 'active' && t.isHot === true);

  return (
    <div className="container">
      <HotToolsClient tools={hotTools} />
    </div>
  );
}
