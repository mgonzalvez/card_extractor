# TODO — Known Bugs & Cleanup

Recorded from the 2026 code review of `app.js` / `index.html`. Bug #1
(export ZIP failure bricking the UI) was fixed earlier — see commit
"Fix stuck export UI on ZIP failure + add export smoke test" and
`tests/export-zip.smoke.test.mjs`.

**Status 2026-12-10: all items below are resolved.** See the resolution
notes per item and the 2026-12 milestone in `PROGRESS.md`.

## Open bugs

### B1. Unit toggle label never updates — ✅ fixed
- `els.unitLabel` was fetched but never written to.
- Resolution: `populateSizePresetOptions()` now sets
  `unitLabel.textContent` to "Units: Metric (mm)" / "Units: Imperial
  (inches)" on every toggle change (and on init).

### B2. Changing rows/cols silently destroys gutter markings — ✅ fixed
- Resolution: `rebuildGridStructureFromControls()` captures the previous
  `cellTypes` and passes them through `inheritCellTypeMarks()`, which
  carries each old gutter mark proportionally onto the rebuilt grid and
  unions it with freshly detected bands (auto-gutters are never lost).
  The duplex workflow tip was updated to match the new in-place behavior.
- Regression coverage: `tests/grid-rebuild.test.mjs` (exact preservation,
  proportional carry on count change, no phantom gutters on a clean grid).

### B3. Gutterfold gutter marks are one-way — ✅ fixed
- Resolution: the canvas pointerdown handler now toggles gutter ↔ card in
  both workflows (`currentType === "gutter" ? "card" : "gutter"`).

### B4. `activeLine` highlight persists after a drag — ✅ fixed
- Resolution: `pointerup` and `pointercancel` both clear
  `state.gridSlicer.activeLine`.

### B5. Rows/cols label says "lines" but values are region counts — ✅ fixed
- Resolution: duplex labels now read "Grid row regions" / "Grid column
  regions" (in both `applyWorkflowDefaults()` and `index.html`), and the
  meaningless `0` option was dropped from both selects.

## Dead / misleading code

### D1. No-op relabel loop in `applyWorkflowDefaults()` — ✅ fixed
- Implemented the apparent intent: switching to gutterfold now resets card
  labels to `"front"` (labels are recomputed from column roles when the
  grid is applied).

### D2. Unused `useMetric` in `exportZip()` — ✅ removed

### D3. `card.rotation` machinery is unreachable — ✅ removed
- `makeCard()` no longer sets `rotation`, and the per-card rotation branch
  in `cropCardToCanvas()` is gone. Global `exportRotation` remains the only
  orientation mechanism.

### D4. Docs reference directories that don't exist — ✅ fixed
- `samples/` and `sample output/` now exist in the repo, each with a
  README explaining that the actual PDFs/reference outputs are local-only
  and not committed.

## Minor / edge cases

- **M1. Inclusive bounds in `hitTestBandToggle()`** — ✅ fixed: the upper
  edge of each cell is now exclusive, so a click exactly on a divider no
  longer resolves to the cell on its left/above.
- **M2. `selectionReadout` shows "Step 4" after `loadPdf()`** — ✅ fixed:
  `drawCurrentPage()` now shows the Step 2 bounds-drawing guidance while a
  document is loaded but no grid exists yet.
- **M3. Stale download link during a ZIP rebuild** — ✅ fixed:
  `exportZip()` hides the download link and drops the `ready` class at the
  start of every build; it reappears only when the new ZIP is ready.
- **M4. `setZipProgress()` missing null guard** — ✅ fixed: uses
  `els.exportBtn?.classList` like its siblings.
- **M5. Back deduplication hash can collapse similar backs** — ✅
  documented: the export panel copy now explains that backs are compared
  with a lightweight brightness-signature hash. (Heuristic remains by
  design.)
- **M6. Odd-page duplex documents label every page "front"** — intended
  behavior, no code change. With B2/B3 fixed, per-page role and cell-mark
  corrections are now non-destructive, so the manual fix-up path is safe.

## Follow-ups completed alongside the fixes

- Extended `tests/export-zip.smoke.test.mjs` to cover the rotation,
  preset-resize, and single-back export paths (PROGRESS.md P1 item).

Remaining open work lives in `PROGRESS.md` → Follow-up Priorities
(large-PDF memory testing, touch hit-target tuning, unused legacy helper
removal, `POINTS_PER_IN` constant, second-PDF loading decision).