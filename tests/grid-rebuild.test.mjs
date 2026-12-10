// Regression test for TODO.md bug B2: changing the rows/cols controls used
// to rebuild gridSlicer.cellTypes from scratch, silently destroying manual
// gutter marks. rebuildGridStructureFromControls() now carries old marks
// proportionally onto the new grid.
//
// Run: node --test tests/grid-rebuild.test.mjs

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { installDomStub } from "./dom-stub.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");

// Must happen before app.js is imported: it queries the DOM at module scope.
const dom = installDomStub();

// Importable copy of app.js with CDN imports mapped to local stubs.
const appSource = readFileSync(path.join(repoRoot, "app.js"), "utf8")
  .replaceAll(
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs",
    "./stubs/pdfjs.mjs",
  )
  .replaceAll("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm", "./stubs/jszip.mjs");
assert.ok(appSource.includes("./stubs/pdfjs.mjs"), "pdfjs CDN import not found in app.js");
assert.ok(appSource.includes("./stubs/jszip.mjs"), "JSZip CDN import not found in app.js");

const appCopyPath = path.join(here, "app.grid-rebuild-copy.mjs");
writeFileSync(appCopyPath, appSource);
after(() => rmSync(appCopyPath, { force: true }));

const { __testHooks } = await import(appCopyPath);
const { state, els, rebuildGridStructureFromControls } = __testHooks;

function setupDuplexGrid(rows, cols, cellTypes) {
  const canvas = dom.createElement("canvas");
  canvas.width = 1224;
  canvas.height = 1584;
  state.workflowType = "duplex";
  state.pages = [
    {
      number: 1,
      widthPts: 612,
      heightPts: 792,
      canvas,
      cards: [],
      role: "front",
      pxPerPt: 2,
    },
  ];
  state.gridSlicer.active = true;
  state.gridSlicer.refPageIdx = 0;
  state.gridSlicer.boundsNorm = { x: 0, y: 0, w: 1, h: 1 };
  state.gridSlicer.xNorm = Array.from({ length: cols + 1 }, (_, i) => i / cols);
  state.gridSlicer.yNorm = Array.from({ length: rows + 1 }, (_, i) => i / rows);
  state.gridSlicer.cellTypes = cellTypes;
  els.gridRowsInput.value = String(rows);
  els.gridColsInput.value = String(cols);
}

function allCardGrid(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => "card"),
  );
}

test("unchanged rows/cols preserves gutter marks exactly", () => {
  const cellTypes = allCardGrid(3, 3);
  cellTypes[0][1] = "gutter";
  cellTypes[2][2] = "gutter";
  setupDuplexGrid(3, 3, cellTypes);

  const ok = rebuildGridStructureFromControls();
  assert.equal(ok, true);
  assert.equal(state.gridSlicer.cellTypes.length, 3);
  assert.equal(state.gridSlicer.cellTypes[0].length, 3);
  assert.equal(state.gridSlicer.cellTypes[0][1], "gutter", "mark at (0,1) was lost");
  assert.equal(state.gridSlicer.cellTypes[2][2], "gutter", "mark at (2,2) was lost");
  assert.equal(state.gridSlicer.cellTypes[1][1], "card");
});

test("column-count change carries gutter marks proportionally", () => {
  const cellTypes = allCardGrid(3, 3);
  cellTypes[0][1] = "gutter";
  setupDuplexGrid(3, 3, cellTypes);

  // The B2 repro: bumping the row control rebuilds the grid in place.
  els.gridRowsInput.value = "4";
  const ok = rebuildGridStructureFromControls();
  assert.equal(ok, true);
  assert.equal(state.gridSlicer.cellTypes.length, 4, "grid should have 4 rows now");
  for (let r = 0; r < 4; r += 1) {
    assert.equal(state.gridSlicer.cellTypes[r].length, 3);
    assert.equal(state.gridSlicer.cellTypes[r][0], "card");
    assert.equal(state.gridSlicer.cellTypes[r][2], "card");
  }
  // The old gutter at (0,1) maps proportionally onto new rows floor(r*3/4)=0,
  // i.e. new rows 0 and 1 keep the mark; rows 2-3 were unmarked before.
  assert.equal(state.gridSlicer.cellTypes[0][1], "gutter", "mark lost at row 0");
  assert.equal(state.gridSlicer.cellTypes[1][1], "gutter", "mark lost at row 1");
  assert.equal(state.gridSlicer.cellTypes[2][1], "card");
  assert.equal(state.gridSlicer.cellTypes[3][1], "card");
});

test("rebuild from an all-card grid stays all-card", () => {
  setupDuplexGrid(3, 3, allCardGrid(3, 3));
  els.gridColsInput.value = "2";

  const ok = rebuildGridStructureFromControls();
  assert.equal(ok, true);
  assert.equal(state.gridSlicer.cellTypes.length, 3);
  for (const row of state.gridSlicer.cellTypes) {
    assert.equal(row.length, 2);
    for (const cell of row) {
      assert.equal(cell, "card", "an unmarked grid must not gain gutters");
    }
  }
});