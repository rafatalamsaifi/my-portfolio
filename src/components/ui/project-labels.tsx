import type { Project } from '@/types/content'

export function ProjectLabels({ category, stage }: Pick<Project, 'category' | 'stage'>) {
  return (
    <div className="project-labels">
      <p className="eyebrow">{category} Project</p>
      {stage && <span className="project-stage">{stage}</span>}
    </div>
  )
}
