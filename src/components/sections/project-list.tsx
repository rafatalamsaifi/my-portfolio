'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { projectCategories, type ProjectCard, type ProjectCategory } from '@/types/content'
import { ProjectArtwork } from '@/components/ui/project-artwork'
import { ProjectLabels } from '@/components/ui/project-labels'

export function ProjectList({ projects }: { projects: ProjectCard[] }) {
  const [category, setCategory] = useState<ProjectCategory | 'All'>('All')
  const visibleProjects = category === 'All' ? projects : projects.filter((project) => project.category === category)
  const availableCategories = projectCategories.filter((filter) => projects.some((project) => project.category === filter))

  return (
    <div>
      <div className="project-filters" role="group" aria-label="Filter projects">
        {(['All', ...availableCategories] as const).map((filter) => (
          <button key={filter} type="button" aria-pressed={category === filter} onClick={() => setCategory(filter)}>
            {filter === 'All' ? 'All Projects' : filter}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'} shown</p>
      <ul className="project-grid">
        {visibleProjects.map((project) => (
          <li key={project.slug} className="project-card">
            {project.image && <ProjectArtwork project={project} />}
            <div className="project-card-content">
              <div className="project-card-heading">
                <div>
                  <ProjectLabels category={project.category} stage={project.stage} />
                  <h3>{project.title}</h3>
                </div>
                {!project.image && <ProjectArtwork project={project} />}
              </div>
              {(project.subtitle || project.company) && <p className="project-meta">{[project.subtitle, project.company].filter(Boolean).join(' · ')}</p>}
              <p className="project-description">{project.description}</p>
              {!!project.technologies.length && <ul className="tags" aria-label="Confirmed technologies">{project.technologies.map((name) => <li key={name}>{name}</li>)}</ul>}
              <div className="project-card-action">
                <Link className="text-link" href={`/projects/${project.slug}`} aria-label={`View Case Study: ${project.title}`}>
                  View Case Study <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
