# Standing Alibi

A deduction game about who stood where. Everyone says where they were. Place them all on the floor plan, and find out who was in the room with the victim.

- 40 cases across five levels, set in eight places
- New cases on demand, each with its own shareable link
- Hints that explain the next step instead of just giving it away
- Full worked reasoning after every solved case
- Works on phones and computers, by mouse, touch or keyboard
- No accounts, no tracking. Progress stays in your browser

## Play it

On GitHub Pages: open **Settings**, then **Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save. The game appears at `https://<your-username>.github.io/<repo-name>/` after a minute or two.

On your computer: run `npm start` and open <http://localhost:8080>. (Opening `index.html` directly won't work, because browsers block modules from files. Run `npm run bundle` for a single file that does open directly.)

## Rules

1. Every row and every column has exactly one person.
2. Things with a dark outline are solid. You can stand on rugs, chairs and bunks.
3. "Beside" means directly next to something, not diagonally, and in the same room.
4. The victim was found in a room with exactly one other person. That person did it.
5. All statements are true, except in Perjury cases, where the culprit's is false.

## How the difficulty works

`src/engine.js` solves cases the way a person does: one named technique at a time, cheapest first. Each technique has a cost, and a case's score is the total cost of the steps its solution needs. A case is only accepted if the solver finishes it with the techniques its level allows, so it has one answer and never needs a guess.

| Level | People | What you need | Score |
| --- | --- | --- | --- |
| Open Door | 5 | Statements, and rows or columns only one person can fill | 12–20 |
| Crossed Paths | 6 | Squares that would cut someone else off | 24–38 |
| Locked Rooms | 7 | Two people who must fill the same two rows or columns | 42–62 |
| Long Night | 8 | Short what-ifs: suppose, follow it, find the contradiction | 66–105 |
| Perjury | 6 | All of that, with one false statement | 46–90 |

The generator also rejects cases where any statement is unnecessary, and limits how many statements pin someone down directly.

If a level feels wrong, change its entry in `TIERS` in `src/world.js`, then run `npm run cases` to rebuild (allow about ten minutes) and `npm test`.

## Files

| Path | What it does |
| --- | --- |
| `src/engine.js` | Solver, hints and wording of statements |
| `src/generate.js` | Floor plans and the search for good sets of statements |
| `src/world.js` | Cast, settings and levels |
| `src/art.js` | All the artwork, as SVG |
| `src/app.js`, `src/style.css` | The game itself |
| `data/cases.js` | The 40 cases |
| `tools/` | Case builder, titles and the single-file bundler |
| `tests/` | A separate brute-force check that every case has exactly one answer |

## Credits

The one-per-row-and-column mystery format was inspired by [Murdoku](https://murdoku.com) by Manuel Garand, which is well worth playing. Standing Alibi is an independent fan-made game and isn't connected with it. Its name, cast, artwork, code and cases are its own.

Fonts: Bowlby One and Familjen Grotesk, under the SIL Open Font License (see `assets/FONT-LICENSES.txt`).
