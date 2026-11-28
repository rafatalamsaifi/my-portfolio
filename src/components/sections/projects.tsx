import { ProjectList } from '@/components/sections/project-list'
import { SectionHeading } from '@/components/ui/section-heading'
import { publishedProjects } from '@/lib/projects'
import type { ProjectCard } from '@/types/content'

export function Projects() {
  if (!publishedProjects.length) return null

  const cards = publishedProjects.map<ProjectCard>(({
    slug, title, category, stage, subtitle, company, description, technologies, image, illustration,
  }) => ({
    slug,
    title,
    category,
    description,
    technologies,
    ...(stage && { stage }),
    ...(subtitle && { subtitle }),
    ...(company && { company }),
    ...(image && { image: { src: image.src, alt: image.alt, width: image.width, height: image.height } }),
    ...(illustration && { illustration }),
  }))

  return (
    <section id="projects" className="section shell" aria-labelledby="projects-title">
      <SectionHeading id="projects-title" label="Portfolio" title="Featured projects" />
      <ProjectList projects={cards} />
    </section>
  )
}
