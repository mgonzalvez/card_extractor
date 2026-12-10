// Local stand-in for the pdfjs-dist CDN module. The export smoke test never
// loads a PDF, so only the module surface touched at import time is provided.

export const GlobalWorkerOptions = {};

export async function getDocument() {
  throw new Error("pdfjs stub: getDocument() should not be called in the export smoke test");
}

export default { GlobalWorkerOptions, getDocument };