import type { MetadataRoute } from 'next'
import { site } from '../lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    // Crawlers need access to HTML pages to see their noindex directives.
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', site).href,
  }
}
