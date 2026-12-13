import type { MetadataRoute } from 'next'
import { site } from '../lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/reddit-lead-generation', '/contact', '/privacy', '/terms', '/refunds']
    .map(path => ({ url: new URL(path, site).href }))
}
