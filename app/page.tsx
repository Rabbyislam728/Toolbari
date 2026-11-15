import type { Metadata } from 'next';
import { HomeClient } from '@/components/HomeClient';

export const metadata: Metadata = {
  title: {
    absolute: 'Free Online Tools – Image, PDF, Text & More | ToolBari',
  },
  description:
    'Explore 81+ free online tools for image, PDF, text, and developer tasks. Find useful utilities for everyday work, all in one place.',
};

export default function HomePage() {
  return (
    <div style={{ width: '100%', overflowX: 'hidden' }}>
      <HomeClient />
    </div>
  );
}

