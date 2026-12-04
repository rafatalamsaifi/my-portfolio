import { education } from '@/data/education'
import { experience } from '@/data/experience'
import { assistantProfileSummary, profile } from '@/data/profile'
import { skills } from '@/data/skills'
import { socialLinks } from '@/data/social-links'
import { publishedProjects } from '@/lib/projects'
import { getResumeHref } from '@/lib/resume'
import { homeUrl } from '@/lib/site'

// This is the public portfolio URL listed in the resume. Prefer the site's canonical URL when configured.
const portfolioUrl = homeUrl ?? 'https://rafatalamsaifi.vercel.app/'

export function getPortfolioKnowledge() {
  const resume = getResumeHref()
  return JSON.stringify({
    name: profile.name,
    title: profile.title,
    summary: assistantProfileSummary,
    yearsOfExperienceAsListed: profile.yearsOfExperience,
    workPreferences: profile.locationNote,
    publicAvailabilityLabel: profile.availability,
    skills,
    experience: experience.map(({ company, role, dates, responsibilities }) => ({ company, role, dates, responsibilities })),
    education,
    projects: publishedProjects.map(({ slug, title, category, company, stage, summary, description, technologies, contributions, featuresInDevelopment }) => ({
      title, category, company, stage: stage ?? 'Published case study',
      details: summary ?? description,
      technologies,
      contributions,
      featuresInDevelopment: featuresInDevelopment?.map(({ title, stage }) => ({ title, stage })),
      url: new URL(`/projects/${slug}`, portfolioUrl).href,
    })),
    links: {
      portfolio: portfolioUrl,
      resume: resume ? new URL(resume, portfolioUrl).href : undefined,
      github: socialLinks.github,
      linkedin: socialLinks.linkedin,
      email: socialLinks.email,
    },
  })
}
