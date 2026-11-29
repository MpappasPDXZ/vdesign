import type { Wall } from '../model/wall'

/** Item footprint in plan cm (plan y = world z). `rotY` is the Three.js Y rotation. */
export interface PlanRect {
  cx: number
  cz: number
  w: number
  d: number
  rotY: number
}

/**
 * Distances from an item to the two ends of the wall it sits against.
 * Wall frame: `s` runs along the wall from its start corner; `n` is the unit normal
 * pointing to the item's side. Wall faces end where the neighbouring walls' faces begin.
 */
export interface ItemWallMeasure {
  wall: Wall
  /** Edit-sidebar / badge number (1-based index in floorplan walls). */
  wallBadge: number
  /** Wall start (plan cm). */
  ax: number
  az: number
  /** Unit vector along the wall. */
  ux: number
  uz: number
  /** Unit normal toward the item side. */
  nx: number
  nz: number
  /** Half wall thickness (centreline → face). */
  halfT: number
  /** Face end positions along the wall (s from start corner). */
  faceStartS: number
  faceEndS: number
  /** Item extent along the wall. */
  itemMinS: number
  itemMaxS: number
  /** Item extent away from the wall: near edge / far (room-side) edge, from the wall centreline. */
  itemNearN: number
  itemFarN: number
  /** Wall-hosted opening (door/window): depth is the wall, so only its width is annotated. */
  opening: boolean
  /** Gap between item and wall face (≈0 when flush). */
  gapCm: number
  /** Hollow marker = midpoint of the item side that faces the wall. */
  dotS: number
  dotN: number
  /** Item centroid in the wall frame (dimension lines project from here). */
  centS: number
  centN: number
  /** Centroid → wall face end distances (the "centre" measurement). */
  startCenterCm: number
  endCenterCm: number
  /** Item edge → wall face end distances. */
  startEdgeCm: number
  endEdgeCm: number
}

const MAX_GAP_CM = 40

/** Plan-space corners of a rect (item local X → (cos, -sin), local Z → (sin, cos)). */
export function planRectCorners(r: PlanRect): { x: number; z: number }[] {
  const c = Math.cos(r.rotY)
  const s = Math.sin(r.rotY)
  const out: { x: number; z: number }[] = []
  for (const [lx, lz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ]) {
    const x = (lx * r.w) / 2
    const z = (lz * r.d) / 2
    out.push({ x: r.cx + x * c + z * s, z: r.cz - x * s + z * c })
  }
  return out
}

/**
 * T-junction: a perpendicular wall runs *through* this wall's end point (the end point lies
 * inside that wall, not at its ends). The measured face stops at that wall's face nearest
 * this wall, i.e. trimmed inward by half its thickness, regardless of any short wall stubs
 * that meet the same corner on the far side. Returns null when no wall runs through.
 */
function throughWallTrim(
  wall: Wall,
  atStart: boolean,
  walls: readonly Wall[],
  side: { ux: number; uz: number }
): number | null {
  const ax = wall.getStartX()
  const az = wall.getStartY()
  const L = wall.getLength()
  const px = atStart ? ax : wall.getEndX()
  const pz = atStart ? az : wall.getEndY()
  const halfT = wall.thickness / 2
  const END_TOL = 1
  for (const nb of walls) {
    if (nb === wall) continue
    const nbLen = nb.getLength()
    if (nbLen < 1) continue
    const sx = nb.getStartX()
    const sz = nb.getStartY()
    const dx = (nb.getEndX() - sx) / nbLen
    const dz = (nb.getEndY() - sz) / nbLen
    if (Math.abs(dx * side.ux + dz * side.uz) > 0.3) continue // must be ~perpendicular
    const t = (px - sx) * dx + (pz - sz) * dz
    if (t < END_TOL || t > nbLen - END_TOL) continue // end point is a corner, not a through point
    const perpDist = Math.abs((px - sx) * -dz + (pz - sz) * dx)
    if (perpDist > (nb.thickness + wall.thickness) / 2 + 1) continue // not touching
    // where nb's centreline sits along this wall (s from start)
    const sQ = (sx - ax) * side.ux + (sz - az) * side.uz
    const nbHalf = nb.thickness / 2
    if (atStart) {
      if (Math.abs(sQ) > nbHalf + halfT + 1) continue
      return sQ + nbHalf
    }
    if (Math.abs(sQ - L) > nbHalf + halfT + 1) continue
    return L - sQ + nbHalf
  }
  return null
}

/**
 * How far a wall's face is trimmed at one end (positive = face starts further in).
 * Perpendicular neighbour on the item side → inside corner (trim by its half thickness);
 * only on the far side → outer corner (face runs past the centreline end); none → 0.
 */
function faceTrim(
  wall: Wall,
  atStart: boolean,
  side: { ux: number; uz: number; nx: number; nz: number },
  walls: readonly Wall[]
): number {
  const through = throughWallTrim(wall, atStart, walls, side)
  if (through !== null) return through
  const corner = atStart ? wall.getStart() : wall.getEnd()
  const px = corner.getX()
  const pz = corner.getY()
  let inside = 0
  let outside = 0
  for (const nb of corner.getWalls()) {
    if (nb === wall) continue
    const other = nb.getStart() === corner ? nb.getEnd() : nb.getStart()
    const vx = other.getX() - px
    const vz = other.getY() - pz
    const len = Math.hypot(vx, vz)
    if (len < 1e-6) continue
    const perp = (vx * side.nx + vz * side.nz) / len
    if (Math.abs(perp) < 0.7) continue // collinear / shallow → wall continues, no face end
    const t = nb.thickness / 2
    if (perp > 0) inside = Math.max(inside, t)
    else outside = Math.max(outside, t)
  }
  return inside > 0 ? inside : outside > 0 ? -outside : 0
}

function measureAgainst(
  rect: PlanRect,
  wall: Wall,
  badge: number,
  forced: { towardX: number; towardZ: number } | null,
  walls: readonly Wall[]
): { m: ItemWallMeasure; score: number } | null {
  const ax = wall.getStartX()
  const az = wall.getStartY()
  const L = wall.getLength()
  if (L < 1) return null
  const ux = (wall.getEndX() - ax) / L
  const uz = (wall.getEndY() - az) / L
  const halfT = wall.thickness / 2
  const pts = planRectCorners(rect)
  const n0x = -uz
  const n0z = ux

  const ctrN0 = (rect.cx - ax) * n0x + (rect.cz - az) * n0z
  let side: 1 | -1
  if (forced) {
    side = (forced.towardX - ax) * n0x + (forced.towardZ - az) * n0z >= 0 ? 1 : -1
  } else {
    side = ctrN0 >= 0 ? 1 : -1
  }
  const nx = n0x * side
  const nz = n0z * side

  let minS = Infinity
  let maxS = -Infinity
  let minN = Infinity
  let maxN = -Infinity
  for (const p of pts) {
    const s = (p.x - ax) * ux + (p.z - az) * uz
    const n = (p.x - ax) * nx + (p.z - az) * nz
    if (s < minS) minS = s
    if (s > maxS) maxS = s
    if (n < minN) minN = n
    if (n > maxN) maxN = n
  }
  const gap = forced ? 0 : minN - halfT
  if (!forced && (gap > MAX_GAP_CM || gap < -Math.max(15, halfT))) return null
  const overlap = Math.min(maxS, L) - Math.max(minS, 0)
  if (!forced && overlap < 1) return null

  const trimS = faceTrim(wall, true, { ux, uz, nx, nz }, walls)
  const trimE = faceTrim(wall, false, { ux, uz, nx, nz }, walls)
  const faceStartS = trimS
  const faceEndS = L - trimE

  // Dot: midpoint of the item side whose outward normal best faces the wall.
  const c = Math.cos(rect.rotY)
  const sn = Math.sin(rect.rotY)
  const axes = [
    { x: c, z: -sn, half: rect.w / 2 },
    { x: sn, z: c, half: rect.d / 2 }
  ]
  let dotX = rect.cx
  let dotZ = rect.cz
  let best = -Infinity
  for (const ax2 of axes) {
    for (const sg of [1, -1]) {
      const score = -(ax2.x * sg * nx + ax2.z * sg * nz)
      if (score > best) {
        best = score
        dotX = rect.cx + ax2.x * sg * ax2.half
        dotZ = rect.cz + ax2.z * sg * ax2.half
      }
    }
  }
  let dotS = (dotX - ax) * ux + (dotZ - az) * uz
  let dotN = (dotX - ax) * nx + (dotZ - az) * nz
  if (forced) {
    dotS = (rect.cx - ax) * ux + (rect.cz - az) * uz
    dotN = halfT
  }

  const centS = (rect.cx - ax) * ux + (rect.cz - az) * uz
  const centN = (rect.cx - ax) * nx + (rect.cz - az) * nz

  const m: ItemWallMeasure = {
    wall,
    wallBadge: badge,
    ax,
    az,
    ux,
    uz,
    nx,
    nz,
    halfT,
    faceStartS,
    faceEndS,
    itemMinS: minS,
    itemMaxS: maxS,
    itemNearN: minN,
    itemFarN: maxN,
    opening: !!forced,
    gapCm: gap,
    dotS,
    dotN,
    centS,
    centN,
    startCenterCm: centS - faceStartS,
    endCenterCm: faceEndS - centS,
    startEdgeCm: minS - faceStartS,
    endEdgeCm: faceEndS - maxS
  }
  return { m, score: Math.abs(gap) * 1000 - overlap }
}

/**
 * Wall the item is against (smallest gap, then longest overlap) and its distances to
 * both wall ends. Pass `hostWall` for wall-hosted openings (doors/windows).
 */
export function computeItemWallMeasure(
  rect: PlanRect,
  walls: readonly Wall[],
  opts?: { hostWall?: Wall | null; towardX?: number; towardZ?: number }
): ItemWallMeasure | null {
  if (opts?.hostWall) {
    const i = walls.indexOf(opts.hostWall)
    const forced = {
      towardX: opts.towardX ?? rect.cx,
      towardZ: opts.towardZ ?? rect.cz
    }
    return measureAgainst(rect, opts.hostWall, i + 1, forced, walls)?.m ?? null
  }
  let best: { m: ItemWallMeasure; score: number } | null = null
  walls.forEach((wall, i) => {
    const r = measureAgainst(rect, wall, i + 1, null, walls)
    if (r && (!best || r.score < best.score)) best = r
  })
  return (best as { m: ItemWallMeasure } | null)?.m ?? null
}

/** Axis-aligned plan extent of several items (plan x / z in cm). */
export interface GroupBox {
  count: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  /** Centre of the covered extent (the group centroid). */
  cx: number
  cz: number
  /** Total covered distance east–west / north–south. */
  widthX: number
  depthZ: number
}

export function groupBoxOf(rects: readonly PlanRect[]): GroupBox | null {
  if (rects.length === 0) return null
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const r of rects) {
    for (const p of planRectCorners(r)) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.z < minZ) minZ = p.z
      if (p.z > maxZ) maxZ = p.z
    }
  }
  return {
    count: rects.length,
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    widthX: maxX - minX,
    depthZ: maxZ - minZ
  }
}
