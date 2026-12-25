// What a trip costs you, class by class. Plain arithmetic, no AI. Dates are "YYYY-MM-DD" strings.
/**
 * @typedef {{date:string,name:string,weight:number|null,end?:string,group?:string,makeup?:"yes"|"no"|"ask"}} Event  weight: percent of the final grade. end: the last day it could be, when the syllabus only gives a range
 * @typedef {{free:number|null,used:number,penalty:number|null,failAt:number|null}} Absence
 *   free: absences with no penalty (null = the syllabus doesn't say). penalty: grade points per extra one. failAt: this many absences fails the class. about: the penalty is an estimate from points for showing up.
 * @typedef {{name:string,days:number[],off:string[],absence:Absence,events:Event[],drops:Record<string,number>,dues?:{date:string,name:string}[]}} Course  days: 0 = Sunday
 * @typedef {{start:string,end:string}} Term
 */
export const addDays = (d, n) => new Date(Date.parse(d + "T00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const weekday = (d) => new Date(d + "T00:00Z").getUTCDay();
export const span = (start, length) => Array.from({ length }, (_, i) => addDays(start, i));
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : word.endsWith("s") ? "es" : "s"}`;
const round = (n) => Math.round(n * 10) / 10;

/** Clear, ask first, costs points, don't. */
export const LEVELS = ["Clear", "Ask first", "Costs you", "Don't"];
const BIG = 5; // losing this many points of a final grade is a "don't"

export const meets = (c, d, term) => d >= term.start && d <= term.end && c.days.includes(weekday(d)) && !c.off.includes(d);

export function costOf(course, days, term) {
  const a = course.absence, reasons = [], asks = [];
  const missed = days.filter((d) => meets(course, d, term)).length;
  let low = 0, high = 0, fail = false, freeUsed = 0;

  if (missed) {
    const total = a.used + missed;
    if (a.failAt != null && total >= a.failAt) { fail = true; reasons.push(`${plural(total, "absence")} fails the class`); }
    if (a.free == null) {
      if (a.penalty) { high += a.penalty * missed; asks.push("how many absences are free"); }
      else asks.push("the absence rule");
      reasons.push(`Miss ${plural(missed, "class")}; the syllabus doesn't give a clear absence rule`);
    } else {
      const extra = Math.max(0, total - a.free) - Math.max(0, a.used - a.free);
      freeUsed = missed - extra;
      if (freeUsed) reasons.push(a.free >= 99 ? `Miss ${plural(missed, "class")}; attendance isn't graded` : freeUsed === a.free - a.used ? `Uses ${freeUsed === 1 ? "your last free absence" : `all ${freeUsed} free absences you have left`}` : `Uses ${freeUsed} of the ${a.free - a.used} free absences you have left`);
      if (extra) {
        if (a.penalty == null) { asks.push("the penalty for extra absences"); reasons.push(`${plural(extra, "absence")} over the limit`); }
        else if (a.about) { high += extra * a.penalty; asks.push("how absences count"); reasons.push(`Miss ${plural(extra, "class")}; you get points for showing up, about ${round(extra * a.penalty)} in all`); }
        else { low += extra * a.penalty; high += extra * a.penalty; reasons.push(`${plural(extra, "absence")} over the limit: −${round(extra * a.penalty)} points`); }
      }
    }
  }

  // Dropped scores cover the most expensive missed ones first.
  const left = { ...course.drops };
  const first = days[0], last = days.at(-1), gone = (e) => (e.end ? first <= e.date && last >= e.end : days.includes(e.date));
  for (const e of course.events) if (e.end && !gone(e) && first <= e.end && last >= e.date) { asks.push(`which day ${e.name} is`); reasons.push(`${e.name} could be on one of those days`); }
  const hit = course.events.filter(gone).sort((x, y) => (y.weight ?? BIG) - (x.weight ?? BIG));
  for (const e of hit) {
    if (e.group && left[e.group] > 0) { left[e.group]--; reasons.push(`${e.name} can be your dropped score`); continue; }
    if (e.makeup === "yes") { asks.push(`a make-up for ${e.name}`); reasons.push(`${e.name} has a make-up`); continue; }
    if (e.weight == null) { asks.push(`how much ${e.name} counts`); reasons.push(`${e.name} is that day`); high += 1; continue; }
    high += e.weight;
    if (e.makeup === "no") { low += e.weight; reasons.push(`${e.name} can't be made up: −${round(e.weight)} points`); }
    else { asks.push(`a make-up for ${e.name}`); reasons.push(`${e.name} is worth ${round(e.weight)} points`); }
  }
  const due = (course.dues ?? []).filter((x) => days.includes(x.date)); // work you can hand in from anywhere, so it's only a heads-up
  if (due.length) reasons.push(`Due while you're away: ${due.slice(0, 2).map((x) => x.name).join(", ")}${due.length > 2 ? ` and ${due.length - 2} more` : ""}`);
  low = round(low); high = round(high);
  const level = fail || high >= BIG ? 3 : low > 0 || high > 0 ? 2 : asks.length ? 1 : 0;
  return { course: course.name, missed, freeUsed, low, high, fail, level, reasons, asks };
}

export function tripCost(courses, start, length, term) {
  const days = span(start, length), rows = courses.map((c) => costOf(c, days, term));
  const sum = (k) => round(rows.reduce((n, r) => n + r[k], 0));
  const level = Math.max(0, ...rows.map((r) => r.level));
  const score = rows.reduce((n, r) => n + (r.fail ? 1000 : 0) + r.high + r.asks.length * .5 + r.freeUsed * .05 + r.missed * .01, 0);
  return { start, end: days.at(-1), rows, level, low: sum("low"), high: sum("high"), missed: sum("missed"), score };
}

/** Every start date in the window that the trip fits in, in date order. */
export function starts({ from, to, length, weekend }) {
  const out = [];
  for (let d = from; addDays(d, length - 1) <= to && out.length < 400; d = addDays(d, 1)) {
    const wd = span(d, length).map(weekday);
    if (!weekend || (wd.includes(6) && wd.includes(0))) out.push(d);
  }
  return out;
}

export const allTrips = (courses, trip, term) => starts(trip).map((s) => tripCost(courses, s, trip.length, term));

/** Days in a break of 3 or more days that at least half the classes share. */
export function breakDays(courses) {
  const n = new Map();
  for (const c of courses) for (const d of c.off) n.set(d, (n.get(d) ?? 0) + 1);
  const shared = new Set([...n].filter(([, k]) => k * 2 >= courses.length).map(([d]) => d));
  return new Set([...shared].filter((d) => [[-2, -1], [-1, 1], [1, 2]].some((p) => p.every((k) => shared.has(addDays(d, k))))));
}

/** Cheapest first, skipping trips that overlap one already picked. */
export function pickBest(trips, count = 3) {
  const out = [];
  for (const t of [...trips].sort((a, b) => a.score - b.score || (a.start < b.start ? -1 : 1))) {
    if (out.every((o) => t.end < o.start || t.start > o.end)) out.push(t);
    if (out.length === count) break;
  }
  return out;
}
