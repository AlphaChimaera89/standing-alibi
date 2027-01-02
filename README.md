# Standing Alibi

**[Play it in your browser](https://alphachimaera89.github.io/standing-alibi/)**. It's free, with nothing to install and no sign-up.

![The menu: a road through the night, with a stop for every case](assets/menu.png)

![A floor plan with suspects placed on it](assets/preview.png)

![An outdoor map with hedges, water and animals](assets/preview-outdoor.png)

A deduction game about who stood where. Everyone says where they were. Place them all on the floor plan, and find out who was in the room with the victim.

- 80 cases across five levels, from 5×5 to 12×12: 40 indoors, and 40 outdoors on farms, beaches, a wildlife reserve and more
- Clues about places, furniture, animals, vehicles, plants and water, and about the people themselves: men and women, hats, glasses, scarves and beards
- A menu that's a road through the night. Every stop shows its case before you open it, and lights up once you've solved it
- A level designer that makes new cases at any difficulty, indoors or out. Each gets a name, a case number and a link, so a friend can play the same one
- Hints that explain the next step instead of just giving it away
- An illustrated, step-by-step explanation after every solved case
- Remembers what you've solved and your best times, and lets you replay any case
- Works on phones and computers, by mouse, touch or keyboard
- No accounts, no tracking. Progress stays in your browser

## Run your own copy

The website is served by GitHub Pages from the `main` branch. To host a fork, open **Settings**, then **Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.

On your computer, run `npm start` and open <http://localhost:8080>. Opening `index.html` directly won't work, because browsers block modules from files. `npm run bundle` makes a single file that does open directly.

## The menu

Each level has 16 stops, with indoor and outdoor cases by turns. You can open any of them, in any order. On a computer each difficulty level fills the window, and the mouse wheel, a swipe, Page Up, Page Down or the little building at the side move a whole level at a time. Phones, tablets and small windows scroll normally.

Cases you make or open from a friend are kept in the level designer until you delete them. A case number such as `OUT2-30028` means outdoors, level 2, seed 30028, and always gives the same case.

## Controls

| | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Choose a person | Click their card | Tap their face | Their initial |
| Pencil them in, or rub it out | Click a square | Tap | Enter |
| Place them, or take them off | Hold the left button | Hold | Shift+Enter |
| Cross a square off | Right-click (you can drag) | "Cross off", then tap | X |

Crossing a square off clears the pencil marks in it. Placing someone clears the rest of their pencil marks, crosses off their row and column, and clears everyone's marks there. Take them off and those crosses go too. You can turn the automatic crosses off under the plan.

## Rules

1. Every row and every column has exactly one person.
2. People can stand on empty floor, rugs, chairs and bunks. Everything else is solid.
3. "Beside" means directly next to something, not diagonally.
4. "Beside" and "next to" never reach through a wall, and that includes "diagonally next to".
5. Outdoors, areas take the place of rooms, and hedges, fences, ropes and stone walls separate them. People can also stand on benches, deckchairs and picnic blankets, and in flower beds and rowboats. Animals, plants and vehicles are solid.
6. Water differs from case to case. Shallow water can be stood in, deep water can't, and each case says which it has.
7. The victim was found in a room or area with exactly one other person. That person did it.
8. All statements are true, except in Perjury cases, where the culprit's is false.

Suspects are named A, B, C and so on in order. The victim's name always starts with V.

## How the difficulty works

`src/engine.js` solves cases the way a person does: one named technique at a time, cheapest first. Each technique has a cost, and a case's score is the total cost of the steps its solution needs. A case is only accepted if the solver finishes it with the techniques its level allows, so it has one answer and never needs a guess.

| Difficulty level | Board | What you need | Lowest score |
| --- | --- | --- | --- |
| Open Door (Very Easy) | 5×5, 6×6 | Statements, and rows or columns only one person can fill | 10 |
| Crossed Paths (Easy) | 7×7 | Squares that would cut someone else off | 26 |
| Locked Rooms (Medium) | 8×8, 9×9 | Two people who must fill the same two rows or columns | 42 |
| Long Night (Hard) | 10×10 | Short what-ifs: suppose, follow it, find the contradiction | 64 |
| Perjury (Very Hard) | 11×11, 12×12 | All of that, with one false statement | 84 |

The generator also rejects cases where any statement is unnecessary, and limits how many statements pin someone down directly.

If a level feels wrong, change its entry in `TIERS` in `src/world.js`, then run `npm run outdoor` to rebuild the outdoor cases (allow about 25 minutes) and `npm test` (about 15). `npm run cases` rebuilds the original 40, which are meant to stay as they are.

## Original and new cases

| | Original 40 | New 40 |
| --- | --- | --- |
| Setting | Indoors | Outdoors |
| Cases | `data/cases.js` | `data/cases-outdoor.js` |
| Saved explanations | `data/guides.js` | `data/guides-outdoor.js` |
| Case numbers | `1-1` to `5-8` | `o1-1` to `o5-8`, each marked `"set": "outdoors"` |
| Places and cast | `src/world.js` | `src/outdoors.js` |
| Titles and openings | `tools/stories.mjs` | `tools/stories-outdoor.mjs` |
| Builder | `tools/build-cases.mjs` | `tools/build-outdoor.mjs` |

The two sets never share a file, so the new cases can be changed or rebuilt on their own. `npm test` fails if any of the original 40 changes.

## Files

| Path | What it does |
| --- | --- |
| `src/engine.js` | Solver, and wording of statements |
| `src/guide.js`, `data/guides.js`, `data/guides-outdoor.js` | Plans the clearest order for an explanation, and the saved plan for each case |
| `src/explain.js` | Puts those plans into plain English, for hints and full solutions |
| `src/generate.js`, `src/worker.js` | Floor plans and the search for good sets of statements |
| `src/world.js`, `src/outdoors.js` | Cast, settings and levels |
| `src/art.js`, `src/outart.js` | All the artwork, as SVG |
| `src/scene.js`, `src/marks.js` | The night road and its sixteen landmarks |
| `src/names.js` | Names and case numbers for the cases people make |
| `src/app.js`, `src/style.css` | The game itself |
| `data/cases.js`, `data/cases-outdoor.js` | The original 40 cases, and the 40 outdoor ones |
| `tools/` | Case builder, titles and the single-file bundler |
| `tests/` | A separate brute-force check that every case has exactly one answer |

## Credits

The one-per-row-and-column mystery format was inspired by [Murdoku](https://murdoku.com) by Manuel Garand, which is well worth playing. Standing Alibi is an independent fan-made game and isn't connected with it. Its name, cast, artwork, code and cases are its own.

Fonts: Bowlby One and Familjen Grotesk, under the SIL Open Font License (see `assets/FONT-LICENSES.txt`).
