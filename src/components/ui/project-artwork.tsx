import Image from 'next/image'
import { BriefcaseBusiness, Flag, Grid2X2, HeartHandshake, Mail, MessagesSquare, Network, Workflow } from 'lucide-react'
import type { ProjectCard } from '@/types/content'

const projectIcons = {
  matching: Network,
  workflow: Workflow,
  golf: Flag,
  framework: Grid2X2,
  community: HeartHandshake,
  conversation: MessagesSquare,
  email: Mail,
}

export function ProjectArtwork({ project }: { project: Pick<ProjectCard, 'image' | 'illustration'> }) {
  if (project.image) {
    return (
      <Image
        className="project-thumbnail"
        {...project.image}
        alt={project.image.alt}
        sizes="(max-width: 760px) 90vw, (max-width: 1139px) 45vw, 365px"
      />
    )
  }

  const style = project.illustration
  const Icon = style ? projectIcons[style] : BriefcaseBusiness
  return (
    <div aria-hidden="true" className="project-artwork" data-illustration={style}>
      <span><Icon size={30} strokeWidth={1.5} /></span>
    </div>
  )
}
