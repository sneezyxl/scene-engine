# Scene engine

**Ask how something works. Get a short animated film that shows you.**

![A frame from the tea film: a kitchen with a kettle, a pan on the stove, a person, a mug of tea and an open fridge, drawn in flat tints](docs/frame_wide.png)

Short animated explainer films, built from data. A language model answers a "how does this work?" question by filling in a small form: a story shape, the places it visits, and one line of narration per beat. The engine checks that form and then does all the drawing: the set, the people, the props, the camera, the cuts and the motion.

**The rule everything rests on: the model sends data, never code that runs.** It never writes HTML, SVG or script. So a bad answer is refused or repaired before it plays, never drawn half-broken. The same form can also be drawn with different clothes, colours and rooms, without another model call.

<table><tr>
<td width="50%"><img src="docs/frame_close.png" alt="Close-up of the mug with a 'Heat escapes' label and the narration strip below"></td>
<td width="50%"><img src="docs/frame_ward.png" alt="Rows of 3-D people in different tops, drawn flat in teal tints"></td>
</tr><tr>
<td><sub>The camera finds the mug and labels the beat: <code>follow.html?run=k_tea</code></sub></td>
<td><sub>Real 3-D bodies drawn flat, dressed from 24,000+ outfits: <code>flat3d.html</code></sub></td>
</tr></table>

## Where this is going

Text answers cost almost nothing to make. A good visual explanation still costs an artist hours. The goal is a visual explanation that costs about as much as text, and that can be checked for correctness because it's built from data and simulation rather than drawn freehand.

The subjects are meant to be open-ended: how gravity pulls, how a motor turns, why tea goes cold, how to land a kickflip, what a budget looks like as a chart, how a week fits on a calendar. Any AI fills in the same form, and the engine does the rest.

![Pipeline: question, any AI, the form, check and repair, build the scene, draw in styles, film. An item library feeds the scene and a style library feeds the drawing.](docs/pipeline.svg)

### One item, many styles, mixed in one shot

![The engine's mug drawn five ways: flat, cel/anime, sketch, ASCII, and a hybrid that mixes them](docs/styles.svg)

Because every item is stored once as shapes rather than as a finished picture, every style can draw it.

**Looks are dressed like people.** The wardrobe builds 24,202 sensible outfits from a few dozen tops, bottoms and shoes. Styles work the same way: a look is one choice per slot, and rules rule out the clashes.

| Slot | Options |
|---|---|
| **Line** | none, thin ink, thick ink, coloured line, sketchy, brush, offset print, dotted |
| **Shading** | flat, two-tone cel, three-tone, soft gradient, halftone dots, hatching, watercolour wash, posterised |
| **Palette** | tints of the ground (today), pastel, bold primaries, duotone, ink only, night neon, earth tones, two- or three-ink print |
| **Texture** | none, paper grain, film grain, canvas, crayon, print noise, pixel grid, photo |
| **Faces** | none (today), dots, simple, big anime eyes, expressive cartoon |
| **Body shape** | realistic, big-headed, long-limbed, round, blocky low-poly, pixel |
| **Background** | flat set, painted, soft depth blur, photo, blueprint, chalkboard, paper cut-out layers |
| **Timing** | smooth, on twos, on threes, stop-motion jitter, snappy holds, squash and stretch |

That is about 7.5 million looks before the rules. Named presets play the part of the 22 uniforms: cel anime, soft pastel, mixed-media cartoon, blueprint, chalkboard, print zine, pixel, paper cut-out, storybook, noir ink. A `?seed=` picks a random sensible look, the way it varies rooms today. Line, shading, palette, texture and timing are mostly a few numbers in a shader, so each new option costs a line and no download. Faces, body shapes and backgrounds need real art work and come later.

The first piece is built: the **tone**, one colour pass over the whole finished frame, like a film's colour grade. A form can set `"tone": "dusk"` and change it part-way with `"tone_changes": [{ "from": 3, "tone": "night" }]`, which cross-fades as the third spoken line starts. There are twelve: plain, warm, cool, dusk, night, faded, vivid, dream, print, blueprint, noir and stark (noir's contrast, keeping colour) (`kit_tone.js`). Add `?tone=noir` to any film's address to try one, or pick one from the Tone menu under the film.

![The fridge film under the night tone, picked from the Tone menu under the film, next to the Style menu](docs/tone_menu.jpg)

![The ice film's kitchen frame in six tones: usual, warm, night, faded, blueprint and noir](docs/tones.jpg)

The second piece is the **style**, which changes the drawing itself rather than the finished frame, so labels and words stay as they are. It has five of the slots so far, each a short list: palette (the ground's own, pastel, bold, and spot: grey but for one red), line (none, ink, fine, a pale cut edge, a thin light line), shading (flat, cel, soft, halftone dots, hatching), texture (none, paper, rough cut edges) and timing (smooth, on twos, on threes). The sets, the objects, the 3-D people and the shots inside the body all read it, in every kind of film: story shapes, following one thing, and journeys. A form picks a preset with `"style": "comic"`. There are thirteen: plain, picture_book, comic, cutout, cel, noir, blueprint, zine, vintage, glow, noir_red, sketch and woodcut (`kit_style.js`). Several also bring a tone, which a form's own `tone` replaces. In noir_red the world goes grey and one red stays: the first person in the cast wears it, strong reds keep it, in a follow film the thing being followed keeps its own colour, and inside the body only the cells and germs the shot is about keep theirs, so the eye goes where the colour is. Add `?style=cutout` to a film's address to try one, or add slots to it, as in `?style=cutout,palette:pastel`.

A film can also **change style part-way**, the way films change look for a memory, a dream or a look inside a machine. `"style_changes": [{"from": 2, "style": "blueprint"}]` cuts to blueprint where the part holding the second spoken line begins, and a later change can cut back. A change can also arrive another way: `"via": "fade"` dissolves into the new style over 0.8 s, like a memory or a dream, and `"via": "wipe"` sweeps it in from the left over 0.6 s, like turning to another view of the same thing. While it does, both styles are drawn and shown at once. The style's tone comes in with it, the same way, unless the form grades the film itself. Each style the film uses gets its own drawing of the film, made before it plays, so a cut costs nothing while it plays; a film uses at most four. A viewer can also pick any style from the menu under the film, and it holds for the whole film until they choose "The film's own style" again; a style's drawing is made the first time someone picks it.

![The fridge film's kitchen frame in six looks: usual, picture book, comic, cut-out, cel, and cut-out on the pastel palette](docs/styles.jpg)

![Three films in the five newer presets, noir, blueprint, print zine, vintage and glow: the fridge film, a follow film about a cup of tea, and the journey of a text message](docs/styles2.jpg)

![Top: noir_red (a grey kitchen with the lead in red, and a follow film where only the heat keeps its colour), sketch and woodcut. Bottom: the fridge film cutting to blueprint for its workings and back, and the restaurant film after cutting from noir_red to cel](docs/styles3.jpg)

![The germs film in noir_red, in the room (the lead in red) and inside the body (only the germ and the antibodies keep their colour); the same film cutting to sketch for the shots inside the body; and the cut film in the comic style inside a blood vessel](docs/styles4.jpg)

![Style changes that fade and wipe: the fridge film halfway into blueprint and halfway back, the germs film wiping to comic inside the body, and the tea film halfway into noir_red](docs/styles5.jpg)

Styles can also be **mixed**. Each item, layer or shot can carry its own style, as in mixed-media cartoons where hand-drawn, 3-D and photographic characters share one scene. A cel-shaded mug can sit under flat labels, sketchy steam and an ASCII readout. A film can cut to a different style for a single beat, then come back. One shared palette across all the styles is what makes a mix look designed rather than broken.

### How scenes move: a film-language kit

The look is only half of what makes a show or a game feel the way it does. The other half is how scenes cut, hold, zoom and react. That gets its own kit, chosen by the AI as data the same way it picks a story shape:

- **Cuts:** a cutaway gag, a reaction shot, a smash cut, a match cut
- **Emphasis:** an impact frame, speed lines, a freeze frame with labels, a zoom into a detail
- **Explaining:** an x-ray view, a split screen, comic panels, slow motion with ghost trails
- **Framing:** a game-style follow camera, an on-screen display, a handheld documentary feel

So the same kettle film can play as a calm explainer, as an anime with an impact frame when the water boils, or as a cartoon that cuts away to a gag.

### A film-craft library

Directors, cinematographers, screenwriters, set decorators and costume designers have worked out a lot of reliable craft: how to frame a shot, when to cut, how to make a room feel lived in, how clothes tell you who someone is before they speak. The plan is to collect those techniques as data the engine applies and checks, the same way places and wardrobes are data now.

| Craft | Techniques, as rules the engine can follow or grade |
|---|---|
| **Camera** | A wide shot to set the place, then closer for detail and feeling. The 180-degree rule, so left and right stay where the viewer expects. Looking room in front of a face. Moving only when something on screen gives the camera a reason. Cutting on an action. Holding a beat before a reveal. |
| **Story** | Set up early what pays off later. Show rather than say. One idea per beat. Open on a question and close on its answer, with a small last beat after the explanation lands. |
| **Places that feel lived in** | Depth in layers: something close, the action, something far. Signs of use, like a mug left out or a coat on a chair. Clutter where hands go. Light coming from things in the room, like lamps and windows. Wear, and a few personal objects. |
| **Wardrobe and character** | A silhouette that reads at a glance. One colour story per character. Clothes that say job, era and mood. People who can't be confused with each other. |

Each technique becomes either a rule the director follows (a shot list, a set-dressing pass) or a check the grade can see ("the camera crossed the line", "nothing in the foreground"). It's built from what makes these techniques work, studied across many films, not by copying any one film's scenes.

### Endless items

The picture set is the main limit today: 175 hand-drawn objects. The plan is to make the library unlimited:

- **Items as trees of parts.** A mug is a cylinder, a handle and a liquid level; a chair is a seat, legs and a back. About 50 basic parts with sizes can describe millions of everyday things, each in a few hundred bytes.
- **A resolver that never fails.** A name is matched exactly, then by synonym, then by closest meaning, then by a generic stand-in. A missing item never breaks a film. It gets logged, and the log becomes the to-do list.
- **Streamed by name.** The library can live on a server with millions of entries while a film downloads only the ~30 items it uses.
- **AI-drafted, human-checked.** An AI can draft a new item as parts data (data, not code, so the main rule holds). The draft is drawn as a thumbnail, checked by a vision model, reviewed, then added.

### The improvement loop

![The improvement loop: ask, make films, judge, find the gap, fix it as data, prove it, with a scoreboard in the middle](docs/loop.svg)

The engine improves by running the same questions through many AIs, judging the films, and fixing what's missing as data: a new item, a repair rule, a style tweak, a better example. A change lands only if the scoreboard goes up on the test questions, including held-out questions it was never tuned on, and the snapshot tests still pass.

### Why plain JavaScript

The films play where people already are, in a browser, with nothing to install. The drawing already runs on the GPU (WebGL2 for people, SVG for sets), and each film renders on the viewer's own device, so the only per-film cost is the model call. The same code renders MP4s and stills in headless Chrome. The weight is in the data, not the code, so a faster language wouldn't shrink it. Heavy parts such as physics can come in later as WebAssembly modules, and offline tools can use any language.

## Roadmap

![Roadmap with seven phases: foundation, test bench, style wardrobe, endless items, new explainers, skills in motion, the website](docs/roadmap.svg)

| Phase | What gets built | Done when |
|---|---|---|
| **0. Foundation** | Types and a JSON Schema for the forms, also given to each AI as its structured-output format, so a malformed form is caught before repair runs. Repair stays for what a schema can't see. A grade baseline for every scene run, failing any drop (started in [#2](https://github.com/sneezyxl/scene-engine/pull/2)). Snapshot tests that render every run in `runs/`, run on every pull request by GitHub Actions. Motion stored once, the mesh compressed, a release bundle. Download cut from ~600 KB to ~250 KB gzipped. | Every run renders the same frames every time |
| **1. Test bench** | One command sends the same questions to Claude, GPT, Gemini and local models, then repairs, grades, renders and scores each answer. Key frames judged by a vision model as well as by the grade. Every refusal and repair warning filed as a GitHub issue, so the backlog writes itself. | One command produces a scoreboard and a contact sheet per model |
| **2. One renderer, many styles** | One scene format drawn through one GPU path. The style wardrobe, starting with the cheap slots: line, shading, palette, texture, timing. Ten named presets. A style per item, layer and shot. The first film-language moves: impact frame, freeze frame, cutaway. The first film-craft rules: shot sizes, the 180-degree rule, lived-in set dressing. Dense worlds (particles, heat, cells) move from per-frame SVG updates to the GPU. | One form plays in ten looks, plus one mixed shot |
| **3. Endless items** | The parts format, the 175 objects converted, the resolver with stand-ins, AI-drafted items with review, CC0 packs imported. | A test list of 10,000 nouns all resolve to something recognisable |
| **4. New explainers** | Charts, timelines, calendars, notes and step lists. A small deterministic physics and mechanism simulator for gravity, gears, motors and circuits, with live sliders so a viewer can change a value and watch the film respond. Arrows, ghost trails, slow motion, freeze frames. First target: get the held-back `machine` world to a clear piston engine a mechanic would sign off. | A machine you can adjust and watch run |
| **5. Skills in motion** | More motion, inverse kinematics, foot and hand contacts, props held by the body. | A kickflip you can scrub frame by frame |
| **6. The website** | Type a question, get a film. Share links, an API, MP4 and WebM export in the browser (WebCodecs). Narration with word-level timing, so the words drive gestures and cuts. An embed that is only a few KB of form data, drawn on the reader's device. | Anyone can make one |

The improvement loop starts at Phase 1 and runs alongside everything after it.

The design under this roadmap is in [docs/DESIGN.md](docs/DESIGN.md): every section of the engine (understanding, world, motion, look, film language, delivery, quality), broken into what to build, what to research and what will get in the way. Scenes come first.

Learning and play have [their own roadmap](docs/LEARN_AND_PLAY.md), phases L0 to L7, which starts once scenes work: watching and checking, age bands, writing to unlock, missions you play, boss fights, reading engagement, school mode. Scenes leave seven connection points for it on the way, each useful to scenes already.

### Further out

- **Explainers that live inside other things.** Textbooks, repair manuals, medical leaflets and software docs carry a few KB of form data instead of a picture. It draws on any screen and in any language, and can be pitched at a beginner or an expert.
- **A tutor that shows instead of tells.** Instead of five paragraphs, an AI stages a 30-second film, lets the learner change the values, and picks the next beat from what they tried.

### Decided against, for now

- **Rewriting in a 3-D game engine or a raymarcher.** Flat, clear pictures that load instantly are the point. A heavier renderer doesn't make "why does tea go cold?" any clearer.
- **AI video generation as the renderer.** It's slow and costly, and it can't promise correct labels, consistent physics, or an edit to one beat. Data plus simulation can.
- **Test frameworks and packages for the checks.** Node and a stock Chrome already render every film in CI. Keeping the checks dependency-free keeps them easy to run anywhere.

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

### Score AIs on the test bench

```bash
node tools/bench.cjs
```

This sends the questions in `bench/questions.json` to every AI in `bench/models.json` whose command is installed, through the retry loop, then grades each answer, draws a key frame of each spoken beat (at most six, each once its labels have typed out and the camera has settled) and writes `bench/out/index.html`: a scoreboard, and each question's film from every model side by side. Each model also gets a contact sheet. An AI is any command line that reads a prompt on standard input and prints its reply, using its own sign-in, so no keys go in the repo; pass one for a single run with `--ai name="command"`. Half the questions are held out: no recorded run is close to them, so they show how a change does on questions nothing was tuned on. Answers are saved as they arrive, so running again only asks what's missing. `--help` lists the options.

Add `--judge` and a vision model looks at each film's key frames, with what the narrator says at each, and scores what the grade can't see: is it clear, is it framed well, do the people stand and hold things properly, do the pictures look like what they are. Its score sits beside the grade on the scoreboard, and its notes go on the contact sheet. It never decides what a viewer sees.

![One bench film's key frames, before and after: three frames at fixed shares of the film missed its lightning beat; one frame per spoken beat shows every step](docs/bench_frames.jpg)

Every run also writes `bench/out/backlog.md`, the engine's to-do list: pictures the AIs asked for that the library doesn't have, questions an AI declined, what refused films were marked down for, and, with `--judge`, films the judge scored under 60, most questions first. `node tools/backlog.cjs` shows each as the GitHub issue it would file, and `--file` files them.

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

2. **Check and repair.** First the form's shape is checked against [`schema/form.schema.json`](schema/form.schema.json) by `kit_schema.js`: a wrong field is named exactly (`steps[1].picture is missing`), so it can go straight back to the AI. Then `kit_repair.js` applies general repair rules before playback, logs what it fixed, and refuses anything that scores below 70. `kit_narration.js` checks what the narrator says: stock phrases that read as machine-written, units that don't fit what they measure (kilowatts "per hour", a speed with no time), and lines too long for one beat. Each weak line gets a note that goes back to the AI, and the grade takes off a little. The grade can't see taste problems like poses or cloth, so look at frames too.

   Because a grade takes milliseconds, `kit_loop.js` can retry before anyone sees a film. A question close to one answered well before starts from that answer, often with no AI call. Otherwise the AI drafts a form, and if it falls short only the grade's problems go back to it for a patch, up to three rounds. Problems that past films failed on, kept in `runs/lessons.json`, go into the first prompt so the same mistake isn't made twice.

3. **Stage and play.** Places are data. `places/kitchen.json` and `places/street.json` hold the spots, routes between them, states (heat, water, power), react rules, effects and seeded looks: `?seed=` varies the place, a run's `look` picks its seed, and `?look=time:night` pins a look. The camera frames each beat (`kit_camera.js`). People are real 3-D skeletons drawn in flat tints (`kit_people3d.js`, `rig.js`), dressed by `kit_wardrobe.js` (22 uniforms, and tens of thousands of everyday outfits before colour). They hold and use 175 objects (`kit_objects.js`), and the objects know where they belong. A film the form puts outdoors stays outdoors unless it shows furniture: a wall clock or a speaker can be drawn anywhere, but a sofa needs a room.

   ![Three storms that asked to be outdoors, before and after: a wall clock or a speaker used to move each into a room, and now they stay outside](docs/outdoors.jpg)

   Outdoors there is a sky. A story step that lives up there (lightning, the sun, the moon, a plane) happens in the sky, far off behind everything, and the next step on the ground comes in from under it, so a storm strikes above the hills and its sound arrives across the field. A plane being explained flies above the hills with its forces around it. Indoors there is no sky, so the same steps are drawn as before.

   ![A storm and a plane, before and after: the lightning and the sun used to stand on the grass at chest height and the plane sat on the field; now they are up in the sky](docs/sky.jpg)

   Some pictures are ideas, not things: a clock for "a gap in time", a sun for "light", a bolt for "electricity". A form marks those steps `"idea": true`, and they are drawn on a dark card instead of standing in the place, so they never go up into the sky or stand on the grass, and they never decide whether the film is indoors. Indoors, the sky's own things (sun, moon, star, rain cloud, lightning) are ideas anyway, since there is no sky for them to be in, and in a comparison they always are.

   ![Three films, before and after: a storm's sun and clock, lightning compared with thunder, and a moon in a sleep film used to be drawn as things in the scene, the moon even taking the bedroom outdoors; now each is an idea on a card](docs/ideas.jpg)

## Folder layout

| Path | Contents |
|---|---|
| `kit_core.js` | Scene runtime: beats, acts, people's motion, checks |
| `kit_story.js`, `kit_follow.js`, `kit_journey.js`, `kit_worlds.js` | Story shapes and worlds |
| `schema/form.schema.json`, `kit_schema.js` | The shape every form must have, as JSON Schema, and a small validator for it. Give the schema to an AI as its structured-output format (`node tools/loop.cjs --show-schema`) |
| `kit_repair.js` | Repair rules and the grade gate |
| `kit_narration.js` | Checks the spoken lines: stock phrases, units that don't fit, lines too long for a beat. The rules are lists, easy to extend |
| `kit_loop.js` | The retry loop: memory, drafts, patches and lessons around any AI (`node tools/loop.cjs "a question"`) |
| `bench/` | The test bench's questions (tuning and held out), the AIs it asks and its vision judge; `node tools/bench.cjs` writes its scoreboard, contact sheets and backlog to `bench/out/`, and `node tools/backlog.cjs` files the backlog as issues |
| `index.html`, `scene-player.js`, `kit_inline.js` | The demo site, the `<scene-player>` embed, and forms passed in the address |
| `kit_paper.js`, `kit_people3d.js`, `kit_pack.js`, `rig.js`, `motion_clips.js`, `people_data.js`, `people_mesh_m.bin`, `people_mesh_f.bin` | Drawing, people and motion. The people files are packed, with one mesh file per body, so a film downloads only the bodies its cast uses; `kit_pack.js` unpacks them and builds hair, hats and skirts from their shapes |
| `kit_objects.js`, `kit_wardrobe.js` | Objects and clothes |
| `kit_camera.js`, `kit_tone.js`, `kit_style.js`, `kit_stage.css`, `sound.js` | Camera moves, the tone (one colour pass over the whole frame), the style (how the drawing itself is done), stage styling, sound effects |
| `places/` | Places written as data |
| `runs/` | Example forms written by a model on fresh questions (forms only; narration audio isn't included) |
| `tools/` | `bake_wardrobe.cjs` and `glb.cjs`, which turn the CC0 character packs into `people_data.js`; `pack_people.cjs`, which packs the people files for the pages and checks they unpack exactly; `draw_docs.cjs`, which draws the diagrams in `docs/` |
| `docs/` | README pictures: frames rendered by the engine, and diagrams from `node tools/draw_docs.cjs` |

## Status

A working prototype. Known limits:
- **The picture set is the main limit.** When a model refuses a question, the refusal usually names a missing picture or place, and that's the to-do list.
- **No narration is bundled.** The pages play `runs/<id>/v<n>.m4a` if it exists. Wire in your own text-to-speech.
- **The vision judge isn't checked yet.** `tools/bench.cjs --judge` scores key frames with a vision model, but there's no set of frames a person has signed off to check the judge against, so treat its score as a second opinion.
- **Technical subjects need working models** driven by real specs (an engine you can adjust and watch run), not films. That isn't built yet.

## Credits

Bodies, heads and motion come from Quaternius's Universal Base Characters and Universal Animation Library, released under CC0 1.0 (public domain): https://quaternius.com. Clothes, hair, hats, objects, places and all code were made for this project.

## Contributing

[![Check](https://github.com/sneezyxl/scene-engine/actions/workflows/check.yml/badge.svg)](https://github.com/sneezyxl/scene-engine/actions/workflows/check.yml)

People and AI agents both contribute, through pull requests into `main`. Every pull request runs two checks: *Data and code* (`node tools/check.cjs`, plus `node tools/grade.cjs`, which fails if any scene film's grade drops, and `node tools/referee.cjs`, which fails if any film's people move less like real bodies) and *Every film draws* (`node tools/smoke.cjs`, which opens every page and example run in headless Chrome). Pull requests that touch the engine also run *Frames*, which renders every film's key frame for the change and for `main` on the same machine and lists every frame that changed, with a before-and-after report (`node tools/frames.cjs --against main`). See [CONTRIBUTING.md](CONTRIBUTING.md) for how work lands, and [AGENTS.md](AGENTS.md) for AI agents.

## License

MIT. See [LICENSE](LICENSE). The Quaternius bodies and motion stay CC0, as credited above.
