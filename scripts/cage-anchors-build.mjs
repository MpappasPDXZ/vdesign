// Eye bolt floor anchors for the batting cage nets, basement level.
//   Eye bolts: 3/8 in threaded shank drilled into the concrete slab; the shank and eye protrude through a cut in the 5 mm turf.
//   A carabiner clips the bottom of the vinyl mesh (north, south, west) and the east batting-cage net to the eye.
//   Spacing: about 5 ft on centre along each net bottom (N/S 5'-0", W/E 4'-10" to fit the corner-to-corner run).
//   Eye plane follows the net: N/S eyes normal z, W/E eyes normal x.
// Replaces every "Cage anchor — " item on the basement level. Dry run unless --save.
const B = 'http://localhost:3000/api/plans'
const SAVE = process.argv.includes('--save')
const PREFIX = 'Cage anchor — '
const IN = 2.54, FT = 12 * IN

// cage geometry (matches cage-enclosure-build.mjs)
const TURF_TOP = -88.4
const FLOOR = -88.9
const EW_N_Z = 40.005, EW_S_Z = 1224.835
const NS1_X = 50.165, NS2_X = 507.565
const ENCL_D = EW_S_Z - EW_N_Z    // 1184.83
const ENCL_W = NS2_X - NS1_X      // 457.40

// eye bolt: 3/8 in stock; eye about 1 in across inside (centreline radius 1.65 cm), eye bottom 1 in above the turf
const SHANK_D = 0.95          // 3/8 in
const SHANK_HEX = '9ca3af'
const EYE_R = 1.65
const EYE_TUBE = 0.48
const EYE_BOT = TURF_TOP + 2.54
const EYE_Y = EYE_BOT + EYE_R + EYE_TUBE
const SHANK_TOP = EYE_Y
const SHANK_BOT = FLOOR

const TARGET_SPACING = 5 * FT

// positions along a run from `a` to `b` (both corners included), at about TARGET_SPACING
function runPositions(a, b) {
  const len = Math.abs(b - a)
  const n = Math.max(1, Math.round(len / TARGET_SPACING))
  const step = (b - a) / n
  const out = []
  for (let k = 0; k <= n; k++) out.push(a + step * k)
  return { positions: out, spacing: Math.abs(step) }
}

const items = []
let n = 0
const add = (x, z, axis, label) => {
  n += 1
  const id = String(n).padStart(2, '0')
  const base = { item_type: 8, rotation: 0, scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false }
  // shank: straight round rod from the slab top up to the eye centre (one mesh)
  const shankLen = SHANK_TOP - SHANK_BOT
  items.push({
    ...base,
    item_name: `${PREFIX}eye bolt ${id} shank — ${label}`,
    model_url: `procedural:hose:${shankLen.toFixed(3)}:${SHANK_D}:y:${SHANK_HEX}`,
    xpos: +x.toFixed(3), ypos: +((SHANK_TOP + SHANK_BOT) / 2).toFixed(3), zpos: +z.toFixed(3),
    description: 'Eye bolt shank (3/8 in), drilled into the concrete slab; protrudes through the cut in the turf.',
  })
  // eye: ring at the top of the shank, in the plane of the net (N/S: normal z, W/E: normal x)
  items.push({
    ...base,
    item_name: `${PREFIX}eye bolt ${id} eye — ${label}`,
    model_url: `procedural:torus:${EYE_R}:${EYE_TUBE}:${axis}:${SHANK_HEX}`,
    xpos: +x.toFixed(3), ypos: +EYE_Y.toFixed(3), zpos: +z.toFixed(3),
    description: 'Eye bolt eye: the carabiner clips the net bottom through this eye.',
  })
}

// Corners are shared: north and south runs include both corners; west and east runs take only interior points.
const north = runPositions(NS1_X, NS2_X)
const south = runPositions(NS1_X, NS2_X)
const west = runPositions(EW_N_Z, EW_S_Z)
const east = runPositions(EW_N_Z, EW_S_Z)

north.positions.forEach((x) => add(x, EW_N_Z, 'z', 'north vinyl bottom'))
south.positions.forEach((x) => add(x, EW_S_Z, 'z', 'south vinyl bottom'))
west.positions.slice(1, -1).forEach((z) => add(NS1_X, z, 'x', 'west vinyl bottom'))
east.positions.slice(1, -1).forEach((z) => add(NS2_X, z, 'x', 'east net bottom'))

console.log(`north/south spacing ${(north.spacing / FT).toFixed(2)} ft (${north.spacing.toFixed(1)} cm)`)
console.log(`west/east spacing  ${(west.spacing / FT).toFixed(2)} ft (${west.spacing.toFixed(1)} cm)`)
console.log(`eye centre y ${EYE_Y.toFixed(2)} (turf top ${TURF_TOP}); eye bolts ${n}; items ${items.length}`)
for (const it of items) console.log(it.item_name.padEnd(64), 'x', it.xpos, 'z', it.zpos)

const isOurs = (name) => name.startsWith(PREFIX)

async function main() {
  const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
  const pr = r.project
  const others = pr.items.filter((i) => !isOurs(i.item_name))
  // the rings are meant to sit on the vinyl/net planes and the turf, so those are not clashes
  const panels = (n) => n.startsWith('Cage enclosure — ')
  // Warn if a ring overlaps an existing box-shaped item (footprint and height)
  const clash = []
  for (const it of items) {
    for (const o of others) {
      if (panels(o.item_name)) continue
      const m = o.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
      if (!m) continue
      const w = +m[1], h = +m[2], d = +m[3]
      const eyeTop = EYE_Y + EYE_R + EYE_TUBE, eyeBot = EYE_Y - EYE_R - EYE_TUBE
      const yOverlap = o.ypos - h / 2 < eyeTop && o.ypos + h / 2 > eyeBot
      if (yOverlap && Math.abs(o.xpos - it.xpos) < w / 2 + 3 && Math.abs(o.zpos - it.zpos) < d / 2 + 3) {
        clash.push(`${it.item_name} <-> ${o.item_name}`)
      }
    }
  }
  console.log('clashes with existing box items:', clash.length ? clash : 'none')
  if (!SAVE) { console.log('DRY RUN'); return }
  pr.items = others.concat(items)
  const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
  console.log('save', res.ok, res.error || '')
  const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
  console.log('verify eye bolt items', v.items.filter((i) => isOurs(i.item_name)).length, 'items', v.items.length, 'walls', v.floorplan.walls.length, 'entrances', v.entrances.length)
}
main()
