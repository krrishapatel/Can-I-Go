// Reads scanned pages and photos of a syllabus on the student's own device, with Tesseract. Nothing is uploaded.
// It's only downloaded when a file needs it, since it's about 7 MB.
import Tesseract from "./vendor/ocr/tesseract.esm.min.js";
const at = (f) => new URL(`./vendor/ocr/${f}`, import.meta.url).href.replace(/\/$/, "");
let ready = null;
const worker = () => (ready ??= Tesseract.createWorker("eng", 1, { workerPath: at("worker.min.js"), corePath: at(""), langPath: at(""), workerBlobURL: false, gzip: true }).catch((e) => { ready = null; throw e; }));

/** @param image a canvas, or a picture file */
export async function imageText(image) {
  const { data } = await (await worker()).recognize(image);
  return tidy(data.text);
}
export async function stop() { const w = ready; ready = null; if (w) (await w).terminate(); }

// The mix-ups scans make most, fixed only where the meaning is clear.
export const tidy = (t) => t
  .replace(/(?<=\d)[oO](?=[\d%\s:.])/g, "0").replace(/\b[lI|](?=\d(?:\d|[%:/]))/g, "1")
  .replace(/^[ \t]*[|_~—]+[ \t]*|[ \t]*[|_~]+[ \t]*$/gm, "").replace(/[ \t]\|[ \t]/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
