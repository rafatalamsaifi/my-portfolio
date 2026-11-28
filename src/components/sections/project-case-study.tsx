import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Brain, Compass, FileText, Github, History, ImageIcon, ListChecks, Mail, MessageSquare } from 'lucide-react'
import { getProjectScreenshots } from '@/lib/projects'
import type { Project, ProjectFeature, ProjectScreenshot } from '@/types/content'
import { ProjectLabels } from '@/components/ui/project-labels'

const featureIcons = {
  chat: MessageSquare,
  checklist: ListChecks,
  file: FileText,
  guidance: Compass,
  history: History,
  image: ImageIcon,
  memory: Brain,
  mail: Mail,
}

type RelatedProject = Pick<Project, 'title' | 'slug'>

function CaseSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="case-section">
      <h2>{title}</h2>
      <div className="case-section-body">{children}</div>
    </section>
  )
}

function ProjectFeatures({ items }: { items: ProjectFeature[] }) {
  return (
    <ul className="case-features">
      {items.map(({ title, description, icon, stage }) => {
        const Icon = icon ? featureIcons[icon] : undefined
        return (
          <li key={title}>
            {Icon && <Icon className="case-feature-icon" size={17} aria-hidden="true" />}
            <div>
              <h3>{title}</h3>
              {stage && <span className="project-stage">{stage}</span>}
              <p>{description}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function ProjectGallery({ screenshots }: { screenshots: ProjectScreenshot[] }) {
  return (
    <CaseSection title="Screenshots">
      <div className="case-gallery">
        {screenshots.map(({ src, alt, width, height, caption }) => (
          <figure key={src}>
            <Image src={src} alt={alt} width={width} height={height} sizes="(max-width: 760px) calc(100vw - 40px), 740px" />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        ))}
      </div>
    </CaseSection>
  )
}

function ProjectNavigation({ previous, next }: { previous?: RelatedProject; next?: RelatedProject }) {
  if (!previous && !next) return null

  return (
    <nav className="case-navigation" aria-label="Project navigation">
      {previous && (
        <Link href={`/projects/${previous.slug}`} className="case-nav-link">
          <ArrowLeft size={17} aria-hidden="true" />
          <span><span className="case-nav-label">Previous Project</span><strong>{previous.title}</strong></span>
        </Link>
      )}
      {next && (
        <Link href={`/projects/${next.slug}`} className="case-nav-link case-nav-next">
          <span><span className="case-nav-label">Next Project</span><strong>{next.title}</strong></span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      )}
    </nav>
  )
}

export function ProjectCaseStudy({ project, previous, next }: { project: Project; previous?: RelatedProject; next?: RelatedProject }) {
  const screenshots = getProjectScreenshots(project)
  const architecture = Object.entries(project.architecture ?? {})
    .map(([area, tools]) => ({ area, tools: tools.filter((tool) => project.technologies.includes(tool)) }))
    .filter(({ tools }) => tools.length)

  const engineeringNotes = [
    { title: 'Challenges', items: project.challenges },
    { title: 'Implemented Solutions', items: project.solutions },
    { title: 'Engineering Decisions', items: project.decisions },
  ].filter(({ items }) => items?.length)

  return (
    <article className="shell section project-detail case-study">
      <Link className="text-link case-back-link" href="/#projects"><ArrowLeft size={17} aria-hidden="true" /> Back to Projects</Link>
      <header className="case-header">
        <ProjectLabels category={project.category} stage={project.stage} />
        <h1>{project.title}</h1>
        {project.subtitle && <p className="case-subtitle">{project.subtitle}</p>}
        {project.company && <p className="case-company">{project.company}</p>}
        <p className="case-summary">{project.summary ?? project.description}</p>
        {!!project.technologies.length && (
          <ul className="tags" aria-label="Confirmed technologies">{project.technologies.map((name) => <li key={name}>{name}</li>)}</ul>
        )}
        {(project.demoUrl || project.repositoryUrl) && (
          <div className="hero-actions">
            {project.demoUrl && <a className="button primary-button" href={project.demoUrl}>Live demo <ArrowUpRight size={17} aria-hidden="true" /></a>}
            {project.repositoryUrl && <a className="button secondary-button" href={project.repositoryUrl}>GitHub repository <Github size={17} aria-hidden="true" /></a>}
          </div>
        )}
      </header>

      {project.overview && <CaseSection title="Project Overview"><p className="case-copy">{project.overview}</p></CaseSection>}
      {!!screenshots.length && <ProjectGallery screenshots={screenshots} />}
      {(project.problem || project.solution) && (
        <CaseSection title="Problem and Solution">
          <div className="case-pair">
            {project.problem && <div><h3>Problem</h3><p>{project.problem}</p></div>}
            {project.solution && <div><h3>Solution</h3><p>{project.solution}</p></div>}
          </div>
        </CaseSection>
      )}
      {!!project.features?.length && (
        <CaseSection title={project.stage ? 'Implemented Features' : 'Key Features'}><ProjectFeatures items={project.features} /></CaseSection>
      )}
      {!!project.featuresInDevelopment?.length && (
        <CaseSection title="Features in Development"><ProjectFeatures items={project.featuresInDevelopment} /></CaseSection>
      )}
      {!!architecture.length && (
        <CaseSection title="Technical Architecture">
          <dl className="case-architecture">
            {architecture.map(({ area, tools }) => (
              <div key={area}>
                <dt>{area}</dt>
                <dd><ul className="tags">{tools.map((tool) => <li key={tool}>{tool}</li>)}</ul></dd>
              </div>
            ))}
          </dl>
        </CaseSection>
      )}
      {!!project.contributions?.length && (
        <CaseSection title="My Role and Contributions">
          <ul className="detail-list case-contributions">{project.contributions.map((item) => <li key={item}>{item}</li>)}</ul>
        </CaseSection>
      )}
      {!!engineeringNotes.length && (
        <CaseSection title="Technical Challenges and Solutions">
          <div className="case-engineering">
            {engineeringNotes.map(({ title, items }) => (
              <div key={title}>
                <h3>{title}</h3>
                <ul className="detail-list">{items?.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            ))}
          </div>
        </CaseSection>
      )}

      <ProjectNavigation previous={previous} next={next} />
    </article>
  )
}
