'use client'

import { useEffect, useRef, useState } from 'react'

export interface WheelSegment {
  id: string
  label: string
}

interface WheelProps {
  segments: WheelSegment[]
  targetIndex: number | null
  spinning: boolean
  onSpinEnd: () => void
  accent?: string
  className?: string
  isFullscreen?: boolean
}

const PALETTE: Array<{ fill: string; text: string }> = [
  { fill: '#ED1C24', text: '#FFFFFF' }, // Brand Red
  { fill: '#2563EB', text: '#FFFFFF' }, // Cobalt Blue
  { fill: '#F5C518', text: '#0B0B10' }, // Championship Gold
  { fill: '#18181B', text: '#FFFFFF' }, // Obsidian
  { fill: '#DC2626', text: '#FFFFFF' }, // Crimson
  { fill: '#1D4ED8', text: '#FFFFFF' }, // Royal Blue
  { fill: '#D97706', text: '#FFFFFF' }, // Amber
  { fill: '#16A34A', text: '#FFFFFF' }, // Emerald
]

const SIZE = 380
const CENTER = SIZE / 2
const RADIUS = 166

function pointOnCircle(angleDeg: number, radius: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  }
}

function slicePath(startDeg: number, endDeg: number, radius: number) {
  const start = pointOnCircle(startDeg, radius)
  const end = pointOnCircle(endDeg, radius)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`
}

export function Wheel({
  segments,
  targetIndex,
  spinning,
  onSpinEnd,
  accent = '#F5C518',
  className,
  isFullscreen = false,
}: WheelProps) {
  const [rotation, setRotation] = useState(0)
  const rotationRef = useRef(0)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!spinning || targetIndex === null || targetIndex < 0 || segments.length === 0) return

    const slice = 360 / segments.length
    const targetMod = ((360 - (targetIndex + 0.5) * slice) % 360 + 360) % 360
    const currentMod = ((rotationRef.current % 360) + 360) % 360
    const delta = (targetMod - currentMod + 360) % 360
    const next = rotationRef.current + (reducedMotion ? 0 : 360 * 5) + delta

    rotationRef.current = next
    setRotation(next)
  }, [spinning, targetIndex, segments.length, reducedMotion])

  useEffect(() => {
    if (!spinning) return
    const timer = window.setTimeout(onSpinEnd, reducedMotion ? 80 : 4300)
    return () => window.clearTimeout(timer)
  }, [spinning, onSpinEnd, reducedMotion])

  const count = segments.length
  const slice = count > 0 ? 360 / count : 360
  const showLabels = count > 0 && count <= 14
  const pegCount = Math.max(count, 16)

  const containerClasses =
    className ||
    (isFullscreen
      ? 'relative mx-auto w-full max-w-[540px] sm:max-w-[620px] lg:max-w-[680px] xl:max-w-[720px] select-none transition-all'
      : 'relative mx-auto w-full max-w-[420px] sm:max-w-[460px] select-none transition-all')

  return (
    <div className={containerClasses}>
      {/* Pointer */}
      <div className="absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1">
        <div
          className={`h-0 w-0 border-x-transparent drop-shadow-[0_4px_10px_rgba(245,197,24,0.65)] transition-all ${
            isFullscreen
              ? 'border-x-[16px] sm:border-x-[20px] border-t-[30px] sm:border-t-[36px]'
              : 'border-x-[13px] sm:border-x-[15px] border-t-[24px] sm:border-t-[28px]'
          }`}
          style={{ borderTopColor: accent }}
        />
      </div>

      <div className="relative aspect-square w-full">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full drop-shadow-[0_14px_32px_rgba(0,0,0,0.55)]"
          role="img"
          aria-label="Pairing draw wheel"
        >
          {/* Outer metallic dark/gold rim */}
          <circle cx={CENTER} cy={CENTER} r={RADIUS + 14} fill="#0B0B10" stroke="#F5C518" strokeWidth="4" />
          <circle cx={CENTER} cy={CENTER} r={RADIUS + 4} fill="#18181B" stroke="#FFFFFF" strokeWidth="1.5" />

          {/* Rim indicator dots */}
          {Array.from({ length: pegCount }, (_, i) => {
            const p = pointOnCircle(-90 + (i * 360) / pegCount, RADIUS + 9)
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i % 2 === 0 ? 3.2 : 2.2}
                fill={i % 2 === 0 ? '#F5C518' : '#FFFFFF'}
              />
            )
          })}

          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: `${CENTER}px ${CENTER}px`,
              transition: spinning && !reducedMotion ? 'transform 4.2s cubic-bezier(0.17, 0.67, 0.12, 1)' : 'none',
            }}
          >
            {count === 0 && (
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="#18181B"
                stroke="#F5C518"
                strokeDasharray="8 6"
                strokeWidth="2"
              />
            )}

            {segments.map((segment, index) => {
              const start = -90 + index * slice
              const end = start + slice
              const center = start + slice / 2
              const isTarget = !spinning && targetIndex === index
              const swatch = PALETTE[index % PALETTE.length]
              const labelPoint = pointOnCircle(center, RADIUS * 0.57)
              const numberPoint = pointOnCircle(center, RADIUS * 0.84)
              const flip = center > 90 && center < 270
              const maxLabel = count > 8 ? 11 : 17
              const labelText =
                segment.label.length > maxLabel
                  ? `${segment.label.slice(0, maxLabel - 1)}…`
                  : segment.label

              return (
                <g key={segment.id}>
                  {count === 1 ? (
                    <circle
                      cx={CENTER}
                      cy={CENTER}
                      r={RADIUS}
                      fill={swatch.fill}
                      fillOpacity={isTarget ? 1 : 0.96}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  ) : (
                    <path
                      d={slicePath(start, end, RADIUS)}
                      fill={swatch.fill}
                      fillOpacity={isTarget ? 1 : 0.94}
                      stroke={isTarget ? '#FDE047' : '#FFFFFF'}
                      strokeWidth={isTarget ? 3.5 : 2}
                    />
                  )}
                  {showLabels && (
                    <text
                      x={labelPoint.x}
                      y={labelPoint.y}
                      fill={swatch.text}
                      fontSize="10.5"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${flip ? center + 180 : center} ${labelPoint.x} ${labelPoint.y})`}
                      style={{ pointerEvents: 'none' }}
                    >
                      {labelText}
                    </text>
                  )}
                  <text
                    x={numberPoint.x}
                    y={numberPoint.y}
                    fill={swatch.text}
                    fontSize="12.5"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    style={{ pointerEvents: 'none' }}
                  >
                    {index + 1}
                  </text>
                </g>
              )
            })}
          </g>

          {/* Center Hub */}
          <circle cx={CENTER} cy={CENTER} r="44" fill="#0B0B10" stroke="#F5C518" strokeWidth="4" />
          <circle cx={CENTER} cy={CENTER} r="36" fill="#18181B" stroke="#ED1C24" strokeWidth="1.5" />
          <text
            x={CENTER}
            y={CENTER - 4}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="800"
            letterSpacing="2"
          >
            ELITE
          </text>
          <text
            x={CENTER}
            y={CENTER + 13}
            textAnchor="middle"
            fill="#F5C518"
            fontSize="9.5"
            fontWeight="800"
            letterSpacing="1.6"
          >
            DRAW
          </text>
        </svg>
      </div>
    </div>
  )
}
