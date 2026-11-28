import { ArrowUpRight, Github, Linkedin, Mail } from 'lucide-react'
import { socialLinks } from '@/data/social-links'

export function Socials({ includeEmail = true }: { includeEmail?: boolean }) {
  const links = [
    { label: 'LinkedIn', href: socialLinks.linkedin, Icon: Linkedin, newTab: true },
    { label: 'GitHub', href: socialLinks.github, Icon: Github, newTab: true },
    { label: 'Email', href: includeEmail && socialLinks.email ? `mailto:${socialLinks.email}` : undefined, Icon: Mail },
  ].filter(({ href }) => href)
  if (!links.length) return null
  return (
    <ul className="social-links" aria-label="Social links">
      {links.map(({ label, href, Icon, newTab }) => (
        <li key={label}>
          <a href={href} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener noreferrer' : undefined}>
            <Icon size={15} aria-hidden="true" /> {label} <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  )
}
