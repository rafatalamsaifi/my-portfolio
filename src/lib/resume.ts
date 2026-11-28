import { statSync } from 'node:fs'
import { join } from 'node:path'
import { profile } from '@/data/profile'

export function getResumeHref() {
  const href = profile.resume
  if (href && statSync(join(process.cwd(), 'public', href), { throwIfNoEntry: false })?.isFile()) {
    return href
  }
}
