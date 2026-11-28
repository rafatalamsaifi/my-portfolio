import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProjectCaseStudy } from '@/components/sections/project-case-study'
import { getProjectScreenshots, publishedProjects } from '@/lib/projects'
import { siteUrl } from '@/lib/site'
import { getSocialImages } from '@/lib/social-image'
import { profile } from '@/data/profile'

interface ProjectPageProps {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return publishedProjects.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params
  const project = publishedProjects.find((item) => item.slug === slug)
  if (!project) return { title: 'Project not found', robots: { index: false } }

  const { title } = project
  const [image] = getProjectScreenshots(project)
  const images = getSocialImages(image)
  const summary = project.summary ?? project.description
  const description = project.stage ? `${project.stage}. ${summary}` : summary
  const url = siteUrl ? new URL(`/projects/${slug}`, siteUrl).href : undefined
  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      type: 'website',
      title,
      description,
      url,
      siteName: profile.name,
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params
  const index = publishedProjects.findIndex((item) => item.slug === slug)
  const project = publishedProjects[index]
  if (!project) notFound()

  return (
    <ProjectCaseStudy project={project} previous={publishedProjects[index - 1]} next={publishedProjects[index + 1]} />
  )
}
