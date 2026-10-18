import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  tools,
  getToolBySlug,
  getCategoryById,
  getRelatedTools,
} from '@/config/tools';
import { ToolViewClient } from '@/components/ToolViewClient';

interface ToolPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return tools
    .filter((t) => t.status === 'active')
    .map((t) => ({
      slug: t.slug,
    }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolBySlug(slug);

  if (!tool) {
    return {
      title: 'Tool Not Found',
    };
  }

  return {
    title: `${tool.name} — Free, Fast & Private Online Tool`,
    description: tool.longDescription,
    keywords: tool.keywords,
    alternates: {
      canonical: `/tools/${slug}`,
    },
    openGraph: {
      title: `${tool.name} — ToolBari`,
      description: tool.description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${tool.name} — ToolBari`,
      description: tool.description,
    },
  };
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);

  if (!tool || tool.status !== 'active') {
    notFound();
  }

  const category = getCategoryById(tool.category);
  const relatedTools = getRelatedTools(tool.slug);

  // Schema.org WebApplication structured data
  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.toolbari.bond'}/tools/${tool.slug}`,
    description: tool.description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    browserRequirements: 'Requires JavaScript. Requires HTML5.',
  };

  // Schema.org FAQPage structured data
  const faqSchema =
    tool.faqs && tool.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: tool.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      <div className="container">
        <ToolViewClient tool={tool} category={category} relatedTools={relatedTools} />
      </div>
    </>
  );
}
