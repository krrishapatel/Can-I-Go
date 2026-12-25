import test from "node:test";
import assert from "node:assert/strict";
import { readSyllabus } from "../parse.js";
const term = { start: "2027-01-13", end: "2027-04-28" };
const abs = (t) => { const { free, penalty, failAt } = readSyllabus("HIST 1010\n" + t, term).absence; return [free, penalty, failAt]; };

test("absence rules in different words", () => {
  assert.deepEqual(abs("You are allowed two unexcused absences. Each additional absence will lower your final grade by 3%."), [2, 3, null]);
  assert.deepEqual(abs("Your first three absences will not affect your grade. After three, each additional absence lowers the final grade by a third of a letter grade."), [3, 3.3, null]);
  assert.deepEqual(abs("Students may miss up to 2 classes without penalty. More than 6 absences will result in failing the course."), [2, null, 7]);
  assert.deepEqual(abs("Six or more absences will result in an F for the course."), [null, null, 6]);
  assert.deepEqual(abs("Attendance is not graded, but strongly encouraged."), [99, null, null]);
  assert.deepEqual(abs("2 absences will be excused without penalty. Each additional absence will lead to a 10-point deduction. Total 1000 points"), [2, 1, null]);
  assert.deepEqual(abs("Attend at least 90% of classes. You may be dropped for exceeding 3 absences (10% of scheduled meetings)."), [3, null, null]);
  assert.deepEqual(abs("Please come to class ready to talk."), [null, null, null]);
  assert.deepEqual(abs("Participation 20%\nYou have two free absences. Each additional absence lowers your participation grade by 10%."), [2, 2, null]);
});

test("dates, weights, drops and make-ups", () => {
  const c = readSyllabus(`MATH 1410: Calculus II
Lecture: MWF 10:15-11:14 am
Quizzes (lowest two quiz scores dropped) 10%
Midterm 1 20%
Midterm 2 25%
Final exam 30%
There are no make-up quizzes.
Quiz 1: Jan 29
Quiz 2: Feb 12
Quiz 3: 2/26
Midterm 1 Friday, February 19 in class
Homework 4 due Feb 22
March 6 - March 14 Spring break, no class
Midterm 2: April 2
Final exam: Tuesday, May 4, 9-11 am`, term);
  assert.equal(c.name, "MATH 1410");
  assert.deepEqual(c.days, [1, 3, 5]);
  assert.deepEqual([c.off.length, c.off[0], c.off.at(-1)], [9, "2027-03-06", "2027-03-14"]);
  assert.deepEqual(c.events.map((e) => [e.date, e.name, e.weight, e.makeup]), [
    ["2027-01-29", "Quiz 1", 10, "no"], ["2027-02-12", "Quiz 2", 10, "no"], ["2027-02-19", "Midterm 1", 20, "ask"], ["2027-02-26", "Quiz 3", 10, "no"], ["2027-04-02", "Midterm 2", 25, "ask"], ["2027-05-04", "Final exam", 30, "ask"]]);
  assert.equal(c.drops.quiz, 2);
});
test("the sample classes are read in full", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const dir = new URL("../samples/", import.meta.url);
  for (const f of readdirSync(dir)) {
    const c = readSyllabus(readFileSync(new URL(f, dir), "utf8"), term);
    assert.ok(c.days.length && c.absence.free != null && c.events.length && c.events.every((e) => e.weight != null), f);
  }
});
test("mistakes found in real syllabi stay fixed", () => {
  const read = (t) => readSyllabus(t, term);
  assert.equal(read("Students who have zero absences may have one point added to their final grade.\nFour absences per semester are allowed.").absence.free, 4);
  assert.equal(read("At 7 unexcused absences, you cannot pass the course.").absence.failAt, 7);
  assert.equal(read("You need to attend: no more than 3\nabsences across the semester.").absence.free, 3);
  assert.equal(read("Total 1000 points\n2 absences will be excused.\nEach additional absence will lead to a 10-point deduction.").absence.penalty, 1);
  assert.equal(read("Attendance will not be recorded.").absence.free, 99);
  assert.equal(read("Regular attendance is expected and absences may affect your grade.").absence.free, null);
  assert.match(read("Regular attendance is expected and absences may affect your grade.").found.vague, /^Regular/);
  assert.deepEqual(read("Quizzes will be open Thursday from 12:00am to 11:59pm").days, []);
  assert.deepEqual(read("TIME/LOCATION: 0101 T-Th 9:30-10:45AM").days, [2, 4]);
  assert.deepEqual(read("This course meets from 6:00 PM to 8:45 PM\nevery Thursday this semester.").days, [4]);
});
test("tests with their own weights, and dates that are only a week", () => {
  const c = readSyllabus("Class meets MWF 9:00 am\nMidterm 1: 15%\nMidterm 2: 25%\nMidterm 1: Feb 5\nMidterm 2: March 19\n4/5 to 4/9 Quiz 3\n4/12 to 4/16 Chapter 4 Quiz 4 4/14", term);
  assert.deepEqual(c.events.map((e) => [e.date, e.name, e.weight, e.end]), [["2027-02-05", "Midterm 1", 15, undefined], ["2027-03-19", "Midterm 2", 25, undefined], ["2027-04-05", "Quiz 3", null, "2027-04-09"], ["2027-04-14", "Quiz 4", null, undefined]]);
});
test("an old syllabus is flagged", () => {
  assert.equal(readSyllabus("HIST 1010 Spring 2026\nMidterm: Feb 12", term).oldYear, "2026");
  assert.equal(readSyllabus("HIST 1010 Spring 2027\nMidterm: Feb 12", term).oldYear, null);
});
test("odd input doesn't crash it", () => { for (const t of ["", "%%%%", "Quiz 13/45 99%", "a ".repeat(20000)]) readSyllabus(t, term); });

test("attendance policies published by five universities", async () => {
  const { POLICIES, SECOND } = await import("./published.js");
  for (const [who, text, free, penalty, ask] of [...POLICIES, ...SECOND]) {
    const c = readSyllabus("HIST 1010\nClass meets TTh 10:15-11:44 am\n" + text, term);
    assert.equal(c.absence.free, free, who);
    assert.ok([penalty].flat().includes(c.absence.penalty), `${who} ${c.absence.penalty}`);
    if (ask) assert.ok(c.found.vague, who);
  }
});

test("rules that depend on how often the class meets", () => {
  const on = (days, t) => readSyllabus(`HIST 1010\nClass meets ${days} 10:15-11:14 am\n${t}`, term).absence;
  const split = "Students may miss four (4) classes for T/Th or six (6) for M/W/F over the semester without penalty.";
  assert.equal(on("TTh", split).free, 4);
  assert.equal(on("MWF", split).free, 6);
  const hours = "Students may be dropped with an F for excessive absences, defined as nine hours of absence from a course.";
  assert.equal(on("Thursday", hours).failAt, 3);
  assert.equal(on("TTh", hours).failAt, 6);
  assert.equal(on("TTh", "Missing more than 20% of classes will result in failing the course.").failAt, 7);
  assert.equal(on("MWF", "You may miss two weeks of class without penalty.").free, 6);
});

test("points for showing up are an estimate, so the app says to ask", async () => {
  const { costOf } = await import("../engine.js");
  const c = readSyllabus("HIST 1010\nClass meets TTh 10:15-11:44 am\nAttendance 10%\nAttendance will be taken every class.", term);
  assert.deepEqual([c.absence.free, c.absence.penalty, c.absence.about], [0, 0.3, true]);
  const r = costOf(c, ["2027-02-04"], term);
  assert.equal(r.low, 0);
  assert.ok(r.asks.includes("how absences count"));
});
