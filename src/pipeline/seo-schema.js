const SITE_URL = process.env.SITE_URL || 'http://localhost:3000';
const SITE_NAME = 'Khabar';

/**
 * Generates Schema.org NewsArticle JSON-LD, stored with the article as a
 * fallback. Note: the frontend builds its own fresh JSON-LD at render time
 * from the live row, so this stored copy never goes stale on the site.
 */
export function generateNewsArticleSchema({
  title,
  metaDescription,
  slug,
  category,
  publishedAt,
  authorName = `${SITE_NAME} Editorial Team`,
}) {
  const articleUrl = `${SITE_URL}/${category}/${slug}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: metaDescription,
    mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
    datePublished: publishedAt,
    dateModified: publishedAt,
    author: { '@type': 'Organization', name: authorName },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
    inLanguage: 'en',
    articleSection: category,
  };
}
