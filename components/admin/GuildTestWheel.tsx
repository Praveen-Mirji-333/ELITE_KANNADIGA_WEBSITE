'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

export interface GuildWheelEntry {
  id: string
  label: string
  uid: string
}

interface GuildTestWheelProps {
  entries: GuildWheelEntry[]
  targetIndex: number | null
  spinning: boolean
  onSpinEnd: () => void
  isFullscreen?: boolean
  className?: string
}

const SLICE_THEMES = [
  { fill: '#ED1C24', text: '#FFFFFF' }, // Brand red
  { fill: '#0B0B0D', text: '#FFFFFF' }, // Ink black
  { fill: '#FAF6F2', text: '#000000' }, // Warm cream
  { fill: '#B7141B', text: '#FFFFFF' }, // Deep crimson
  { fill: '#262626', text: '#FFFFFF' }, // Charcoal
]

const LOGICAL_SIZE = 540
const CENTER = LOGICAL_SIZE / 2
const RADIUS = 248

function truncateLabel(text: string, maxLen: number): string {
  const clean = text.trim()
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen - 1)}…`
}

export function GuildTestWheel({
  entries,
  targetIndex,
  spinning,
  onSpinEnd,
  isFullscreen = false,
  className,
}: GuildTestWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const offscreenRef = useRef<HTMLCanvasElement | null>(null)
  const rotationRef = useRef(0)
  const animFrameRef = useRef<number | null>(null)
  const onSpinEndRef = useRef(onSpinEnd)

  const [reducedMotion, setReducedMotion] = useState(false)
  const [pointerIndex, setPointerIndex] = useState<number | null>(entries.length > 0 ? 0 : null)

  useEffect(() => {
    onSpinEndRef.current = onSpinEnd
  }, [onSpinEnd])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  const count = entries.length

  const computePointerIndex = (rotRad: number, total: number): number | null => {
    if (total <= 0) return null
    const twoPi = Math.PI * 2
    const sliceRad = twoPi / total
    const normalized = ((-rotRad % twoPi) + twoPi) % twoPi
    return Math.floor(normalized / sliceRad) % total
  }

  // Paint a single frame from the cached offscreen wheel canvas (60-120fps regardless of entry count)
  const drawFrame = (rotRad: number) => {
    const canvas = canvasRef.current
    const offscreen = offscreenRef.current
    if (!canvas || !offscreen) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    const pixelSize = Math.round(LOGICAL_SIZE * dpr)
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize
      canvas.height = pixelSize
    }

    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE)

    // Outer white ring + black frame
    ctx.beginPath()
    ctx.arc(CENTER, CENTER, RADIUS + 10, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = '#000000'
    ctx.stroke()

    // Rotate pre-rendered wheel bitmap
    ctx.save()
    ctx.translate(CENTER, CENTER)
    ctx.rotate(rotRad)
    ctx.drawImage(
      offscreen,
      0,
      0,
      offscreen.width,
      offscreen.height,
      -CENTER,
      -CENTER,
      LOGICAL_SIZE,
      LOGICAL_SIZE
    )
    ctx.restore()

    // Inner rim highlight
    ctx.beginPath()
    ctx.arc(CENTER, CENTER, RADIUS, 0, Math.PI * 2)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#000000'
    ctx.stroke()

    // Center hub
    ctx.beginPath()
    ctx.arc(CENTER, CENTER, 48, 0, Math.PI * 2)
    ctx.fillStyle = '#000000'
    ctx.fill()
    ctx.lineWidth = 3.5
    ctx.strokeStyle = '#FFFFFF'
    ctx.stroke()

    ctx.fillStyle = '#FFFFFF'
    ctx.font = '800 13px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('ELITE', CENTER, CENTER - 8)

    ctx.fillStyle = '#ED1C24'
    ctx.font = '800 10px sans-serif'
    ctx.fillText('GUILD TEST', CENTER, CENTER + 9)

    ctx.restore()
  }

  // Pre-render the static wheel into an offscreen canvas whenever entries change (handles 1 to 5000+ cleanly)
  useEffect(() => {
    if (typeof document === 'undefined') return

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    const pixelSize = Math.round(LOGICAL_SIZE * dpr)
    const offscreen = offscreenRef.current || document.createElement('canvas')
    offscreen.width = pixelSize
    offscreen.height = pixelSize
    offscreenRef.current = offscreen

    const ctx = offscreen.getContext('2d')
    if (!ctx) return

    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE)

    if (count === 0) {
      ctx.beginPath()
      ctx.arc(CENTER, CENTER, RADIUS, 0, Math.PI * 2)
      ctx.fillStyle = '#FAF6F2'
      ctx.fill()
      ctx.setLineDash([8, 8])
      ctx.lineWidth = 2
      ctx.strokeStyle = '#000000'
      ctx.stroke()
      ctx.setLineDash([])

      ctx.fillStyle = '#4E4E4E'
      ctx.font = '700 14px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('Waiting for player registrations...', CENTER, CENTER - 74)
    } else {
      const twoPi = Math.PI * 2
      const sliceRad = twoPi / count

      // 1. Draw all slices
      for (let i = 0; i < count; i++) {
        const startAngle = -Math.PI / 2 + i * sliceRad
        const endAngle = startAngle + sliceRad
        const theme = SLICE_THEMES[i % SLICE_THEMES.length]

        // Avoid adjacent identical colors on the last slice wrapping onto slice 0
        const safeTheme =
          count > 1 && i === count - 1 && theme.fill === SLICE_THEMES[0].fill
            ? SLICE_THEMES[1]
            : theme

        ctx.beginPath()
        ctx.moveTo(CENTER, CENTER)
        ctx.arc(CENTER, CENTER, RADIUS, startAngle, endAngle)
        ctx.closePath()
        ctx.fillStyle = safeTheme.fill
        ctx.fill()

        if (count <= 180) {
          ctx.lineWidth = count <= 24 ? 1.75 : count <= 72 ? 0.9 : 0.45
          ctx.strokeStyle = '#FFFFFF'
          ctx.stroke()
        }
      }

      // 2. Draw crisp non-overlapping radial labels
      // For <= 48 names, every slice gets a label; for > 48 (up to 1000+), space up to 40 spoke labels evenly
      const labelStep = count <= 48 ? 1 : Math.ceil(count / 40)
      const fontSize = count <= 14 ? 13 : count <= 28 ? 11 : 9.5
      const maxChars = count <= 14 ? 18 : count <= 28 ? 14 : 12

      for (let i = 0; i < count; i += labelStep) {
        const midAngle = -Math.PI / 2 + (i + 0.5) * sliceRad
        const theme = SLICE_THEMES[i % SLICE_THEMES.length]
        const safeTheme =
          count > 1 && i === count - 1 && theme.fill === SLICE_THEMES[0].fill
            ? SLICE_THEMES[1]
            : theme

        ctx.save()
        ctx.translate(CENTER, CENTER)
        ctx.rotate(midAngle)

        ctx.fillStyle = safeTheme.text
        ctx.font = `700 ${fontSize}px sans-serif`
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'

        const display =
          count <= 48
            ? `${i + 1}. ${truncateLabel(entries[i].label, maxChars)}`
            : `#${i + 1} ${truncateLabel(entries[i].label, maxChars)}`
        ctx.fillText(display, RADIUS - 14, 0)
        ctx.restore()
      }
    }

    ctx.restore()
    drawFrame(rotationRef.current)
    setPointerIndex(computePointerIndex(rotationRef.current, count))
  }, [entries, count])

  // Spin animation loop
  useEffect(() => {
    if (!spinning || targetIndex === null || targetIndex < 0 || count === 0) return

    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }

    const twoPi = Math.PI * 2
    const sliceRad = twoPi / count
    const startRot = rotationRef.current
    const targetMod = (twoPi - (((targetIndex + 0.5) * sliceRad) % twoPi)) % twoPi
    const currentMod = ((startRot % twoPi) + twoPi) % twoPi
    const delta = (targetMod - currentMod + twoPi) % twoPi
    const extraTurns = reducedMotion ? 0 : twoPi * 6
    const endRot = startRot + extraTurns + delta

    if (reducedMotion) {
      rotationRef.current = endRot
      drawFrame(endRot)
      setPointerIndex(targetIndex)
      const t = window.setTimeout(() => onSpinEndRef.current(), 80)
      return () => window.clearTimeout(t)
    }

    const durationMs = 4600
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / durationMs)
      // Quartic ease-out for dramatic slowdown onto the chosen slice
      const eased = 1 - Math.pow(1 - progress, 4)
      const currentRot = startRot + (endRot - startRot) * eased

      rotationRef.current = currentRot
      drawFrame(currentRot)
      setPointerIndex(computePointerIndex(currentRot, count))

      if (progress < 1) {
        animFrameRef.current = window.requestAnimationFrame(tick)
      } else {
        animFrameRef.current = null
        rotationRef.current = endRot
        drawFrame(endRot)
        setPointerIndex(targetIndex)
        onSpinEndRef.current()
      }
    }

    animFrameRef.current = window.requestAnimationFrame(tick)
    return () => {
      if (animFrameRef.current !== null) {
        window.cancelAnimationFrame(animFrameRef.current)
        animFrameRef.current = null
      }
    }
  }, [spinning, targetIndex, count, reducedMotion])

  const hoveredEntry = useMemo(() => {
    if (pointerIndex === null || pointerIndex < 0 || pointerIndex >= entries.length) return null
    return { index: pointerIndex, entry: entries[pointerIndex] }
  }, [pointerIndex, entries])

  const containerClasses =
    className ||
    (isFullscreen
      ? 'relative mx-auto w-full max-w-[560px] sm:max-w-[640px] lg:max-w-[700px] select-none'
      : 'relative mx-auto w-full max-w-[440px] sm:max-w-[500px] select-none')

  return (
    <div className={containerClasses}>
      {/* Live Pointer Ticker — shows exact player under needle even with 1,000+ names */}
      <div className="mb-3 flex min-h-[42px] items-center justify-between gap-2 border border-ink bg-[#FDF5F5] px-3.5 py-2">
        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
          <span
            className={`h-2 w-2 ${spinning ? 'animate-pulse bg-brand-red' : 'bg-ink'}`}
            aria-hidden="true"
          />
          {spinning ? 'Selecting' : 'Pointer'}
        </span>
        {hoveredEntry ? (
          <div className="flex min-w-0 items-center gap-2 text-right">
            <span className="bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
              #{hoveredEntry.index + 1}
            </span>
            <span className="truncate text-xs font-extrabold text-ink sm:text-sm">
              {hoveredEntry.entry.label}
            </span>
            <span className="hidden font-mono text-[11px] font-bold text-brand-red sm:inline">
              UID {hoveredEntry.entry.uid}
            </span>
          </div>
        ) : (
          <span className="text-xs font-bold text-muted">No entries in pool</span>
        )}
      </div>

      {/* Top Pointer Triangle + Canvas */}
      <div className="relative">
        <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1.5">
          <div
            className={`h-0 w-0 border-x-transparent drop-shadow-sm ${
              isFullscreen
                ? 'border-x-[15px] border-t-[30px]'
                : 'border-x-[12px] border-t-[24px]'
            }`}
            style={{ borderTopColor: '#ED1C24' }}
          />
        </div>

        <div className="relative aspect-square w-full">
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            aria-label={`Guild test selection wheel with ${count} players`}
          />
        </div>
      </div>
    </div>
  )
}
