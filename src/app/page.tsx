import type { Metadata } from 'next'
import { About } from '@/components/sections/about'
import { Contact } from '@/components/sections/contact'
import { Education } from '@/components/sections/education'
import { Experience } from '@/components/sections/experience'
import { Hero } from '@/components/sections/hero'
import { Projects } from '@/components/sections/projects'
import { profile } from '@/data/profile'
import { socialLinks } from '@/data/social-links'
import { homeUrl } from '@/lib/site'

export const metadata: Metadata = { alternates: homeUrl ? { canonical: homeUrl } : undefined }

const person = {
  '@type': 'Person',
  name: profile.name,
  jobTitle: profile.title,
  sameAs: [socialLinks.linkedin, socialLinks.github].filter(Boolean),
  url: homeUrl,
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': homeUrl
    ? [
        { '@type': 'WebSite', name: profile.name, url: homeUrl },
        { '@type': 'ProfilePage', url: homeUrl, mainEntity: person },
      ]
    : [person],
}

const jsonLd = JSON.stringify(structuredData).replace(/</g, '\\u003c')

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Hero />
      <About />
      <Experience />
      <Projects />
      <Education />
      <Contact />
    </>
  )
}
