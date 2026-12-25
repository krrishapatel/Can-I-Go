# Can I Go?

**Try it: https://krrishapatel.github.io/Can-I-Go/**

Find the days you can leave campus without hurting your grades.

Add your syllabi, say how long you want to be away, and Can I Go? checks every possible date against every class: free absences, quizzes and exams, dropped scores, make-up rules and breaks. It picks the dates that cost you the least, shows why on a departures board, and writes the emails to your professors.

**Going with friends?** Send one link to the group chat. Each friend adds their own classes, and it finds the dates that work for everyone. The link holds first names and one color per date. It never holds classes, grades or syllabi.

- **Private.** Syllabi are read in the browser. There's no server, account or upload.
- **Honest.** Each rule shows the sentence it came from. If a syllabus isn't clear, the app says "ask first" instead of guessing.

## Why
You want a long weekend at home, or five friends want one trip. So everyone digs through their syllabi: how many absences do I get, is there a quiz that Friday, does it get dropped? Then the group chat dies because nobody can agree on a date.

## What was hard
- **Real syllabi are messy.** The first version read room numbers and zip codes as course names, and office hours as class times. "You can miss 10% of classes" got read as losing 10 points. Trying it on 20 real syllabi from college websites is what turned these up.
- **The same rule is written many ways.** "First absence is excused", "two unexcused absences" and "more than 6 absences will result in failing" all have to become numbers the calculator can use.
- **The best dates weren't always useful.** At first it kept suggesting spring break, when everyone is already free. Now breaks are left out of the suggestions.
- **Sharing without oversharing.** Friends need to know which dates work for you, but not why. The group link only holds the trip dates, first names, and one digit per date.

## What I learned
- Made-up test files only have the problems you already thought of. Real ones have the rest.
- It's better to say "ask first" than to guess. A wrong answer here could cost someone part of their grade.
- The easiest way to protect private information is to never collect it. Everything runs in the browser, so there's nothing to leak.

## What's next
- Import classes and due dates from Canvas
- Read scanned syllabi, which don't work yet
- Get better at vague attendance rules, which the reader still misses the most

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
- `samples/`: four made-up syllabi
- `fonts/`: Overpass and B612 Mono (SIL Open Font License)

This is an estimate. Your professor has the final word.
