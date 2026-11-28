export interface PortfolioImage {
  src: string
  alt: string
  width: number
  height: number
}

export interface Profile {
  name: string
  initials: string
  firstName: string
  lastName: string
  title: string
  yearsOfExperience: number
  location: string
  locationNote: string
  summary: string
  about: string
  contactHeading: string
  contactDescription: string
  photo?: PortfolioImage
  resume?: string
  availability?: string
}

export interface Experience {
  company: string
  role?: string
  dates?: string
  location?: string
  responsibilities?: string[]
}

export interface Education {
  institution: string
  program: string
  dates?: string
  description?: string
}

export const projectCategories = ['Professional', 'Independent', 'Freelance'] as const
export type ProjectCategory = (typeof projectCategories)[number]

export interface ProjectScreenshot extends PortfolioImage {
  caption?: string
}

export interface ProjectFeature {
  title: string
  description: string
  icon?: 'chat' | 'checklist' | 'file' | 'guidance' | 'history' | 'image' | 'memory' | 'mail'
  stage?: 'Planned' | 'In Progress'
}

export type ProjectArchitectureArea =
  | 'Frontend'
  | 'Backend'
  | 'Database'
  | 'API and Integrations'
  | 'Authentication'
  | 'AI Integration'
  | 'Development Tools'

export interface Project {
  slug: string
  title: string
  category: ProjectCategory
  status: 'draft' | 'published'
  stage?: 'In Development'
  description: string
  company?: string
  subtitle?: string
  summary?: string
  overview?: string
  problem?: string
  solution?: string
  illustration?: 'matching' | 'workflow' | 'golf' | 'framework' | 'community' | 'conversation' | 'email'
  image?: PortfolioImage
  gallery?: ProjectScreenshot[]
  technologies: string[]
  architecture?: Partial<Record<ProjectArchitectureArea, string[]>>
  contributions?: string[]
  features?: ProjectFeature[]
  featuresInDevelopment?: ProjectFeature[]
  challenges?: string[]
  solutions?: string[]
  decisions?: string[]
  demoUrl?: string
  repositoryUrl?: string
}

export type ProjectCard = Pick<Project,
  'slug' | 'title' | 'category' | 'stage' | 'subtitle' | 'company' |
  'description' | 'technologies' | 'image' | 'illustration'
>

export interface SocialLinks {
  github?: string
  linkedin?: string
  email?: string
}
