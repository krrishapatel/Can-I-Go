// The group link. It holds the trip, first names and one digit per start date (0 clear to 3 don't).
// Classes, grades and syllabi never go in it. Everything read back is checked, since anyone can edit a link.
import { starts } from "./engine.js";
const DATE = /^\d{4}-\d\d-\d\d$/;

export function encode({ trip, people }) {
  const raw = JSON.stringify([1, trip.from, trip.to, trip.length, trip.weekend ? 1 : 0, people.map((p) => [p.name, p.levels])]);
  return btoa(String.fromCharCode(...new TextEncoder().encode(raw))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(text) {
  try {
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const [v, from, to, length, weekend, list] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (v !== 1 || !DATE.test(from) || !DATE.test(to) || !Number.isInteger(length) || length < 1 || length > 14) return null;
    const trip = { from, to, length, weekend: weekend === 1 }, n = starts(trip).length;
    if (!n || !Array.isArray(list)) return null;
    const people = list.slice(0, 20).filter((p) => Array.isArray(p) && typeof p[0] === "string" && p[0].trim() && typeof p[1] === "string" && p[1].length === n && /^[0-3]+$/.test(p[1]))
      .map(([name, levels]) => ({ name: name.trim().slice(0, 24), levels }));
    return { trip, people };
  } catch { return null; }
}

const same = (a, b) => ["from", "to", "length", "weekend"].every((k) => a[k] === b[k]);
/** Joins two copies of the same plan, so two friends can answer at once. The later copy wins for a repeated name. */
export function merge(a, b) {
  if (!a || !same(a.trip, b.trip)) return b;
  const people = new Map([...a.people, ...b.people].map((p) => [p.name.toLowerCase(), p]));
  return { trip: b.trip, people: [...people.values()] };
}

/** Fewest people who really can't go, then the lowest total trouble, then the earliest. */
export function rankGroup({ trip, people }) {
  return starts(trip).map((start, i) => {
    const each = people.map((p) => ({ name: p.name, level: +p.levels[i] }));
    return { start, each, cant: each.filter((e) => e.level === 3).length, total: each.reduce((n, e) => n + e.level, 0) };
  }).sort((a, b) => a.cant - b.cant || a.total - b.total || (a.start < b.start ? -1 : 1));
}
