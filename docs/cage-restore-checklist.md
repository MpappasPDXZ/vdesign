# Batting cage — put back after framing snapshots

Removed from the `2713-S-224th` / basement plan so the framing can be photographed. Each item has a backup copy in `docs/`. Re-add through `POST /api/plans` (merge) — see `.cursor/rules/item-additions.mdc`.

- [ ] **Turf floor finish** — `docs/turf-floor-finish-backup.json`. Re-add to `floorFinishes`. The `rectCm` was set to the interior (x 30.48 to 649.8, z 20.32 to 1244.52). Check it against the final framing and the roll length (the interior is about 40′ 2″ long).
- [ ] **Vinyl mesh** — `Cage Mesh — North / West / South` (3 items) in `docs/cage-mesh-netting-backup.json`. The old positions were placed against the old wall faces. Place them fresh against the finished framing, not at the saved coordinates.
- [ ] **Netting** — `Cage Netting — East` (1 item, `procedural:cagenet`) in `docs/cage-mesh-netting-backup.json`. Same: place it fresh at the proper coordinates.
- [ ] **PLYO WALL Elite** — `docs/plyo-wall-backup.json`. The old model is not accurate (73×55 pad, frame 90×63×55). Remodel it from the manufacturer dimensions before putting it back. It was at x 500, z 980, facing west.

- [ ] **Cage contents** — all 8 items in `docs/cage-contents-backup.json`:
  - [ ] L-Screen (RH pitcher) — x 300, z 280
  - [ ] Pitching Rubber — x 328, z 200, floor level
  - [ ] VEVOR Baseball Hitting Mat — x 280, z 1085
  - [ ] Tanner Tee and Tanner Tee 2 — x 554, z 1047 and 1117
  - [ ] Scheels Ball Bucket and Ball Bucket 2 — x 562, z 1077 and 1172
  - [ ] Wall Bat Rack (W17 cage) — x 615, z 1191, against the east wall's south section (wall 17). Re-check against the final framing; its depth is 8″.

Not removed: framing plates (`Cage frame — …`), wall skirts, stair pocket and stairs, turf closet cabinets.
