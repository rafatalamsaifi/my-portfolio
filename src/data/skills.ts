export const stackLayers = [
  { label: 'Frontend', technologies: 'React.js / Next.js' },
  { label: 'Backend', technologies: 'Node.js / Express.js' },
  { label: 'Database', technologies: 'PostgreSQL / MongoDB' },
]

interface SkillGroup {
  category: string
  technologies: string[]
  learning?: string[] | true
}

export const skills: SkillGroup[] = [
  { category: 'Languages', technologies: ['JavaScript (ES6+)', 'TypeScript', 'Python'], learning: ['Python'] },
  { category: 'Frontend', technologies: ['React.js', 'Next.js', 'Angular', 'Material UI', 'Formik', 'Yup', 'HTML5', 'CSS3'] },
  { category: 'Backend', technologies: ['Node.js', 'Express.js', 'LoopBack', 'FastAPI', 'REST API Development', 'OpenAPI / Swagger', 'TSOA'], learning: ['FastAPI'] },
  { category: 'Databases & ORM/ODM', technologies: ['PostgreSQL', 'Sequelize', 'MongoDB', 'Mongoose', 'Prisma', 'SQL'] },
  { category: 'Tools & Cloud', technologies: ['Git', 'GitHub', 'Bitbucket', 'Gitpod', 'Docker', 'AWS S3', 'AWS SNS', 'Jira', 'ClickUp'] },
  { category: 'AI & Generative AI', technologies: ['OpenAI API', 'Gemini API', 'LLM Integration', 'Prompt Engineering'], learning: true },
]
