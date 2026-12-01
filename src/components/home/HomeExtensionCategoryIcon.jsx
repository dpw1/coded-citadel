import { useId } from 'react'
import { siClaude, siDiscord, siInstagram, siSpotify } from 'simple-icons'

const INSTAGRAM_GRADIENT_STOPS = [
  { offset: '0%', color: '#FEDA75' },
  { offset: '25%', color: '#FA7E1E' },
  { offset: '50%', color: '#D62976' },
  { offset: '75%', color: '#962FBF' },
  { offset: '100%', color: '#4F5BD5' },
]

const YOUTUBE_RED = '#FF0000'

/** Gmail 2020 mark — Google Workspace brand colors. */
const GMAIL_PATHS = [
  {
    fill: '#4285F4',
    d: 'M58.182 192.05V93.14L27.507 65.077L0 49.504v125.091c0 9.658 7.825 17.455 17.455 17.455z',
  },
  {
    fill: '#34A853',
    d: 'M197.818 192.05h40.727c9.659 0 17.455-7.826 17.455-17.455V49.505l-31.156 17.837l-27.026 25.798z',
  },
  {
    fill: '#FBBC04',
    d: 'M197.818 17.504V93.14L256 49.504V26.231c0-21.585-24.64-33.89-41.89-20.945z',
  },
  {
    fill: '#EA4335',
    d: 'M58.182 93.14l-4.174-38.647l4.174-36.989L128 69.868l69.818-52.364l4.669 34.992l-4.669 40.644L128 145.504z',
  },
  {
    fill: '#C5221F',
    d: 'M0 49.504l26.759 20.07L58.182 93.14V17.504L41.89 5.286C24.61-7.66 0 4.646 0 26.23z',
  },
]

const YOUTUBE_MARK = {
  bg: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z',
  play: 'M9.545 15.568V8.432L15.818 12l-6.273 3.568z',
}

function BrandSvg({ size, className, viewBox, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

function AllCategoryIcon({ size, className }) {
  const fill = 'currentColor'
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <rect x="3" y="3" width="8" height="8" rx="2" fill={fill} opacity="0.45" />
      <rect x="13" y="3" width="8" height="8" rx="2" fill={fill} opacity="0.65" />
      <rect x="3" y="13" width="8" height="8" rx="2" fill={fill} opacity="0.65" />
      <rect x="13" y="13" width="8" height="8" rx="2" fill={fill} opacity="0.45" />
    </BrandSvg>
  )
}

function InstagramIcon({ size, className, gradientId }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
          {INSTAGRAM_GRADIENT_STOPS.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </linearGradient>
      </defs>
      <path fill={`url(#${gradientId})`} d={siInstagram.path} />
    </BrandSvg>
  )
}

function YoutubeIcon({ size, className }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <path fill={YOUTUBE_RED} d={YOUTUBE_MARK.bg} />
      <path fill="#FFFFFF" d={YOUTUBE_MARK.play} />
    </BrandSvg>
  )
}

function GmailIcon({ size, className }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 256 193">
      {GMAIL_PATHS.map((item) => (
        <path key={item.fill} fill={item.fill} d={item.d} />
      ))}
    </BrandSvg>
  )
}

function DiscordIcon({ size, className }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <path fill={`#${siDiscord.hex}`} d={siDiscord.path} />
    </BrandSvg>
  )
}

function ClaudeIcon({ size, className }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <path fill={`#${siClaude.hex}`} d={siClaude.path} />
    </BrandSvg>
  )
}

function SpotifyIcon({ size, className }) {
  return (
    <BrandSvg size={size} className={className} viewBox="0 0 24 24">
      <path fill={`#${siSpotify.hex}`} d={siSpotify.path} />
    </BrandSvg>
  )
}

/**
 * Brand-accurate category icon for homepage extension filters and cards.
 * @param {string} category — `All` | `Instagram` | `YouTube` | `Claude` | `Gmail` | `Discord` | `Spotify`
 */
export default function HomeExtensionCategoryIcon({ category, size = 16, className = '' }) {
  const gradientId = `cc-ig-${useId().replace(/:/g, '')}`

  switch (category) {
    case 'All':
      return <AllCategoryIcon size={size} className={className} />
    case 'Instagram':
      return <InstagramIcon size={size} className={className} gradientId={gradientId} />
    case 'YouTube':
      return <YoutubeIcon size={size} className={className} />
    case 'Gmail':
      return <GmailIcon size={size} className={className} />
    case 'Discord':
      return <DiscordIcon size={size} className={className} />
    case 'Claude':
      return <ClaudeIcon size={size} className={className} />
    case 'Spotify':
      return <SpotifyIcon size={size} className={className} />
    default:
      return null
  }
}