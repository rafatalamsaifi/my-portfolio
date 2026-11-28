import { ImageResponse } from 'next/og'
import { profile } from '@/data/profile'
import { sharedSocialImage } from '@/lib/social-image'

export const dynamic = 'force-static'

export function GET() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', background: 'radial-gradient(circle at 90% 10%, #261d40, #0b0d12 65%)', color: '#f8fafc', padding: '80px' }}>
      <span style={{ color: '#a78bfa', fontSize: 34 }}>{profile.initials}.</span>
      <span style={{ fontSize: 78, fontWeight: 700, marginTop: 38 }}>{profile.name}</span>
      <span style={{ color: '#c2acf9', fontSize: 42, marginTop: 12 }}>{profile.title}</span>
      <span style={{ color: '#94a3b8', fontSize: 26, marginTop: 30 }}>{profile.location}</span>
    </div>,
    { width: sharedSocialImage.width, height: sharedSocialImage.height },
  )
}
