# TODO — Known Bugs & Cleanup

Recorded from the 2026 code review of `app.js` / `index.html`. Bug #1
(export ZIP failure bricking the UI) is **fixed** — see commit
"Fix stuck export UI on ZIP failure + add export smoke test" and
`tests/export-zip.smoke.test.mjs`. Items below are still open, ordered
by suggested priority.

## Open bugs

### B1. Unit toggle label never updates
- `els.unitLabel` is fetched in `app.js` but never written to. After
  flipping the toggle to metric, the label still reads
  "Units: Imperial (inches)" while the preset dropdown shows mm.
- Fix: update `unitLabel.textContent` in the `#unit-toggle` change
  handler (or in `populateSizePresetOptions()`).

### B2. Changing rows/cols silently destroys gutter markings
- Rows/cols selects fire `input` → `refreshGridPreview({ rebuildStructure: true })`
  → `rebuildGridStructureFromControls()` → `applyGutterfoldAutoBands()`,
  which rebuilds `gridSlicer.cellTypes` from scratch. Manual gutter marks
  are lost with no warning.
- The workflow tip tells users to "Start Over Grid and redraw", but the
  controls rebuild in place instead — behavior contradicts the guidance.
- Fix: preserve `cellTypes` across rebuilds when the line count is
  unchanged, or at least warn before discarding marks.

### B3. Gutterfold gutter marks are one-way
- In the canvas pointerdown handler:
  `const nextType = isGutterfoldMode() ? "gutter" : (...)`.
- In gutterfold mode a mis-click permanently marks a cell as GUTTER with
  no toggle back (except a full rebuild, which B2 makes destructive).
  Duplex mode toggles correctly.
- Fix: make gutterfold clicks toggle gutter ↔ card like duplex.

### B4. `activeLine` highlight persists after a drag
- `pointerdown` sets `state.gridSlicer.activeLine`; `pointerup` and
  `pointercancel` clear `dragState` but never `activeLine`.
- `drawGridOverlay` keeps rendering the last-dragged divider in the fat
  "active" style with enlarged handles until the user clicks empty canvas.
- Fix: clear `gridSlicer.activeLine` in both `pointerup` and
  `pointercancel`.

### B5. Rows/cols label says "lines" but values are region counts
- `createGridLinesWithinBounds()` divides bounds by the input value, so
  the value is a cell/region count. Duplex labels it "Grid row lines" /
  "Grid column lines" (gutterfold correctly says "regions").
- Both selects also offer a `0` option that just lands on the
  "must be at least 1" error path.
- Fix: rename duplex labels to "regions" (or invert the semantics) and
  drop the `0` options.

## Dead / misleading code

### D1. No-op relabel loop in `applyWorkflowDefaults()`
- `card.label = card.label === "back" ? "back" : "front"` is an identity
  transform. If the intent was to reset gutterfold labels on workflow
  switch, it fails. Remove or implement.

### D2. Unused `useMetric` in `exportZip()`
- Declared, never read (the real use is in `populateSizePresetOptions()`).
  Remove.

### D3. `card.rotation` machinery is unreachable
- `makeCard` hardcodes `rotation: 0` and nothing mutates it, so the
  per-card rotation branch in `cropCardToCanvas()` is dead code. Global
  `exportRotation` handles orientation. Remove (not currently listed in
  PROGRESS.md's legacy-helpers note).

### D4. Docs reference directories that don't exist
- `README.md` and `AGENTS.md` cite `samples/` and `sample output/` for
  acceptance testing; neither exists in the repo. Restore the folders or
  fix the references.

## Minor / edge cases

- **M1.** `hitTestBandToggle()` uses inclusive bounds on both edges — a
  click exactly on a divider resolves to the left/upper cell.
- **M2.** After `loadPdf()`, `selectionReadout` shows "Step 4: Apply the
  grid…" even though no grid exists; it only becomes "Step 2" after the
  first canvas click (which silently starts bounds drawing).
- **M3.** During a ZIP rebuild, the old blob URL stays as the download
  link `href` until the new one is ready — a stale download is possible
  mid-build.
- **M4.** `setZipProgress()` touches `els.exportBtn.classList` without a
  null guard while sibling functions all guard it.
- **M5.** Back deduplication uses a 16×16 mean-luminance threshold hash —
  genuinely different backs with similar averages can collapse. Heuristic
  by design, but worth documenting in the UI where users see
  "lossless PNG export" messaging.
- **M6.** Odd-page duplex documents label every page "front"
  (`pageRoleByIndex`) — intended, but combined with B3-style one-way
  editing it means back pages must be fixed one-by-one via the role
  select.

## Suggested grouping for fixes

1. B1 + B4 + M4 — trivial, low-risk, one pass.
2. B3 — one-line toggle change, verify with gutterfold samples.
3. B2 — needs a decision on preservation semantics; add test coverage
   in the style of `tests/export-zip.smoke.test.mjs`.
4. B5 + D1–D4 — cleanup/docs pass.