import { LEVELS, addDays, weekday, allTrips, pickBest, starts, breakDays, span } from "./engine.js";
import { readSyllabus } from "./parse.js";
import { encode, decode, merge, rankGroup } from "./group.js";
import { isCalendar, readCanvas, addCanvas, courseKey, blankCourse } from "./canvas.js";

const $ = (id) => document.getElementById(id);
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const nice = (d, o = { weekday: "short", month: "short", day: "numeric" }) => new Date(d + "T00:00Z").toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const range = (a, b) => (a === b ? nice(a) : `${nice(a)} to ${nice(b)}`);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const KEY = "can-i-go";

const fresh = { courses: [], term: { start: "2027-01-13", end: "2027-04-28" }, trip: { from: "2027-02-01", to: "2027-04-28", length: 4, weekend: true }, me: "", plan: null };
let s = fresh, chosen = null;
try { s = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { /* storage is off, so start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* still works, just isn't remembered */ } };

const ready = (c) => c.days.length > 0;
function missing(c) {
  const out = [];
  if (c.scanned) out.push("the numbers, this was a scan");
  if (c.oldYear) out.push(`dates, this is from ${c.oldYear}`);
  if (!c.days.length) out.push("class days");
  if (c.absence.free == null) out.push("absence rule");
  if (c.events.some((e) => e.weight == null)) out.push("exam weights");
  return out;
}

// ---- classes
function courseCard(c, i, open) {
  const need = missing(c), changed = () => { save(); results(); head(); };
  const sum = el("summary");
  const head = () => { const n = missing(c); sum.replaceChildren(...[el("b", { textContent: c.name }), el("span", { textContent: c.days.map((d) => DAYS[d]).join(", ") || "No days yet" }), el("span", { textContent: `${c.events.length} test${c.events.length === 1 ? "" : "s"}` }), n.length ? el("span", { className: "need", textContent: "Check: " + n.join(", ") }) : null].filter(Boolean)); };
  head();
  const number = (label, key, hint, max = 99) => { const input = el("input", { type: "number", min: 0, max, step: "any", value: c.absence[key] ?? "", placeholder: hint });
    input.oninput = () => { const v = input.value === "" ? null : Math.min(max, Math.max(0, +input.value)); c.absence[key] = key === "used" ? v ?? 0 : v; if (key === "penalty") delete c.absence.about; changed(); }; return el("label", { textContent: label }, input); };
  const days = el("fieldset", { className: "days" }, el("legend", { textContent: "Class days" }), ...[1, 2, 3, 4, 5, 6, 0].map((d) => { const box = el("input", { type: "checkbox", checked: c.days.includes(d) }); box.onchange = () => { c.days = [0, 1, 2, 3, 4, 5, 6].filter((x) => (x === d ? box.checked : c.days.includes(x))); changed(); }; return el("label", {}, box, el("span", { textContent: DAYS[d] })); }));
  const quotes = ["days", "absence", "vague", "penalty", "fail", "drops", "makeup"].map((k) => c.found?.[k]).filter((q, n, all) => q && all.indexOf(q) === n).map((q) => el("p", { className: "quote", textContent: q.slice(0, 240) }));
  const list = el("div");
  const drawEvents = () => list.replaceChildren(...c.events.map((e, n) => {
    const field = (type, key, label, extra = {}) => { const input = el("input", { type, value: e[key] ?? "", ariaLabel: label, ...extra }); input.oninput = () => { if (key === "date") delete e.end; e[key] = type === "number" ? (input.value === "" ? null : Math.max(0, +input.value)) : input.value; if (key !== "date" || input.value) changed(); }; return input; };
    const make = el("select", { ariaLabel: "Make-up" }, ...[["ask", "Make-up: ask"], ["yes", "Make-up: yes"], ["no", "No make-up"]].map(([v, t]) => el("option", { value: v, textContent: t, selected: e.makeup === v })));
    make.onchange = () => { e.makeup = make.value; changed(); };
    return el("div", { className: "event" }, field("date", "date", "Date"), field("text", "name", "Name", { maxLength: 60 }), field("number", "weight", "Percent of grade", { placeholder: "% of grade", min: 0, max: 100, step: "any" }), make, el("button", { type: "button", className: "plain small", textContent: "Remove", onclick: () => { c.events.splice(n, 1); drawEvents(); changed(); } }));
  }));
  drawEvents();
  const dues = c.dues?.length ? el("p", { className: "quote", textContent: `From Canvas, ${c.dues.length} due date${c.dues.length === 1 ? "" : "s"}: ${c.dues.slice(0, 4).map((x) => `${x.name} (${nice(x.date, { month: "short", day: "numeric" })})`).join(", ")}${c.dues.length > 4 ? "…" : ""}` }) : null;
  return el("details", { className: "course", open }, sum, days,
    el("div", { className: "rules" }, number("Free absences", "free", "Not found"), number("Already used", "used", "0"), number("Points lost per extra one", "penalty", "Not found"), number("Absences that fail you", "failAt", "None")),
    quotes.length ? el("h3", { textContent: "What the syllabus says" }) : null, ...quotes,
    dues, el("h3", { textContent: "Tests and presentations" }), list,
    el("div", { className: "row" }, el("button", { type: "button", className: "plain small", textContent: "Add a date", onclick: () => { c.events.push({ date: s.trip.from, name: "Exam", weight: null, group: "exam", makeup: "ask" }); drawEvents(); changed(); } }),
      c.scanned ? el("button", { type: "button", className: "plain small", textContent: "Numbers look right", onclick: (e) => { delete c.scanned; e.target.remove(); changed(); } }) : "",
      el("button", { type: "button", className: "plain small", textContent: "Remove class", onclick: () => { s.courses.splice(i, 1); save(); drawCourses(); results(); } })));
}
const drawCourses = (openFrom = Infinity) => $("courses").replaceChildren(...s.courses.map((c, i) => courseCard(c, i, i >= openFrom && missing(c).includes("class days"))));

const same = (name) => s.courses.findIndex((x) => courseKey(x.name) === courseKey(name));
function addText(text, label, scanned = false) {
  const c = readSyllabus(text, s.term, label), at = same(c.name);
  if (scanned) c.scanned = true;
  if (s.courses[at]?.canvas) addCanvas(c, s.courses[at].canvas);
  at < 0 ? s.courses.push(c) : (s.courses[at] = c);
}
function addCalendar(text) {
  const inTerm = (x) => x.date >= s.term.start && x.date <= addDays(s.term.end, 21);
  const found = readCanvas(text).map((c) => ({ ...c, items: c.items.filter(inTerm) })).filter((c) => c.items.length);
  if (!found.length) throw new Error("no dates");
  for (const { name, items } of found) {
    const at = same(name), c = at < 0 ? blankCourse(name) : s.courses[at];
    c.events = c.events.filter((e) => e.from !== "Canvas"); // a newer file replaces the old one's dates
    addCanvas(c, items);
    if (at < 0) s.courses.push(c);
  }
}
function finish(message) { save(); drawCourses(0); chosen = null; results(); $("status").textContent = message; scrollTo({ top: $("search").getBoundingClientRect().top + scrollY - 20, behavior: still ? "auto" : "smooth" }); }

$("files").onchange = async (e) => { const files = [...e.target.files]; e.target.value = ""; await readFiles(files); };
const zone = $("drop");
addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) zone.classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); zone.classList.remove("over"); if (e.dataTransfer.files.length) readFiles([...e.dataTransfer.files]); });
async function readFiles(files) {
  let ok = 0, scans = 0, calendars = 0; const bad = [];
  for (const f of files) {
    $("status").textContent = `Reading ${f.name}…`;
    try {
      let scanned = false;
      const scan = async (image, n = 1, of = 1) => { scanned = true; $("status").textContent = `Reading ${f.name}, a scan. Page ${n} of ${of}. This can take a few seconds a page.`; return (await import("./ocr.js")).imageText(image); };
      const text = /\.pdf$/i.test(f.name) ? await (await import("./pdf.js")).pdfText(new Uint8Array(await f.arrayBuffer()), scan) : /^image\//.test(f.type) ? await scan(f) : await f.text();
      if (isCalendar(text)) { addCalendar(text); calendars++; continue; }
      if (text.trim().length < 40) throw new Error("no text");
      addText(text, f.name.replace(/\.\w+$/, ""), scanned); ok++; if (scanned) scans++;
    } catch { bad.push(f.name); }
  }
  if (scans) import("./ocr.js").then((o) => o.stop());
  finish((calendars ? "Added your Canvas dates. Canvas doesn't say when class meets or how absences work, so add each syllabus too. " : "") + (scans ? "Scans can mix up numbers, so check them against the page. " : "") + (ok ? `Read ${ok} ${ok === 1 ? "syllabus" : "syllabi"}. Open a class to check what it found. ` : "") + (bad.length ? `Couldn't read ${bad.join(", ")}. Try pasting the text instead.` : ""));
}
$("paste").onclick = () => { $("pasteBox").hidden = !$("pasteBox").hidden; if (!$("pasteBox").hidden) $("pasted").focus(); };
$("readPaste").onclick = () => { if ($("pasted").value.trim().length < 40) { $("status").textContent = "Paste the whole syllabus so there's enough to read."; return; } addText($("pasted").value, "Class"); $("pasted").value = ""; $("pasteBox").hidden = true; finish("Open the class to check what it found."); };
$("sample").onclick = async () => {
  for (const f of ["writing", "calculus", "chemistry", "economics"]) addText(await (await fetch(`samples/${f}.txt`)).text(), f);
  finish("These are four made-up classes. Open one to see the rules it found.");
};

// ---- trip
for (const [id, obj, key] of [["from", "trip", "from"], ["to", "trip", "to"], ["length", "trip", "length"], ["termStart", "term", "start"], ["termEnd", "term", "end"]]) {
  $(id).value = s[obj][key];
  $(id).oninput = () => { const v = id === "length" ? Math.round(+$(id).value) : $(id).value; if (!v || (id === "length" && (v < 1 || v > 14))) return; s[obj][key] = v; chosen = null; save(); results(); };
}
$("search").onsubmit = (e) => e.preventDefault();
$("weekend").checked = s.trip.weekend;
$("weekend").onchange = () => { s.trip.weekend = $("weekend").checked; chosen = null; save(); results(); };
const lockTrip = (on) => ["from", "to", "length", "weekend"].forEach((id) => { $(id).disabled = on; });

// ---- answer
const points = (t) => (t.low === t.high ? `${t.high}` : t.low ? `${t.low} to ${t.high}` : `Up to ${t.high}`);
function sentence(t, trips) {
  const missed = t.missed ? `You'd miss ${t.missed} class${t.missed === 1 ? "" : "es"}` : "You wouldn't miss any classes";
  const cost = t.rows.some((r) => r.fail) ? "and it would fail you in at least one." : t.high ? `and it could cost ${points(t).toLowerCase()} points across your final grades.` : t.rows.some((r) => r.asks.length) ? "and nothing is sure to cost you points, but check with a professor first." : "and it won't cost you any points.";
  const worst = trips.reduce((a, b) => (b.score > a.score ? b : a));
  return `${missed}, ${cost}${t.level < 3 && worst.score > t.score + 3 && t !== worst ? ` Avoid ${range(worst.start, worst.end)}, the worst dates in your window.` : ""}`;
}
// A split-flap word. Letters spin to their new value unless motion is turned off.
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, SPIN = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";
function flaps(text, size, before = "", kind = "") {
  const want = text.toUpperCase().slice(0, size).padEnd(size), was = before.toUpperCase().slice(0, size).padEnd(size);
  const cells = [...want].map((c, i) => el("i", { textContent: still || c === was[i] ? c : was[i] }));
  const box = el("span", { className: `flaps ${kind}`, title: text }, ...cells);
  box.setAttribute("role", "img"); box.setAttribute("aria-label", text || "blank");
  if (!still) cells.forEach((cell, i) => {
    if (want[i] === was[i]) return;
    let left = 3 + i;
    const timer = setInterval(() => { cell.textContent = left-- > 0 ? SPIN[Math.floor(Math.random() * SPIN.length)] : want[i]; if (left < 0) clearInterval(timer); }, 45);
  });
  return box;
}
let shown = [];
function board(rows) {
  const now = rows.map((r) => [r.name, r.status, r.level ?? "", r.note].join("|")).join("\n");
  if (board.last === now) return;
  board.last = now;
  $("rows").replaceChildren(...rows.map((r, i) => { const row = el("div", { className: "flight" }, flaps(r.name, 9, shown[i]?.name), flaps(r.status, 9, shown[i]?.status, r.level == null ? "" : `s${r.level}`), el("p", { textContent: r.note })); row.setAttribute("role", "row"); for (const c of row.children) if (!c.hasAttribute("role")) c.setAttribute("role", "cell"); return row; }));
  shown = rows;
}

const short = (d) => nice(d, { month: "short", day: "numeric" }), dow = (d) => nice(d, { weekday: "long" });
const ARROW = '<svg viewBox="0 0 150 26" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><path d="M0 13h144M132 3l12 10-12 10" fill="none" stroke="#14161a" stroke-width="3.5"/></svg>';
function ticket(t, trips, isBest) {
  const leg = (label, d) => el("div", {}, el("span", { textContent: `${label} ${dow(d)}` }), el("b", { textContent: short(d) }));
  const legs = el("div", { className: "legs" }, leg("Leave", t.start)); legs.insertAdjacentHTML("beforeend", ARROW); legs.append(leg("Back", t.end));
  const fact = (label, v) => el("div", {}, el("span", { textContent: label }), el("b", { textContent: v }));
  $("ticket").replaceChildren(el("div", { className: "main" }, el("h2", { textContent: isBest ? "Yes, you can go." : ["You can go.", "You might be able to go.", "You can go, but it'll cost you.", "Don't go."][t.level] }), legs, el("p", { textContent: sentence(t, trips) })),
    el("div", { className: "stub" }, el("span", { className: `tag l${t.level}`, textContent: LEVELS[t.level] }), fact("Classes missed", t.missed), fact("Grade points at risk", t.rows.some((r) => r.fail) ? "Fails a class" : points(t))));
}

function calendar(trips, t, off, go) {
  const by = new Map(trips.map((x) => [x.start, x])), out = [];
  for (let m = trips[0].start.slice(0, 7); m <= trips.at(-1).end.slice(0, 7) && out.length < 8;) {
    const first = `${m}-01`, next = addDays(first, 32).slice(0, 7), cells = Array.from({ length: weekday(first) }, () => el("div"));
    for (let d = first; d.slice(0, 7) === m; d = addDays(d, 1)) {
      const x = by.get(d), cell = el("div", { className: ["cell", x && `l${x.level}`, off.has(d) && "break", d >= t.start && d <= t.end && "trip", d === t.start && "first", d === t.end && "last"].filter(Boolean).join(" ") });
      if (x) { const b = el("button", { type: "button", textContent: +d.slice(8), title: `${range(x.start, x.end)}: ${LEVELS[x.level]}`, onclick: () => { go(x); $("calendar").querySelector(`[data-d="${d}"]`)?.focus(); } }); b.dataset.d = d; b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", x === t); cell.append(b); }
      else cell.append(el("span", { textContent: +d.slice(8) }));
      cells.push(cell);
    }
    out.push(el("div", { className: "month" }, el("h3", { textContent: nice(first, { month: "long" }) }), el("div", { className: "grid" }, ...["S", "M", "T", "W", "T", "F", "S"].map((x) => el("small", { textContent: x, ariaHidden: "true" })), ...cells)));
    m = next;
  }
  $("calendar").replaceChildren(...out);
}

function results() {
  const use = s.courses.filter(ready), trips = use.length ? allTrips(use, s.trip, s.term) : [];
  for (const id of ["result", "group", "ticket", "mail"]) $(id).hidden = !trips.length;
  if (use.length && !trips.length) $("status").textContent = "No trip fits those dates. Try fewer days or a wider window.";
  else if (/^No trip/.test($("status").textContent)) $("status").textContent = "";
  if (trips.length) {
    const off = breakDays(use), working = trips.filter((x) => !span(x.start, s.trip.length).some((d) => off.has(d)));
    const best = pickBest(working.length ? working : trips, 4), t = trips.find((x) => x.start === chosen) ?? best[0];
    const go = (x) => { chosen = x.start; results(); };
    ticket(t, trips, t === best[0] && t.level === 0);
    $("boardNote").textContent = range(t.start, t.end);
    board(t.rows.map((r) => ({ name: r.course, status: LEVELS[r.level], level: r.level, note: r.reasons.join(". ") || "No class while you're gone" })));
    $("others").replaceChildren(...best.filter((x) => x !== t).slice(0, 3).map((x) => el("button", { type: "button", onclick: () => { go(x); $("ticket").scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); } }, el("div", {}, el("b", { textContent: `${short(x.start)} to ${short(x.end)}` }), el("span", { textContent: `${dow(x.start)} to ${dow(x.end)}` })), el("span", { className: `tag l${x.level}`, textContent: LEVELS[x.level] }))));
    calendar(trips, t, off, go);
    emails(t);
  } else {
    $("boardNote").textContent = use.length ? "No dates fit" : "Waiting for classes";
    board(["Your", "Classes", "Go here"].map((name) => ({ name, status: "", note: "" })));
  }
  group(trips);
}

let mailFor = null;
function emails(t) {
  const list = t.rows.filter((r) => r.missed || r.asks.length), why = $("reason").value.trim();
  $("mail").hidden = !list.length;
  if (!list.length) return;
  const r = list.find((x) => x.course === mailFor) ?? list[0];
  $("tabs").replaceChildren(...list.map((x) => { const b = el("button", { type: "button", textContent: x.course, onclick: () => { mailFor = x.course; emails(t); [...$("tabs").children].find((n) => n.textContent === x.course)?.focus(); } }); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", x === r); return b; }));
  const tests = use(r.course).events.filter((e) => !e.end && e.date >= t.start && e.date <= t.end).map((e) => `${e.name} on ${nice(e.date)}`);
  const asks = [tests.length ? `That includes ${tests.join(" and ")}. Is there a way to take it early or make it up?` : "", r.asks.some((a) => /absence/.test(a)) ? "Could you tell me how this would count toward my attendance?" : "", "Is there anything I should do before I leave so I don't fall behind?"].filter(Boolean);
  const away = `from ${nice(t.start, { weekday: "long", month: "long", day: "numeric" })} to ${nice(t.end, { weekday: "long", month: "long", day: "numeric" })}`;
  const text = `Subject: Away ${short(t.start)} to ${short(t.end)} (${r.course})\n\nHi Professor,\n\nI'm planning to be away ${away}${why ? ` for ${why}` : ""}${r.missed ? `, so I'd miss ${r.missed === 1 ? "one" : r.missed} ${r.course} class${r.missed === 1 ? "" : "es"}` : ""}. ${asks.join(" ")}\n\nThank you,\n${s.me || "[Your name]"}`;
  const box = el("textarea", { rows: 12, value: text, ariaLabel: `Email for ${r.course}` }), b = el("button", { type: "button", textContent: "Copy email", onclick: () => copy(box.value, b) });
  $("emails").replaceChildren(box, b);
}
const use = (name) => s.courses.find((c) => c.name === name);
$("reason").oninput = () => results();
async function copy(text, button) { try { await navigator.clipboard.writeText(text); const was = button.textContent; button.textContent = "Copied"; setTimeout(() => { button.textContent = was; }, 1500); return true; } catch { return false; } }

// ---- friends
function withMe(trips) {
  const plan = s.plan ?? { trip: { ...s.trip }, people: [] };
  return s.me && trips.length === starts(plan.trip).length ? merge(plan, { trip: plan.trip, people: [{ name: s.me, levels: trips.map((t) => t.level).join("") }] }) : plan;
}
function group(trips) {
  const plan = withMe(trips);
  $("groupResult").replaceChildren();
  if (plan.people.length < 2) return;
  const top = rankGroup(plan).filter((x, i, all) => all.slice(0, i).every((o) => Math.abs(Date.parse(o.start) - Date.parse(x.start)) >= plan.trip.length * 864e5)).slice(0, 3);
  $("groupResult").append(el("h3", { textContent: top[0].cant ? "No date works for everyone. These come closest" : `Best dates for ${plan.people.length === 2 ? "both" : `all ${plan.people.length}`} of you` }), ...top.map((x) => el("div", { className: "pick" }, el("b", { textContent: range(x.start, addDays(x.start, plan.trip.length - 1)) }), el("div", {}, ...x.each.map((p) => el("span", { className: `tag l${p.level}`, textContent: `${p.name}: ${LEVELS[p.level].toLowerCase()}` }))))));
}
$("me").value = s.me;
$("me").oninput = () => { s.me = $("me").value.trim(); save(); results(); };
$("share").onclick = async () => {
  if (!s.me) { $("shared").textContent = "Add your first name so friends know whose dates these are."; $("me").focus(); return; }
  const use = s.courses.filter(ready), plan = withMe(allTrips(use, s.trip, s.term));
  const link = `${location.origin}${location.pathname}#g=${encode(plan)}`;
  $("shared").textContent = (await copy(link, $("share"))) ? "Paste it in the group chat." : link;
};
function openLink() {
  const m = location.hash.match(/^#g=([\w-]+)$/), got = m && decode(m[1]);
  if (m) history.replaceState(null, "", location.pathname);
  if (m && !got) { $("status").textContent = "That group link is broken. Ask your friend to copy it again."; }
  if (got) { s.plan = merge(s.plan, got); s.trip = { ...got.trip }; for (const id of ["from", "to", "length"]) $(id).value = s.trip[id]; $("weekend").checked = s.trip.weekend; save(); }
  $("invite").hidden = !s.plan; lockTrip(!!s.plan);
  if (s.plan) $("invite").replaceChildren(el("b", { textContent: `${new Intl.ListFormat("en").format(s.plan.people.map((p) => p.name)) || "A friend"} ${s.plan.people.length > 1 ? "want" : "wants"} to go away for ${s.plan.trip.length} day${s.plan.trip.length === 1 ? "" : "s"}. ` }), el("span", { textContent: "Add your classes to find dates that work for everyone." }), el("button", { type: "button", className: "small", textContent: "Leave this group", onclick: () => { s.plan = null; save(); openLink(); results(); } }));
}
addEventListener("hashchange", () => { openLink(); chosen = null; results(); });
openLink(); drawCourses(); results();
