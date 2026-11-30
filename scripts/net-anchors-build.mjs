// Batting cage ceiling net, basement level: four 3/8 in aircraft-cable runs on CRA-D plate anchors.
//   N–S 1: NW ↔ SW anchors, 4 in off the west canvas plane (x 50.165)
//   N–S 2: north ↔ south anchors, west canvas + 15 ft (x 507.565)
//   E–W N: west ↔ east anchors, 4 in off the north wall (z 40.005)
//   E–W S: west ↔ east anchors, 4 in off the south wall (z 1224.835)
// Every run, both ends: eye on the plate → turnbuckle → thimble + wire loop around the hook → dead end
// turned back with two bolted saddle clamps. The E–W runs sit 2.5 in above the N–S runs.
// Plates bear on the interior face of the stud wall; 2x8 blocking sits between studs, flush with that face.
// Replaces every "Net anchor — " item on the basement level. Dry run unless --save.
const B = 'http://localhost:3000/api/plans'
const SAVE = process.argv.includes('--save')
const PREFIX = 'Net anchor — '
const IN = 2.54, FT = 12 * IN

// cage geometry (matches cage-framing-build.mjs)
const FLOOR = -88.9
const XW = 30.48, XE_OUT = 624.84, ZN_OUT = 20.32, ZS_OUT = 1244.52
const T_STUD = 8.89, T_LUMBER = 3.81, PEG_T = 0.635, SPACING = 40.64
const Z_OPEN0 = 876.8, Z_OPEN1 = 1035.0            // stair opening in the east wall
const XW_IN = XW + T_STUD                           // west stud inside face (39.37)
const XE_IN = XE_OUT - T_STUD                       // east stud inside face (615.95)
const ZN_IN = ZN_OUT + T_STUD                       // north stud inside face (29.21)
const ZS_IN = ZS_OUT - T_STUD                       // south stud inside face (1235.63)
const NORTH_ROOM_FACE = ZN_IN + PEG_T               // north pegboard room face (29.845)
const SOUTH_ROOM_FACE = ZS_IN - PEG_T               // south pegboard room face (1234.995)
const WEST_ROOM_FACE = XW_IN + PEG_T                // west pegboard room face (40.005)
const CEIL_BOT = 274.32 - 23.495 - PEG_T             // pegboard underside (2x10 joists, 250.19)

// hang height: 15 in below the outermost ceiling element (pegboard underside)
const ANCHOR_Y = CEIL_BOT - 15 * IN                    // 217.165 (N–S cables)
const EW_Y = ANCHOR_Y + 2.5 * IN                      // 223.515 (E–W cables, 2.5 in above the N–S cables so the crossings don't rub)

// hardware
const PLATE = 4 * IN, PLATE_D = 0.5 * IN              // CRA-D plate 10.16 × 10.16 × 1.27
const CABLE_D = 0.375 * IN                            // 3/8 in aircraft cable 0.9525
const BLK_H = 7.25 * IN, BLK_T = 1.5 * IN             // 2x8 blocking, on edge

// canvas planes (4 in in front of each wall's room face)
const NS1_X = WEST_ROOM_FACE + 4 * IN                 // 50.165
const NS2_X = 507.565                                 // east net centre: 18 in east of the hitting mat's east edge (461.745); front face 507.465
const EW_N_Z = NORTH_ROOM_FACE + 4 * IN               // 40.005
const EW_S_Z = SOUTH_ROOM_FACE - 4 * IN               // 1224.835

// stud layouts (16 in o.c.; same rule as cage-frame-bom.mjs placements())
function placements(len, spacing) {
  const first = -len / 2 + T_LUMBER / 2
  const last = len / 2 - T_LUMBER / 2
  const xs = []
  for (let x = first; x <= last + 1e-6; x += spacing) xs.push(x)
  if (xs.length === 0 || last - xs[xs.length - 1] > 1e-3) xs.push(last)
  return xs
}
const studsAlong = (a, b) => { const c = (a + b) / 2; return placements(b - a, SPACING).map((v) => c + v) }
const STUDS_N = studsAlong(XW, XE_OUT)                // north and south walls (x)
const STUDS_W = studsAlong(ZN_IN, ZS_IN)              // west wall (z)
const STUDS_E_N = studsAlong(ZN_IN, Z_OPEN0)          // east wall north of stair opening (z)
const STUDS_E_S = studsAlong(Z_OPEN1, ZS_IN)          // east wall south of stair opening (z)

// the stud bay that holds a point (bay = between two studs, clear of both)
function bayOf(studs, v, what) {
  for (let i = 0; i + 1 < studs.length; i++) {
    const lo = studs[i] + T_LUMBER / 2, hi = studs[i + 1] - T_LUMBER / 2
    if (v >= lo && v <= hi) return { lo, hi, c: (lo + hi) / 2, w: hi - lo }
  }
  throw new Error(`no stud bay for ${what} at ${v}`)
}

const mk = (name, x, y, z, w, h, d, color, description) => ({
  item_name: `${PREFIX}${name}`,
  item_type: 8,
  model_url: `procedural:box:${w.toFixed(2)}:${h.toFixed(2)}:${d.toFixed(2)}:${color}`,
  xpos: +x.toFixed(3), ypos: +y.toFixed(3), zpos: +z.toFixed(3), rotation: 0,
  scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description,
})

// plates (back face on the stud interior face)
const PLATE_DESC = 'Associated Scaffolding CRA-D plate anchor. Back face on the stud interior face; eye at ceiling height (pegboard underside + 1 in).'
const plateNS = (name, x, z) => mk(`plate — ${name}`, x, ANCHOR_Y, z, PLATE, PLATE, PLATE_D, '8a8f98', PLATE_DESC)
const plateEW = (name, x, z) => mk(`plate — ${name}`, x, EW_Y, z, PLATE_D, PLATE, PLATE, '8a8f98', PLATE_DESC)

// blocking between studs, flush with the stud interior face
const blockNS = (name, x, zc, studs) => {
  const b = bayOf(studs, x, name)
  return mk(`2x8 blocking — ${name}`, b.c, ANCHOR_Y, zc, b.w, BLK_H, BLK_T, 'c9a06b',
    `2x8 wood blocking between studs (bay ${b.lo.toFixed(1)}–${b.hi.toFixed(1)} cm), flush with the stud face; no concrete at this wall.`)
}
const blockEW = (name, xc, z, studs) => {
  const b = bayOf(studs, z, name)
  return mk(`2x8 blocking — ${name}`, xc, EW_Y, b.c, BLK_T, BLK_H, b.w, 'c9a06b',
    `2x8 wood blocking between studs (bay ${b.lo.toFixed(1)}–${b.hi.toFixed(1)} cm), flush with the stud face; no concrete at this wall.`)
}

// One cable run from plate P to plate Q (plate centres). Each end, measured out from its plate (τ):
//   eye on the plate → turnbuckle (6 in body) → hook → thimble + wire loop around the hook →
//   live rope continues to the other end; the dead end turns back alongside it, held by two saddle clamps.
// All hardware is 3/8 in size.
const TB_LEN = 15.24, TB_D = 1.9                       // 3/8 in turnbuckle, 6 in body, 3/4 in dia
const THIMBLE_R = 0.70, THIMBLE_TUBE = 0.25            // 3/8 in thimble: 3/4 in OD, centreline radius 0.70 cm
const LOOP_C = TB_LEN + 3.0 + 1.5                      // thimble centre, τ from the plate (sits on the hook end)
const LOOP_R = THIMBLE_R + THIMBLE_TUBE + CABLE_D / 2  // wire rope wraps the outside of the thimble (≈1.43 cm)
const TAIL_DY = -CABLE_D                               // dead end lies one rope diameter (3/8 in) below the live rope
const CLAMP_T = [27, 33]                               // saddle clamp centres, τ from the plate (6 rope dia apart)
const TAIL_END = 37                                    // dead end tail length, τ from the plate
const CAB_DESC = '3/8 in aircraft cable (7×19 galvanized), netting run.'
const TB_DESC = '3/8 in turnbuckle, galvanized, 6 in hex barrel with lock nuts. Eye on the CRA-D plate, hook through the wire loop.'
const THIMBLE_DESC = '3/8 in thimble, galvanized, inside the wire loop around the turnbuckle hook.'
const EYE_R = 1.2, EYE_TUBE = 0.3                      // 3/8 in eye on the turnbuckle, ring in the run's vertical plane
const EYE_C = 0.635 + EYE_R + EYE_TUBE - 0.2           // eye centre, τ from the plate (ring rests on the plate face)
const EYE_DESC = '3/8 in turnbuckle eye, galvanized, bearing on the CRA-D plate; the turnbuckle body runs through it.'
const TB_ROD_DESC = '3/8 in turnbuckle jaw rod, galvanized, threaded into the barrel.'
const LOOP_DESC = '3/8 in wire rope loop around the thimble; the rope turns back as the dead end.'
const CLAMP_DESC = '3/8 in wire-rope saddle clamp: saddle on the live rope, two U-bolts around the dead end, nuts on top. Two per termination.'
const ROPE_D = 0.95, SADDLE_LEN = 3.2                 // 3/8 in rope; saddle length along the run
// bbox of the saddle mesh (in rope diameters): bottom -1.88 (U-bolt arc), top 1.22 (nuts). Centre -0.33 d.
const SADDLE_C = ((-1.88 + 1.22) / 2) * ROPE_D

function cableRun(tag, P, Q, pl, ql, Y = ANCHOR_Y) {
  const isNS = P.x === Q.x
  const L = isNS ? Math.abs(Q.z - P.z) : Math.abs(Q.x - P.x)
  const u = isNS ? Math.sign(Q.z - P.z) : Math.sign(Q.x - P.x)
  const at = (t) => (isNS ? { x: P.x, z: P.z + u * t } : { x: P.x + u * t, z: P.z })
  // ring normal: the loop lies in the vertical plane that contains the run
  const ringAxis = isNS ? 'x' : 'z'

  // run coordinate for a distance τ from end E ('P' or 'Q')
  const tOf = (end, tau) => (end === 'P' ? tau : L - tau)
  const spanOf = (end, a, b) => (end === 'P' ? [a, b] : [L - b, L - a])

  // box segment along the run, centred on the run line, optional vertical offset
  const seg = (name, t0, t1, cross, h, color, desc, yOff = 0) => {
    const m = at((t0 + t1) / 2), len = t1 - t0
    const [w, d] = isNS ? [cross, len] : [len, cross]
    return mk(`${tag} — ${name}`, m.x, Y + yOff, m.z, w, h, d, color, desc)
  }
  // ring at run coordinate t, in the vertical plane of the run
  const ring = (name, t, R, tube, color, desc) => {
    const m = at(t)
    return {
      item_name: `${PREFIX}${tag} — ${name}`,
      item_type: 8,
      model_url: `procedural:torus:${R.toFixed(3)}:${tube.toFixed(3)}:${ringAxis}:${color}`,
      xpos: +m.x.toFixed(3), ypos: +Y.toFixed(3), zpos: +m.z.toFixed(3), rotation: 0,
      scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description: desc,
    }
  }

  // round tube along the run (hose primitive: DIA is the diameter), τ from the end
  const runAxis = isNS ? 'z' : 'x'
  const tube = (name, end, a, b, dia, color, desc) => {
    const [t0, t1] = spanOf(end, a, b)
    const m = at((t0 + t1) / 2)
    return {
      item_name: `${PREFIX}${tag} — ${name}`,
      item_type: 8,
      model_url: `procedural:hose:${(t1 - t0).toFixed(3)}:${dia.toFixed(3)}:${runAxis}:${color}`,
      xpos: +m.x.toFixed(3), ypos: +Y.toFixed(3), zpos: +m.z.toFixed(3), rotation: 0,
      scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description: desc,
    }
  }
  // one turnbuckle mesh, τ from the plate (a, b): hex barrel, lock nuts, rods, jaw ends
  const turnbuckle = (name, end, a, b, dia, color, desc) => {
    const [t0, t1] = spanOf(end, a, b)
    const m = at((t0 + t1) / 2)
    return {
      item_name: `${PREFIX}${tag} — ${name}`,
      item_type: 8,
      model_url: `procedural:turnbuckle:${(t1 - t0).toFixed(3)}:${dia.toFixed(3)}:${runAxis}:${color}`,
      xpos: +m.x.toFixed(3), ypos: +Y.toFixed(3), zpos: +m.z.toFixed(3), rotation: 0,
      scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description: desc,
    }
  }
  // corner bolt head on the cage face of the plate (0.6 cm proud), lateral offset from plate centre
  const BOLT_OFF = PLATE / 2 - 1.6
  const bolt = (name, end, sx, sy) => {
    const m = at(tOf(end, PLATE_D / 2 + 0.3))
    const lx = isNS ? m.x + sx * BOLT_OFF : m.x
    const lz = isNS ? m.z : m.z + sx * BOLT_OFF
    const ly = Y + sy * BOLT_OFF
    return {
      item_name: `${PREFIX}${tag} — ${name}`,
      item_type: 8,
      model_url: `procedural:hose:0.600:1.300:${runAxis}:a1a7b0`,
      xpos: +lx.toFixed(3), ypos: +ly.toFixed(3), zpos: +lz.toFixed(3), rotation: 0,
      scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description: 'Plate bolt head, 1/2 in, one per plate corner.',
    }
  }

  const out = [
    seg('main cable', LOOP_C + LOOP_R, L - (LOOP_C + LOOP_R), CABLE_D, CABLE_D, 'b8bec8', CAB_DESC),
  ]
  for (const [end, label] of [['P', pl], ['Q', ql]]) {
    const [d0, d1] = spanOf(end, LOOP_C - LOOP_R, TAIL_END)
    out.push(
      ring(`turnbuckle eye (${label} end)`, tOf(end, EYE_C), EYE_R, EYE_TUBE, '6b7280', EYE_DESC),
      turnbuckle(`turnbuckle (${label} end)`, end, 2.2, 18.6, 1.9, 'b5bcc6', TB_DESC),
      bolt(`plate bolt NE (${label} end)`, end, 1, 1),
      bolt(`plate bolt NW (${label} end)`, end, -1, 1),
      bolt(`plate bolt SE (${label} end)`, end, 1, -1),
      bolt(`plate bolt SW (${label} end)`, end, -1, -1),
      ring(`thimble (${label} end)`, tOf(end, LOOP_C), THIMBLE_R, THIMBLE_TUBE, '9ca3af', THIMBLE_DESC),
      ring(`wire loop (${label} end)`, tOf(end, LOOP_C), LOOP_R, CABLE_D / 2, 'b8bec8', LOOP_DESC),
      seg(`dead end tail (${label} end)`, d0, d1, CABLE_D, CABLE_D, 'b8bec8', LOOP_DESC, TAIL_DY),
    )
    CLAMP_T.forEach((c, i) => {
      // saddle clamp mesh is centred on its own bbox; SADDLE_C puts the live rope on the run line
      const m = at(tOf(end, c))
      out.push({
        item_name: `${PREFIX}${tag} — saddle clamp ${i + 1} (${label} end)`,
        item_type: 8,
        model_url: `procedural:saddleclamp:${SADDLE_LEN.toFixed(3)}:${ROPE_D.toFixed(3)}:${runAxis}:6b7280`,
        xpos: +m.x.toFixed(3), ypos: +(Y + SADDLE_C).toFixed(3), zpos: +m.z.toFixed(3), rotation: 0,
        scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description: CLAMP_DESC,
      })
    })
  }
  return out
}

const plates = [
  plateNS('cable N–S 1, NW corner (north wall)', NS1_X, ZN_IN + PLATE_D / 2),
  plateNS('cable N–S 1, SW corner (south wall)', NS1_X, ZS_IN - PLATE_D / 2),
  plateNS('cable N–S 2 (north wall)', NS2_X, ZN_IN + PLATE_D / 2),
  plateNS('cable N–S 2 (south wall)', NS2_X, ZS_IN - PLATE_D / 2),
  plateEW('cable E–W north, west wall', XW_IN + PLATE_D / 2, EW_N_Z),
  plateEW('cable E–W north, east wall', XE_IN - PLATE_D / 2, EW_N_Z),
  plateEW('cable E–W south, west wall', XW_IN + PLATE_D / 2, EW_S_Z),
  plateEW('cable E–W south, east wall', XE_IN - PLATE_D / 2, EW_S_Z),
]

const blocks = [
  blockNS('cable N–S 1, NW corner (north wall)', NS1_X, ZN_IN - BLK_T / 2, STUDS_N),
  blockNS('cable N–S 1, SW corner (south wall)', NS1_X, ZS_IN + BLK_T / 2, STUDS_N),
  blockNS('cable N–S 2 (north wall)', NS2_X, ZN_IN - BLK_T / 2, STUDS_N),
  blockNS('cable N–S 2 (south wall)', NS2_X, ZS_IN + BLK_T / 2, STUDS_N),
  blockEW('cable E–W north, west wall', XW_IN - BLK_T / 2, EW_N_Z, STUDS_W),
  blockEW('cable E–W north, east wall', XE_IN + BLK_T / 2, EW_N_Z, STUDS_E_N),
  blockEW('cable E–W south, west wall', XW_IN - BLK_T / 2, EW_S_Z, STUDS_W),
  blockEW('cable E–W south, east wall', XE_IN + BLK_T / 2, EW_S_Z, STUDS_E_S),
]

const runs = [
  ...cableRun('cable N–S 1', { x: NS1_X, z: ZN_IN + PLATE_D / 2 }, { x: NS1_X, z: ZS_IN - PLATE_D / 2 }, 'north', 'south'),
  ...cableRun('cable N–S 2', { x: NS2_X, z: ZN_IN + PLATE_D / 2 }, { x: NS2_X, z: ZS_IN - PLATE_D / 2 }, 'north', 'south'),
  ...cableRun('cable E–W north', { x: XW_IN + PLATE_D / 2, z: EW_N_Z }, { x: XE_IN - PLATE_D / 2, z: EW_N_Z }, 'west', 'east', EW_Y),
  ...cableRun('cable E–W south', { x: XW_IN + PLATE_D / 2, z: EW_S_Z }, { x: XE_IN - PLATE_D / 2, z: EW_S_Z }, 'west', 'east', EW_Y),
]

const items = [...plates, ...blocks, ...runs]

console.log(`ceiling (pegboard underside) ${CEIL_BOT.toFixed(2)} cm; anchor / cable height y = ${ANCHOR_Y.toFixed(3)} cm`)
console.log(`N–S 1 x ${NS1_X.toFixed(3)}  N–S 2 x ${NS2_X.toFixed(3)} (${((NS2_X - NS1_X) / FT).toFixed(2)} ft apart)`)
console.log(`E–W north z ${EW_N_Z.toFixed(3)}  E–W south z ${EW_S_Z.toFixed(3)}`)
for (const it of items) console.log(it.item_name.padEnd(70), it.model_url.slice(0, 52).padEnd(54), 'x', it.xpos, 'y', it.ypos, 'z', it.zpos)
console.log(`${items.length} items: ${plates.length} plates, ${blocks.length} blocking, ${runs.length} cable/hardware pieces`)

async function main() {
  const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
  const pr = r.project
  const others = pr.items.filter((i) => !i.item_name.startsWith(PREFIX))
  const box = (o) => {
    const t = o.model_url.match(/^procedural:torus:([\d.]+):([\d.]+):([xyz])/)
    if (t) { // ring: extent R+tube in its plane, 2×tube on its normal axis
      const ext = +t[1] + +t[2], thin = +t[2], ax = t[3]
      const hx = ax === 'x' ? thin : ext, hy = ax === 'y' ? thin : ext, hz = ax === 'z' ? thin : ext
      return { x0: o.xpos - hx, x1: o.xpos + hx, z0: o.zpos - hz, z1: o.zpos + hz, y0: o.ypos - hy, y1: o.ypos + hy }
    }
    const hs = o.model_url.match(/^procedural:(?:hose|turnbuckle|saddleclamp):([\d.]+):([\d.]+):([xyz])/)
    if (hs) { // tube: length along AXIS, diameter across
      const len = +hs[1] / 2, r = +hs[2] / 2, ax = hs[3]
      const hx = ax === 'x' ? len : r, hy = ax === 'y' ? len : r, hz = ax === 'z' ? len : r
      return { x0: o.xpos - hx, x1: o.xpos + hx, z0: o.zpos - hz, z1: o.zpos + hz, y0: o.ypos - hy, y1: o.ypos + hy }
    }
    const m = o.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
    if (!m) return null
    const rot = Math.abs(Math.sin(o.rotation || 0)) > 0.7
    const w = rot ? +m[3] : +m[1], d = rot ? +m[1] : +m[3], h = +m[2]
    return { x0: o.xpos - w / 2, x1: o.xpos + w / 2, z0: o.zpos - d / 2, z1: o.zpos + d / 2, y0: o.ypos - h / 2, y1: o.ypos + h / 2 }
  }
  const hits = []
  for (const it of items) {
    const b = box(it)
    for (const o of others) {
      const q = box(o); if (!q) continue
      if (b.x0 < q.x1 && b.x1 > q.x0 && b.z0 < q.z1 && b.z1 > q.z0 && b.y0 < q.y1 && b.y1 > q.y0) hits.push(`${it.item_name} × ${o.item_name}`)
    }
  }
  const cageHits = hits.filter((h) => h.includes('× Cage frame'))
  const otherHits = hits.filter((h) => !h.includes('× Cage frame'))
  console.log('overlaps with cage stack (pegboard/Rockwool/stud/joist/light, reported):', cageHits.length)
  console.log('overlaps with other items:', otherHits.length ? otherHits : 'none')
  if (!SAVE) { console.log('DRY RUN'); return }
  pr.items = others.concat(items)
  const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
  console.log('save', res.ok, res.error || '')
  const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
  console.log('verify net anchor items', v.items.filter((i) => i.item_name.startsWith(PREFIX)).length, 'items', v.items.length, 'walls', v.floorplan.walls.length, 'entrances', v.entrances.length)
}
main()
