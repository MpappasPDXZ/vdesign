// Adds the split-system condenser + equipment pad on the exterior of basement wall 15
// (east party wall), north of the bedroom north wall (basement wall 2).
// Replaces every "Wall 15 AC — " item on the basement level. Dry run unless --save.
const B = 'http://localhost:3000/api/plans'
const SAVE = process.argv.includes('--save')
const PREFIX = 'Wall 15 AC — '
// Items this script owns: prefixed legacy names plus the current unit/sleeve/cover names (rerun-safe).
const OWNED = new Set(['Pioneer Diamante Pro 18k wall unit', 'Wall sleeve (unit face + 1/16 in, through 12 in wall 15)', 'Metal grate sleeve cover'])
const isOwned = (n) => n.startsWith(PREFIX) || OWNED.has(n)

// Basement coords (cm). Wall 15 east face x = 640.08 + 30.48/2 = 655.32.
// Wall 2 (bedroom north) north face z = 223.52 - 20.32/2 = 213.36.
const PAD_W = 284.48 // 9'4" E-W, same as backyard AC pad
const PAD_D = 183.1  // 6'0" N-S, limited by bedroom north wall
const PAD_H = 12
const PAD_X0 = 655.32 + 4.76
const PAD_Z1 = 213.36 - 0.1
const PAD_Z0 = PAD_Z1 - PAD_D
const PAD_X = PAD_X0 + PAD_W / 2
const PAD_Z = PAD_Z0 + PAD_D / 2

// Pioneer Diamante Pro 18,000 BTU 21 SEER2 (YN018GLSI20RPF outdoor / WT018GLSI20HLF indoor), inches → cm
const IN = 2.54
const AC_W = +(34 * IN).toFixed(2), AC_H = +(23.75 * IN).toFixed(2), AC_D = +(13.75 * IN).toFixed(2) // outdoor 86.36 × 60.33 × 34.93
const AC_X = PAD_X0 + 84
const AC_Z = PAD_Z
const AC_Y = PAD_H + AC_H / 2

// Indoor head (WT018GLSI20HLF): 39¾" × 12⅜" × 9" → long axis along the N–S wall (rotation π/2)
const HD_L = +(39.75 * IN).toFixed(2), HD_H = +(12.375 * IN).toFixed(2), HD_D = +(9 * IN).toFixed(2) // 100.97 × 31.43 × 22.86
// NOTE: names must not contain 'door' ("indoor"/"outdoor" match /door/ and get the door-leaf 10% height scale)
// Head back is flush with the room face of wall 15 (640.08 − 30.48/2 = 624.84), so the body projects
// west through the Rockwool and the cage east pegboard (face 615.32) into the cage.
const HD_X = (640.08 - 30.48 / 2) - HD_D / 2   // centre 613.41; front face ≈ 601.98
const HD_Z = 130                            // north part of wall 15
const HD_Y = 240 - HD_H / 2                 // top ~15 cm under the pegboard underside (255.27)
// Wall 15: 12 in (30.48 cm) concrete, centre x 640.08 → faces 624.84 (room) / 655.32 (exterior)
const WALL_X = 640.08, WALL_T = 30.48
// Sleeve: indoor head face (39.75 in wide x 12.375 in high) + 1/16 in on each perimeter side; runs 12.18 in E-W.
const SLEEVE_W = (39.75 + 2 / 16) * IN     // N-S (along the wall)
const SLEEVE_H = (12.375 + 2 / 16) * IN    // vertical
const SLEEVE_L = 12.18 * IN                // E-W, through the 12 in wall
// Cover: metal grate, 1 in outside the sleeve perimeter on every side, 1 in thick.
const COVER_W = SLEEVE_W + 2 * IN, COVER_H = SLEEVE_H + 2 * IN, COVER_T = 1 * IN

const items = [
  {
    item_name: `${PREFIX}equipment pad (exterior, basement wall 15 north of bedroom)`,
    item_type: 8,
    model_url: `procedural:box:${PAD_W.toFixed(2)}:${PAD_H}:${PAD_D.toFixed(2)}:a8a29e`,
    xpos: +PAD_X.toFixed(3), ypos: PAD_H / 2, zpos: +PAD_Z.toFixed(3), rotation: 0,
    scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: true,
    description: `Exterior AC equipment pad outside basement wall 15 (east party wall), north of bedroom north wall. 9'4" x 6'0" clear of wall 2 and bedroom window well.`,
  },
  {
    item_name: `${PREFIX}split condenser (Pioneer Diamante Pro 18k YN018GLSI20RPF)`,
    item_type: 8,
    model_url: `procedural:acunit:${AC_W}:${AC_H}:${AC_D}:6b7280`,
    xpos: +AC_X.toFixed(3), ypos: +AC_Y.toFixed(3), zpos: +AC_Z.toFixed(3), rotation: 0,
    scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false,
    description: `Pioneer Diamante Pro 18,000 BTU 21 SEER2 outdoor condenser, 34" x 23-3/4" x 13-3/4" (WDH), 20A double-pole, on the wall 15 pad.`,
  },
  {
    item_name: `Pioneer Diamante Pro 18k wall unit`,
    item_type: 8,
    model_url: `procedural:box:${HD_L}:${HD_H}:${HD_D}:f8fafc`,
    xpos: +HD_X.toFixed(3), ypos: +HD_Y.toFixed(3), zpos: HD_Z, rotation: Math.PI / 2,
    scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: true,
    description: `Pioneer Diamante Pro 18,000 BTU wall-mount indoor air handler, 39-3/4" x 12-3/8" x 9" (WDH), recessed into the wall 15 stack (pegboard, Rockwool, concrete), long axis north-south, top ~15 cm below the joists. Line set passes through wall 15 to the pad.`,
  },
  {
    item_name: `Wall sleeve (unit face + 1/16 in, through 12 in wall 15)`,
    item_type: 8,
    model_url: `procedural:box:${SLEEVE_L.toFixed(2)}:${SLEEVE_H.toFixed(2)}:${SLEEVE_W.toFixed(2)}:9ca3af`,
    xpos: +WALL_X.toFixed(3), ypos: +HD_Y.toFixed(3), zpos: HD_Z, rotation: 0,
    scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: true,
    description: `Sleeve through the 12 in concrete wall 15: ${(SLEEVE_W / IN).toFixed(3)} in wide (N-S) x ${(SLEEVE_H / IN).toFixed(3)} in high, ${(SLEEVE_L / IN).toFixed(2)} in E-W. Indoor head face + 1/16 in each perimeter side. Line set runs through it.`,
  },
  {
    item_name: `Metal grate sleeve cover`,
    item_type: 8,
    model_url: `procedural:box:${COVER_T.toFixed(2)}:${COVER_H.toFixed(2)}:${COVER_W.toFixed(2)}:d1d5db`,
    xpos: +(WALL_X + SLEEVE_L / 2 + COVER_T / 2).toFixed(3), ypos: +HD_Y.toFixed(3), zpos: HD_Z, rotation: 0,
    scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: true,
    description: `Metal grate vent cover (vertical wall vent style) on the east end of the sleeve, outside the wall face. ${(COVER_W / IN).toFixed(3)} in wide (N-S) x ${(COVER_H / IN).toFixed(3)} in high x 1 in thick, 1 in overhang per side of the sleeve.`,
  },
]

for (const it of items) console.log(it.item_name.padEnd(80), it.model_url.padEnd(60), 'x', it.xpos, 'y', it.ypos, 'z', it.zpos)
console.log('pad x', PAD_X0.toFixed(2), '→', (PAD_X0 + PAD_W).toFixed(2), ' z', PAD_Z0.toFixed(2), '→', PAD_Z1.toFixed(2))

async function main() {
  const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
  const pr = r.project
  const others = pr.items.filter((i) => !isOwned(i.item_name))
  // overlap check against unrelated boxes in the zone
  const hits = []
  for (const it of others) {
    const m = it.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
    if (!m) continue
    const rot = Math.abs(Math.sin(it.rotation || 0)) > 0.7
    const w = rot ? +m[3] : +m[1], d = rot ? +m[1] : +m[3], h = +m[2]
    const o = { x0: it.xpos - w / 2, x1: it.xpos + w / 2, z0: it.zpos - d / 2, z1: it.zpos + d / 2, y0: it.ypos - h / 2, y1: it.ypos + h / 2 }
    const p = { x0: PAD_X0, x1: PAD_X0 + PAD_W, z0: PAD_Z0, z1: PAD_Z1, y0: 0, y1: PAD_H }
    if (o.x0 < p.x1 && o.x1 > p.x0 && o.z0 < p.z1 && o.z1 > p.z0 && o.y0 < p.y1 && o.y1 > p.y0) hits.push(it.item_name)
  }
  console.log('overlaps with existing items:', hits.length ? hits : 'none')
  if (!SAVE) { console.log('DRY RUN'); return }
  pr.items = others.concat(items)
  const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
  console.log('save', res.ok, res.error || '')
  const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
  console.log('verify items', v.items.length, 'wall15 AC items', v.items.filter((i) => isOwned(i.item_name)).length, 'walls', v.floorplan.walls.length, 'entrances', v.entrances.length)
}
main()
