import { isValidElement, lazy, Suspense, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CopyButton } from './copy-button'
import styles from './panel.module.css'

const Highlight = lazy(() => import('./highlight'))

export function safeLink(raw: string) {
  if (/[\s\\\u0000-\u001f\u007f]/.test(raw)) return undefined
  if (/^\/(?!\/)|^#[a-z\d_-]+$/i.test(raw)) return raw
  if (/^mailto:[a-z\d._+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(raw)) return raw
  if (!/^https:\/\//i.test(raw)) return undefined
  try {
    const url = new URL(raw)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {}
}

export default function Markdown({ text }: { text: string }) {
  return <div className={styles.markdown}>
    <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={['img', 'input']}
      urlTransform={(url) => safeLink(url) ?? ''}
      components={{
        a: ({ href, children }) => href
          ? <a href={href} target={href.startsWith('https:') ? '_blank' : undefined}
            rel={href.startsWith('https:') ? 'noopener noreferrer nofollow' : undefined}>{children}</a>
          : <span>{children}</span>,
        table: ({ children }) => <div className={styles.table} tabIndex={0} role="region" aria-label="Table"><table>{children}</table></div>,
        pre: ({ children }) => {
          if (!isValidElement<{ children?: ReactNode; className?: string }>(children) || children.type !== 'code') {
            return <pre>{children}</pre>
          }
          const { className, children: content } = children.props
          const language = /^language-([a-z\d+-]{1,30})$/i.exec(className ?? '')?.[1].toLowerCase()
          const code = typeof content === 'string' ? content.replace(/\n$/, '') : ''
          return <div className={styles.code}>
            <div className={styles.codeHeader}><span>{language ?? 'Code'}</span><CopyButton text={code} label="Copy code" /></div>
            <pre tabIndex={0} aria-label={language ? `${language} code` : 'Code block'}>
              {language ? <Suspense fallback={<code>{code}</code>}><Highlight code={code} language={language} /></Suspense> : <code>{code}</code>}
            </pre>
          </div>
        },
      }}>{text}</ReactMarkdown>
  </div>
}
