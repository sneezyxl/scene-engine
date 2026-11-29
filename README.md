# Scene engine

Short animated explainer films, built from data. A language model answers a "how does this work?" question by filling in a small form: a story shape, the places it visits, and one line of narration per beat. The engine checks that form and then does all the drawing: the set, the people, the props, the camera, the cuts and the motion.

**The rule everything rests on: the model sends data, never code that runs.** It never writes HTML, SVG or script. So a bad answer is refused or repaired before it plays, never drawn half-broken. The same form can also be drawn with different clothes, colours and rooms, without another model call.

## Run it

It's plain browser JavaScript, with no build step and no dependencies.

```bash
python3 -m http.server 4703 --bind 127.0.0.1
```

Then open:

| Page | What it shows |
|---|---|
| `kit.html` | The story shapes, played from the example forms in `runs/` |
| `follow.html?run=k_tea` | A "follow one thing" film, e.g. heat leaving a cup of tea |
| `places.html` | The places and their hand-arranged layouts |
| `journey.html` | A longer film with a travelling camera (a message crossing the internet) |
| `hold.html` | People holding and using objects |
| `flat3d.html`, `look.html`, `people_sheet.html` | The 3-D people drawn flat: bodies, wardrobe and motion |

Browsers cache the scripts, so bump the `?v=` tags on a page after editing a file it loads.

### Watch it online

**[sneezyxl.github.io/scene-engine](https://sneezyxl.github.io/scene-engine/)** plays the films in your browser, lets you edit a real form and play it, and keeps every tagged release playable under `v/<tag>/`, so you can watch the same film in v0.1 and in today's engine. It republishes on every change to `main` (`.github/workflows/pages.yml`, built by `node tools/site.cjs _site`).

To put a film on any page:

```html
<script src="https://sneezyxl.github.io/scene-engine/scene-player.js"></script>
<scene-player run="k_tea"></scene-player>
```

Or give it your own form as data: `<scene-player><script type="application/json">{"question": "...", "form": {...}}</script></scene-player>`. Pages also play a form passed in the address (`kit.html#form=<base64url JSON>`), and `?embed=1` shows only the film.

## How a film is made

1. **The model picks a story shape and fills in its form.** Shapes live in `kit_story.js` and `kit_follow.js`:

| Shape | For | The model fills in |
|---|---|---|
| `follow` | Follow one thing (water, light, heat, power) through a place | `thing`, `set`, `stops[]` (`at` a named spot, `as` a state, `label`, `say`), `closing`, `conclusion` |
| `compare` | Two things side by side | `a`, `b`, a value or test, `say[]`, `conclusion` |
| `chain` | A causes B causes C | `steps[]` (`picture`, `name`), `say[]`, `conclusion` |
| `forces` | The forces on one object | `subject`, `forces[]` (`dir`, `name`) |
| `people` | People doing things in a place | `cast[]`, `beats[]` (`who`, `does`, `thing`) |
| worlds | Inside a body, and other worlds | per world, in `kit_worlds.js`; a world is shown only once a person has approved it |
| `none` | Nothing fits | a reason. An honest refusal counts as a pass. |

   For example, `runs/k_tea/run.json` answers "Why does a cup of tea go cold if you leave it?" with `story: "follow"`, `thing: "heat"`, `set: "kitchen"`, and four stops: mug (store), mug (release), air (carry), air (spread).

2. **Check and repair.** `kit_repair.js` applies general repair rules before playback, logs what it fixed, and refuses anything that scores below 70. The grade can't see taste problems like poses or cloth, so look at frames too.

   Because a grade takes milliseconds, `kit_loop.js` can retry before anyone sees a film. A question close to one answered well before starts from that answer, often with no AI call. Otherwise the AI drafts a form, and if it falls short only the grade's problems go back to it for a patch, up to three rounds. Problems that past films failed on, kept in `runs/lessons.json`, go into the first prompt so the same mistake isn't made twice.

3. **Stage and play.** Places are data. `places/kitchen.json` holds the spots, routes between them, states (heat, water, power), react rules, effects and seeded looks: `?seed=` varies the room and `?look=time:night` pins a look. The camera frames each beat (`kit_camera.js`). People are real 3-D skeletons drawn in flat tints (`kit_people3d.js`, `rig.js`), dressed by `kit_wardrobe.js` (22 uniforms, and tens of thousands of everyday outfits before colour). They hold and use 175 objects (`kit_objects.js`), and the objects know where they belong.

## Folder layout

| Path | Contents |
|---|---|
| `kit_core.js` | Scene runtime: beats, acts, people's motion, checks |
| `kit_story.js`, `kit_follow.js`, `kit_journey.js`, `kit_worlds.js` | Story shapes and worlds |
| `kit_repair.js` | Repair rules and the grade gate |
| `kit_loop.js` | The retry loop: memory, drafts, patches and lessons around any AI (`node tools/loop.cjs "a question"`) |
| `index.html`, `scene-player.js`, `kit_inline.js` | The demo site, the `<scene-player>` embed, and forms passed in the address |
| `kit_paper.js`, `kit_people3d.js`, `rig.js`, `motion_clips.js`, `people_data.js`, `people_mesh.bin` | Drawing, people and motion |
| `kit_objects.js`, `kit_wardrobe.js` | Objects and clothes |
| `kit_camera.js`, `kit_stage.css`, `sound.js` | Camera moves, stage styling, sound effects |
| `places/` | Places written as data |
| `runs/` | Example forms written by a model on fresh questions (forms only; narration audio isn't included) |
| `tools/` | `bake_wardrobe.cjs` and `glb.cjs`, which turn the CC0 character packs into `people_data.js` |

## Status

A working prototype. Known limits:
- **The picture set is the main limit.** When a model refuses a question, the refusal usually names a missing picture or place, and that's the to-do list.
- **No narration is bundled.** The pages play `runs/<id>/v<n>.m4a` if it exists. Wire in your own text-to-speech.
- **The grading scorecard needs rebuilding** on top of `kit_repair.js`'s grade.
- **Technical subjects need working models** driven by real specs (an engine you can adjust and watch run), not films. That isn't built yet.

## Credits

Bodies, heads and motion come from Quaternius's Universal Base Characters and Universal Animation Library, released under CC0 1.0 (public domain): https://quaternius.com. Clothes, hair, hats, objects, places and all code were made for this project.

## Contributing

[![Check](https://github.com/sneezyxl/scene-engine/actions/workflows/check.yml/badge.svg)](https://github.com/sneezyxl/scene-engine/actions/workflows/check.yml)

People and AI agents both contribute, through pull requests into `main`. Every pull request runs two checks: *Data and code* (`node tools/check.cjs`, plus `node tools/grade.cjs`, which fails if any scene film's grade drops) and *Every film draws* (`node tools/smoke.cjs`, which opens every page and example run in headless Chrome). See [CONTRIBUTING.md](CONTRIBUTING.md) for how work lands, and [AGENTS.md](AGENTS.md) for AI agents.

## License

MIT. See [LICENSE](LICENSE). The Quaternius bodies and motion stay CC0, as credited above.
