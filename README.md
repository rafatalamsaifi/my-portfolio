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

## AI Portfolio Assistant

Click **Ask AI** on the homepage or a project page. **Ask About Me** uses published portfolio facts, and **Ask Anything** uses a separate general assistant. Each mode keeps its own conversation in the current browser tab’s session storage. **New chat** starts a fresh conversation in the selected mode. **Clear conversation** clears the selected mode after confirmation. Ask AI toggles the desktop panel, and **Minimize** and Escape hide the panel while replies continue. Use **Stop reply** to cancel an active reply.

For local replies, set `GEMINI_API_KEY`, `GEMINI_MODEL`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` in your ignored `.env.local` and restart the app. Set `GEMINI_MODEL=gemini-3.5-flash-lite` for [Google’s documented Gemini 3.5 Flash-Lite model](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). Verify model access and your project's quota in AI Studio. Use an Upstash Redis REST endpoint and its write token. A build needs no credentials. The route returns a generic unavailable message when required configuration is missing or Redis cannot reserve quota.

| Optional server setting | Default | Accepted range |
| --- | ---: | ---: |
| `CHAT_INPUT_TOKENS` (conservative estimate including system context) | 16000 | 10000–16000 |
| `CHAT_OUTPUT_TOKENS` | 1024 | 256–2048 |
| `CHAT_TIMEOUT_MS` | 25000 | 5000–45000 |
| `CHAT_VISITOR_DAILY_LIMIT` (production) | 25 | 1–25 |
| `CHAT_DEV_VISITOR_DAILY_LIMIT` (loopback in `next dev`) | 200 | 1–200 |
| `CHAT_GLOBAL_DAILY_LIMIT` | 450 | 1–450 |
| `CHAT_GLOBAL_MINUTE_LIMIT` | 12 | 1–12 |
| `CHAT_GLOBAL_CONCURRENCY` | 4 | 1–4 |

Redis reserves daily quota at Pacific midnight boundaries and enforces a rolling 60-second request window. It leases up to one concurrent stream per visitor and counts each generation attempt, including manual retries. On Vercel, the visitor key is an HMAC of the platform-supplied IP address. Shared addresses share a limit. Requests without trusted metadata use a shared fallback limit. Counters expire and Redis stores no conversations. Gemini cancellation closes the local stream and signals the SDK. Google may continue processing an accepted request and count its usage.

Google Gemini processes the submitted message and a bounded conversation history. Messages and job descriptions are limited to 2,000 characters. Use public or synthetic content when testing. Markdown links are validated and model responses are displayed without executing HTML or code.

For all environments using the same Google project, use the **same writable Upstash database** and identical global limits. Development and production have separate visitor counters. Global daily and rolling-minute counters are shared and retain usage across this upgrade. The higher allowance applies only on loopback in `next dev`. Both modes share the visitor's allowance. Opening chat reads the remaining allowance without reserving a message. A submitted request returns its updated allowance as soon as Redis accepts it. Local quota rejections return HTTP 429 with `Retry-After`. Gemini errors after acceptance arrive in the stream with their status and any retry time.

After approval, add those four variables as server-side environment variables for the intended Vercel environment and deploy through the existing project. Use isolated test keys for quota boundary tests. Check the deployed origin, trusted visitor metadata, and one streamed reply in each mode before enabling public traffic.

Portfolio context draws on the structured data below and links to the downloadable resume. The resume header lists Delhi NCR, while its current-location section and the website list Sambhal. The assistant uses the published relocation preferences and leaves the current location out pending review. The resume’s immediate-relocation wording does not establish a joining date. The portfolio marks AI-specific skills as learning, so the assistant uses that qualification.

Run `npm run test:chat` for local automated API tests. Run `npm run build` and then `npm run test:browser` for credential-free browser tests. The browser suite serves the local production build, uses the Chrome channel (or `CHAT_TEST_BROWSER_PATH`), and intercepts chat requests for streamed-response scenarios.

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
