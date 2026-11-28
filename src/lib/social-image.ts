import { profile } from '@/data/profile'
import { getPublicWebUrl, siteUrl } from '@/lib/site'
import type { PortfolioImage } from '@/types/content'

export const sharedSocialImage = {
  url: '/opengraph-image',
  alt: `${profile.name} | ${profile.title}`,
  width: 1200,
  height: 630,
}

export function getSocialImages(image?: PortfolioImage) {
  if (!siteUrl) return []

  if (image) {
    const url = getPublicWebUrl(image.src, siteUrl)
    if (url) return [{ url: url.href, alt: image.alt, width: image.width, height: image.height }]
  }

  return [{ ...sharedSocialImage, url: new URL(sharedSocialImage.url, siteUrl).href }]
}
