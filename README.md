# Can I Go?

Find the days you can leave campus without hurting your grades.

Add your syllabi, say how long you want to be away, and Can I Go? checks every possible date against every class: free absences, quizzes and exams, dropped scores, make-up rules and breaks. It picks the dates that cost you the least, shows why on a departures board, and writes the emails to your professors.

**Going with friends?** Send one link to the group chat. Each friend adds their own classes, and it finds the dates that work for everyone. The link holds first names and one color per date. It never holds classes, grades or syllabi.

- **Private.** Syllabi are read in the browser. There's no server, account or upload.
- **Honest.** Each rule shows the sentence it came from. If a syllabus isn't clear, the app says "ask first" instead of guessing.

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
