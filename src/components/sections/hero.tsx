import Image from 'next/image'
import { ArrowUpRight, Braces, Code2, Database, Download, MapPin, Server } from 'lucide-react'
import { profile } from '@/data/profile'
import { stackLayers } from '@/data/skills'
import { getResumeHref } from '@/lib/resume'
import { Availability } from '@/components/ui/availability'
import { Reveal } from '@/components/ui/reveal'
import { Socials } from '@/components/ui/socials'

const layerIcons = new Map([
  ['Frontend', Code2],
  ['Backend', Server],
  ['Database', Database],
])

export function Hero() {
  const resumeHref = getResumeHref()

  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="shell">
        <div className="hero-grid">
          <Reveal className="hero-content">
            <div className="hero-context">
              <p className="hero-location"><MapPin size={15} aria-hidden="true" /> {profile.location}</p>
              <Availability />
            </div>
            <h1 id="hero-title">{profile.firstName}<br /><span>{profile.lastName}</span></h1>
            <div className="hero-role-row">
              <p className="hero-role">{profile.title}</p>
              <p className="hero-experience">{profile.yearsOfExperience} years of experience</p>
            </div>
            <p className="hero-summary">{profile.summary}</p>
            <div className="hero-actions">
              <a className="button primary-button" href="#projects">View My Work <ArrowUpRight size={18} aria-hidden="true" /></a>
              {resumeHref && <a className="button secondary-button" href={resumeHref} download>Download Resume <Download size={17} aria-hidden="true" /></a>}
            </div>
            <Socials />
          </Reveal>
          <div className="hero-visual">
            {profile.photo ? (
              <Image className="hero-photo" {...profile.photo} alt={profile.photo.alt} sizes="(max-width: 760px) 90vw, 420px" preload />
            ) : (
              <div className="stack-card" aria-label="Development stack">
                <div className="stack-card-header">
                  <div className="window-dots" aria-hidden="true"><span /><span /><span /></div>
                  <span>Development stack</span>
                  <Braces size={16} aria-hidden="true" />
                </div>
                <ul className="stack-layers">
                  {stackLayers.map(({ label, technologies }) => {
                    const Icon = layerIcons.get(label) ?? Braces
                    return (
                      <li className="stack-layer" key={label}>
                        <span className="layer-icon"><Icon size={20} aria-hidden="true" /></span>
                        <span><span className="layer-label">{label}</span><strong>{technologies}</strong></span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
