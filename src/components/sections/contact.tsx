import { Mail, MapPin, Phone } from 'lucide-react'
import { profile } from '@/data/profile'
import { socialLinks } from '@/data/social-links'
import { SectionHeading } from '@/components/ui/section-heading'
import { Socials } from '@/components/ui/socials'
import { Availability } from '@/components/ui/availability'
import { CopyEmail } from '@/components/ui/copy-email'

export function Contact() {
  const phone = process.env.SHOW_PORTFOLIO_PHONE === 'true' ? process.env.PORTFOLIO_PHONE : undefined
  const email = socialLinks.email

  return (
    <section id="contact" className="section shell" aria-labelledby="contact-title">
      <div className="contact-panel">
        <div>
          <SectionHeading id="contact-title" label="Contact" title={profile.contactHeading} />
          <p className="section-copy">{profile.contactDescription}</p>
          <p className="contact-location"><MapPin size={16} aria-hidden="true" />{profile.location}</p>
          <p className="location-note">{profile.locationNote}</p>
          <Availability />
        </div>
        <div className="contact-actions">
          {email && <>
            <a className="text-link contact-email" href={`mailto:${email}`}><Mail size={17} aria-hidden="true" />{email}</a>
            <div className="copy-email"><CopyEmail email={email} /></div>
          </>}
          {phone && <a className="text-link" href={`tel:${phone.replace(/[^+\d]/g, '')}`}><Phone size={16} aria-hidden="true" />{phone}</a>}
          <Socials includeEmail={false} />
        </div>
      </div>
    </section>
  )
}
