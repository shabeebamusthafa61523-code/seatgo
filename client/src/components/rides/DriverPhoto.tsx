import type { Driver } from '@/types/ride'

interface Portrait {
  background: string
  skin: string
  hair: string
  shirt: string
  longHair?: boolean
  moustache?: boolean
  beard?: boolean
}

const PORTRAITS: Portrait[] = [
  { background: '#cfe9dd', skin: '#b97f56', hair: '#2a211d', shirt: '#f7f7f4', moustache: true },
  { background: '#fbe3c0', skin: '#c68c61', hair: '#1f1a18', shirt: '#2f6f8f', beard: true },
  { background: '#f7d9d0', skin: '#b67b52', hair: '#221a18', shirt: '#0a7a58', longHair: true },
  { background: '#d6e4ee', skin: '#a66d46', hair: '#8c8c88', shirt: '#c9dbe6', moustache: true },
  { background: '#e6e0f0', skin: '#c08860', hair: '#241c19', shirt: '#d9793f' },
  { background: '#dcead0', skin: '#ad7449', hair: '#5c5753', shirt: '#fafafa', beard: true },
  { background: '#fdeccf', skin: '#9c6440', hair: '#1d1715', shirt: '#6d8a3c', moustache: true },
  { background: '#e3e9f7', skin: '#c48d64', hair: '#2b1d18', shirt: '#a8456b', longHair: true },
  { background: '#e0f0e8', skin: '#b27a50', hair: '#1c1614', shirt: '#38598b' },
  { background: '#fbe6d4', skin: '#a56c45', hair: '#241a17', shirt: '#e0a63a', longHair: true },
]

interface DriverPhotoProps {
  /** A driver, or anyone else with a profile photo. */
  driver: Pick<Driver, 'id' | 'name' | 'photoUrl'>
  className?: string
}

/** The driver's photo, or an illustrated portrait until one is uploaded. */
export function DriverPhoto({ driver, className = 'size-12' }: DriverPhotoProps) {
  const shape = `${className} shrink-0 rounded-full`
  if (driver.photoUrl) {
    return <img src={driver.photoUrl} alt={`Photo of ${driver.name}`} className={`${shape} object-cover`} />
  }

  const index = parseInt(driver.id.slice(-6), 16) % PORTRAITS.length || 0
  const { background, skin, hair, shirt, longHair, moustache, beard } = PORTRAITS[index]
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={`Drawing in place of a photo of ${driver.name}`} className={`${shape} overflow-hidden`}>
      <rect width="64" height="64" fill={background} />
      {longHair && <path d="M16 28C16 12 48 12 48 28V50H16Z" fill={hair} />}
      <path d="M8 66C8 51 19 47 32 47S56 51 56 66Z" fill={shirt} />
      <path d="M26 38H38V48C38 54 26 54 26 48Z" fill={skin} />
      <path d="M26 42C29 45.500 35 45.500 38 42V45C35 48 29 48 26 45Z" fill="#000" opacity=".12" />
      <ellipse cx="32" cy="29" rx="12" ry="14.500" fill={skin} />
      {beard && (
        <path d="M20 30C20 40 25 45.500 32 45.500S44 40 44 30C42 35 39 35.500 32 35.500S22 35 20 30Z" fill={hair} />
      )}
      <path
        d={
          longHair
            ? 'M19 31C17 16 25 12 32 12S47 16 45 31C43 24 38 21 31 18C28 23 22 24 19 31Z'
            : 'M19.500 27C17 13 27 11 33 11S47 14 44.500 27C43 22 41 20 37 20H27C23 20 21 22 19.500 27Z'
        }
        fill={hair}
      />
      <circle cx="27" cy="29" r="1.500" fill="#1b1512" />
      <circle cx="37" cy="29" r="1.500" fill="#1b1512" />
      {moustache && <path d="M25.500 37C27 33.500 31 34 32 35C33 34 37 33.500 38.500 37C35 36.500 29 36.500 25.500 37Z" fill={hair} />}
      <path d="M28.500 38.500Q32 41 35.500 38.500" fill="none" stroke={beard ? '#e9c9b4' : '#6d3b22'} strokeWidth="1.500" strokeLinecap="round" />
    </svg>
  )
}
