// Local stand-in for the JSZip CDN module. Records added files so the smoke
// test can assert archive contents without real compression.

class StubFolder {
  constructor(zip, name) {
    this.zip = zip;
    this.name = name;
  }
  file(path, data) {
    this.zip.files.push({ path: this.name + "/" + path, data });
  }
}

export default class JSZipStub {
  static lastInstance = null;

  constructor() {
    this.files = [];
    JSZipStub.lastInstance = this;
  }

  folder(name) {
    return new StubFolder(this, name);
  }

  async generateAsync(_options, onProgress) {
    if (typeof onProgress === "function") onProgress({ percent: 100 });
    return new Blob([new Uint8Array([0x50, 0x4b, 0x05, 0x06])], { type: "application/zip" });
  }
}