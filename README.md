# Can I Go?

**Try it: https://krrishapatel.github.io/Can-I-Go/**

Find the days you can leave campus without hurting your grades.

Add your syllabi, say how long you want to be away, and Can I Go? checks every possible date against every class: free absences, quizzes and exams, dropped scores, make-up rules and breaks. It picks the dates that cost you the least, shows why on a departures board, and writes the emails to your professors.

**Going with friends?** Send one link to the group chat. Each friend adds their own classes, and it finds the dates that work for everyone. The link holds first names and one color per date. It never holds classes, grades or syllabi.

- **Reads what you have.** PDFs, scans, photos, pasted text, and the calendar file from Canvas for due dates.
- **Private.** Everything is read in the browser. There's no server, account or upload, and it never asks for your Canvas login.
- **Honest.** Each rule shows the sentence it came from. If a syllabus isn't clear, the app says "ask first" instead of guessing.

## Why
You want a long weekend at home, or five friends want one trip. So everyone digs through their syllabi: how many absences do I get, is there a quiz that Friday, does it get dropped? Then the group chat dies because nobody can agree on a date.

## What was hard
- **Real syllabi are messy.** The first version read room numbers and zip codes as course names, and office hours as class times. "You can miss 10% of classes" got read as losing 10 points. Trying it on 20 real syllabi from college websites is what turned these up.
- **The same rule is written many ways.** "First absence is excused", "two unexcused absences" and "more than 6 absences will result in failing" all have to become numbers the calculator can use.
- **The best dates weren't always useful.** At first it kept suggesting spring break, when everyone is already free. Now breaks are left out of the suggestions.
- **Sharing without oversharing.** Friends need to know which dates work for you, but not why. The group link only holds the trip dates, first names, and one digit per date.

## What I learned
- **Fixing the examples you have isn't the same as fixing the problem.** I added new attendance rules until my 20 syllabi looked better, then tried 8 policies published by Penn, Notre Dame and Michigan State. The new version scored 4 out of 8, exactly the same as the old one. It had only learned the syllabi I'd already seen.
- **Write down the right answer before you run it.** It's easy to look at an output and decide it's close enough. For the published policies, the answers came first. After fixing what they showed, the reader got 6 out of 6 on a second set it had never seen.
- **Small wording changes break things.** Curly quotes around "free" absences, "three points" instead of "3 points", and "your grade will drop" instead of "lowers your grade" each made it miss a rule.
- **Sometimes the right answer is no answer.** One professor gives "three free passes", but they're for skipping the reading, not the class. When a rule isn't clear, the app says "ask first", because a wrong guess could cost someone part of their grade.
- **A deadline depends on where you are.** Canvas saves 11:59 pm on Friday as Saturday morning in UTC. Without converting it, every late-night deadline lands on the wrong day.
- **People switch tabs.** Reading a scan froze whenever the tab was in the background, because the browser pauses drawing there. It would have looked broken to anyone who checked their phone or another tab while waiting.
- **The mathematically best answer can be useless.** The cheapest dates to leave were always spring break. The math was right, and it helped nobody.
- **The easiest way to protect private information is to never collect it.** Everything runs in the browser, so there's no account, server or database that could leak. It also ruled out the easy way to connect Canvas, which needs a private access token, so the app reads a calendar file instead.

## What's next
- Try it with students on their own syllabi, and see which answers they don't trust
- Read exam dates from schedule tables that scans split across lines
- Handle classes with different rules for lecture and recitation

## Run it
```bash
python3 -m http.server 3142   # then open http://localhost:3142
npm test                      # Node 22+
```

## Files
- `parse.js`: finds class days, absence rules, exam dates, weights, drops and make-up rules in the text
- `engine.js`: the cost of each trip, and the ranking
- `group.js`: the group link
- `pdf.js`: PDF to text, using [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0, in `vendor/`)
- `ocr.js`: text from scans and photos, using [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0, in `vendor/ocr/`). It only downloads when a file needs it
- `canvas.js`: due dates and tests from a Canvas calendar file
- `tests/published.js`: real attendance policies from university teaching centers, with the right answers
- `samples/`: four made-up syllabi
- `fonts/`: Overpass and B612 Mono (SIL Open Font License)

This is an estimate. Your professor has the final word.
