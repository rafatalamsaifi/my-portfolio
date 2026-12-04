import type { Profile } from '@/types/content'

const professionalSummary = 'Full Stack Developer with 4 years of experience building web applications using React.js, Node.js, Express.js, TypeScript, and REST APIs. Experienced in developing responsive frontend applications, backend services, and database-driven applications using PostgreSQL and MongoDB. Skilled in API development, integration, business logic, and end-to-end feature development.'
const aiLearning = 'AI/LLM technologies through independent projects and hands-on learning.'

export const assistantProfileSummary = `${professionalSummary} Currently expanding into FastAPI and ${aiLearning}`

export const profile: Profile = {
  name: 'Rafat Alam Saifi',
  initials: 'RA',
  firstName: 'Rafat',
  lastName: 'Alam Saifi',
  title: 'Full Stack Developer',
  yearsOfExperience: 4,
  location: 'Sambhal, Uttar Pradesh, India',
  locationNote: 'Open to relocation to Noida, Gurugram and Delhi, and open to remote opportunities.',
  summary: "I build full-stack web applications using React, Node.js and TypeScript, and I'm expanding into Python, FastAPI and AI-powered application development.",
  about: `${professionalSummary} Currently expanding into Python, FastAPI, and ${aiLearning}`,
  contactHeading: 'Let’s Work Together',
  contactDescription: 'I’m open to full-stack development opportunities, remote roles and freelance collaborations.',
  availability: 'Open to Work',
  resume: '/resume.pdf',
}
