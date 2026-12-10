// Smoke test for the ZIP export path (bug #1: exportZip had no error
// handling, so any failure left the export button permanently disabled).
//
// Strategy: install minimal DOM stubs, rewrite app.js's CDN import URLs to
// local stubs, import the copy, and drive exportZip() through its public
// test hook.
//
// Run: node --test tests/export-zip.smoke.test.mjs

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { installDomStub } from "./dom-stub.mjs";
import JSZipStub from "./stubs/jszip.mjs";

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

const appCopyPath = path.join(here, "app.test-copy.mjs");
writeFileSync(appCopyPath, appSource);
after(() => rmSync(appCopyPath, { force: true }));

const { __testHooks } = await import(appCopyPath);
const { state, els, exportZip } = __testHooks;

function makeCard(label) {
  return {
    id: crypto.randomUUID(),
    x: 20,
    y: 20,
    w: 300,
    h: 420,
    label,
    source: "grid",
  };
}

function makePage({ number, role, cards }) {
  const canvas = dom.createElement("canvas");
  canvas.width = 1224;
  canvas.height = 1584;
  return { number, widthPts: 612, heightPts: 792, canvas, cards, role };
}

function resetExportControls() {
  els.sizePresetSelect.value = "native";
  els.singleBackToggle.checked = false;
  els.unitToggle.checked = false;
  state.exportRotation.front = 0;
  state.exportRotation.back = 0;
}

test("exportZip succeeds: files land in the ZIP and the UI reports ready", async () => {
  resetExportControls();
  state.pages = [
    makePage({ number: 1, role: "front", cards: [makeCard("front"), makeCard("front")] }),
    makePage({ number: 2, role: "back", cards: [makeCard("back"), makeCard("back")] }),
  ];

  await exportZip();

  const zip = JSZipStub.lastInstance;
  assert.ok(zip, "JSZip was never instantiated");
  const paths = zip.files.map((f) => f.path);
  assert.deepEqual(paths.filter((p) => p.startsWith("fronts/")), [
    "fronts/001_front.png",
    "fronts/002_front.png",
  ]);
  // The stub's getImageData returns uniform zeros, so both backs hash
  // identically and deduplication must collapse them to one file.
  assert.deepEqual(paths.filter((p) => p.startsWith("backs/")), ["backs/001_back.png"]);

  assert.equal(els.downloadLink.hidden, false);
  assert.equal(els.downloadLink.classList.contains("ready"), true);
  assert.ok(els.downloadLink.href, "download link has no href");
  assert.equal(els.exportBtn.disabled, false, "export button should be re-enabled after success");
  assert.equal(els.exportBtnLabel.textContent, "ZIP Ready");
  assert.equal(els.engineStatus.textContent, "ZIP ready");
});

test("exportZip failure recovers the UI (regression: bug #1)", async () => {
  resetExportControls();
  state.pages = [makePage({ number: 1, role: "front", cards: [makeCard("front")] })];
  dom.pngEncodeFails = true;

  try {
    // The bug: this rejected unhandled and never reached setBusy(false),
    // leaving the button disabled forever. Fixed behavior: resolve quietly
    // and report the failure through the status pill.
    await exportZip();
  } finally {
    dom.pngEncodeFails = false;
  }

  assert.equal(
    els.exportBtn.disabled,
    false,
    "export button must be re-enabled after a failed export",
  );
  assert.match(els.engineStatus.textContent, /failed/i, "status should report the failure");
  assert.equal(els.exportBtnLabel.textContent, "Build ZIP");
  assert.equal(
    els.exportBtn.classList.contains("in-progress"),
    false,
    "progress styling must be cleared after a failure",
  );
});

test("exportZip works again after a failed attempt", async () => {
  resetExportControls();
  state.pages = [makePage({ number: 1, role: "front", cards: [makeCard("front")] })];

  dom.pngEncodeFails = true;
  try {
    await exportZip();
  } finally {
    dom.pngEncodeFails = false;
  }

  await exportZip();

  const zip = JSZipStub.lastInstance;
  assert.deepEqual(
    zip.files.map((f) => f.path),
    ["fronts/001_front.png"],
  );
  assert.equal(els.exportBtn.disabled, false);
  assert.equal(els.exportBtnLabel.textContent, "ZIP Ready");
  assert.equal(els.engineStatus.textContent, "ZIP ready");
});

test("exportZip runs the rotation + preset + single-back paths end to end", async () => {
  resetExportControls();
  els.sizePresetSelect.value = "poker";
  els.singleBackToggle.checked = true;
  state.exportRotation.front = 90;
  state.exportRotation.back = 270;
  state.pages = [
    makePage({ number: 1, role: "front", cards: [makeCard("front"), makeCard("front")] }),
    makePage({ number: 2, role: "back", cards: [makeCard("back"), makeCard("back")] }),
  ];

  await exportZip();

  const zip = JSZipStub.lastInstance;
  assert.ok(zip, "JSZip was never instantiated");
  const paths = zip.files.map((f) => f.path);
  // Single-back mode replaces per-back deduplication with one best candidate.
  assert.deepEqual(paths, ["fronts/001_front.png", "fronts/002_front.png", "backs/001_back.png"]);
  assert.equal(els.exportBtn.disabled, false);
  assert.equal(els.exportBtnLabel.textContent, "ZIP Ready");
  assert.equal(els.engineStatus.textContent, "ZIP ready");
});