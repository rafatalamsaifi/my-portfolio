import { GraduationCap } from 'lucide-react'
import { education } from '@/data/education'
import { SectionHeading } from '@/components/ui/section-heading'

export function Education() {
  if (!education.length) return null

  return (
    <section id="education" className="section compact-section tinted-section" aria-labelledby="education-title">
      <div className="shell split-section">
        <SectionHeading id="education-title" label="Background" title="Education" />
        <ul className="education-list">
          {education.map(({ institution, program, dates, description }) => (
            <li key={`${institution}-${program}`}>
              <GraduationCap size={20} aria-hidden="true" />
              <div><h3>{program}</h3><p>{[institution, dates].filter(Boolean).join(' · ')}</p>{description && <p>{description}</p>}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
