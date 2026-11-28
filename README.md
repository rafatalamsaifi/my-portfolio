# Rafat Alam Saifi · Developer portfolio

A recruiter-facing portfolio built with the Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, and Lucide React. The site uses locally bundled Inter and Space Grotesk variable fonts.

## Run locally

Install Node.js 20.9 or newer and npm, then run these commands in the project directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js, usually `http://localhost:3000`.

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

Stop the development server before starting the production server on the same port.

## Edit portfolio content

| File | Content |
| --- | --- |
| `src/data/profile.ts` | Name, years of experience, summary, location, availability, contact copy, optional photo, and resume path |
| `src/data/skills.ts` | Skill groups, learning labels, and the hero stack |
| `src/data/experience.ts` | Employers, roles, dates, and responsibilities in display order |
| `src/data/projects.ts` | Projects in display order, categories, development stages, and case studies |
| `src/data/education.ts` | Programs, institutions, dates, and descriptions |
| `src/data/social-links.ts` | Public email address and full GitHub and LinkedIn profile URLs |

Place photos and approved project images in `public/images`. Set each image’s `src` to its path such as `/images/profile.webp`, and supply the actual pixel dimensions and concise alternative text. To update the downloadable resume, replace `public/resume.pdf` manually and keep the filename. The hero and navigation check for the file at render or build time. Download links are hidden if the configured file is missing. Rebuild to publish the replacement.

To add a project, copy an entry in `src/data/projects.ts` and give it a unique lowercase slug with hyphens. Choose `Professional`, `Independent`, or `Freelance`. Add a subtitle and company where applicable, list confirmed technologies, and group those technologies in `architecture`. Record individual work in `contributions`.

Each entry in `features` or `featuresInDevelopment` has a title and description and can specify an icon. Use `stage: 'In Development'` for ongoing projects. For each approved screenshot in `gallery`, supply the image path, dimensions, alternative text, and an optional caption. The `image` field sets the homepage thumbnail and serves as a fallback case-study screenshot.

Set `status` to `published` when the case study is ready to share. Array order controls the default listing and previous and next navigation. The category filter, project route, and sitemap update on rebuild. Draft entries stay in the codebase. Keep confidential material outside the repository.

The contact section links to the public email address, LinkedIn, and GitHub and can copy the address to the clipboard on HTTPS and localhost. The optional server-side `PORTFOLIO_PHONE` value is hidden in the contact section by default. Set `SHOW_PORTFOLIO_PHONE=true` and rebuild only if you want the contact section to display it. The downloadable resume in `public/resume.pdf` intentionally includes a public phone number for recruiter communication.

## Deploy on Vercel

1. Push this workspace to your Git repository and import that repository into Vercel.
2. Select the Next.js preset and use the repository root as the project root.
3. In Vercel **Settings → Environment Variables**, set `SITE_URL` for **Production** to the canonical HTTPS origin with no path, query string, or fragment. If it is unset or invalid, the app uses `VERCEL_PROJECT_PRODUCTION_URL` when Vercel exposes its system environment variables.
4. Redeploy after changing the origin. Check that the homepage and project canonicals and social images use the same public host, `/robots.txt` advertises the sitemap, and `/sitemap.xml` lists the homepage and all published projects.

Local development and production builds work with `SITE_URL` unset. Until a valid public origin is available, the app omits absolute canonical and social image metadata and renders only the homepage Person structured data. Localhost, IP addresses, and local hostnames are excluded from SEO URLs.

See [CONTENT_TODO.md](CONTENT_TODO.md) for the information still needed before sharing the portfolio with recruiters.
