#!/usr/bin/env node
// Builds the batting-cage framing as one plan item per run (see ProceduralLoader: studwall, joistdeck).
// Replaces every "Cage frame — " item on the basement level. Dry run unless --save.
// Acoustic stack (cm, y = elevation above gym floor), room side → out:
//   walls:   1/4in perforated pegboard | 3in Rockwool in 2x4 bays | concrete
//   ceiling: 1/4in perforated pegboard (under joists) | 5.5in Rockwool, one batt per 2x10 joist bay (E-W) | hollow-core
// Stack: slab -88.9 | stud walls up to the top plate WALL_TOP (= JOIST_BOT) | 2x10 E-W joists JOIST_BOT–274.32,
//   bearing on the wall top plates and tight to the hollow-core | pegboard CEIL_BOT–JOIST_BOT under the joists.
const SAVE = process.argv.includes('--save')
const B = 'http://localhost:3000/api/plans'
const PREFIX = 'Cage frame — '
const IN = 2.54
const T_STUD = 8.89            // 3½in wall depth (2x4 on edge across wall)
const T_LUMBER = 3.81          // 1½in
const SPACING = 40.64          // 16in o.c.
const FLOOR = -88.9
const JOIST_D = 23.495         // 2x10 actual 9¼in (top stays tight to the hollow-core at 274.32)
const JOIST_BOT = 274.32 - JOIST_D        // 255.90 (joist bottom = stud wall top plate)
const WALL_TOP = JOIST_BOT                // joists bear on the top plates
const PEG_T = 0.635            // 1/4in perforated pegboard (hardboard)
const CEIL_BOT = JOIST_BOT - PEG_T        // pegboard underside (below the joists)
const PEG_BLOCK_Y = 8 * 12 * IN           // 8ft sheet seam, above the floor (243.84) → blocking
const WALL_H = WALL_TOP - FLOOR           // stud wall height (floor to top plate)
const RB_WALL_T = 7.62         // 3in Rockwool in stud bays (2x4)
const RB_CEIL_T = 13.97        // 5.5in Rockwool in joist bays (2x10)
const WOOD = 'c9a06b', PEG = 'e8ebef', RB = 'f2d16b', LIGHT = 'e5e7eb'   // PEG: light gray so the dark perforations read

// interior faces from the plan (walls 14, 1, 13, 15/17, 43, 51)
const XW = 30.48, XE = 624.84, ZN = 20.32, ZS = 1244.52
const ZN_IN = ZN + T_STUD, ZS_IN = ZS - T_STUD    // inside faces of N and S stud walls (29.21 / 1235.63)
const XW_IN = XW + T_STUD, XE_IN = XE - T_STUD    // inside faces of W and E stud walls (39.37 / 615.95)
const Z_OPEN0 = 876.8, Z_OPEN1 = 1035.0           // stair opening in the east wall (wall 43 north face → wall 51 north face)

const runs = []
const add = (o) => runs.push(o)

// --- stud walls (E-W walls run corner to corner; N-S walls butt between them) ---
add({ kind: 'studwall', role: 'North wall', len: XE - XW, rot: 0, x: (XW + XE) / 2, z: ZN + T_STUD / 2 })
add({ kind: 'studwall', role: 'South wall', len: XE - XW, rot: 0, x: (XW + XE) / 2, z: ZS - T_STUD / 2 })
add({ kind: 'studwall', role: 'West wall', len: ZS_IN - ZN_IN, rot: Math.PI / 2, x: XW + T_STUD / 2, z: (ZN_IN + ZS_IN) / 2 })
add({ kind: 'studwall', role: 'East wall (north of stair opening)', len: Z_OPEN0 - ZN_IN, rot: Math.PI / 2, x: XE - T_STUD / 2, z: (ZN_IN + Z_OPEN0) / 2 })
add({ kind: 'studwall', role: 'East wall (south of stair opening)', len: ZS_IN - Z_OPEN1, rot: Math.PI / 2, x: XE - T_STUD / 2, z: (Z_OPEN1 + ZS_IN) / 2 })

// --- Rockwool in every stud bay: one solid box per wall run, between the plates, centred in the stud depth ---
const WALL_RB_H = WALL_H - 3 * T_LUMBER
for (const r of runs.filter((o) => o.kind === 'studwall')) {
  add({ kind: 'box', role: `Rockwool 3in — ${r.role}`, w: r.rot ? RB_WALL_T : r.len, h: WALL_RB_H, d: r.rot ? r.len : RB_WALL_T,
    x: r.x, y: FLOOR + (WALL_H - T_LUMBER) / 2, z: r.z, color: RB, bom: 'rockwool-wall' })
}

// --- stair-opening header (double 2x8, nonbearing) ---
const HDR_SPAN = Z_OPEN1 - Z_OPEN0
const HDR_TOP = WALL_TOP                     // header top carries the joists across the opening
add({ kind: 'box', role: 'Stair opening header (2x10 pair)', w: T_STUD, h: JOIST_D, d: HDR_SPAN, x: XE - T_STUD / 2, y: HDR_TOP - JOIST_D / 2, z: (Z_OPEN0 + Z_OPEN1) / 2, color: WOOD, bom: 'lumber' })

// --- perforated pegboard faces (room side of each stud wall, floor to pegboard underside) ---
const PEG_Y = (FLOOR + WALL_TOP) / 2
add({ kind: 'box', role: 'Perforated pegboard — north face', w: XE_IN - XW_IN, h: WALL_H, d: PEG_T, x: (XW_IN + XE_IN) / 2, y: PEG_Y, z: ZN_IN + PEG_T / 2, color: PEG, bom: 'peg-wall', len: XE_IN - XW_IN })
add({ kind: 'box', role: 'Perforated pegboard — south face', w: XE_IN - XW_IN, h: WALL_H, d: PEG_T, x: (XW_IN + XE_IN) / 2, y: PEG_Y, z: ZS_IN - PEG_T / 2, color: PEG, bom: 'peg-wall', len: XE_IN - XW_IN })
const PW_Z0 = ZN_IN + PEG_T, PW_Z1 = ZS_IN - PEG_T
add({ kind: 'box', role: 'Perforated pegboard — west face', w: PEG_T, h: WALL_H, d: PW_Z1 - PW_Z0, x: XW_IN + PEG_T / 2, y: PEG_Y, z: (PW_Z0 + PW_Z1) / 2, color: PEG, bom: 'peg-wall', len: PW_Z1 - PW_Z0 })
add({ kind: 'box', role: 'Perforated pegboard — east face (north)', w: PEG_T, h: WALL_H, d: Z_OPEN0 - PW_Z0, x: XE_IN - PEG_T / 2, y: PEG_Y, z: (PW_Z0 + Z_OPEN0) / 2, color: PEG, bom: 'peg-wall', len: Z_OPEN0 - PW_Z0 })
add({ kind: 'box', role: 'Perforated pegboard — east face (south)', w: PEG_T, h: WALL_H, d: PW_Z1 - Z_OPEN1, x: XE_IN - PEG_T / 2, y: PEG_Y, z: (Z_OPEN1 + PW_Z1) / 2, color: PEG, bom: 'peg-wall', len: PW_Z1 - Z_OPEN1 })

// --- E-W ceiling joists (2x10, 24in o.c., tight to the hollow-core); pegboard under them; Rockwool in the bays ---
// joists run wall-to-wall (outer faces) so each end bears on a full top plate; the first and last rows sit
// over the N and S walls. 21 joists: 20 spaces across the outer span (24in o.c.).
const JOIST_LEN = XE - XW
const JOIST_SPAN = ZS - ZN
const JOIST_SP = (JOIST_SPAN - T_LUMBER) / 20
add({ kind: 'joistdeck', role: 'E-W ceiling joists 2x10 @ 24 in o.c., bearing on the wall tops', len: JOIST_LEN, span: JOIST_SPAN, depth: JOIST_D, spacing: JOIST_SP, x: (XW + XE) / 2, y: JOIST_BOT + JOIST_D / 2, z: (ZN + ZS) / 2, color: WOOD })
// --- ceiling: 2x10 joist bays with 5.5in Rockwool and pegboard underneath; 18 × 4 ft slim LED hanging below the pegboard ---
// Lights run E-W, parallel to the joists, inside a joist bay: body hangs below the pegboard, top face on the pegboard front (underside) face.
// Two columns at ¼ and ¾ of the cage width; eight bays down the cage. The centre lane stays clear over the pitch.
const LIGHT_L = 121.92                     // 4 ft, along the joists (x)
const LIGHT_W = 14.6                       // 5¾in across the bay (z)
const LIGHT_H = 7.16                       // 2.82in body
const LIGHT_CLEAR = 7.62                   // 3in insulation clearance (non-IC housing)
const BAY_W = JOIST_SP - T_LUMBER          // clear width between joists (36.8)
const JOIST_Z0 = ZN + T_LUMBER / 2         // first joist centre, same placement as joistdeck
const bayC = (k) => JOIST_Z0 + JOIST_SP / 2 + k * JOIST_SP
const LIGHT_COLS = [XW_IN + (XE_IN - XW_IN) / 4, XE_IN - (XE_IN - XW_IN) / 4]
const LIGHT_ROWS = 9
const LIGHT_BAYS = Array.from({ length: LIGHT_ROWS }, (_, r) =>
  Math.round((ZN_IN + ((r + 0.5) * (ZS_IN - ZN_IN)) / LIGHT_ROWS - bayC(0)) / JOIST_SP))

// Fixtures hang below the pegboard (top face on the underside), so they sit outside the insulation and the board.
// No cut-outs are needed in the Rockwool or the pegboard.
LIGHT_BAYS.forEach((k, r) => LIGHT_COLS.forEach((cx, c) => {
  const zc = bayC(k)
  add({ kind: 'box', role: `Light — 4 ft slim LED 4000 lm (col ${c + 1}, row ${r + 1})`, w: LIGHT_L, h: LIGHT_H, d: LIGHT_W,
    x: cx, y: CEIL_BOT - LIGHT_H / 2, z: zc, color: LIGHT, bom: 'light' })
}))

// rectangle minus cut-outs, as a grid of pieces (runs merged along z)
function splitRect(o, cuts = []) {
  const edges = (a, b, lo, hi) => [...new Set([lo, hi, ...cuts.flatMap((c) => [c[a], c[b]])])]
    .filter((v) => v >= lo && v <= hi).sort((p, q) => p - q)
  const xs = edges('x0', 'x1', o.x0, o.x1), zs = edges('z0', 'z1', o.z0, o.z1)
  const hit = (xm, zm) => cuts.some((c) => xm > c.x0 && xm < c.x1 && zm > c.z0 && zm < c.z1)
  const out = []
  for (let i = 0; i + 1 < xs.length; i++) {
    let start = null
    for (let j = 0; j + 1 < zs.length; j++) {
      const covered = hit((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)
      if (!covered && start === null) start = zs[j]
      if (covered && start !== null) { out.push({ x0: xs[i], x1: xs[i + 1], z0: start, z1: zs[j] }); start = null }
    }
    if (start !== null) out.push({ x0: xs[i], x1: xs[i + 1], z0: start, z1: zs[zs.length - 1] })
  }
  return out
}

const CEIL_AREA = { x0: XW_IN, x1: XE_IN, z0: ZN_IN, z1: ZS_IN }
// Rockwool: one run per joist bay, running E-W between the joists (20 bays).
// Each fixture gets a 3in clearance cut in the batt across the full bay width (non-IC housing rule).
const battCuts = []   // { bay, x0, x1 }
LIGHT_BAYS.forEach((k, r) => LIGHT_COLS.forEach((cx) => {
  battCuts.push({ bay: k, x0: cx - LIGHT_L / 2 - LIGHT_CLEAR, x1: cx + LIGHT_L / 2 + LIGHT_CLEAR })
}))
for (let k = 0; k < 20; k++) {
  const zc = bayC(k)
  const cuts = battCuts.filter((c) => c.bay === k).sort((a, b) => a.x0 - b.x0)
  let x = XW_IN, seg = 0
  for (const c of [...cuts, { x0: XE_IN, x1: XE_IN }]) {
    if (c.x0 - x > 0.5) {
      seg++
      add({ kind: 'box', role: `Rockwool 5.5in — ceiling bay ${k + 1}, run ${seg} (E-W, between joists)`,
        w: c.x0 - x, h: RB_CEIL_T, d: BAY_W, x: (x + c.x0) / 2, y: JOIST_BOT + RB_CEIL_T / 2, z: zc,
        color: RB, bom: 'rockwool-ceiling' })
    }
    x = Math.max(x, c.x1)
  }
}
splitRect(CEIL_AREA).forEach((p, i) => add({ kind: 'box', role: `Perforated pegboard — ceiling piece ${i + 1}`,
  w: p.x1 - p.x0, h: PEG_T, d: p.z1 - p.z0, x: (p.x0 + p.x1) / 2, y: CEIL_BOT + PEG_T / 2, z: (p.z0 + p.z1) / 2,
  color: PEG, bom: 'peg-ceiling' }))

const studwallUrl = (r) => `procedural:studwall:${(r.len).toFixed(2)}:${WALL_H.toFixed(2)}:${SPACING}:${PEG_BLOCK_Y.toFixed(2)}:${WOOD}`
const joistUrl = (r) => `procedural:joistdeck:${r.len.toFixed(2)}:${r.span.toFixed(2)}:${r.depth}:${r.spacing.toFixed(3)}:${r.color}`
// pegboard panels use the perforated procedural (1/4 in holes on 1 in centres); everything else is a plain box
const boxUrl = (r) => r.color === PEG
  ? `procedural:perfpanel:${r.w.toFixed(2)}:${r.h.toFixed(2)}:${r.d.toFixed(2)}:${r.color}`
  : `procedural:box:${r.w.toFixed(2)}:${r.h.toFixed(2)}:${r.d.toFixed(2)}:${r.color}`

const items = runs.map((r) => {
  let model_url, y, x = r.x, z = r.z
  if (r.kind === 'studwall') { model_url = studwallUrl(r); y = FLOOR + WALL_H / 2 }
  else if (r.kind === 'joistdeck') { model_url = joistUrl(r); y = r.y }
  else { model_url = boxUrl(r); y = r.y }
  return {
    item_name: `${PREFIX}${r.role}`,
    item_type: 8,
    model_url,
    xpos: +x.toFixed(3), ypos: +y.toFixed(3), zpos: +z.toFixed(3),
    rotation: r.rot || 0, scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: true,
    description: `BOM: ${r.bom || (r.kind === 'studwall' || r.kind === 'joistdeck' ? 'lumber' : 'ply')} | ${r.role} | SPF 2x4 studs/plates run, 16in o.c.`,
  }
})

for (const it of items) console.log(it.item_name.padEnd(56), it.model_url.slice(0, 70).padEnd(72), 'x', it.xpos, 'y', it.ypos, 'z', it.zpos, 'rot', it.rotation.toFixed(2))

// overlap check against unrelated existing items
async function main() {
  const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
  const pr = r.project
  const hits = []
  for (const it of pr.items) {
    if (it.item_name.startsWith(PREFIX) || /^Turf skirt/.test(it.item_name)) continue
    const m = it.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
    if (!m) continue
    const rot = Math.abs(Math.sin(it.rotation || 0)) > 0.7
    const w = rot ? +m[3] : +m[1], d = rot ? +m[1] : +m[3], h = +m[2]
    const o = { x0: it.xpos - w / 2, x1: it.xpos + w / 2, z0: it.zpos - d / 2, z1: it.zpos + d / 2, y0: it.ypos - h / 2, y1: it.ypos + h / 2 }
    for (const n of items) {
      const mm = n.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
      if (!mm) continue
      const nr = Math.abs(Math.sin(n.rotation || 0)) > 0.7
      const nw = nr ? +mm[3] : +mm[1], nd = nr ? +mm[1] : +mm[3], nh = +mm[2]
      const q = { x0: n.xpos - nw / 2, x1: n.xpos + nw / 2, z0: n.zpos - nd / 2, z1: n.zpos + nd / 2, y0: n.ypos - nh / 2, y1: n.ypos + nh / 2 }
      if (o.x0 < q.x1 && o.x1 > q.x0 && o.z0 < q.z1 && o.z1 > q.z0 && o.y0 < q.y1 && o.y1 > q.y0) hits.push(`${it.item_name} × ${n.item_name}`)
    }
  }
  console.log('overlaps with existing unrelated items:', hits.length ? hits : 'none')
  if (!SAVE) { console.log('DRY RUN'); return }
  pr.items = pr.items.filter((i) => !i.item_name.startsWith(PREFIX)).concat(items)
  const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
  console.log('save', res.ok, res.error || '')
  const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
  console.log('verify items', v.items.length, 'framing items', v.items.filter((i) => i.item_name.startsWith(PREFIX)).length, 'walls', v.floorplan.walls.length)
}
main()
