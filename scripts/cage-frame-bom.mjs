#!/usr/bin/env node
// Bill of material for the batting-cage framing. Reads the saved basement plan and derives
// counts from the consolidated framing items (procedural:studwall / joistdeck / box, see
// scripts/cage-framing-build.mjs and ProceduralLoader). Writes docs/cage-framing-bom.md.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const API = 'http://localhost:3000/api/plans?latest=1&slug=2713-S-224th&level=basement'
const OUT = new URL('../docs/cage-framing-bom.md', import.meta.url).pathname
const PREFIX = 'Cage frame — '
const CM_IN = 1 / 2.54
const T_LUMBER = 3.81            // 1½in (2x actual)
const SHEET = [122, 244]         // 4x8 sheet, cm
const BATT_L = 47 * 2.54         // Rockwool Safe'n'Sound batt length (47in)
const SPACING = 40.64            // 16in o.c. joists
const LIGHT_LM = 4000            // Sunco SKL-BPL14-TCP40W-CCT-B, 4000 lm
const CAGE_FT2 = 748             // ~18.9 × 39.6 ft ceiling
const KERF_IN = 0.125
const LUMBER_STOCK = [96, 120, 144, 192, 240]  // 8', 10', 12', 16', 20' (inches)

const inch = (cm) => Math.round(cm * CM_IN * 8) / 8
const fmtFtIn = (cm) => {
  const i = inch(cm)
  const ft = Math.floor(i / 12)
  return `${ft}'-${i - ft * 12}"`
}

// same stud/joist placement rules as buildStudWallGeometry / buildJoistDeckGeometry
function placements(len, spacing) {
  const first = -len / 2 + T_LUMBER / 2
  const last = len / 2 - T_LUMBER / 2
  const xs = []
  for (let x = first; x <= last + 1e-6; x += spacing) xs.push(x)
  if (xs.length === 0 || last - xs[xs.length - 1] > 1e-3) xs.push(last)
  return xs
}

// Rockwool batts per stud bay: the 8 ft blocking splits each bay into a lower and an upper section
function battsPerBay(H, blockY) {
  if (blockY > 0) {
    const lower = (blockY - T_LUMBER / 2) - T_LUMBER
    const upper = (H - 2 * T_LUMBER) - (blockY + T_LUMBER / 2)
    return Math.ceil(lower / BATT_L) + Math.ceil(upper / BATT_L)
  }
  return Math.ceil((H - 3 * T_LUMBER) / BATT_L)
}

const lumber = [] // { label, lengthIn }
const addLumber = (label, cm, n = 1) => { for (let i = 0; i < n; i++) lumber.push({ label, lengthIn: inch(cm) }) }
const sheets = []  // { label, n }
const batts = { wall3: 0, ceiling6: 0 }
let lightCount = 0
const ceilBox = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }  // bounding box of the ceiling pegboard pieces
const rows = []

function packBoards(pieces) {
  // first-fit decreasing per stock length, kerf included; pieces over the longest stock are split
  const out = {}
  const groups = {}
  for (const p of pieces) {
    let len = p.lengthIn
    while (len > LUMBER_STOCK[LUMBER_STOCK.length - 1]) {
      const cut = LUMBER_STOCK[LUMBER_STOCK.length - 1]
      ;(groups[cut] ||= []).push({ label: p.label, lengthIn: cut })
      len -= cut
    }
    const stock = LUMBER_STOCK.find((s) => s >= len)
    ;(groups[stock] ||= []).push({ label: p.label, lengthIn: len })
  }
  for (const [stock, list] of Object.entries(groups)) {
    const S = Number(stock)
    const bins = []
    for (const p of list.sort((a, b) => b.lengthIn - a.lengthIn)) {
      const bin = bins.find((b) => b.used + p.lengthIn + KERF_IN <= S)
      if (bin) { bin.used += p.lengthIn + KERF_IN; bin.pieces.push(p) } else bins.push({ used: p.lengthIn + KERF_IN, pieces: [p] })
    }
    out[S] = bins
  }
  return out
}

const sheetCount = (L, H) => Math.ceil(L / SHEET[0]) * Math.ceil(H / SHEET[1]) // vertical 4x8, 8' high
const sheetCountFloor = (L, W) => Math.min(
  Math.ceil(L / SHEET[0]) * Math.ceil(W / SHEET[1]),
  Math.ceil(L / SHEET[1]) * Math.ceil(W / SHEET[0]),
)

async function main() {
  const r = await (await fetch(API)).json()
  const items = r.project.items.filter((i) => i.item_name.startsWith(PREFIX))
  for (const it of items) {
    const role = it.item_name.slice(PREFIX.length)
    const url = it.model_url
    let m
    if ((m = url.match(/^procedural:studwall:([\d.]+):([\d.]+):([\d.]+):([\d.]+)/))) {
      const len = +m[1], H = +m[2], sp = +m[3], blockY = +m[4]
      const xs = placements(len, sp)
      const bays = xs.length - 1
      addLumber(`2x4 plate — ${role}`, len, 3)           // bottom + double top plate
      addLumber(`2x4 stud — ${role}`, H - 3 * T_LUMBER, xs.length)
      if (blockY > 0) for (let i = 0; i + 1 < xs.length; i++) {
        const gap = xs[i + 1] - xs[i] - T_LUMBER
        if (gap > 1e-3) addLumber(`2x4 blocking — ${role}`, gap)
      }
      batts.wall3 += bays * battsPerBay(H, blockY)
      rows.push([role, 'stud wall', `${(len * CM_IN / 12).toFixed(1)} ft run`, `${xs.length} studs @16 o.c. + 3 plates + ${xs.length - 1} blocks; ${bays} bays of 3in Rockwool`])
    } else if ((m = url.match(/^procedural:joistdeck:([\d.]+):([\d.]+):([\d.]+):([\d.]+)/))) {
      const len = +m[1], span = +m[2], sp = +m[4]
      const zs = placements(span, sp)
      addLumber(`2x8 joist — ${role}`, len, zs.length)
      rows.push([role, 'joists', `${fmtFtIn(len)} clear span`, `${zs.length} joists @16 o.c. across ${fmtFtIn(span)}; 6in Rockwool in the bays (see batt strips)`])
    } else if ((m = url.match(/^procedural:box:([\d.]+):([\d.]+):([\d.]+):([\dA-Fa-f]+)$/))) {
      const [w, h, d] = [+m[1], +m[2], +m[3]]
      if (/^Rockwool 6in/.test(role)) {
        // ceiling strips run E-W (along the joists): each strip is cut into batts per bay it crosses
        batts.ceiling6 += Math.ceil(w / BATT_L) * Math.max(1, Math.round(d / SPACING))
        continue
      }
      if (/^Rockwool/.test(role)) continue              // wall batts counted from the stud runs above
      if (/pegboard/i.test(role) && /ceiling/i.test(role)) {
        ceilBox.x0 = Math.min(ceilBox.x0, it.xpos - w / 2); ceilBox.x1 = Math.max(ceilBox.x1, it.xpos + w / 2)
        ceilBox.z0 = Math.min(ceilBox.z0, it.zpos - d / 2); ceilBox.z1 = Math.max(ceilBox.z1, it.zpos + d / 2)
      } else if (/pegboard/i.test(role)) {
        sheets.push({ label: role, n: sheetCount(Math.max(w, d), h) })
      } else if (/^Light/.test(role)) {
        lightCount++
      } else if (role.startsWith('Stair opening header')) {
        addLumber('2x8 header (double, built-up)', d, 2)
        rows.push([role, 'header', `${fmtFtIn(d)} long, nonbearing`, 'built-up 2x8 pair, 3.5in wide'])
      }
    }
  }

  if (ceilBox.x1 > ceilBox.x0) {
    // sheets are laid out over the whole ceiling; the lens cut-outs don't change the count
        sheets.push({ label: 'Perforated pegboard — ceiling (cut around the fixtures)', n: sheetCountFloor(ceilBox.z1 - ceilBox.z0, ceilBox.x1 - ceilBox.x0) })
  }
  const boardsByStock = packBoards(lumber)
  const byLabel = {}
  for (const p of lumber) byLabel[p.label] = (byLabel[p.label] || 0) + 1
  const stockRows = []
  let totalBoards = 0
  for (const [stock, bins] of Object.entries(boardsByStock)) {
    totalBoards += bins.length
    stockRows.push(`| ${(stock / 12).toFixed(0)}' | ${bins.length} |`)
  }
  const sumPrefix = (prefix) => Object.entries(byLabel).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]) => s + v, 0)
  const pegWall = sheets.filter((s) => !/ceiling/i.test(s.label))
  const pegCeil = sheets.filter((s) => /ceiling/i.test(s.label))
  const sum = (a) => a.reduce((s, x) => s + x.n, 0)

  const lines = []
  lines.push('# Batting cage framing — bill of material')
  lines.push('')
  lines.push(`Generated by \`scripts/cage-frame-bom.mjs\` from the basement plan (${items.length} framing items). Counts are layout estimates; add ~10% waste on sheets, batts, and lumber for cuts.`)
  lines.push('')
  lines.push('Acoustic stack, room side → out: 1/4 in perforated pegboard | Rockwool | concrete (walls); 1/4 in perforated pegboard | 6 in Rockwool in 2x8 joist bays | hollow-core (ceiling).')
  lines.push('')
  lines.push('## Framing runs')
  lines.push('')
  lines.push('| Run | Type | Size | Pieces |')
  lines.push('|---|---|---|---|')
  for (const r2 of rows) lines.push(`| ${r2.join(' | ')} |`)
  lines.push('')
  lines.push('## Lumber — cut list (SPF, 16 in o.c.)')
  lines.push('')
  lines.push('| Piece | Count |')
  lines.push('|---|---|')
  lines.push(`| Studs (2x4) | ${sumPrefix('2x4 stud')} |`)
  lines.push(`| Plates (2x4) | ${sumPrefix('2x4 plate')} |`)
  lines.push(`| Blocking (2x4) | ${sumPrefix('2x4 blocking')} |`)
  lines.push(`| Ceiling joists (2x8) | ${sumPrefix('2x8 joist')} |`)
  lines.push(`| Stair header (2x8) | ${sumPrefix('2x8 header')} |`)
  lines.push('')
  lines.push('Stock boards (first-fit by cut, kerf 1/8 in):')
  lines.push('')
  lines.push('| Stock | Boards |')
  lines.push('|---|---|')
  lines.push(...stockRows)
  lines.push(`| **total** | **${totalBoards}** |`)
  lines.push('')
  lines.push('## Rockwool — batts (Safe\'n\'Sound, 15¼ × 47 in)')
  lines.push('')
  lines.push('| Location | Thickness | Pieces | Note |')
  lines.push('|---|---|---|---|')
  lines.push(`| Stud bays (walls) | 3 in | ${batts.wall3} | cut around the 8 ft blocking; 3 in is the 16 in-o.c. wood-stud SKU |`)
  lines.push(`| Joist bays (ceiling) | 6 in | ${batts.ceiling6} | cut around each fixture (fixture + 3 in clearance, full bay width); ~${Math.ceil(batts.ceiling6 / 6)} six-packs (6 pieces each, 29.8 sq ft) |`)
  lines.push('')
  lines.push('## Perforated pegboard — walls, 4×8 sheets (1/4 in tempered hardboard, 1/4 in holes on 1/2 in grid, ~20% open)')
  lines.push('')
  lines.push('| Area | Sheets |')
  lines.push('|---|---|')
  for (const s of pegWall) lines.push(`| ${s.label} | ${s.n} |`)
  lines.push(`| **total** | **${sum(pegWall)}** |`)
  lines.push('')
  lines.push('## Perforated pegboard — ceiling, 4×8 sheets')
  lines.push('')
  lines.push('| Area | Sheets |')
  lines.push('|---|---|')
  for (const s of pegCeil) lines.push(`| ${s.label} | ${s.n} |`)
  lines.push(`| **total** | **${sum(pegCeil)}** |`)
  lines.push('')
  lines.push('## Lighting')
  lines.push('')
  lines.push('| Item | Count | Lumens each | Total lumens | Spec |')
  lines.push('|---|---|---|---|---|')
  const totalLm = lightCount * LIGHT_LM
  const fc = (totalLm * 0.55 * 0.8) / CAGE_FT2
  lines.push(`| 4 ft slim LED, recessed in joist bay | ${lightCount} | ${LIGHT_LM.toLocaleString('en-US')} | ${totalLm.toLocaleString('en-US')} | Sunco SKL-BPL14-TCP40W-CCT-B + 4 ft flange kit; 5000K selectable; CRI 80+ (90+ option not yet chosen); damp; 3 in insulation clearance |`)
  lines.push('')
  lines.push(`Target 40 fc maintained over ~${CAGE_FT2} sq ft: needs ≈ 40 × ${CAGE_FT2} ÷ (CU 0.55 × LLF 0.8) ≈ 68,000 lm (17 fixtures at 4,000 lm). Delivered with ${lightCount}: ${totalLm.toLocaleString('en-US')} lm → ≈ ${fc.toFixed(0)} fc average. CU is an assumption for an absorptive pegboard ceiling; confirm with a photometric layout.`)
  lines.push('')
  lines.push(`Layout: ${lightCount} fixtures, 4 ft each, running E–W parallel to the joists, recessed in the 2x8 joist bays. Two columns at ¼ and ¾ of the cage width (about 5.4 ft clear down the centre over the pitch lane), nine rows about 4.4 ft apart. Lens flush with the pegboard underside; body sits above the pegboard in the bay.`)
  lines.push('')
  lines.push('Insulation: a non-IC housing needs 3 in of clearance, so the 6 in Rockwool is cut back around each fixture (about 8 sq m of batt removed). An IC-rated fixture would let the batt sit against it and recover that area.')
  lines.push('')
  lines.push('## Not yet modelled')
  lines.push('')
  lines.push('- Pegboard hole pattern selected: 1/4 in holes on 1/2 in grid (~20% open), custom order. Get vendor quote and confirm NRC with the Rockwool assembly.')
  lines.push('- Joist hangers / hollow-core anchors and joist-to-wall connection hardware (count TBD once the connection detail is chosen).')
  lines.push('- Fasteners for pegboard, batts retention (wire supports if needed), and stud-to-plate nails.')
  lines.push('')

  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, lines.join('\n'))
  console.log(`wrote ${OUT}`)
  console.log(`rockwool: ${batts.wall3} × 3in wall pieces, ${batts.ceiling6} × 6in ceiling pieces`)
  console.log(`pegboard: ${sum(pegWall)} wall sheets, ${sum(pegCeil)} ceiling sheets`)
  console.log(`lights: ${lightCount} × 4 ft LED`)
}

main().catch((e) => { console.error(e); process.exit(1) })
