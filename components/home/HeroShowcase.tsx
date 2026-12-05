'use client'

import { useEffect, useState } from 'react'

export interface HeroSlide {
  id: number
  image: string
  title: string
}

interface HeroShowcaseProps {
  slides: HeroSlide[]
  intervalMs?: number
}

/**
 * Parent-masked sculpted showcase carousel for the Home Hero.
 * Clips the horizontal sliding track cleanly inside the slanted-left + stepped-bottom
 * SVG silhouette and loops continuously every 3 seconds.
 */
export function HeroShowcase({
  slides,
  intervalMs = 3000,
}: HeroShowcaseProps) {
  const [trackIndex, setTrackIndex] = useState(0)
  const [isAnimating, setIsAnimating] = useState(true)

  const slideCount = slides.length
  const loopSlides = slideCount > 1 ? [...slides, slides[0]] : slides
  const activeSlideIndex = slideCount > 0 ? trackIndex % slideCount : 0

  useEffect(() => {
    if (slideCount <= 1) return

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      setIsAnimating(true)
      setTrackIndex((prev) => (prev >= slideCount ? slideCount : prev + 1))
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [slideCount, intervalMs])

  useEffect(() => {
    if (trackIndex < slideCount || slideCount <= 1) return

    const resetTimer = window.setTimeout(() => {
      setIsAnimating(false)
      setTrackIndex(0)
    }, 520)

    return () => window.clearTimeout(resetTimer)
  }, [trackIndex, slideCount])

  useEffect(() => {
    if (isAnimating) return

    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setIsAnimating(true)
      })
    })

    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
    }
  }, [isAnimating])

  const handleTransitionEnd = () => {
    if (trackIndex >= slideCount && slideCount > 1) {
      setIsAnimating(false)
      setTrackIndex(0)
    }
  }

  return (
    <div className="min-w-0">
      <div className="hero-sculpted-shadow">
        <div className="hero-sculpted-mask aspect-[4/3] w-full">
          <div
            onTransitionEnd={handleTransitionEnd}
            className={`flex h-full w-full ${isAnimating
              ? 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
              : ''
              }`}
            style={{ transform: `translate3d(-${trackIndex * 100}%, 0, 0)` }}
          >
            {loopSlides.map((slide, index) => (
              <div key={`${slide.id}-${index}`} className="h-full w-full shrink-0">
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="block h-full w-full object-cover object-center"
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Centered passive carousel progress indicators */}
      <div
        className="mt-3 flex items-center justify-center gap-1.5"
        aria-label="Hero showcase progress"
      >
        {slides.map((slide, index) => {
          const isActive = activeSlideIndex === index
          return (
            <span
              key={slide.id}
              className={`h-[4px] rounded-full transition-all duration-300 ${isActive ? 'w-6 bg-brand-red' : 'w-3.5 bg-[#D4D4D8]'
                }`}
              aria-hidden="true"
            />
          )
        })}
      </div>
    </div>
  )
}
