# Notes for AI agents

You are working on a scene engine: a language model answers "how does this work?" by filling in a form, and this engine checks the form and draws a short film from it. Read the [README](README.md) for what it does and where it's going, [docs/DESIGN.md](docs/DESIGN.md) for the full design section by section ([docs/LEARN_AND_PLAY.md](docs/LEARN_AND_PLAY.md) is a separate roadmap that waits until scenes work), and [CONTRIBUTING.md](CONTRIBUTING.md) for how work lands. This file is the short version, plus what's easy to get wrong.

## Rules that are never bent

- **The model sends data, never code that runs.** Don't add any path where form content becomes HTML, SVG markup, script or `eval`. Text from a form goes into the page as text.
- **No dependencies and no required build step.** The pages run straight from a static server. Tools in `tools/` may use Node's standard library only.
- **Never push to `main`.** Work on a branch, open a pull request, let the checks run, and wait for review. Don't merge your own pull request.
- **Never create or push tags.** A tag marks a finished roadmap phase, and only the owner makes one (see Releases in [CONTRIBUTING.md](CONTRIBUTING.md#releases)). If you think a phase is done, say so in your pull request.
- **Don't copy existing shows, films or games.** No characters, names, logos or recreated scenes. Generic styles (cel anime, soft pastel, mixed media) are fine.

## Commands

| What | Command |
|---|---|
| Fast checks (run before every pull request) | `node tools/check.cjs` |
| No scene film's grade got worse | `node tools/grade.cjs` (`--update` writes a new baseline; explain why in the pull request) |
| No scene film's body laws got worse | `node tools/referee.cjs` (`--film id` lists every finding with its time; `--update` writes a new baseline; explain why in the pull request). Its test: `node tools/referee_test.cjs` |
| Pack the people data after baking | `node tools/pack_people.cjs` (`--check` changes nothing) |
| Check a form against the schema | `node tools/loop.cjs --validate form.json` (`--show-schema` prints it, for structured output) |
| The retry loop works | `node tools/loop_test.cjs` (a scripted AI; no network) |
| Score AIs on the bench | `node tools/bench.cjs` (asks real AIs from `bench/models.json`; `--ai name="cmd"` for one run; `--judge` adds the vision judge; `--help`). Its test: `node tools/bench_test.cjs` |
| What the bench says to build next | `bench/out/backlog.md`; `node tools/backlog.cjs` shows it as issues. Don't run `--file` unless the owner asks: it files GitHub issues |
| Answer a question with the loop | `node tools/loop.cjs "a question"` (memory only), add `--ai "<command>"` for any AI command line that reads stdin |
| What your change does to the films | `node tools/frames.cjs --against main` (report in `frames/index.html`; say why in the pull request if frames changed) |
| Every page and example run draws | `node tools/smoke.cjs` (headless Chrome; `CHROME=/path` if needed) |
| Serve locally | `python3 -m http.server 4703 --bind 127.0.0.1` |
| Redraw README diagrams | `node tools/draw_docs.cjs` |
| Render one frame | open `follow.html?run=k_tea&t=12` (`?t=` freezes time and sets the title to `ready`) |
| See the body laws on a frame | open `kit.html?run=party&debug=physics&t=13.9` |

## Where things are

- Story shapes: `kit_story.js`, `kit_follow.js`, `kit_journey.js`, `kit_worlds.js`
- The shape every form must have: `schema/form.schema.json`, checked by `kit_schema.js`. Add a story shape, plan kind or follow thing to the engine and you must add it here too; `tools/check.cjs` fails until you do
- Repair rules and the grade gate (refuses below 70): `kit_repair.js`
- Checks of the spoken lines (stock phrases, units, length), which the grade and the retry loop use: `kit_narration.js`
- The body referee (samples people as drawn, 60 times a second, and measures the laws of the body): `kit_referee.js`; its baseline: `runs/referee.json`
- The retry loop (memory, drafts, patches, lessons): `kit_loop.js`; lessons it applies: `runs/lessons.json`
- Runtime, beats and motion: `kit_core.js`; camera: `kit_camera.js`; the tone over the whole frame (the colour grade, not the grade score): `kit_tone.js`
- Drawing: `kit_paper.js` (SVG sets and objects), `kit_people3d.js` (WebGL2 people), `kit_pack.js` (unpacks the people mesh and builds hair, hats and skirts), `rig.js`
- Items and clothes: `kit_objects.js`, `kit_wardrobe.js`
- Places as data: `places/`; example forms from models: `runs/` (listed in `runs/manifest.json`)
- Generated data, don't hand-edit: `people_data.js`, `people_mesh_m.bin` and `people_mesh_f.bin` (one per body), `motion_clips.js`. They are packed: after baking, run `node tools/pack_people.cjs`, which turns the baker's `people_mesh.bin` into the two files and checks they unpack to exactly what was baked (`tools/check.cjs` fails until you do). Hair and hat shapes live in `kit_pack.js`, shared by the baker and the page

## Easy to get wrong

- **Bump `?v=` tags.** After changing a script, bump its `?v=` on every page that loads it, or browsers keep the old copy. `tools/check.cjs` warns when pages disagree. Keep each `<script src>` tag on its own line, so two pull requests that bump different scripts don't conflict.
- **Branch from `main`, not from another open pull request.** Merges are squashed, so a stacked branch conflicts as soon as the one under it merges. If you must stack, see step 2 of [CONTRIBUTING.md](CONTRIBUTING.md#how-work-flows) for the rebase that fixes it.
- **Match the file you're in.** Code style differs between files; follow what's around your change rather than reformatting a whole file in an unrelated pull request.
- **Keep frames steady.** A film must draw the same frame every time at the same `?t=`. Don't use `Math.random()` or the clock in drawing code; use a fixed seed. `node tools/frames.cjs` fails on any frame that comes out different twice.
- **The grade can't see taste.** A form can pass the grade and still look wrong. For anything visual, look at frames and put a picture in the pull request.
- **Keep pull requests to one topic.** Say which model you are in the pull request description.
- **`runs/` are records.** Don't edit an existing run to make a test pass; add a new one.
- **Held-out bench questions stay held out.** Don't record a run for a held-out question in `bench/questions.json` or tune on it; once one is recorded, move it to tuning and write a new held-out question.
- **Never lower `runs/grades.json` to get a check through.** A score drop means a film got worse. Fix the cause, or explain in the pull request why the drop is right.
- **Never raise `runs/referee.json` to get a check through.** A rise means a body moves less like a body. Fix the cause, or explain in the pull request why the new number is right.
