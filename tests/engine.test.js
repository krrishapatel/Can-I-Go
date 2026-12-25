import test from "node:test";
import assert from "node:assert/strict";
import { costOf, tripCost, starts, allTrips, pickBest, addDays, breakDays } from "../engine.js";
import { encode, decode, merge, rankGroup } from "../group.js";
const term = { start: "2027-01-13", end: "2027-04-28" };
const base = { name: "X", days: [1, 3, 5], off: [], absence: { free: 2, used: 0, penalty: 3, failAt: 6 }, events: [], drops: {} };
const wk = ["2027-02-15", "2027-02-16", "2027-02-17", "2027-02-18", "2027-02-19"]; // Mon to Fri

test("free absences go first, then each extra one costs", () => {
  const r = costOf(base, wk, term);
  assert.deepEqual([r.missed, r.freeUsed, r.low, r.high, r.level], [3, 2, 3, 3, 2]);
  assert.equal(costOf({ ...base, absence: { ...base.absence, used: 2 } }, wk, term).low, 9);
  assert.equal(costOf({ ...base, absence: { ...base.absence, used: 4 } }, wk, term).low, 9, "absences already over the limit aren't charged twice");
  assert.equal(costOf({ ...base, absence: { ...base.absence, used: 3 } }, wk, term).fail, true);
  assert.equal(costOf({ ...base, off: wk }, wk, term).missed, 0);
});
test("a dropped score covers the most expensive missed one", () => {
  const events = [{ date: wk[0], name: "Quiz 1", weight: 2, group: "quiz", makeup: "no" }, { date: wk[2], name: "Quiz 2", weight: 4, group: "quiz", makeup: "no" }];
  assert.equal(costOf({ ...base, events, drops: { quiz: 1 }, absence: { free: 9, used: 0, penalty: 0, failAt: null } }, wk, term).low, 2);
});
test("unclear rules are never shown as clear", () => {
  const vague = { ...base, absence: { free: null, used: 0, penalty: null, failAt: null } };
  assert.equal(costOf(vague, wk, term).level, 1);
  const exam = { ...base, events: [{ date: wk[1], name: "Midterm", weight: 20, makeup: "ask" }] };
  const r = costOf(exam, [wk[1]], term);
  assert.deepEqual([r.low, r.high, r.level], [0, 20, 3]);
  assert.equal(costOf({ ...base, events: [{ date: wk[1], name: "Midterm", weight: null, makeup: "no" }] }, [wk[1]], term).level, 2);
});
test("best trips are the cheapest and don't overlap", () => {
  const trip = { from: "2027-02-01", to: "2027-03-31", length: 4, weekend: true };
  const all = allTrips([base], trip, term), best = pickBest(all);
  assert.equal(best.length, 3);
  assert.equal(best[0].score, Math.min(...all.map((t) => t.score)));
  assert.ok(all.every((t) => t.end <= trip.to && t.end === addDays(t.start, 3)));
  assert.equal(tripCost([base, base], wk[0], 5, term).low, 6);
});
test("breaks are found, single days off aren't", () => {
  const off = ["2027-03-01", "2027-03-08", "2027-03-09", "2027-03-10"];
  assert.deepEqual([...breakDays([{ off }, { off: off.slice(1) }])].sort(), off.slice(1));
});
test("group link round trip, merging and ranking", () => {
  const trip = { from: "2027-02-01", to: "2027-02-20", length: 3, weekend: true }, n = starts(trip).length;
  const a = { trip, people: [{ name: "Maya", levels: "0".repeat(n) }] }, b = { trip, people: [{ name: "Zoë", levels: "3" + "1".repeat(n - 1) }] };
  assert.deepEqual(decode(encode(b)), b);
  const both = merge(a, b);
  assert.equal(both.people.length, 2);
  assert.notEqual(rankGroup(both)[0].start, starts(trip)[0]);
  assert.equal(rankGroup(both).at(-1).start, starts(trip)[0]);
});
test("broken or edited links are refused", () => {
  const bad = (x) => decode(btoa(JSON.stringify(x)));
  for (const x of ["", "###", "abc"]) assert.equal(decode(x), null);
  assert.equal(bad([1, "2027-02-01", "2027-02-20", 9999, 0, []]), null);
  assert.equal(bad([1, "<b>", "2027-02-20", 3, 0, []]), null);
  assert.deepEqual(bad([1, "2027-02-01", "2027-02-20", 3, 0, [["Al", "9"], [5, "0"]]]).people, []);
});

test("a test that is only given as a week asks which day", () => {
  const c = { name: "X", days: [], off: [], absence: { free: 99, used: 0, penalty: null, failAt: null }, drops: {}, events: [{ date: "2027-04-05", end: "2027-04-09", name: "Quiz 3", weight: 4, group: "quiz", makeup: "no" }] };
  const t = { start: "2027-01-13", end: "2027-04-28" }, days = (a, n) => Array.from({ length: n }, (_, i) => addDays(a, i));
  const some = costOf(c, days("2027-04-08", 4), t), all = costOf(c, days("2027-04-04", 7), t), none = costOf(c, days("2027-04-10", 3), t);
  assert.deepEqual([some.level, some.high, some.asks], [1, 0, ["which day Quiz 3 is"]]);
  assert.deepEqual([all.level, all.low], [2, 4]);
  assert.equal(none.level, 0);
});
