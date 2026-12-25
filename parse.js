// Reads the parts of a syllabus that matter when you're away. It only reports what it can point to in the text,
// and every finding keeps the sentence it came from so the student can check it.
import { addDays, weekday } from "./engine.js";
const NUM = { no: 0, zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const N = "(\\d{1,2}|no|zero|one|two|three|four|five|six|seven|eight|nine|ten)";
const num = (s) => (/^\d/.test(s) ? +s : NUM[s.toLowerCase()]);
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const INCLASS = /\b(mid-?terms?|exams?|quiz(?:zes)?|tests?|presentations?|practical|final)\b/i;

const groupOf = (s) => {
  const t = s.toLowerCase();
  if (/quiz/.test(t)) return "quiz";
  if (/final (exam|test)|^final\b(?! (presentation|project|paper|essay|report))/.test(t)) return "final";
  if (/mid-?term/.test(t)) return "midterm";
  if (/presentation/.test(t)) return "presentation";
  if (/exam|test/.test(t)) return "exam";
  return null;
};

function datesIn(line, term) {
  const out = [];
  const add = (m, d, m2, d2, at, len) => {
    for (const y of new Set([+term.start.slice(0, 4), +term.end.slice(0, 4)])) {
      const mk = (mm, dd) => `${y}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      const a = mk(m, d), b = d2 ? mk(m2 ?? m, d2) : a;
      if (d < 1 || d > 31 || m < 1 || m > 12 || Number.isNaN(Date.parse(a)) || Number.isNaN(Date.parse(b))) continue;
      if (b >= term.start && a <= addDays(term.end, 21)) { out.push({ from: a, to: b < a ? a : b, at, len }); return; }
    }
  };
  for (const m of line.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:\\s*(?:-|–|—|to|through)\\s*(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\\s+)?(?:${MONTH}\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?::|am|pm|%)))?`, "gi")))
    add(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2], m[3] ? MONTHS.indexOf(m[3].slice(0, 3).toLowerCase()) + 1 : null, m[4] ? +m[4] : null, m.index, m[0].length);
  if (!out.length) for (const m of line.matchAll(/(?<![\d/.])(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?![\d/%])(?:\s*(?:-|–|to)\s*(\d{1,2})\/(\d{1,2})(?![\d/]))?/g))
    add(+m[1], +m[2], m[3] ? +m[3] : null, m[4] ? +m[4] : null, m.index, m[0].length);
  return out;
}

function meetingDays(text) {
  const words = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const all = text.split("\n").slice(0, 80);
  const lines = all.filter((l, i) => !/(office|student|drop-?in|help) hours?|\bOH\b/i.test(l + " " + (i && /hours?:?\s*$/i.test(all[i - 1]) ? all[i - 1] : "") + " " + (all[i + 1] ?? "").slice(0, 40)) && !/\b(open|due|submit|e-?mail|posted|deadline|conference)\b/i.test(l));
  // "This class meets from 6:00 to 8:45" can have its days on the next line.
  const joined = lines.flatMap((l, i) => (/\b(class|course|we|lectures?)\b.*\bmeet/i.test(l) && lines[i + 1] ? [`${l} ${lines[i + 1]}`] : []));
  // Lines that say "class" or "lecture" beat lines that only have a day and a time.
  for (const line of [...lines.filter((l) => /\b(meets?|meeting|lectures?|class)\b/i.test(l)), ...joined, ...lines]) {
    const time = /\d{1,2}(:\d\d)?\s*(am|pm|a\.m|p\.m|-|–)/i.test(line) || /\b(meets?|lectures?|class(es)?( time)?|when|time|schedule)\b/i.test(line);
    if (!time) continue;
    const slash = line.match(/\b(M[-\/ ]W[-\/ ]F|M[-\/]W|Tu?[-\/]Th|T[-\/]R)\b/);
    if (slash) return { days: /F/.test(slash[1]) ? [1, 3, 5] : /W/.test(slash[1]) ? [1, 3] : [2, 4], from: line.trim() };
    const code = line.match(/\b(MWF|MTWRF|MTWThF|TTh|TuTh|TueThu|TR|MW|WF|MF)\b/);
    if (code) return { days: { MWF: [1, 3, 5], MTWRF: [1, 2, 3, 4, 5], MTWThF: [1, 2, 3, 4, 5], TTh: [2, 4], TuTh: [2, 4], TueThu: [2, 4], TR: [2, 4], MW: [1, 3], WF: [3, 5], MF: [1, 5] }[code[1]], from: line.trim() };
    const found = words.flatMap((w, i) => (new RegExp(`\\b(${w}s?|${w.slice(0, 3)}${i === 2 ? "|tues" : i === 4 ? "|thur|thurs" : ""})\\b`, "i").test(line) ? [i] : []));
    if (found.length && !datesIn(line, { start: "2026-01-01", end: "2027-12-31" }).length) return { days: found, from: line.trim() };
  }
  return { days: [], from: "" };
}

/** @returns the course plus `found`: the sentence behind each rule */
export function readSyllabus(text, term, fallback = "Class") {
  const clean = text.replace(/\r/g, "").replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten) \((\d{1,2})\)/gi, "$2").replace(/[ \t\u00a0]+/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/"(free|excused|unexcused|free pass(?:es)?)"/gi, "$1");
  const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
  const sentences = clean.replace(/([a-z,;])\n(?=[a-z(])/gi, "$1 ").replace(/\b(\d{1,2})\n(?=(unexcused )?(absences|classes)\b)/gi, "$1 ").replace(/\b(than|of|for|to|the|least|exceed|exceeding|after|first|miss)\n(?=\d)/gi, "$1 ").split(/(?<=[.!?])\s+|\n/).map((s) => s.trim()).filter(Boolean);
  const found = {};
  // The course code is the one the syllabus repeats most. Lines about places and times are skipped, so rooms don't win.
  const codes = new Map(), notCode = /^(ROOM|HALL|BLDG|PHONE|FALL|SPRING|SUMMER|WINTER|USC|CRN|FAX|ZIP|SUITE|MAY|JUNE|JULY|UNIT|EXAM|QUIZ|WEEK|PAGE)$/;
  lines.slice(0, 200).forEach((l, i) => {
    if (/\b(room|hall|office|building|location|prereq\w*)\b|\d\s?(am|pm)\b|\d:\d\d/i.test(l)) return;
    for (const m of l.matchAll(/\b([A-Z]{2,5})[ -]?(\d{3,5}[A-Z]?)\b/g)) if (!notCode.test(m[1]) && l.slice(Math.max(0, m.index - 2), m.index) !== ", ") { const k = `${m[1]} ${m[2]}`; codes.set(k, (codes.get(k) ?? 0) + (i < 6 ? 5 : 1)); }
  });
  const five = (k) => /\d{5}/.test(k); // five digits is more often a zip code than a course
  const name = [...codes].filter(([k, n]) => !five(k) || n > 6).sort((a, b) => five(a[0]) - five(b[0]) || b[1] - a[1])[0]?.[0] ?? (lines[0]?.slice(0, 40) || fallback);
  const met = meetingDays(clean);
  if (met.from) found.days = met.from;

  // Absences
  const absence = { free: null, used: 0, penalty: null, failAt: null };
  const perWeek = met.days.length, share = {}; // share: rules given as a part of all classes, worked out once breaks are known
  const bigTotal = /\b([2-9]\d\d|1,?\d{3}) (total )?points|total[^.\n]{0,20}\b([2-9]\d\d|1,?\d{3})\b/i.test(clean); // "10 points" isn't 10% here
  const total = bigTotal ? Math.max(...[...clean.matchAll(/\b([2-9]\d\d|1,?\d{3}) (?:total )?points|total[^.\n]{0,20}\b([2-9]\d\d|1,?\d{3})\b/gi)].map((m) => +(m[1] ?? m[2]).replace(",", ""))) : null;
  const letter = (s) => (/(third|1\/3) of a (letter )?grade|(third|1\/3) (letter )?grade|partial (letter )?grade/i.test(s) ? 3.3 : /half (a |of a )?(letter )?grade/i.test(s) ? 5 : /(full|one|a|whole) letter grade/i.test(s) ? 10 : null);
  for (const s of sentences) {
    if (/(attendance|lectures?) (is|are|will)( (be|not|not be))? (not (graded|required|mandatory|taken|recorded)|optional)|attendance will not be (graded|required|mandatory|taken|recorded)/i.test(s)) { absence.free ??= 99; found.absence ??= s; }
    if (!/absen|\bmiss(ed|ing)?\b|attend[^.]{0,20}\d{2}\s?(%|percent) of/i.test(s) || /\b(exam|midterm|quiz)/i.test(s)) continue;
    let m;
    // "4 classes for T/Th or 6 for M/W/F": use the number that fits how often this class meets.
    if (perWeek && (m = [...s.matchAll(new RegExp(`${N} (?:absences |classes )?(?:for|in|if)\\b[^.;,\\d]{0,30}?(M\\/?W\\/?F|T\\/?Th|M\\/?W|T\\/?R)\\b`, "gi"))]).length > 1) {
      const fit = m.find((x) => (/F/.test(x[2]) ? 3 : 2) === perWeek);
      if (fit) { if (/\bfail/i.test(s)) { absence.failAt ??= num(fit[1]) + (/more than|exceed/i.test(s) ? 1 : 0); found.fail ??= s; } else { absence.free ??= num(fit[1]); found.absence ??= s; } continue; }
    }
    // "20% of classes", "two weeks of class", "nine hours of absence"
    const fails = /\bfail|\bF\b|withdraw|dropped/.test(s);
    if ((m = s.match(/(\d{1,2})\s?(?:%|percent) (?:or more )?of (?:the |all |our |your |scheduled |total |class )*(?:class(?:es)?|meetings|sessions|lectures)\b/i))) {
      const p = +m[1], kind = p >= 50 ? (/attend/i.test(s) ? (fails ? "failUnder" : "attend") : null) : fails ? "fail" : /miss|absen/i.test(s) ? "free" : null;
      if (kind && share[kind] == null) { share[kind] = p; share[kind + "From"] = s; share[kind + "At"] = /or more|at least|\breach/i.test(s); }
    } else if (perWeek && (m = s.match(new RegExp(`${N} weeks?(?:'s?)?(?: worth)? of (?:unexcused )?(?:class(?:es)?|absences?)`, "i")))) {
      const n = num(m[1]) * perWeek;
      if (fails) { absence.failAt ??= n + (/more than|exceed/i.test(s) ? 1 : 0); found.fail ??= s; } else if (/miss|allow|up to|without/i.test(s)) { absence.free ??= n; found.absence ??= s; }
      continue;
    } else if (perWeek && fails && (m = s.match(new RegExp(`${N} (?:(?:class|contact|clock) )?hours of (?:unexcused )?absences?`, "i")))) {
      absence.failAt ??= Math.max(1, Math.round((num(m[1]) * perWeek) / 3)); found.fail ??= s; continue; // most classes meet 3 hours a week
    }
    if ((m = s.match(new RegExp(`\\b(?:at|with|reach(?:ing)?) ${N} (?:unexcused )?absences`, "i"))) && /\bfail|cannot pass|can't pass|not pass/i.test(s)) { absence.failAt ??= num(m[1]); found.fail ??= s; continue; }
    if (/\b(no|zero|perfect)\b[^.]*\b(absences|attendance)\b/i.test(s) && /bonus|extra|added|reward/i.test(s)) continue; // a reward for perfect attendance, not a limit
    if ((m = s.match(new RegExp(`(?:more than|exceed(?:s|ing)?|over|after) ${N} (?:unexcused |total )?(?:absences|classes|class meetings|sessions)`, "i"))) && /\bfail|\bF\b|withdraw/.test(s)) { absence.failAt ??= num(m[1]) + 1; found.fail ??= s; }
    else if ((m = s.match(new RegExp(`${N} or more (?:unexcused )?(?:absences|classes)`, "i"))) && /\bfail|\bF\b|withdraw/.test(s)) { absence.failAt ??= num(m[1]); found.fail ??= s; }
    else if ((m = s.match(new RegExp(`(?:allowed|permitted|may (?:miss|have)|can miss|up to|first|have|get|more than|beyond|after|exceed(?:s|ing)?) (?:up to |a maximum of |the first |your )?${N} (?:\\w+ ){0,2}(?:absences?|class(?:es)?(?: meetings| sessions)?|sessions|lectures)`, "i")))) { absence.free ??= num(m[1]); found.absence ??= s; }
    else if ((m = s.match(new RegExp(`\\b${N} (?:free|permitted|allowed|penalty-free) (?:class )?absences|\\b${N} absences (?:\\w+ ){0,3}(?:will be|are) (?:excused|allowed|permitted|free)`, "i")))) { absence.free ??= num(m[1] ?? m[2]); found.absence ??= s; }
    else if (/first (unexcused )?absence\b.*(excused|free|no penalty|without penalty|not affect|won't affect)/i.test(s)) { absence.free ??= 1; found.absence ??= s; }
    if (/absen|missed/i.test(s) && /(each|every|any|per|additional|subsequent|further|beyond|after|more than)/i.test(s)) {
      const said = s.replace(new RegExp(`\\b${N} (?=(?:full |percentage |grade )?points?\\b|percent\\b)`, "gi"), (x, n) => `${num(n)} `).replace(/\d+\s?(?:%|percent) of (?!(?:your|the) (?:final|course|overall|total) grade)/gi, "").replace(/\b(?:below|above|under|over|than) (?:the )?\d+\s?(?:%|percent)/gi, "");
      const p = (total && said.match(/(\d{1,2}(?:\.\d+)?)[\s-]?(?:points?|pts)\b/i)) || said.match(bigTotal ? /(\d{1,2}(?:\.\d+)?)\s?(?:%|percent)/i : /(\d{1,2}(?:\.\d+)?)[\s-]?(?:%|percent|points?)/i), inPoints = p && total && /(point|pts)/i.test(p[0]), pts = p ? (inPoints ? Math.round((+p[1] / total) * 1000) / 10 : +p[1]) : letter(s);
      if (pts && pts <= 15 && absence.penalty == null && /lower|deduct|reduc|drop(s|ped)? (your|the)|(grade|score|average)[^.]{0,25}\b(drop|fall|go down)|\bdrop (to|in|of)\b|penal|lose|loss|cost|subtract|minus|decreas|\d (points?|pts) per absence/i.test(s) && !(p && new RegExp(`${p[1]}\\s?% of (the |all )?(sched|class|meet|total)`, "i").test(s))) {
        // A cut to the participation grade is only worth that slice of the final grade.
        const part = !inPoints && /participation|attendance (grade|score)/i.test(s) && !/(final|course|overall|semester) (letter )?grade/i.test(s);
        const slice = part ? lines.map((l) => (/participation|attendance/i.test(l) && l.length < 75 ? l.match(/(\d{1,2})\s?%/) : null)).find(Boolean) : null;
        if (!part || slice) { absence.penalty = part ? Math.round(pts * slice[1]) / 100 : pts; found.penalty = s; }
      }
    }
  }

  // No number to use, so show the student the closest thing the syllabus says.
  if (absence.free == null) {
    const say = sentences.filter((s) => /absen|attend/i.test(s) && s.length > 25 && s.length < 400 && !/religio|federal|title iv|financial aid|beg[iu]n attend|accommodat|disabilit|pregnan|office hours|assault|conference|\bexam|quiz/i.test(s));
    const points = (s) => (/absence/i.test(s) ? 2 : 0) + (/\d|one|two|three|four|five|six/i.test(s) ? 2 : 0) + (/required|mandatory|taken|expected|affect|excessive|dropped|recorded|essential|important|crucial|encouraged|recommended/i.test(s) ? 2 : 0) + (/grade|points/i.test(s) ? 1 : 0);
    const best = say.sort((a, b) => points(b) - points(a))[0];
    if (best && points(best) > 1) found.vague = best;
  }

  // Weights. "15% each" and "Exam 1: 15%" give the weight of one; "6 quizzes 30%" is shared between them.
  const weights = {}, drops = {};
  const table = lines.filter((l) => /\d\s?%/.test(l) && l.length < 160 && !/absen|late|penalt|curve|above|below|refund|\bif\b|at least|better|[≥≤<>]/i.test(l));
  for (const short of [true, false]) for (const l of table.filter((l) => l.length < 75 === short)) {
    const g = groupOf(l), p = [...l.matchAll(/(\d{1,3}(?:\.\d+)?)\s?%/g)].map((m) => +m[1]);
    if (!g || !p.length || p.length > 2 || p[0] > 100 || weights[g]?.short === !short) continue;
    const count = l.match(new RegExp(`\\b${N} (?:\\w+[- ])?(?:mid-?terms?|exams|quizzes|tests|presentations)\\b`, "i")) ?? l.match(/(?:mid-?terms?|exams|quizzes|tests|presentations)\s*\((\d{1,2})\b(?!\s?(?:%|points|pts))/i);
    const one = /(?<!points? |pts )\beach\b/i.test(l), numbered = /(mid-?term|exam|quiz|test|presentation)\s*#?\s?(\d|I{1,3}\b)/i.test(l);
    const which = l.match(/(?:mid-?term|exam|quiz|test|presentation)s?\s*#?\s?(\d{1,2})\b(?!\s?%)/i)?.[1];
    if (weights[g]) { if (numbered) { weights[g].list.push(p[0]); if (which) weights[g].by[which] = p[0]; } continue; }
    if (p.length === 2 && !one) continue;
    weights[g] = { short, each: one || numbered, list: [p[0]], by: which && numbered ? { [which]: p[0] } : {}, count: count ? num(count[1]) : null };
  }
  for (const s of sentences) {
    const m = s.match(/\b(lowest|worst|best)\b/i), g = m && /drop|not count|exclude|remove/i.test(s) ? groupOf(s) : null;
    if (!g || /not be dropped|no \w+ (grades?|scores?)? ?will be dropped/i.test(s)) continue;
    const n = s.match(new RegExp(`\\b${N} (?:of your |of the )?(?:\\w+ )?(?:lowest|worst|quizzes with)|(?:lowest|worst) ${N}\\b`, "i"));
    if (drops[g] == null) { drops[g] = n ? num(n[1] ?? n[2]) : 1; found.drops ??= s; }
  }

  // In-class events with dates, and days with no class
  const talk = sentences.filter((s) => /make[- ]?ups?/i.test(s) && /exam|quiz|test|mid-?term|final/i.test(s) && !/participation|homework|assignment|\bif you\b/i.test(s) && s.length < 260);
  const noMakeup = talk.find((s) => /\b(no|not|cannot|can't|never)\b[^.]{0,50}\bmake[- ]?\s?ups?\b|make[- ]?\s?ups?[^.]{0,40}\b(not|no)\b/i.test(s) && !/(unless|except|without|after)/i.test(s));
  const okMakeup = talk.find((s) => s !== noMakeup && /make[- ]?\s?ups?[^.]{0,50}\b(available|offered|arranged|allowed|scheduled)\b/i.test(s) && !/\b(no|not|never)\b/i.test(s));
  if (noMakeup || okMakeup) found.makeup = noMakeup ?? okMakeup;
  // A sentence about quizzes only settles quizzes; one about exams only settles exams.
  const covers = (s, g) => { const q = /quiz/i.test(s), x = /exam|test|midterm|final/i.test(s); return q === x || (g === "quiz" ? q : x); };
  const makeupFor = (g) => (noMakeup && covers(noMakeup, g) ? "no" : okMakeup && covers(okMakeup, g) ? "yes" : "ask");
  const events = [], off = new Set();
  for (const l of lines) {
    const ds = datesIn(l, term);
    if (!ds.length || l.length > 260) continue;
    if (/\bno (class|lecture|recitation)|\b(break|recess|holiday|thanksgiving)\b|class cancell?ed/i.test(l) && !/after (the )?break|before (the )?break/i.test(l)) {
      for (const d of ds.slice(0, 1)) for (let x = d.from, i = 0; x <= d.to && i < 20; x = addDays(x, 1), i++) off.add(x);
      continue;
    }
    if (!INCLASS.test(l) || /\breview (for|session)|(exam|quiz|test|mid-?term|final)s? ?\d? reviews?\b|\bbefore (the )?(exam|mid-?term|final)|prep(are)? for|\bdue\b|take-?home|study for|last day|deadline|grad(es?|ing) (period|due)|week of|make[- ]?up|release/i.test(l)) continue;
    // "Week of 9/21 to 9/25 ... Quiz 9/24": the single date is the real one.
    const single = ds.some((d) => d.from === d.to);
    ds.forEach((d, i) => {
      if (single && d.from !== d.to) return;
      if (/\b(than|by|until)\s+((mon|tues|wednes|thurs|fri|satur|sun)day,?\s+)?$/i.test(l.slice(0, d.at))) return;
      // A line can list several dates, so the name comes from the text around this one.
      const before = l.slice(i ? ds[i - 1].at + ds[i - 1].len : 0, d.at), after = l.slice(d.at + d.len, ds[i + 1]?.at ?? l.length);
      const near = [after, before].find((t) => INCLASS.test(t)) ?? l;
      const label = near.match(/\b((?:mid-?term|final|unit|in-class|oral|group)?\s*(?:exam|mid-?term|quiz|test|presentation|practical|final)s?\s*(?:#?\s?\d{1,2}(?![-–]\d|\d*\/)|I{1,3}\b)?)/i)?.[1].trim() ?? "Exam";
      const g = groupOf(label) ?? "exam";
      if (events.some((e) => e.date === d.from && e.group === g)) return;
      events.push({ date: d.from, name: label[0].toUpperCase() + label.slice(1), group: g, weight: null, makeup: makeupFor(g), end: d.to, range: d.from !== d.to, from: l });
    });
  }
  // A course has one final, so keep the last date given for it. "Finals week" lines usually come first.
  const finals = events.filter((e) => e.group === "final").sort((x, y) => y.range - x.range || (x.date < y.date ? -1 : 1));
  for (const e of finals.slice(0, -1)) events.splice(events.indexOf(e), 1);
  // The same numbered exam on two dates is usually a review day first, so keep the later one.
  for (const e of [...events]) if (/\d$/.test(e.name) && events.some((x) => x !== e && x.name.toLowerCase() === e.name.toLowerCase() && x.date > e.date)) events.splice(events.indexOf(e), 1);
  // "Exams" and "midterms" are often used for the same thing.
  for (const g of new Set(events.map((e) => e.group))) {
    const mine = events.filter((e) => e.group === g);
    const other = { midterm: "exam", exam: "midterm" }[g], k = weights[other] && (!weights[g] || (weights[other].short && !weights[g].short)) ? other : g, w = weights[k];
    if (!w) continue;
    const one = w.each ? w.list.reduce((n, x) => n + x, 0) / w.list.length : w.list[0] / Math.max(1, (w.count ?? mine.length) - (drops[k] ?? 0));
    for (const e of mine) e.weight = Math.round((w.by[e.name.match(/(\d+)$/)?.[1]] ?? one) * 10) / 10;
  }
  // A week of dates is one day if the class only meets once that week. If not, keep the range and say so.
  for (const e of events) {
    const on = [];
    for (let x = e.date; x <= e.end && on.length < 8; x = addDays(x, 1)) if (met.days.includes(weekday(x))) on.push(x);
    if (e.range && on.length === 1 && e.group !== "final") e.date = on[0];
    if (!e.range || (on.length === 1 && e.group !== "final")) delete e.end;
  }
  events.sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const e of events) delete e.range;
  // Rules that need the number of classes in the term. Days off are known by now.
  let total2 = 0;
  for (let d = term.start; met.days.length && d <= term.end; d = addDays(d, 1)) if (met.days.includes(weekday(d)) && !off.has(d)) total2++;
  if (total2) {
    const part = (p) => Math.floor((p * total2) / 100 + 1e-9);
    if (absence.free == null && (share.free ?? share.attend) != null) { absence.free = part(share.free ?? 100 - share.attend); found.absence ??= share.freeFrom ?? share.attendFrom; }
    if (absence.failAt == null && share.fail != null) { absence.failAt = share.failAt ? Math.ceil((share.fail * total2) / 100) : part(share.fail) + 1; found.fail ??= share.failFrom; }
    if (absence.failAt == null && share.failUnder != null) { absence.failAt = part(100 - share.failUnder) + 1; found.fail ??= share.failUnderFrom; }
    // Points earned by showing up, with nothing free: each class is worth an even slice. It's an estimate, so the app still says to ask.
    const perClass = absence.free == null && absence.penalty == null && sentences.find((x) => x.length < 400 && !/exam|excused by|religio/i.test(x) && (/(attendance|participation)[^.]{0,60}\b(every|each) (class|day|lecture|session|meeting)|(attendance|participation) points can only be earned|(absent|miss(ed|ing)?)[^.]{0,60}(will|do|can) ?not (earn|receive|get)[^.]{0,30}(participation|attendance|points)|every absence[^.]{0,60}(grade|score) will drop/i.test(x)));
    if (perClass) {
      const row = table.find((l) => /\b(attendance|participation|roll call)\b/i.test(l) && l.length < 75 && /\d\s?%/.test(l) && (l.match(/%/g).length === 1));
      const pts = !row && total ? sentences.concat(lines).map((l) => l.match(/\b(?:attendance|participation)\b[^.\d]{0,30}\(?(\d{2,3})(?: points| pts|\))/i)).find(Boolean) : null;
      const worth = row ? +row.match(/(\d{1,2}(?:\.\d+)?)\s?%/)?.[1] : pts ? (+pts[1] / total) * 100 : null;
      if (worth && worth <= 40) { absence.free = 0; absence.penalty = Math.round((worth / total2) * 10) / 10 || 0.1; absence.about = true; found.absence ??= perClass; delete found.vague; }
    }
  }
  if (absence.free != null) delete found.vague;
  // An old syllabus would otherwise have its dates read as this year's.
  const years = [...clean.slice(0, 4000).matchAll(/\b(?:spring|fall|summer|winter|autumn)\s*(20\d\d)\b|\b(20\d\d)\s*(?:spring|fall|summer|winter|autumn)\b/gi)].map((m) => m[1] ?? m[2]);
  const oldYear = years.length && !years.includes(term.start.slice(0, 4)) ? years[0] : null;
  return { name, oldYear, days: met.days, off: [...off].sort(), absence, events, drops, found };
}
export { weekday };
