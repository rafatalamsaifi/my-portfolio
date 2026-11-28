import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import { Footer } from '@/components/layout/footer'
import { Header } from '@/components/layout/header'
import { profile } from '@/data/profile'
import { getResumeHref } from '@/lib/resume'
import { homeUrl, siteDescription, siteUrl } from '@/lib/site'
import { getSocialImages } from '@/lib/social-image'
import './globals.css'

const title = `${profile.name} | ${profile.title}`
const images = getSocialImages()

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: { default: title, template: `%s | ${profile.name}` },
  description: siteDescription,
  authors: [{ name: profile.name }],
  applicationName: profile.name,
  openGraph: { type: 'website', locale: 'en_IN', title, description: siteDescription, siteName: profile.name, url: homeUrl, images },
  twitter: { card: 'summary_large_image', title, description: siteDescription, images },
}

const themeScript = `try {
  if (localStorage.getItem('portfolio-theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
} catch {}`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <Header resumeHref={getResumeHref()} />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <Footer />
      </body>
    </html>
  )
}
