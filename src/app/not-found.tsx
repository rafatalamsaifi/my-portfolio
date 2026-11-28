import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="shell section project-detail">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <Link className="text-link" href="/"><ArrowLeft size={17} aria-hidden="true" /> Back to home</Link>
    </div>
  )
}
