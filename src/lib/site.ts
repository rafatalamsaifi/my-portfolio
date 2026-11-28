import { profile } from '@/data/profile'

export function getPublicWebUrl(input: string, base?: string) {
  try {
    const url = new URL(input, base)
    const hostname = url.hostname.replace(/\.$/, '')
    // Use public domain names for SEO URLs so local builds cannot publish local addresses.
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(hostname) ||
      /(?:^|\.)(?:localhost|local|localdomain)$/.test(hostname)) return
    return url
  } catch {
    return undefined
  }
}

function getSiteOrigin(input: string | undefined) {
  const origin = input?.trim()
  if (!origin || !/^https:\/\/[^/?#\\\s]+\/?$/i.test(origin)) return
  return getPublicWebUrl(origin)?.origin
}

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
export const siteUrl = getSiteOrigin(process.env.SITE_URL) ||
  getSiteOrigin(productionHost ? `https://${productionHost}` : undefined)
export const homeUrl = siteUrl ? new URL('/', siteUrl).href : undefined
export const siteDescription = `${profile.name} is a ${profile.title.toLowerCase()} with ${profile.yearsOfExperience} years of experience using React, Node.js and TypeScript. Explore his independent projects and hands-on learning in Python, FastAPI and AI.`
export const navigation = [
  { href: '/#home', label: 'Home' },
  { href: '/#about', label: 'About' },
  { href: '/#experience', label: 'Experience' },
  { href: '/#projects', label: 'Projects' },
  { href: '/#contact', label: 'Contact' },
]
