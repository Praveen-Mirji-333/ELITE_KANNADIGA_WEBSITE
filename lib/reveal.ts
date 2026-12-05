export const EDITORIAL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

export function getStaggerDelay(index: number, baseMs = 90): number {
  const slot = Math.min(Math.max(index, 0), 3)
  return slot * baseMs
}
