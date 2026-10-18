import { permanentRedirect } from 'next/navigation';
import { categories } from '@/config/tools';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return categories.map((cat) => ({
    slug: cat.slug,
  }));
}

export default async function LegacyCategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  permanentRedirect(`/categories/${slug}`);
}
