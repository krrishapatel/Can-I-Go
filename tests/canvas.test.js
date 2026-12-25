process.env.TZ = "America/New_York";
import test from "node:test";
import assert from "node:assert/strict";
import { readCanvas, addCanvas, courseKey, isCalendar, blankCourse } from "../canvas.js";
import { costOf } from "../engine.js";
const cal = (...e) => `BEGIN:VCALENDAR\r\n${e.map(([at, s]) => `BEGIN:VEVENT\r\nDTSTART${at}\r\nSUMMARY:${s}\r\nEND:VEVENT\r\n`).join("")}END:VCALENDAR\r\n`;

test("11:59 pm on Friday stays on Friday", () => {
  assert.deepEqual(readCanvas(cal([":20270206T045900Z", "Essay 1 [WRIT-0200-301 2027A]"])), [{ name: "WRIT 0200", items: [{ date: "2027-02-05", name: "Essay 1", test: false }] }]);
});
test("exams and daytime quizzes are tests, midnight quizzes and drafts are just due", () => {
  const { items } = readCanvas(cal([";VALUE=DATE:20270219", "Midterm 1 [CHEM 1021]"], [":20270301T150000Z", "Quiz 2 [CHEM 1021]"], [":20270309T045900Z", "Quiz 3 [CHEM 1021]"], [":20270401T150000Z", "Final paper draft [CHEM 1021]"], [":20270402T150000Z", "Practice midterm [CHEM 1021]"]))[0];
  assert.deepEqual(items.map((x) => x.test), [true, true, false, false, false]);
});
test("folded lines, escaped commas and events with no class", () => {
  const c = readCanvas("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20270301T150000Z\r\nSUMMARY:Lab 1\\, part\r\n  two [CHEM 1021]\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270301T150000Z\r\nSUMMARY:Dentist\r\nEND:VEVENT\r\nEND:VCALENDAR");
  assert.deepEqual(c.map((x) => x.items[0].name), ["Lab 1, part two"]);
});
test("one class written three ways", () => {
  for (const n of ["CIS-1200-001 2027A", "CIS 1200", "cis1200"]) assert.equal(courseKey(n), "CIS 1200");
  assert.equal(isCalendar("BEGIN:VCALENDAR\n"), true);
  assert.equal(isCalendar("CIS 1200 syllabus"), false);
});
test("the syllabus wins when both list the same test, and due dates never cost points", () => {
  const c = blankCourse("CHEM 1021"); c.days = [4]; c.absence.free = 3;
  c.events = [{ date: "2027-02-18", name: "Midterm 1", weight: 20, group: "midterm", makeup: "no" }];
  addCanvas(c, [{ date: "2027-02-19", name: "Midterm 1", test: true }, { date: "2027-04-15", name: "Exam 2", test: true }, { date: "2027-02-05", name: "Essay 1", test: false }]);
  assert.deepEqual(c.events.map((e) => [e.name, e.weight]), [["Midterm 1", 20], ["Exam 2", null]]);
  const r = costOf(c, ["2027-02-05", "2027-02-06"], { start: "2027-01-13", end: "2027-04-28" });
  assert.equal(r.level, 0);
  assert.match(r.reasons.join(), /Due while you're away: Essay 1/);
});
