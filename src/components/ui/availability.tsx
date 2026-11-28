import { profile } from '@/data/profile'

export function Availability() {
  if (!profile.availability) return null

  return <span className="availability"><span aria-hidden="true" />{profile.availability}</span>
}
