import { Braces, Database, PanelsTopLeft, Server, Sparkles, Terminal, type LucideIcon } from 'lucide-react'
import { profile } from '@/data/profile'
import { skillIconPaths } from '@/data/skill-icons'
import { skills } from '@/data/skills'
import { SectionHeading } from '@/components/ui/section-heading'

const categoryIcons: Record<string, LucideIcon> = {
  Languages: Braces,
  Frontend: PanelsTopLeft,
  Backend: Server,
  'Databases & ORM/ODM': Database,
  'Tools & Cloud': Terminal,
  'AI & Generative AI': Sparkles,
}

export function About() {
  return (
    <section id="about" className="section shell split-section" aria-labelledby="about-title">
      <div>
        <SectionHeading id="about-title" label="About" title="About me" />
        <p className="section-copy">{profile.about}</p>
      </div>
      <div className="skills" aria-labelledby="skills-title">
        <h3 id="skills-title">Technical skills</h3>
        <dl>
          {skills.map(({ category, technologies, learning }) => {
            const CategoryIcon = categoryIcons[category]
            return (
              <div className="skill-row" key={category}>
                <dt>
                  {CategoryIcon && <CategoryIcon size={15} aria-hidden="true" />}
                  <span>{category}{learning === true && <small className="skill-learning skill-group-learning">Learning</small>}</span>
                </dt>
                <dd>
                  <ul>{technologies.map((technology) => {
                    const iconPath = skillIconPaths[technology]
                    return (
                      <li key={technology}>
                        {iconPath && (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d={iconPath} />
                          </svg>
                        )}
                        {technology}
                        {Array.isArray(learning) && learning.includes(technology) && <small className="skill-learning">Learning</small>}
                      </li>
                    )
                  })}</ul>
                </dd>
              </div>
            )
          })}
        </dl>
      </div>
    </section>
  )
}
