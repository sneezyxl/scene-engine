# Design: from explainer films to films you can step into

The [README](../README.md) says what the engine is and where it's going. This is the design under that: every part the engine will need, split into sections and subsections, with what to research, what will get in the way, and the ideas that make this engine different from a video or a game. It's a map to plan from, not a promise of dates.

## The idea

A child reads about an airport fire truck in a library book and types it in. An AI fills in a small form. The engine:

1. **shows how it works:** the truck is built from its parts, with fact cards for what it carries, how fast it gets to the runway, and how many crew it needs;
2. **lets them play it:** drive to the runway, choose water or foam, put the fire out, and find out for themselves why foam wins on a fuel fire;
3. **turns what they write into new things to play with:** list four things you learned and the roof nozzle unlocks;
4. **meets them where they are:** a picture-book look for a four-year-old, a mixed-media cartoon at eight, an ink-and-panels comic at twelve, and simpler or harder questions depending on how they're doing.

Everything in that list is data the engine draws. The AI never writes code, never draws pixels and never decides whether a child "failed".

## What never changes

The rules in [AGENTS.md](../AGENTS.md) still hold: the model sends data, never code; no dependencies and no build step; frames stay steady; no copying shows. This design adds five:

- **Nobody fails outside school.** A wrong answer starts a teaching moment, never a dead end. Scores exist only in a school mode a teacher turns on.
- **A child's data stays on their device.** What they write, how they answer and how they click is read on the device and never sent anywhere, unless a parent or teacher turns that on.
- **Facts carry where they came from.** A number on screen has a source, or it's labelled unchecked. The picture is built from the same numbers, so the drawing and the facts can't disagree.
- **Only our own characters.** Styles are techniques (ink lines, cel shading, a colour grade), and any look can be built from them. Characters, names and scenes from existing shows are never copied.
- **Safe to watch.** Flashes, like lightning, stay within safe limits for people with photosensitive epilepsy: no more than three flashes a second. Fights are against weather and fire, not people.

## How a film is built today, and the layers it grows into

Today a film is a function of its form and the time: `film(form, t)`. The same `?t=` always draws the same frame, which is why every film can be tested picture by picture. Play keeps that property by adding one more input: `film(form, t, inputs so far)`. A play session is a list of inputs with times, so any moment of any session can be replayed exactly, and frame snapshots can test interactive films too.

```mermaid
flowchart LR
  Q[Question] --> AI[Any AI]
  AI --> F[Form: story, facts, mission, level]
  F --> C[Check and repair]
  C --> P[Plan: shots, beats, things, people]
  P --> S["State at time t (plus inputs)"]
  S --> L[Layers: set, items, people, effects, labels]
  L --> ST[Style per layer]
  ST --> G[Grade over the whole frame]
  G --> O[Screen, export, embed]
  O --> LR[Learner on the device]
  LR -->|answers, writing, clicks| S
  LR -->|level| AI
```

Each box is a section below. The style and the grade are separate on purpose: **style** is how each layer is drawn (ink lines on the people, a photo for the room), and the **grade** is one treatment over the whole frame (a colour tint, glow, grain). A shared grade is what makes very different sources look like one film. Music videos cut from many different anime do exactly this: one violet tint, glow on anything bright, crushed shadows and grain hold it all together.

## The sections

| Section | What it covers | Subsections |
|---|---|---|
| **A. Understanding** | Turning a question into a form the engine can trust | The form and schema; story shapes; facts and sources; missions in the form; level and age; the retry loop; the model bench |
| **B. World** | Everything a film can contain | Places; photo places; items and vehicles built from parts; people and our own characters; materials and states (fire, smoke, water, foam, heat); simple physics |
| **C. Motion** | How things move | Body clips; blending between them; feet and hands that stay put; follow-through; vehicles; effects; timing to music |
| **D. Look** | How each layer is drawn | The style slots; presets by age; mixing styles; switching mid-film; the grade; film and camera effects |
| **E. Film language** | How a film is shot and cut | Shot sizes and the camera; cuts and montage; transitions; titles and sound words; music |
| **F. Play** | Making a film something you do | Missions; controls; boss fights against weather; choices; feedback that feels good |
| **G. Learning** | Teaching, not testing | Age bands; the correction ladder; replaying the moment; spaced recall; write to unlock; reading engagement; looking ahead; school mode |
| **H. Delivery** | Getting it onto any screen | Size; loading only what's needed; speed on school laptops; offline; export; embed; captions and access; languages |
| **I. Quality and safety** | Knowing it's right | Grade, schema, frames and smoke checks; judging taste; fact checks; copyright; children's privacy |

## The work trees

Each section is broken into its subsections. Under each one: what it is now, what to **build**, what to **research**, and the **limits** we'll hit. Where an idea is unusual enough to be a reason to use this engine, it's marked **Idea**.

### A. Understanding

- **The form and schema**
  - Now: `schema/form.schema.json` checks every form before repair; a wrong field is named exactly.
  - Build: new optional blocks: `facts[]`, `mission`, `quiz[]`, `level`, `style`. Each is added to the schema at the same time it reaches the engine (check.cjs already fails until both match).
  - Limit: every block the form grows is more for an AI to get wrong. Each block must be optional, so a plain explainer stays as easy as it is now.
- **Facts and sources**
  - Build: `facts[]` entries of `{ text, value, unit, source }`. The grade checks that a number on screen has a fact behind it. A fact without a source shows as "unchecked".
  - Build: a small store of checked facts for common subjects (fire trucks, planets, the water cycle), so the AI can cite it instead of guessing.
  - Research: where vehicle and science figures can be taken from with clear licences; how to show "unchecked" to a five-year-old without confusing them.
  - Limit: the grade can check that a fact has a source, not that the source is right. This is the biggest risk of the whole design, and it's why the store of checked facts matters.
  - **Idea: the picture is computed from the facts.** If the truck carries 3,000 gallons, its tank is drawn at the size 3,000 gallons takes. If it has six wheels, six are drawn. The facts and the drawing can't drift apart.
- **Missions in the form**
  - Build: `mission: { goal, place, vehicle, hazards[], tools[], unlocks[] }`. The engine owns every rule of play; the form only picks from what the engine can do, the same way `story` picks a shape today.
- **Level and age**
  - Build: `level` 1 to 5 and an age band. They set reading level, sentence length, how many facts appear, quiz type, pacing and the default style.
  - Research: reading levels by age; attention spans by age; how long a beat should hold for a four-year-old against a twelve-year-old.
- **The retry loop and the model bench**
  - Now: `kit_loop.js` (memory, drafts, patches, lessons). Issues #10 and #11 are the bench and the vision judge.
  - Build: the bench scores the new blocks too: facts with sources, missions that are playable, questions at the right level.

### B. World

- **Places**
  - Now: one place, the kitchen (`places/kitchen.json`), with spots, routes, states and seeded looks.
  - Build: places in the same format, starting with the ones children ask about: an airport and runway, a fire station, a farm, a street, a classroom, a forest, the sky for weather.
  - Limit: each place is hand-arranged today. The format has to get quicker to write before there can be hundreds.
- **Photo places**
  - Build: a photo as a set, such as a real room or a street. The flat or 3D characters stand in it and are lit by its colours.
  - Research: placing a camera in a photo with no machine learning (tools are Node's standard library only): a person marks the floor's four corners or two vanishing lines, and the floor plane and camera follow from that. Photo depth for a little parallax: a hand-painted depth map, or flat cut-out planes at three depths.
  - Limit: photos are heavy (tens of KB each) and someone has to own the rights. A child's photo of their own home is private, so it stays on the device.
  - Decision: people stay stylised even in photo places. Realistic-looking people fall into the "uncanny valley" and age badly; stylised people over real photos is a look that works.
- **Items and vehicles built from parts**
  - Now: 175 hand-drawn objects; Phase 3 turns them into trees of parts.
  - Build: a vehicle kit: chassis, cab, wheels and axles, tank, boom and nozzle, ladder, tracks, rotors, lights. A fire truck, a tractor, a crane, an ambulance, a digger and an army truck are different trees of the same parts.
  - Build: each part has its own facts and moving parts: wheels turn, the boom raises, the tank empties as you spray.
  - Limit: military vehicles are explained by how they work and what it takes to run them (engine, weight, tyres, crew, upkeep), never how they're used to fight.
- **People and our own characters**
  - Now: two bodies, 22 uniforms, 24,202 outfits, hair and hats.
  - Build: a saved character sheet with name, body, clothes, colours, hair and a face style, used in every film and every style. A child can design their own firefighter once.
  - Build: faces. Today people have none. Faces need their own style slot, from dots to simple to big anime eyes.
- **Materials and states**
  - Now: heat, water, light and power move through places (`kit_follow.js`).
  - Build: fire, smoke, foam, steam, wind, rain, lightning, as states with rules: water spreads a fuel fire, foam smothers it, smoke rises and fills the room from the ceiling down, heat makes a closed door's handle hot.
  - **Idea: the senses as things you can see.** Heat as shimmer and a warning glow on a doorknob, cold as frost creeping in, sound as rings, smell as drifting wisps, darkness when lightning cuts the power. The engine follows each one through the place the same way it follows heat now.
- **Simple physics**
  - Phase 4 already plans a small deterministic simulator for gravity, gears, motors and circuits. Add water and foam arcs, and the weight a vehicle carries changing how fast it brakes.
  - Limit: it must give the same answer every time on every device, so it steps on a fixed clock with no randomness.

### C. Motion

- **Body clips**
  - Now: 15 clips from a CC0 library, blended in layers (`rig.js`, `kit_people3d.js`).
  - Build: more clips for play: climb a ladder, hold a hose, crouch and aim, run, wave, point, cheer.
  - Research (found while packing the data, #15): the clips are stored twice, as joint turns for 3D and joint positions for 2D. The bone lengths behind the positions could be solved from the data itself, letting the 2D positions be computed from the turns. That saves about 22 KB, but the result is close rather than identical.
- **Blending**
  - Build: every change of clip cross-fades over a fifth to two fifths of a second, so walking into sitting never snaps.
  - Research: motion matching (picking the clip frame that best continues the current pose), and how small it can be made.
- **Feet and hands that stay put**
  - Build: feet planted while they bear weight, so nothing slides; hands that stay on a hose or a wheel while the body moves (Phase 5).
- **Follow-through**
  - Build: things that keep moving after the thing that moved them: a hose that swings, a truck that rocks on its springs when it brakes, hair and coats that settle. These are small springs, cheap and steady.
- **Vehicles**
  - Build: steering that turns the wheels, suspension that dips, a body that leans in corners, water sloshing in a tank.
- **Effects**
  - Build: water jets, foam, smoke and sparks as particles that are the same every time (seeded), with a fixed budget per frame so school laptops keep up.
- **Timing**
  - Now: beats in `kit_core.js`.
  - Build: the timing slot from the style wardrobe: smooth, on twos, on threes, stop-motion jitter, snappy holds. Timing is half of what makes a style read as a style.

### D. Look

- **The style slots**
  - Now: the style wardrobe in the README (line, shading, palette, texture, faces, body shape, background, timing). Phase 2 builds it.
  - Research: how each slot is done cheaply in a browser:
    - outlines from back faces or from edges in the finished picture;
    - two- and three-tone cel shading;
    - halftone dots and hatching;
    - a painterly filter;
    - darkened edges for watercolour;
    - crayon and paper textures made from seeded noise rather than image files, so they cost bytes rather than kilobytes.
- **One skeleton, every style**
  - The 3D people can be drawn as anything:
    - **Cel anime:** cel bands and ink lines.
    - **Paper cut-out:** turned to face only front, three-quarter or side, flat colours, a drop shadow, timing on threes.
    - **Picture-book plush:** soft round shapes, felt texture, no lines.
    - **Blocky:** low-poly.
  - **Idea:** one set of bones and motion serves every style, so a new style never needs new animation.
- **Presets by age** (each one a mix of slots, with generic names)
  - **4–6, picture book:**
    - plush, rounded characters and felt and crayon textures;
    - soft palettes and one idea per page;
    - big words, slow holds.
  - **7–10, mixed media:**
    - flat cartoon characters over photo, clay or painted backgrounds;
    - squash and stretch, quick cutaway jokes.
  - **11–14, indie comic:**
    - thick ink, flat colour, panels, sound words;
    - game touches like health bars and level-up banners.
  - **Any age:**
    - cel anime (painted backgrounds, cel shading, speed lines);
    - glowing digital anime;
    - paper cut-out;
    - blueprint, for vehicles and machines (it suits specs);
    - chalkboard, storybook, noir ink, documentary realism (photo places, stylised people).
- **Mixing styles**
  - Each item, layer or shot can carry its own style (already in the README), for example a photo room, flat cartoon people and a blueprint overlay on the truck.
- **Switching mid-film**
  - Because style is applied while the film draws, switching is a change of settings with a wipe or cross-fade, not a new film. A child can flip from storybook to comic and keep playing.
  - Limit: the flat sets (`kit_paper.js`) draw fixed colours today. Teaching them to read a style is the main work of Phase 2.
- **The grade**
  - Build: one pass over the whole frame:
    - colour tint or duotone;
    - glow on bright things;
    - grain (already in `kit.html`) and a dark edge round the frame;
    - crushed or lifted shadows.
  - It's the cheapest way to make mixed sources feel like one film, and the cheapest style change there is, so it's a good first build for Phase 2.
- **Film and camera effects**
  - **Grain and fading:** film grain, light leaks, halation (the glow round bright edges on film).
  - **Film gate weave** (the slight wobble of a frame in a projector).
  - **Lens:** lens distortion, colour fringes, depth of field and a focus pull, lens flare.
  - **Framing:** letterbox bars.
  - **Movement:** handheld shake, motion blur.
  - **Old screens:** VHS tape wobble, TV scanlines.
  - **Transitions:** iris wipes.
  - Each one is a few numbers in a shader, and each is a slot option, so presets can pick them.
  - Limit: every pass costs time on the GPU. Presets need a budget, and low-end devices get a lighter version.

### E. Film language

- Now: the film-language kit and film-craft library in the README (cuts, emphasis, explaining, framing; camera, story, set dressing, wardrobe rules).
- **Shots and the camera** (`kit_camera.js`)
  - Build: shot sizes, the 180-degree rule, looking room, a camera that eases after its subject rather than locking on.
- **Cuts and montage**
  - Build: a montage shape: many short shots cut to a beat, for an anime-style opening or a "here's everything a fire truck does" sequence.
  - Research: finding the beat in a piece of music in the browser (Web Audio), so cuts land on it.
- **Titles and sound words**
  - Build: comic sound words (WHOOSH, KRAK), title cards, a heads-up display for missions, all as text drawn as text (never markup from the form).
- **Narration and sound**
  - Now: `sound.js`; narration isn't bundled.
  - Build: narration with word timing (Phase 6), so words drive gestures and cuts. Sound effects tied to states: a hiss when foam lands, thunder after lightning.

### F. Play

- **Missions**
  - Build: the first mission, the airport fire truck: drive to the runway, choose water or foam, aim, put the fire out. It's played inside the same film, with the same places, vehicles, people and styles.
  - Build: a mission ends when the goal is met. There is no losing outside school mode: a choice that doesn't work shows *why* (water spreading a fuel fire) and lets you try again.
- **Controls**
  - Build: tap or click to choose, drag to aim, arrows or a touch stick to drive. Big targets for small hands.
  - Research: what children of each age can control comfortably on a tablet.
- **Boss fights against weather**
  - Build: a storm cloud, a tornado or a wildfire as the boss. Each attack is a question; a right answer lands a hit (the cloud loses charge), a wrong one starts a teaching moment and the fight goes on.
- **Feeling good**
  - Research: game "juice": quick feedback, small shakes, sparkles, sounds, timing. This is what makes a tap feel like it did something.
  - **Idea: random clicking becomes play.** If a child is tapping everywhere, the scene answers it with play instead of telling them off: the horn honks, the lights flash, the hose sprays a little.

### G. Learning

- **Age bands**
  - Build: an age band sets the preset, pacing, words and question type (see D and A).
- **The correction ladder**
  - Build: a wrong answer goes through:
    1. a hint ("think about what floats on water");
    2. showing the answer with the reason;
    3. a comparison they know ("foam is like a blanket over the fire");
    4. asking the same thing again later in a new way.
  - Nobody is blocked from moving on.
  - Research: retrieval practice, spaced repetition, worked examples, scaffolding, dual coding (words and pictures together), cognitive load; and for young children, whether correcting gently beats letting them get it wrong first.
- **Replaying the moment**
  - **Idea:** a film is a function of time, so a correction can jump back to the exact 3 seconds that show the answer, play them, and ask again. The film is the textbook. A video can't point at its own moment this precisely, and a game rarely stops to explain.
- **Write to unlock**
  - Build:
    - **Four things learned:** list them and a tool unlocks (the roof nozzle).
    - **A paragraph:** a bigger unlock (the second hose, night mode).
  - The page checks the list against the film's own facts. No AI is needed, so the child's writing stays on the device.
  - Research: checking a short list against facts by matching words and their near-synonyms, generously enough that "it sprays foam" counts.
- **Reading engagement**
  - Build: the page notices:
    - answers faster than anyone could read the question;
    - always picking the first choice;
    - clicks on nothing;
    - the tab left in the background;
    - and the opposite: fast, correct answers.
  - **How it uses that:** it moves a level dial up or down after each part of the film. These signals never leave the device.
  - Limit: they're guesses. A fast answer might be a bright child, and a slow one might be a careful reader. The dial moves one step at a time and can always come back.
- **Looking ahead**
  - **Idea:** like a chess engine thinking a few moves ahead, while the child plays one part the AI prepares the next part one level easier and one level harder. When the dial moves, the change is instant.
  - Limit: each prepared branch is another AI call. The bench (#10) should measure the cost, and memory (`kit_loop.js`) already lets a close question reuse a past answer for free.
- **School mode**
  - Build: a teacher turns it on: scores, a short exam at the end, a class view. Everything outside school mode stays score-free.
  - Research: children's privacy and school data law before any of this leaves a device.

### H. Delivery

- **Size**
  - Now: a film page downloads 382 KB gzipped (#15).
  - Build: load only the people a film's cast uses (about 90 KB less when a cast is one gender); a trimmed copy of the code for the published site only (#9). Styles, textures and effects should be procedural, not image files.
- **Speed on school laptops**
  - Research: a test page that measures frames per second on low-end Chromebooks and tablets.
  - Build: effects budgets and lighter style versions for slow devices; flat 2D people where WebGL2 is missing (kit.html already falls back).
- **Offline, export and embed**
  - Build: a film that works offline once loaded (a service worker caching the engine), and export to MP4 in the browser (Phase 6).
  - Now: `<scene-player>` embeds a film as a few KB of form data.
  - **Idea:** a film is kilobytes, not megabytes. A class of thirty can load the same film over a weak school connection, and a book or worksheet can carry the film as a code.
- **Access and languages**
  - Build: captions always available, reduced motion that respects the device setting, colour-blind-safe palettes, the photosensitivity limit, and forms in any language.

### I. Quality and safety

- Now: schema, repair and grade (`kit_schema.js`, `kit_repair.js`); the grade baseline (`tools/grade.cjs`); every page drawing (`tools/smoke.cjs`); frame snapshots against the base branch (`tools/frames.cjs`); packed data that must unpack exactly (`tools/pack_people.cjs`).
- **Judging taste**: a vision model judges key frames (#11). Each new style gets a set of key frames a person has signed off, so the judge can be checked against them.
- **Interactive films in tests**: a scripted list of inputs plays a mission, and the frames along the way are snapshotted, just like films today.
- **Fact checks**: the bench counts facts without sources and facts that disagree with the checked store.
- **Copyright**: a check that names, characters and logos from shows never appear in forms, presets or places.
- **Children's privacy**: no accounts for children; nothing a child writes or does leaves the device without a parent or teacher's switch. The question itself has to reach an AI, so which AI, and who chose it, is a setting a parent or teacher controls.

## Limits we'll run into

| Limit | Why it matters | What we do |
|---|---|---|
| The AI can get facts wrong | A child will believe the film | Facts carry sources, a checked-facts store, "unchecked" labels, the bench counts misses |
| No packages, no build step | Rules out ready-made shaders, minifiers, machine learning in tools | Small, focused code of our own; marking a photo's floor by hand instead of a depth model |
| School laptops and tablets | WebGL2 and GPU time vary a lot | Effects budgets, lighter presets, 2D fallback, a speed test page |
| Every form block adds AI mistakes | Bigger forms fail more often | Every new block optional; patch loop sends back only the grade's marks |
| Play has to stay testable | Interactive films could become untestable | Inputs are logged with times; scripted inputs in frame tests |
| Looking ahead costs AI calls | Two prepared branches per part triples the calls | Memory reuses close answers; the bench measures cost |
| Children's privacy law | Collecting what children do is regulated | Everything stays on the device by default |
| Photosensitivity | Lightning and fire flash | Three flashes a second at most, softer flashes in reduced-motion mode |
| Taste can't be graded | A passing film can still look wrong | Vision judge, signed-off key frames, pictures in every visual pull request |
| One place, 175 items today | Most questions need things we don't have | Places get quicker to write (B); parts-built items (Phase 3) |
| Styles from shows | Easy to slide from a technique into a copy | Generic preset names, original characters only, a copyright check |

## What makes this different

- **A film is a function of time.** It can be rewound to teach, restyled without asking the AI again, tested frame by frame, and shared as an exact link.
- **The picture is built from the facts.** Sizes, counts and capacities on screen come from the same numbers as the fact cards.
- **One skeleton, every style.** New styles need no new animation.
- **One grade makes a mix feel designed.** A photo room, cartoon people and a blueprint truck read as one film under one tint.
- **Kilobytes, not megabytes.** The engine loads once; each film after that is a small form.
- **Play that's replayable.** Every session is a list of inputs, so any moment can be watched again or tested.
- **Looking ahead.** The next part is ready at the level the child will need before they get there.
- **Learning without failing,** with the correction ladder and the replayed moment.
- **Private by default.** The page reads engagement and checks writing on the device.

## Order of work

1. **Finish #9:** load only the cast's bodies; trim the published code. The page gets close to the ~250 KB target.
2. **Phase 1 as planned (#10, #11):** the bench and the vision judge, because everything after this needs measuring.
3. **The grade layer (D):** tint, glow, grain, edges, switchable mid-film. Cheap, visible, and the first piece of Phase 2.
4. **The pilot mission (F, with a little of every section):** the airport, the fire truck from a parts kit, fire, water and foam as states, fact cards with sources, the correction ladder, write to unlock. It is small on purpose: it shows what each section needs before that section is rebuilt.
5. **Phase 2 styles:** the slots, then the age presets (picture book, mixed media, indie comic), then cel anime and paper cut-out.
6. **Then the roadmap continues** (items, explainers, motion, the website), with play and learning growing inside each phase rather than as a separate rewrite.

Each step lands as its own pull request, behind the same checks. Frame snapshots are what make rebuilding a section safe: every film is compared with how it looked before.

## Decisions for the owner

- **Learn and play on the roadmap:** a phase of its own, or grown inside the existing phases (as above)?
- **The pilot:** is the airport fire truck the first mission?
- **Which AI answers children's questions,** and who picks it: the site, a parent or a school?
- **Photo places:** allow a family's own photos (kept on the device), or only photos from a licensed library?
- **School mode:** how far it goes in the first version (scores only, or an exam and a class view).
