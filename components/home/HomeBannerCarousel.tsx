'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import type { HomeBanner } from '../../lib/types'
import { fetchHomeBanners, fetchHomeBannersConfig } from '../../lib/supabase'

function isExternalHref(url?: string): boolean {
  if (!url) return false
  return /^https?:\/\//i.test(url.trim())
}

function BannerSlideImage({
  banner,
  priority,
}: {
  banner: HomeBanner
  priority: boolean
}) {
  const hasCustomMobile = Boolean(banner.mobile_image_url)

  return (
    <div
      className={`relative w-full overflow-hidden bg-paper ${
        hasCustomMobile ? 'aspect-[4/3] sm:aspect-[2/1]' : 'aspect-[2/1]'
      }`}
    >
      {hasCustomMobile ? (
        <picture>
          <source media="(max-width: 639px)" srcSet={banner.mobile_image_url} />
          <img
            src={banner.image_url}
            alt={banner.title || 'ELITE ಕನ್ನಡಿಗ Banner'}
            className="block h-full w-full select-none object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/slide:scale-[1.01]"
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
          />
        </picture>
      ) : (
        <img
          src={banner.image_url}
          alt={banner.title || 'ELITE ಕನ್ನಡಿಗ Banner'}
          className="block h-full w-full select-none object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/slide:scale-[1.01]"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
        />
      )}
    </div>
  )
}

export function HomeBannerCarousel() {
  const [banners, setBanners] = useState<HomeBanner[]>([])
  const [enabled, setEnabled] = useState(true)
  const [showMobile, setShowMobile] = useState(true)
  const [showDesktop, setShowDesktop] = useState(true)
  const [intervalMs, setIntervalMs] = useState(2000)
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)
  const didSwipeRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 767px)')
    const syncViewport = () => setIsMobileViewport(mq.matches)
    syncViewport()
    mq.addEventListener('change', syncViewport)
    return () => mq.removeEventListener('change', syncViewport)
  }, [])

  const loadData = useCallback(async () => {
    try {
      const [fetched, config] = await Promise.all([
        fetchHomeBanners(false),
        fetchHomeBannersConfig(),
      ])
      setBanners(fetched)
      setEnabled(config.enabled)
      setShowMobile(config.showMobile)
      setShowDesktop(config.showDesktop)
      setIntervalMs(config.intervalMs)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    loadData()

    const handleSync = () => {
      loadData()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('home_banners_updated', handleSync)
      window.addEventListener('site_settings_updated', handleSync)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('home_banners_updated', handleSync)
        window.removeEventListener('site_settings_updated', handleSync)
      }
    }
  }, [loadData])

  const visibleBanners = useMemo(() => {
    if (!enabled) return []
    if (isMobileViewport && !showMobile) return []
    if (!isMobileViewport && !showDesktop) return []
    return banners.filter((b) =>
      isMobileViewport ? b.show_on_mobile !== false : b.show_on_desktop !== false
    )
  }, [banners, enabled, isMobileViewport, showMobile, showDesktop])

  const count = visibleBanners.length

  useEffect(() => {
    setActiveIndex((prev) => (count > 0 ? Math.min(prev, count - 1) : 0))
  }, [count])

  const goNext = useCallback(() => {
    if (count <= 1) return
    setActiveIndex((prev) => (prev + 1) % count)
  }, [count])

  const goPrev = useCallback(() => {
    if (count <= 1) return
    setActiveIndex((prev) => (prev - 1 + count) % count)
  }, [count])

  useEffect(() => {
    if (!enabled || count <= 1 || intervalMs <= 0 || isPaused) return

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      setActiveIndex((prev) => (prev + 1) % count)
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [enabled, count, intervalMs, isPaused])

  if (!loaded || !enabled || (!showMobile && !showDesktop) || count === 0) {
    return null
  }

  const deviceVisibilityClass =
    showMobile && !showDesktop
      ? 'md:hidden'
      : !showMobile && showDesktop
        ? 'hidden md:block'
        : ''

  const handleTouchStart = (e: React.TouchEvent) => {
    didSwipeRef.current = false
    if (count <= 1) return
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    setIsPaused(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (count <= 1 || touchStartX.current === null || touchStartY.current === null) {
      setIsPaused(false)
      return
    }
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      didSwipeRef.current = true
      if (dx < 0) goNext()
      else goPrev()
    }
    touchStartX.current = null
    touchStartY.current = null
    setIsPaused(false)
  }

  const handleSlideClick = (e: React.MouseEvent) => {
    if (didSwipeRef.current) {
      e.preventDefault()
      didSwipeRef.current = false
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (count <= 1) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      goNext()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goPrev()
    }
  }

  return (
    <section
      aria-label="Featured season and tournament banners"
      className={`-mt-4 pb-6 sm:mt-0 sm:pb-10 lg:pb-12 ${deviceVisibilityClass}`}
      onKeyDown={handleKeyDown}
    >
      {/* Full-bleed on <640px for maximum mobile legibility; aligned to 1280px container on sm+ */}
      <div className="mx-auto w-full max-w-[1280px] px-0 sm:px-4">
        <div
          className="relative overflow-hidden border-y border-ink bg-paper sm:border"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Horizontal sliding post track — entire banner surface is clickable */}
          <div
            className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
          >
            {visibleBanners.map((banner, idx) => {
              const href = banner.link_url?.trim()
              const external = isExternalHref(href)

              return (
                <div key={banner.id} className="w-full shrink-0">
                  {href ? (
                    external ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleSlideClick}
                        className="group/slide block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                        aria-label={banner.title || 'Open featured banner'}
                      >
                        <BannerSlideImage banner={banner} priority={idx === 0} />
                      </a>
                    ) : (
                      <Link
                        href={href}
                        onClick={handleSlideClick}
                        className="group/slide block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                        aria-label={banner.title || 'Open featured banner'}
                      >
                        <BannerSlideImage banner={banner} priority={idx === 0} />
                      </Link>
                    )
                  ) : (
                    <BannerSlideImage banner={banner} priority={idx === 0} />
                  )}
                </div>
              )
            })}
          </div>

          {/* Floating bottom-middle pill dots */}
          {count > 1 && (
            <div
              className="pointer-events-auto absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-ink/10 bg-paper/95 px-1.5 py-[3px] shadow-[0_2px_8px_rgba(0,0,0,0.14)] backdrop-blur-sm sm:bottom-[54px] sm:gap-2 sm:px-3 sm:py-2 sm:shadow-[0_4px_14px_rgba(0,0,0,0.16)]"
              role="tablist"
              aria-label="Banner slides"
            >
              {visibleBanners.map((b, idx) => {
                const isCurrent = idx === activeIndex
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Show banner ${idx + 1}${b.title ? `: ${b.title}` : ''}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setActiveIndex(idx)
                    }}
                    className={`block rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isCurrent
                        ? 'h-1 w-3.5 bg-ink sm:h-2 sm:w-6'
                        : 'h-1 w-1 bg-[#D4D4D8] hover:bg-muted sm:h-2 sm:w-2'
                    }`}
                  />
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
