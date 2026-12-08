'use client'

import React, { useState } from 'react'

interface UserAvatarProps {
  src?: string | null
  alt?: string
  name?: string
  className?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  fallbackToneClass?: string
}

const sizeClasses: Record<string, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-[104px] w-[104px] text-2xl',
}

function getInitials(name?: string): string {
  if (!name || name.trim() === '') return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function getAvatarTone(name?: string): string {
  const tones = [
    'bg-ink text-paper',
    'bg-cobalt text-paper',
    'bg-brand-red text-paper',
    'bg-surface text-ink',
  ]
  if (!name) return tones[0]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return tones[Math.abs(hash) % tones.length]
}

export function UserAvatar({
  src,
  alt = 'User profile',
  name,
  className = '',
  size = 'md',
  fallbackToneClass,
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false)

  const isLogoUrl = (url?: string | null) =>
    !url ||
    url.trim() === '' ||
    url.includes('/logo.png') ||
    url.includes('hebbkx1anhila5yf')

  const hasValidSrc = !imgError && src && !isLogoUrl(src)
  const sizeClass = sizeClasses[size] || sizeClasses.md
  const initials = getInitials(name)
  const toneClass = getAvatarTone(name)

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-none border border-ink bg-surface ${sizeClass} ${className}`}
      title={name || alt}
    >
      {hasValidSrc ? (
        <img
          src={src!}
          alt={alt || name || 'Player Avatar'}
          onError={() => {
            if (!imgError) setImgError(true)
          }}
          className="h-full w-full rounded-none object-cover"
          loading="lazy"
        />
      ) : (
        <span
          className={`flex h-full w-full items-center justify-center rounded-none font-display tracking-wide ${
            fallbackToneClass || toneClass
          }`}
        >
          {initials}
        </span>
      )}
    </div>
  )
}
