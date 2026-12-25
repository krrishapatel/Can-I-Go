// Reads the calendar file Canvas makes (Calendar > Calendar Feed). It holds every class's due dates and events.
// The student downloads the file and adds it here. The app never asks for a Canvas login, a token or the private feed link.
const pad = (n) => String(n).padStart(2, "0");
const unescape = (s) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

/** "CIS-1200-001 2027A" and "CIS 1200" are the same class. */
export function courseKey(name) {
  const m = name.match(/([A-Za-z]{2,5})[\s_-]*(\d{3,5}[A-Z]?)(?![\dA-Za-z])/);
  return m ? `${m[1].toUpperCase()} ${m[2].toUpperCase()}` : name.trim();
}

function when(line) {
  const m = line.match(/:(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/);
  if (!m) return null;
  if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}`, hour: null };
  // Canvas gives times in UTC, so 11:59 pm on Friday is stored as Saturday. Use the student's own clock.
  const d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hour: d.getHours() };
}

export const isCalendar = (text) => /^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text);

/** @returns {{name:string, items:{date:string,name:string,test:boolean}[]}[]} */
export function readCanvas(text) {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/), courses = new Map();
  let e = null;
  for (const l of lines) {
    if (/^BEGIN:VEVENT/i.test(l)) e = {};
    else if (e && /^SUMMARY[;:]/i.test(l)) e.title = unescape(l.slice(l.indexOf(":") + 1));
    else if (e && /^DTSTART[;:]/i.test(l)) e.at = when(l);
    else if (e && /^END:VEVENT/i.test(l)) {
      const m = e.title?.match(/^(.*)\[([^\]]+)\]\s*$/);
      if (m && e.at) {
        const key = courseKey(m[2]), name = m[1].trim() || "Untitled", { date, hour } = e.at;
        // A quiz due at midnight is taken online. An exam or a daytime quiz is likely in the room.
        const word = /\b(exam|mid-?term|final|presentation)\b/i.test(name) && !/\b(review|practice|paper|essay|report|project|draft|outline|slides|survey|reflection|corrections?)\b/i.test(name);
        const quiz = /\b(quiz|test)\b/i.test(name) && !/practice|review/i.test(name) && hour !== null && hour >= 7 && hour < 22;
        if (!courses.has(key)) courses.set(key, []);
        const list = courses.get(key);
        if (!list.some((x) => x.date === date && x.name === name)) list.push({ date, name: name.slice(0, 60), test: word || quiz });
      }
      e = null;
    }
  }
  return [...courses].map(([name, items]) => ({ name, items: items.sort((a, b) => (a.date < b.date ? -1 : 1)) }));
}

const groupOf = (n) => (/quiz/i.test(n) ? "quiz" : /mid-?term/i.test(n) ? "midterm" : /presentation/i.test(n) ? "presentation" : /\bfinal\b/i.test(n) ? "final" : "exam");
const label = (n) => n.toLowerCase().match(/(quiz|mid-?term|exam|test|final|presentation)\s*#?\s*(\d+)?/)?.slice(1).join("") ?? n.toLowerCase();

/** Adds Canvas dates to a class. The syllabus wins when both have the same test, since it has the weights and rules. */
export function addCanvas(course, items) {
  course.canvas = items;
  course.dues = items.filter((x) => !x.test).map(({ date, name }) => ({ date, name }));
  for (const x of items.filter((x) => x.test))
    if (!course.events.some((e) => label(e.name) === label(x.name) || e.date === x.date)) course.events.push({ date: x.date, name: x.name, group: groupOf(x.name), weight: null, makeup: "ask", from: "Canvas" });
  course.events.sort((a, b) => (a.date < b.date ? -1 : 1));
  return course;
}
export const blankCourse = (name) => ({ name, days: [], off: [], absence: { free: null, used: 0, penalty: null, failAt: null }, events: [], drops: {}, found: {} });
