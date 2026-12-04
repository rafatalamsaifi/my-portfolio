import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'

for (const [name, language] of Object.entries({ bash, css, javascript, json, python, sql, typescript, xml })) {
  hljs.registerLanguage(name, language)
}
hljs.registerAliases('tsx', { languageName: 'typescript' })
hljs.registerAliases('jsx', { languageName: 'javascript' })

export default function Highlight({ code, language }: { code: string; language: string }) {
  if (!hljs.getLanguage(language)) return <code>{code}</code>
  // Highlight.js escapes every source character before adding its own token spans.
  return <code dangerouslySetInnerHTML={{ __html: hljs.highlight(code, { language, ignoreIllegals: true }).value }} />
}
