import { BriefcaseBusiness, CalendarDays, MapPin } from 'lucide-react'
import { experience } from '@/data/experience'
import { SectionHeading } from '@/components/ui/section-heading'

export function Experience() {
  return (
    <section id="experience" className="section tinted-section" aria-labelledby="experience-title">
      <div className="shell">
        <SectionHeading id="experience-title" label="Experience" title="Work experience" />
        <ul className="timeline">
          {experience.map(({ company, role, dates, location, responsibilities }) => (
            <li key={`${company}-${dates}`}>
              <span className="timeline-icon"><BriefcaseBusiness size={18} aria-hidden="true" /></span>
              <div className="timeline-position">
                <h3>{role ?? company}</h3>
                {role && <p className="timeline-role">{company}</p>}
                {(dates || location) && <div className="timeline-meta">
                  {dates && <span><CalendarDays size={14} aria-hidden="true" />{dates}</span>}
                  {location && <span><MapPin size={14} aria-hidden="true" />{location}</span>}
                </div>}
              </div>
              {!!responsibilities?.length && <ul className="detail-list timeline-responsibilities">{responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
