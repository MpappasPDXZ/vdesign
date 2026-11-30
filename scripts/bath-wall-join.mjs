// Closes the basement bathroom so the room finder sees it as its own room.
// Splits wall #15 (cage east / party wall) at the bathroom's north and void-north lines and
// joins the bathroom walls to those split points. Appends the two new wall pieces so existing
// badges (walls[N-1]) do not change. Dry run unless --save.
const B = 'http://localhost:3000/api/plans'
const SAVE = process.argv.includes('--save')

const r = await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()
const pr = r.project
const C = pr.floorplan.corners
const W = pr.floorplan.walls

const find = (name) => { const i = W.findIndex((w) => w.name === name); if (i < 0) throw new Error('missing ' + name); return i }
const iWall15 = find('basement #15 east wall (continuous, party)')
const iNorth = find('basement #43')                 // y 718.31, x 971.55 → 655.32
const iVoidNorth = find('bath void north (shower south)') // y 853.95, x 655.32 → 756.92
const iVoidSouth = find('bath void south')          // y 886.97, x 624.84 → 756.92
const cornerKey = (x, y) => { const k = Object.keys(C).find((k) => Math.abs(C[k].x - x) < 0.05 && Math.abs(C[k].y - y) < 0.05); if (!k) throw new Error(`no corner ${x},${y}`); return k }

const W15 = W[iWall15]
const south15 = W15.corner2                          // (640.08, 886.968)
const north15 = W15.corner1                          // (640.08, 10.16)
const Y_NORTH = 718.312, Y_VOID = 853.95, X_WEST = 640.08

// new corners on wall #15's centreline
const idA = crypto.randomUUID(), idB = crypto.randomUUID()
const orphanNorth = cornerKey(655.32, Y_NORTH)
const orphanVoid = cornerKey(655.32, Y_VOID)
const orphanVoidSW = cornerKey(624.84, 886.97)

console.log('wall15 idx', iWall15, 'north', iNorth, 'voidN', iVoidNorth, 'voidS', iVoidSouth)
console.log('orphans', orphanNorth, orphanVoid, orphanVoidSW)

const dry = () => {
  // planned changes
  const planC = { ...C }
  planC[idA] = { x: X_WEST, y: Y_NORTH }
  planC[idB] = { x: X_WEST, y: Y_VOID }
  const planW = W.map((w) => ({ ...w }))
  planW[iWall15] = { ...W15, corner2: idA, name: 'basement #15 east wall (continuous, party)' }
  planW.push({ ...W15, corner1: idA, corner2: idB, name: 'basement #15 east wall — bath west (split)', num: undefined })
  planW.push({ ...W15, corner1: idB, corner2: south15, name: 'basement #15 east wall — void west (split)', num: undefined })
  planW[iNorth] = { ...W[iNorth], corner2: idA }
  planW[iVoidNorth] = { ...W[iVoidNorth], corner1: idB }
  planW[iVoidSouth] = { ...W[iVoidSouth], corner1: south15 }
  for (const k of [orphanNorth, orphanVoid, orphanVoidSW]) delete planC[k]
  // every wall endpoint must exist; count refs to the new corners
  const bad = planW.flatMap((w, i) => [w.corner1, w.corner2].filter((c) => !(c in planC)).map((c) => [i, c]))
  if (bad.length) throw new Error('dangling refs ' + JSON.stringify(bad))
  const refs = (k) => planW.filter((w) => w.corner1 === k || w.corner2 === k).length
  console.log('refs A', refs(idA), 'B', refs(idB), 'south15', refs(south15), 'walls', planW.length, 'corners', Object.keys(planC).length)
  return { planC, planW }
}

const { planC, planW } = dry()
if (!SAVE) { console.log('DRY RUN'); process.exit(0) }

pr.floorplan.corners = planC
pr.floorplan.walls = planW
const res = await (await fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: pr, name: '2713-S-224th', levelId: 'basement', baseMtimeMs: r.mtimeMs, merge: true }) })).json()
console.log('save', res.ok, res.error || '', res.merged ?? '', res.mergeNotes ?? '')
const v = (await (await fetch(B + '?latest=1&slug=2713-S-224th&level=basement')).json()).project
console.log('verify walls', v.floorplan.walls.length, 'corners', Object.keys(v.floorplan.corners).length, 'items', v.items.length, 'entrances', v.entrances.length, 'areas', v.areas.length)
