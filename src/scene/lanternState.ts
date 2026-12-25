export const LANTERN_MOBILE_BREAKPOINT = 760

export type LanternState = {
  progress: number
  active: boolean
  simple: boolean
  anchorY: number
}

export const lantern: LanternState = {
  progress: 0,
  active: false,
  simple: false,
  anchorY: 0,
}

export function lanternProgress(rectTop: number, sectionHeight: number, viewportHeight: number) {
  const scrollable = Math.max(1, sectionHeight - viewportHeight)
  return Math.min(1, Math.max(0, -rectTop / scrollable))
}

export function lanternIndex(progress: number, count: number) {
  const steps = Math.max(0, count - 1)
  if (steps === 0) return 0
  return Math.min(steps, Math.floor(progress * count + 1e-6))
}
