// Minimal browser DOM/canvas stubs so app.js can be imported and exercised
// under Node for the export smoke test. Intentionally tiny: it only supports
// what the export path touches.

class StubClassList {
  constructor() {
    this.set = new Set();
  }
  add(...names) {
    for (const n of names) this.set.add(n);
  }
  remove(...names) {
    for (const n of names) this.set.delete(n);
  }
  toggle(name, force) {
    const on = force === undefined ? !this.set.has(name) : !!force;
    if (on) this.set.add(name);
    else this.set.delete(name);
    return on;
  }
  contains(name) {
    return this.set.has(name);
  }
}

class StubElement {
  constructor(tag = "div") {
    this.tagName = String(tag).toUpperCase();
    this.style = {};
    this.dataset = {};
    this.classList = new StubClassList();
    this.listeners = {};
    this.children = [];
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.value = undefined;
    this.textContent = "";
    this.innerHTML = "";
    this.title = "";
    this.open = false;
    this.href = "";
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener() {}
  setAttribute() {}
  getAttribute() {
    return null;
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  append(...children) {
    this.children.push(...children);
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  contains() {
    return false;
  }
  focus() {}
  setPointerCapture() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.width || 300, height: this.height || 400 };
  }
  get parentElement() {
    if (!this._parent) {
      this._parent = new StubElement("div");
      this._parent.clientWidth = 800;
      this._parent.clientHeight = 600;
      this._parent.scrollWidth = 800;
      this._parent.scrollHeight = 600;
    }
    return this._parent;
  }
}

let canvasSerial = 0;

class StubCtx {
  constructor(canvas) {
    this.canvas = canvas;
  }
  // No-op 2D drawing surface.
  clearRect() {}
  fillRect() {}
  strokeRect() {}
  drawImage() {}
  beginPath() {}
  arc() {}
  fill() {}
  stroke() {}
  moveTo() {}
  lineTo() {}
  setLineDash() {}
  fillText() {}
  save() {}
  restore() {}
  translate() {}
  rotate() {}
  closePath() {}
  rect() {}
  clip() {}
  measureText() {
    return { width: 0 };
  }
  getImageData(x, y, w, h) {
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }
}

class StubCanvas extends StubElement {
  constructor() {
    super("canvas");
    this.serial = ++canvasSerial;
    this.width = 300;
    this.height = 150;
    this._ctx = null;
  }
  getContext() {
    if (!this._ctx) this._ctx = new StubCtx(this);
    return this._ctx;
  }
  toBlob(callback) {
    // Failure injection used by the bug-#1 regression test.
    if (globalThis.__pngEncodeFails) {
      callback(null);
      return;
    }
    callback(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
  }
}

export function installDomStub() {
  const elements = new Map();
  const doc = {
    documentElement: { dataset: {}, style: {} },
    body: new StubElement("body"),
    addEventListener() {},
    removeEventListener() {},
    createElement(tag) {
      return tag === "canvas" ? new StubCanvas() : new StubElement(tag);
    },
    querySelector(sel) {
      if (!elements.has(sel)) {
        elements.set(sel, /canvas$/.test(sel) ? new StubCanvas() : new StubElement());
      }
      return elements.get(sel);
    },
  };
  const win = {
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false }),
    innerWidth: 1280,
  };

  globalThis.document = doc;
  globalThis.window = win;
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };
  globalThis.getComputedStyle = () => ({ paddingLeft: "0px", paddingRight: "0px" });
  if (typeof URL.createObjectURL !== "function") {
    URL.createObjectURL = () => "blob:stub";
    URL.revokeObjectURL = () => {};
  }

  return {
    elements,
    createElement: (tag) => doc.createElement(tag),
    get pngEncodeFails() {
      return !!globalThis.__pngEncodeFails;
    },
    set pngEncodeFails(value) {
      globalThis.__pngEncodeFails = !!value;
    },
  };
}