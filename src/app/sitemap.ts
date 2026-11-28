import type { MetadataRoute } from 'next'
import { publishedProjects } from '@/lib/projects'
import { siteUrl } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) return []
  return [
    { url: new URL('/', siteUrl).href },
    ...publishedProjects.map(({ slug }) => ({ url: new URL(`/projects/${slug}`, siteUrl).href })),
  ]
}
