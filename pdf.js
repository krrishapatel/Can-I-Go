// Turns a PDF into lines of text in the browser. The file is never uploaded.
import * as pdfjs from "./vendor/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href;

/** Pages with no text are pictures of text. `readPage` gets a canvas and returns its text. */
export async function pdfText(bytes, readPage = null) {
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
  const pages = [];
  for (let n = 1; n <= Math.min(doc.numPages, 40); n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    const rows = []; // group pieces that share a baseline, so table rows stay on one line
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      const row = rows.find((r) => Math.abs(r.y - y) < 3);
      row ? row.bits.push([x, it.str, it.width]) : rows.push({ y, bits: [[x, it.str, it.width]] });
    }
    rows.sort((a, b) => b.y - a.y);
    if (readPage && rows.reduce((n, r) => n + r.bits.reduce((k, b) => k + b[1].length, 0), 0) < 40) {
      const page = await doc.getPage(n), view = page.getViewport({ scale: 1 });
      const size = page.getViewport({ scale: Math.min(3, 2200 / view.width) }); // about 250 dots per inch, enough for small print
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(size.width), height: Math.round(size.height) });
      // "print" keeps drawing when the student switches to another tab. The default pauses.
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: size, intent: "print" }).promise;
      pages.push(await readPage(canvas, n, Math.min(doc.numPages, 40)));
      canvas.width = canvas.height = 0; // frees the memory right away
      continue;
    }
    pages.push(rows.map((r) => {
      let line = "", end = null;
      for (const [x, s, w] of r.bits.sort((a, b) => a[0] - b[0])) { line += (end !== null && x - end > 1 ? " " : "") + s; end = x + w; }
      return line;
    }).join("\n"));
  }
  return pages.join("\n");
}
