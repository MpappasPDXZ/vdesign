/**
 * Saved 3D perspectives (Compass panel in the top toolbar).
 *
 * A perspective is an exact camera position + orbit target in world cm (plan y = world z).
 * The list lives in localStorage per `slug:levelId`, seeded from `SEED_PERSPECTIVES`.
 */

export type Vec3 = [number, number, number]

export interface Perspective {
  id: string
  label: string
  position: Vec3
  target: Vec3
}

/**
 * `Edge.CLOSE_ZOOM_HIDE_WALLS_CM` (src/three/edge.ts) is 550: with the camera closer than
 * that to its orbit target, every full-height wall is hidden. Saved views keep the camera
 * position and look direction exactly, and only slide the target further down the same line
 * of sight (so the picture is identical but walls still draw).
 */
const MIN_TARGET_DISTANCE_CM = 600

export function normalizePerspective(p: Perspective): Perspective {
  const [px, py, pz] = p.position
  const [tx, ty, tz] = p.target
  const dx = tx - px
  const dy = ty - py
  const dz = tz - pz
  const len = Math.hypot(dx, dy, dz)
  if (len === 0 || len >= MIN_TARGET_DISTANCE_CM) return p
  const k = MIN_TARGET_DISTANCE_CM / len
  return { ...p, target: [px + dx * k, py + dy * k, pz + dz * k] }
}

const r1 = (n: number) => Math.round(n * 10) / 10

export function perspectivesKey(slug: string, levelId: string): string {
  return `${slug}:${levelId}`
}

/**
 * Starting list for a level the first time this browser sees it. After that the list lives
 * in localStorage and every entry can be deleted.
 */
export const SEED_PERSPECTIVES: Record<string, Perspective[]> = {
  '2713-S-224th:basement': [
    {
      id: 'cage-inside-doorway-stairs',
      label: 'Doorway & stairs from inside cage',
      position: [303.4, 35.3, 892.9],
      target: [640, 90, 956]
    }
  ]
}

const storageKey = (key: string) => `vdesign-perspectives-v2:${key}`

/** Stored list for this level, or the seed list when nothing has been stored yet. */
export function loadPerspectives(key: string): Perspective[] {
  const seed = SEED_PERSPECTIVES[key] ?? []
  if (typeof window === 'undefined') return seed
  try {
    const raw = window.localStorage.getItem(storageKey(key))
    if (raw === null) return seed
    const parsed = JSON.parse(raw) as Perspective[]
    return Array.isArray(parsed)
      ? parsed.filter(
          (p) =>
            p &&
            typeof p.id === 'string' &&
            typeof p.label === 'string' &&
            Array.isArray(p.position) &&
            p.position.length === 3 &&
            Array.isArray(p.target) &&
            p.target.length === 3
        )
      : seed
  } catch {
    return seed
  }
}

export function storePerspectives(key: string, list: Perspective[]): void {
  try {
    window.localStorage.setItem(storageKey(key), JSON.stringify(list))
  } catch {
    /* quota / private mode — the in-memory list still works for this session */
  }
}

/** Build a saved perspective from the live camera. */
export function perspectiveFromView(
  label: string,
  view: { position: Vec3; target: Vec3 }
): Perspective {
  return normalizePerspective({
    id: `saved-${Date.now().toString(36)}`,
    label,
    position: view.position.map(r1) as Vec3,
    target: view.target.map(r1) as Vec3
  })
}
