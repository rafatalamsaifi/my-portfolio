import { projects } from '@/data/projects'
import type { Project } from '@/types/content'

export const publishedProjects = projects.filter((project) => project.status === 'published')

export function getProjectScreenshots({ gallery, image }: Project) {
  if (gallery?.length) return gallery
  return image ? [image] : []
}
