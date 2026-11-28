import { BackToTop } from '@/components/ui/back-to-top'
import { profile } from '@/data/profile'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <div className="footer-brand">
          <span className="brand-mark" aria-hidden="true">{profile.initials}<span>.</span></span>
          <small>© {new Date().getFullYear()} {profile.name}</small>
        </div>
        <BackToTop />
      </div>
    </footer>
  )
}
