import { ImageResponse } from 'next/og'
import { profile } from '@/data/profile'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    <div style={{ height: '100%', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 16, background: '#211932', color: '#c6afff', fontSize: 25, fontWeight: 700 }}>
      {profile.initials}.
    </div>,
    size,
  )
}
