// Batting cage enclosure + sump pit, basement level.
//   vinyl mesh canvas on the west, north and south sides (4 in off the walls, 6 in past the turf to pile up), net on the east side.
//   5 mm turf over the enclosed play area (inside the canvas/net planes).
//   sump pit in the NE corner: 18 in basin, 12 in from the east and north foundation walls (concrete face).
// Replaces every "Cage enclosure — " and "Sump pit — " item on the basement level. Dry run unless --save.
const B = 'http://localhost:3000/api/plans'
const SAVE = process.argv.includes('--save')
const PREFIXES = ['Cage enclosure — ', 'Sump pit — ', 'VEVOR Baseball Hitting Mat']
const IN = 2.54, FT = 12 * IN

// cage geometry (matches net-anchors-build.mjs / cage-framing-build.mjs)
const FLOOR = -88.9
const XW = 30.48, XE_OUT = 624.84, ZN_OUT = 20.32, ZS_OUT = 1244.52, T_STUD = 8.89, PEG_T = 0.635
const XW_IN = XW + T_STUD, ZN_IN = ZN_OUT + T_STUD, ZS_IN = ZS_OUT - T_STUD
const NS1_X = XW_IN + PEG_T + 4 * IN                // 50.165 (west canvas plane)
const XE_IN = XE_OUT - T_STUD
const NS2_X = 507.565                               // east net plane: 18 in east of the hitting mat's east edge (461.745); front face 507.465
const EW_N_Z = ZN_IN + PEG_T + 4 * IN               // 40.005 (north canvas plane)
const EW_S_Z = ZS_IN - PEG_T - 4 * IN               // 1224.835 (south canvas plane)
const ANCHOR_Y = (274.32 - 23.495 - PEG_T) - 15 * IN  // 2x10 joists: pegboard underside 250.19 → net top 212.07

const TURF_T = 0.5                                  // 5 mm
const TURF_TOP = FLOOR + TURF_T                     // -88.4
// vinyl hangs from the eye hook down 6 in past the turf surface, so the extra piles on the floor
const VINYL_BOT = TURF_TOP - 6 * IN                 // -103.64
const EW_Y = ANCHOR_Y + 2.5 * IN                    // 218.44: E–W cables, 2.5 in above the N–S cables (eye hooks)
// east net: 12 in below the turf surface (pile on the floor) up to the N–S cable line
const NET_BOT = TURF_TOP - FT
const NET_H = ANCHOR_Y - NET_BOT
const NET_Y = NET_BOT + NET_H / 2
// west vinyl: N–S eye hook down to VINYL_BOT
const CANVAS_H = ANCHOR_Y - VINYL_BOT
const CANVAS_Y = VINYL_BOT + CANVAS_H / 2
// north/south vinyl: E–W eye hook down to VINYL_BOT
const NS_CANVAS_H = EW_Y - VINYL_BOT
const NS_CANVAS_Y = VINYL_BOT + NS_CANVAS_H / 2
const PANEL_T = 0.2                                 // vinyl / net panel thickness
const ENCL_W = NS2_X - NS1_X                        // 457.2
const ENCL_D = EW_S_Z - EW_N_Z                      // 1184.83
const ENCL_CX = (NS1_X + NS2_X) / 2, ENCL_CZ = (EW_N_Z + EW_S_Z) / 2
// North and south vinyl wrap 3 in past the east net plane onto the ends of the east net (west edge unchanged).
const NS_WRAP = 3 * IN
const NS_W = ENCL_W + NS_WRAP, NS_CX = ENCL_CX + NS_WRAP / 2
// turf runs from the west canvas plane to the east pegboard face, so it covers both sides of the net
const TURF_X1 = XE_IN - PEG_T
const TURF_W = TURF_X1 - NS1_X
const TURF_CX = (NS1_X + TURF_X1) / 2

// sump pit: NE corner of the turf area (batting cage), 12 in clear of the east (XE_OUT) and north (ZN_OUT) faces
const BASIN_D = 18 * IN                             // 45.72
const SUMP_X = XE_OUT - 12 * IN - BASIN_D / 2       // 571.5
const SUMP_Z = ZN_OUT + 12 * IN + BASIN_D / 2       // 73.66

const mk = (prefix, name, x, y, z, w, h, d, color, description, opacity) => ({
  item_name: `${prefix}${name}`,
  item_type: 8,
  model_url: `procedural:box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${color}${opacity != null ? ':' + opacity : ''}`,
  xpos: +x.toFixed(3), ypos: +y.toFixed(3), zpos: +z.toFixed(3), rotation: 0,
  scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description,
})

const ENC = 'Cage enclosure — '
// black square cable netting (cagenet / cagenetflat grid, 14 in openings); cord opacity (see-through)
const NET_OPACITY = 0.35
const mkNet = (name, x, y, z, url, description) => ({
  item_name: `${ENC}${name}`,
  item_type: 8,
  model_url: url,
  xpos: +x.toFixed(3), ypos: +y.toFixed(3), zpos: +z.toFixed(3), rotation: 0,
  scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false, description,
})

const items = [
  mk(ENC, 'vinyl mesh canvas, west side', NS1_X, CANVAS_Y, ENCL_CZ, PANEL_T, CANVAS_H, ENCL_D, '0a0a0a',
    'Vinyl mesh canvas, 4 in off the west wall. Top edge on the west 3/8 in cable (N–S 1).', 0.55),
  mk(ENC, 'vinyl mesh canvas, north side', NS_CX, NS_CANVAS_Y, EW_N_Z, NS_W, NS_CANVAS_H, PANEL_T, '0a0a0a',
    'Vinyl mesh canvas, 4 in off the north wall. Top edge on the north 3/8 in cable (E–W north).', 0.55),
  mk(ENC, 'vinyl mesh canvas, south side', NS_CX, NS_CANVAS_Y, EW_S_Z, NS_W, NS_CANVAS_H, PANEL_T, '0a0a0a',
    'Vinyl mesh canvas, 4 in off the south wall. Top edge on the south 3/8 in cable (E–W south).', 0.55),
  mkNet('net, east side', NS2_X, NET_Y, ENCL_CZ,
    `procedural:cagenet:2.00:${NET_H.toFixed(2)}:${ENCL_D.toFixed(2)}:0a0a0a:${NET_OPACITY}`,
    'Batting cage net, east side: black square cable netting. Top edge on the east 3/8 in cable (N–S 2).'),
  // ceiling net: E–W runs, hung between the two N–S cables (x 50.165 → 507.565) at cable height, spanning the full cage length between the E–W cables
  mkNet('ceiling net, E–W runs between N–S cables', ENCL_CX, ANCHOR_Y, ENCL_CZ,
    `procedural:cagenetflat:${ENCL_W.toFixed(2)}:2.00:${ENCL_D.toFixed(2)}:0a0a0a:${NET_OPACITY}`,
    'Ceiling net, E–W runs, black square cable netting, between the N–S 1 and N–S 2 cables at cable height (≈ 15 ft 0.1 in E–W × 38 ft 10.5 in N–S).'),
  mk(ENC, '5 mm turf', TURF_CX, FLOOR + TURF_T / 2, ENCL_CZ, TURF_W, TURF_T, ENCL_D, '3f7d3a',
    '5 mm artificial turf, batting cage: both sides of the east net (west canvas to the east pegboard face).'),
]

// sump basin: raised-rim pit (sumppit model), 18 in across and 18 in deep, standing on the cage floor
const SUMP_H = 6 * IN                               // raised rim: 6 in above the cage floor (was 18 in)
const sump = {
  item_name: 'Sump pit — basin (turf NE corner)',
  item_type: 8,
  model_url: `procedural:sumppit:${BASIN_D.toFixed(2)}:${SUMP_H.toFixed(2)}:${BASIN_D.toFixed(2)}:000000`,
  xpos: +SUMP_X.toFixed(3), ypos: +(FLOOR + SUMP_H / 2).toFixed(3), zpos: +SUMP_Z.toFixed(3), rotation: 0,
  scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false,
  description: 'Sump basin with raised rim, 18 in across, centre 12 in clear of the east and north concrete faces of the batting cage NE corner.',
}
items.push(sump)

// 12 ft x 6 ft hitting mat: 12 ft east-west (x), 6 ft north-south (z).
// Centred east-west on the play area; south (plate) edge 18 in north of the south canvas.
// Hitmat convention: WIDTH = x, DEPTH = z; pitcher toward −Z (north), plate toward +Z (south).
// Uses the existing VEVOR Baseball Hitting Mat model (legacy basement file: 365.76 x 3 x 182.88, b91c1c).
const FT12 = 12 * FT, FT6 = 6 * FT, MAT_H = 3
const MAT_SOUTH_Z = EW_S_Z - PANEL_T / 2 - 18 * IN // 1179.015: 18 in from the front (room) face of the south mesh
const MAT_Z = MAT_SOUTH_Z - FT6 / 2                // 1087.675
const MAT_WEST_X = NS1_X + PANEL_T / 2 + 18 * IN   // 95.985: west edge 18 in from the front (room) face of the west mesh
const MAT_X = MAT_WEST_X + FT12 / 2                // 278.865
items.push({
  item_name: 'VEVOR Baseball Hitting Mat',
  item_type: 8,
  model_url: `procedural:hitmat:${FT12.toFixed(2)}:${MAT_H.toFixed(2)}:${FT6.toFixed(2)}:b91c1c`,
  xpos: +MAT_X.toFixed(3), ypos: +(TURF_TOP + MAT_H / 2).toFixed(3), zpos: +MAT_Z.toFixed(3), rotation: 0,
  scale_x: 1, scale_y: 1, scale_z: 1, fixed: false, resizable: false,
  description: 'VEVOR baseball hitting mat, 12 ft x 6 ft: 12 ft across (x), 6 ft along the pitch line (z). West edge 18 in from the front face of the west vinyl mesh; south edge 18 in north of the south canvas.',
})

console.log(`canvas/net top y ${ANCHOR_Y.toFixed(3)}, turf top ${TURF_TOP}, panel height ${CANVAS_H.toFixed(3)}`)
console.log(`enclosure x ${NS1_X.toFixed(3)}–${NS2_X.toFixed(3)}, z ${EW_N_Z.toFixed(3)}–${EW_S_Z.toFixed(3)}`)
console.log(`sump centre x ${SUMP_X.toFixed(2)} z ${SUMP_Z.toFixed(2)} (east face ${XE_OUT}, north face ${ZN_OUT})`)
for (const it of items) console.log(it.item_name.padEnd(48), it.model_url.slice(0, 64).padEnd(66), 'x', it.xpos, 'y', it.ypos, 'z', it.zpos)

const isOurs = (n) => PREFIXES.some((p) => n.startsWith(p))

async function main() {
  const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
  const pr = r.project
  const others = pr.items.filter((i) => !isOurs(i.item_name))
  // sump must sit clear of existing items (footprint check, all heights)
  const sx0 = SUMP_X - BASIN_D / 2, sx1 = SUMP_X + BASIN_D / 2, sz0 = SUMP_Z - BASIN_D / 2, sz1 = SUMP_Z + BASIN_D / 2
  const clash = others.filter((o) => {
    const m = o.model_url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+)/)
    const w = m ? +m[1] : 60, d = m ? +m[3] : 60
    return o.xpos + w / 2 > sx0 && o.xpos - w / 2 < sx1 && o.zpos + d / 2 > sz0 && o.zpos - d / 2 < sz1
  }).map((o) => o.item_name)
  console.log('existing items under the sump footprint:', clash.length ? clash : 'none')
  if (!SAVE) { console.log('DRY RUN'); return }
  pr.items = others.concat(items)
  const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
  console.log('save', res.ok, res.error || '')
  const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
  console.log('verify enclosure+sump items', v.items.filter((i) => isOurs(i.item_name)).length, 'items', v.items.length, 'walls', v.floorplan.walls.length, 'entrances', v.entrances.length)
}
main()
