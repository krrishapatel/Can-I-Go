// node tests/try-real.mjs : prints what the reader finds in the syllabi in real-syllabi/ (not in the repo)
import fs from "node:fs";
import { pdfText } from "../pdf.js";
import { readSyllabus } from "../parse.js";
const dir = new URL(`../real-syllabi/${process.argv[2] ? process.argv[2] + "/" : ""}`, import.meta.url);
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".pdf"))) {
  try {
    const text = await pdfText(new Uint8Array(fs.readFileSync(new URL(f, dir))));
    fs.writeFileSync(new URL(f.replace(".pdf", ".txt"), dir), text);
    const fall = /fall\s*2026|2026\s*fall/i.test(text.slice(0, 3000));
    const c = readSyllabus(text, fall ? { start: "2026-08-24", end: "2026-12-11" } : { start: "2026-01-12", end: "2026-05-01" });
    console.log(`\n== ${f} ${text.length} chars\n`, c.name, "days", c.days.join(), JSON.stringify(c.absence), "drops", JSON.stringify(c.drops), "off", c.off.length, c.off[0] ?? "");
    for (const [k, v] of Object.entries(c.found)) console.log("   ", k, "<-", v.slice(0, 170));
    for (const e of c.events) console.log("   *", e.date, e.name, e.weight, e.makeup, "|", e.from.slice(0, 100));
  } catch (e) { console.log("\n==", f, "FAILED", e.message); }
}
