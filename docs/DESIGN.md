# Design: making scenes work

The [README](../README.md) says what the engine is and where it's going. This is the design under that: every part the engine needs to make scenes work, split into sections and subsections, with what to build, what to research, what will get in the way, and the ideas that make this engine different from a video or a game. It's a map to plan from, not a promise of dates.

Learning and play have [their own roadmap](LEARN_AND_PLAY.md), which starts once scenes work. Scenes come first. Along the way they leave seven **connection points** (named moments, facts, events, inputs, switches, a detail level, style changes mid-film) so learning and play can plug in later without reaching into the drawing code.

## The idea

Someone asks how something works. An AI fills in a small form, and the engine draws a short film that is clear, correct and in any style. It shows the place, the things in it and the people using them, and how heat, water, power or a machine moves through them.

Everything in a film is data the engine draws. The AI never writes code and never draws pixels. A good scene engine is one where:

- **any question** finds the places, items and people it needs, or a stand-in;
- **any style** can draw it, mixed in one shot if wanted;
- **motion is smooth**, with nothing snapping or sliding;
- **facts on screen are right**, and the picture agrees with them;
- **every frame can be checked**, so improving one part never quietly breaks another.

## What never changes

The rules in [AGENTS.md](../AGENTS.md) still hold: the model sends data, never code; no dependencies and no build step; frames stay steady; no copying shows. This design adds three:

- **Facts carry where they came from.** A number on screen has a source, or it's labelled unchecked. The picture is built from the same numbers, so the drawing and the facts can't disagree.
- **Only our own characters.** Styles are techniques (ink lines, cel shading, a colour grade), and any look can be built from them. Characters, names and scenes from existing shows are never copied.
- **Safe to watch.** Flashes, like lightning, stay within safe limits for people with photosensitive epilepsy: no more than three flashes a second.

## How a film is built today, and the layers it grows into

Today a film is a function of its form and the time: `film(form, t)`. The same `?t=` always draws the same frame, which is why every film can be tested picture by picture. Live sliders (Phase 4) add one more input: `film(form, t, inputs so far)`. Inputs are a list with times, so any moment can still be replayed exactly and tested. That same input list is what play will use later.

```mermaid
flowchart LR
  Q[Question] --> AI[Any AI]
  AI --> F[Form: story, facts, style, detail]
  F --> C[Check and repair]
  C --> P[Plan: shots, beats, things, people]
  P --> S["State at time t (plus inputs)"]
  S --> L[Layers: set, items, people, effects, labels]
  L --> ST[Style per layer]
  ST --> G[Grade over the whole frame]
  G --> O[Screen, export, embed]
  I[Inputs: sliders, scrubbing] --> S
  S -->|events: beat started, state changed| E[Sound, captions, narration]
```

Each box is a section below. The style and the grade are separate on purpose: **style** is how each layer is drawn (ink lines on the people, a photo for the room), and the **grade** is one treatment over the whole frame (a colour tint, glow, grain). A shared grade is what makes very different sources look like one film. Music videos cut from many different anime do exactly this: one violet tint, glow on anything bright, crushed shadows and grain hold it all together.

## The sections

| Section | What it covers | Subsections |
|---|---|---|
| **A. Understanding** | Turning a question into a form the engine can trust | The form and schema; story shapes; facts and sources; connection points; the retry loop; the model bench |
| **B. World** | Everything a film can contain | Places; photo places; items and vehicles built from parts; people and our own characters; materials and states (fire, smoke, water, foam, heat); simple physics |
| **C. Motion** | How things move | Body clips; blending between them; feet and hands that stay put; follow-through; vehicles; effects; timing to music |
| **D. Look** | How each layer is drawn | The style slots; presets; mixing styles; switching mid-film; the grade; film and camera effects |
| **E. Film language** | How a film is shot and cut | Shot sizes and the camera; cuts and montage; transitions; titles and sound words; music |
| **F. Delivery** | Getting it onto any screen | Size; loading only what's needed; speed on school laptops; offline; export; embed; captions and access; languages |
| **G. Quality and safety** | Knowing it's right | Grade, schema, frames and smoke checks; judging taste; fact checks; copyright |

## The work trees

Each section is broken into its subsections. Under each one: what it is now, what to **build**, what to **research**, and the **limits** we'll hit. Where an idea is unusual enough to be a reason to use this engine, it's marked **Idea**.

### A. Understanding

- **The form and schema**
  - Now: `schema/form.schema.json` checks every form before repair; a wrong field is named exactly.
  - Build: new optional blocks: `facts[]`, `style`, `detail`, named moments. Each is added to the schema at the same time it reaches the engine (check.cjs already fails until both match).
  - Limit: every block the form grows is more for an AI to get wrong. Each block must be optional, so a plain explainer stays as easy as it is now.
- **Facts and sources**
  - Build: `facts[]` entries of `{ text, value, unit, source }`. The grade checks that a number on screen has a fact behind it. A fact without a source shows as "unchecked".
  - Build: a small store of checked facts for common subjects (fire trucks, planets, the water cycle), so the AI can cite it instead of guessing.
  - Research: where vehicle and science figures can be taken from with clear licences; how to show "unchecked" so a young viewer understands it.
  - Limit: the grade can check that a fact has a source, not that the source is right. This is the biggest risk of the whole design, and it's why the store of checked facts matters.
  - **Idea: the picture is computed from the facts.** If the truck carries 3,000 gallons, its tank is drawn at the size 3,000 gallons takes. If it has six wheels, six are drawn. The facts and the drawing can't drift apart.
- **Connection points**
  - Build, each when a scene needs it: named moments a film can jump to; facts as data; events out (a beat started, a state changed); inputs in; switches that turn items and layers on and off; one detail level; style changes mid-film.
  - [LEARN_AND_PLAY.md](LEARN_AND_PLAY.md#connection-points-what-scenes-leave-open) lists what scenes use each one for and what learning and play will use it for later.
- **The retry loop and the model bench**
  - Now: `kit_loop.js` (memory, drafts, patches, lessons), and the bench (`tools/bench.cjs`): tuning and held-out questions through every AI, a scoreboard and contact sheets. With `--judge`, a vision model scores the key frames, and every run writes a backlog of missing pictures, declines and refusal marks (`tools/backlog.cjs` files it as issues).
  - Build: the bench scores the new blocks too: facts with sources, and labels that match the facts.

### B. World

- **Places**
  - Now: two places, each with spots, routes, states and seeded looks. The kitchen (`places/kitchen.json`), and a street (`places/street.json`): a power pole and transformer, the cable to the meter and on to a lamp and a socket, rain from the roof down the gutter and drainpipe to the storm drain, the water main to an outside tap, a street lamp, and a cutaway window into a room with a radiator. Its look picks the time of day, rain or snow, and the house's colours.
  - Build: places in the same format, starting with the ones questions ask for most: an airport and runway, a fire station, a farm, a classroom, a forest, the sky for weather. The bench's backlog (`bench/out/backlog.md`) says which come first.
  - Limit: each place is hand-arranged today. The format has to get quicker to write before there can be hundreds.
- **Photo places**
  - Build: a photo as a set, such as a real room or a street. The flat or 3D characters stand in it and are lit by its colours.
  - Research: placing a camera in a photo with no machine learning (tools are Node's standard library only): a person marks the floor's four corners or two vanishing lines, and the floor plane and camera follow from that. Photo depth for a little parallax: a hand-painted depth map, or flat cut-out planes at three depths.
  - Limit: photos are heavy (tens of KB each) and someone has to own the rights. A family's photo of their own home is private, so it stays on the device.
  - Decision: people stay stylised even in photo places. Realistic-looking people fall into the "uncanny valley" and age badly; stylised people over real photos is a look that works.
- **Items and vehicles built from parts**
  - Now: 175 hand-drawn objects; Phase 3 turns them into trees of parts.
  - Build: a vehicle kit: chassis, cab, wheels and axles, tank, boom and nozzle, ladder, tracks, rotors, lights. A fire truck, a tractor, a crane, an ambulance, a digger and an army truck are different trees of the same parts.
  - Build: each part has its own facts and moving parts: wheels turn, the boom raises, the tank empties as it sprays.
- **People and our own characters**
  - Now: two bodies, 22 uniforms, 24,202 outfits, hair and hats.
  - Build: a saved character sheet with name, body, clothes, colours, hair and a face style, used in every film and every style. Anyone can design a character once and use it everywhere.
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
  - Build: more clips: climb a ladder, hold a hose, crouch and aim, run, wave, point, cheer.
  - Research (found while packing the data, #15): the clips are stored twice, as joint turns for 3D and joint positions for 2D. The bone lengths behind the positions could be solved from the data itself, letting the 2D positions be computed from the turns. That saves about 22 KB, but the result is close rather than identical.
- **Blending**
  - Now: nothing switches on in one frame (`kit_core.js`). When a move starts with the body somewhere else, facing another way, in another clip or with the arms elsewhere, the body eases there while the old clip keeps playing as it fades. An arm takes longer the further it swings, up to 0.8 s, so a hand never moves faster than a calm hand does. Taking a thing in the hand, letting it go and passing it to the other hand each ease the arm over 0.45 s, and a new change starts from wherever the last one had got to. Each arm has its own weight (`armWL`, `armWR`), so one arm can come off the clip while the other is already aiming. The step the feet take while turning on the spot grows from nothing as the turn speeds up and eases in and out.
  - Build: every change of clip cross-fades over a fifth to two fifths of a second, so walking into sitting never snaps.
  - Research: motion matching (picking the clip frame that best continues the current pose), and how small it can be made.
- **Feet and hands that stay put**
  - Now: everything a person can hold has one true size, the same on a table, on the floor or in a hand. It also has a grip point on its drawing (a mug's handle, a suitcase's top handle), and a grip on one side turns toward the hand that holds it (`HOLDS` in `kit_objects.js`). Small things are drawn at their true size, a little bigger than life, and the camera moves in on a small thing shown alone.
  - Now: a person walks over to a thing shown earlier, bows and reaches until the hand is on it, grips it and carries it (`hold`), and can set it down on a table, counter or other furniture, or at a spot (`put`). The arm is solved to the target in `rig.js` (`armIK`), and the 3D body bows with it.
  - Now: a referee measures the laws of the body on every film, in numbers (`kit_referee.js`, `node tools/referee.cjs`). It samples each person's drawn skeleton 60 times a second and checks that feet bearing weight don't slide, nothing jumps between frames, hands, feet and the head move no faster than the action allows, standing weight is over the feet, a walking body's weight is caught by its next step, joints bend no further than the motion clips do, bones keep their length, nothing goes into the floor, and two people don't pass through each other. Each film has a baseline in `runs/referee.json`, and the check fails if a film gets worse. `kit.html?run=…&debug=physics` draws what it measures over the picture: the floor under the weight, the centre of mass with a line to the floor, and the laws broken at that moment.
    ![The physics view on a person leaning far forward to sort mail: the centre of mass, red, falls well ahead of the green outline under the feet, and the laws broken are listed above](referee.jpg)
  - Build: feet planted while they bear weight, so nothing slides; hands that stay on a hose or a wheel while the body moves (Phase 5). The referee's first numbers say where to start: feet slide in every film with people, most of all when a walk keeps playing after the body has stopped, and when someone turns on the spot.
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
- **Presets** (each one a mix of slots, with generic names; the learning roadmap later picks one by age)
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
  - Because style is applied while the film draws, switching is a change of settings with a wipe or cross-fade, not a new film. A viewer can flip from storybook to comic and keep watching.
  - Now: every film reads a style (`kit_style.js`) for palette, line, shading, texture and timing, from thirteen presets; several also bring a tone. A form changes style part-way with `style_changes`, where the part holding that spoken line begins; the style's tone comes in with it. Each style a film uses has its own drawing, built before it plays (at most four), and the page shows the one whose turn it is. In follow films the places are drawn as plain shapes, so only the people there take the shading band.
  - A viewer picks a style for the whole film from a menu on the film's controls (story, follow and journey films); its drawing is made the first time it is picked, and "The film's own style" goes back to the form's.
  - The shots inside the body and machines (`kit_worlds.js`) take the style too: the palette, the ink line, the shadow band on every cell and germ, and the cut or rough edge. Under noir_red only the actors the shot names keep their colour.
  - A change can cut, fade or wipe (`"via"` on a style change). During a fade or wipe both drawings are drawn and shown at once, faded or clipped by the page; the shared people take whichever style is more than half in, and the style's tone blends over the same time.
  - Next: the people crossing over with the picture (today they switch style halfway through a fade or wipe); a wipe along a shape (an iris, a page turn) as well as a straight line.
- **The grade** (called the tone in forms and code, so it isn't confused with the grade score)
  - Now: `kit_tone.js` puts one colour pass over the whole frame: exposure, saturation, contrast, a white balance, lifted or crushed shadows, a duotone, glow on bright things, a dark edge round the frame and grain. Twelve generic tones (plain, warm, cool, dusk, night, faded, vivid, dream, print, blueprint, noir, stark). A form picks one with `tone` and changes it from a spoken line on with `tone_changes`; every tone is the same filter with different numbers, so a change cross-fades. `?tone=` tries one on any film.
  - It's the cheapest way to make mixed sources feel like one film, and the cheapest style change there is, so it's the first build for Phase 2.
  - A viewer picks a tone for the whole film from a menu on the film's controls (story, follow and journey films), next to the style menu; "The film's own tone" goes back to the form's. A preset that brings a tone (`kit_style.js`) fills the tone slot the same way.
  - Limit: it's an SVG filter over the HTML layers, which costs time on the GPU on every frame while glow is on. Once Phase 2 draws everything through one GPU path, it moves into that path as a shader.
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
  - Build: comic sound words (WHOOSH, KRAK), title cards, an on-screen display, all as text drawn as text (never markup from the form).
- **Narration and sound**
  - Now: `sound.js`; narration isn't bundled.
  - Build: narration with word timing (Phase 6), so words drive gestures and cuts. Sound effects tied to states: a hiss when foam lands, thunder after lightning.

### F. Delivery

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

### G. Quality and safety

- Now: schema, repair and grade (`kit_schema.js`, `kit_repair.js`); the grade baseline (`tools/grade.cjs`); every page drawing (`tools/smoke.cjs`); frame snapshots against the base branch (`tools/frames.cjs`); packed data that must unpack exactly (`tools/pack_people.cjs`).
- **Judging taste**: a vision model judges key frames (`tools/bench.cjs --judge`). Build: each new style gets a set of key frames a person has signed off, so the judge can be checked against them.
- **Films with inputs in tests**: a scripted list of inputs (a slider moved at 4 s) plays, and the frames along the way are snapshotted, just like films today.
- **Fact checks**: the bench counts facts without sources and facts that disagree with the checked store.
- **Copyright**: a check that names, characters and logos from shows never appear in forms, presets or places.

## Limits we'll run into

| Limit | Why it matters | What we do |
|---|---|---|
| The AI can get facts wrong | People believe what a film shows | Facts carry sources, a checked-facts store, "unchecked" labels, the bench counts misses |
| No packages, no build step | Rules out ready-made shaders, minifiers, machine learning in tools | Small, focused code of our own; marking a photo's floor by hand instead of a depth model |
| School laptops and tablets | WebGL2 and GPU time vary a lot | Effects budgets, lighter presets, 2D fallback, a speed test page |
| Every form block adds AI mistakes | Bigger forms fail more often | Every new block optional; patch loop sends back only the grade's marks |
| Inputs have to stay testable | Sliders could make films untestable | Inputs are logged with times; scripted inputs in frame tests |
| Photosensitivity | Lightning and fire flash | Three flashes a second at most, softer flashes in reduced-motion mode |
| Taste can't be graded | A passing film can still look wrong | Vision judge, signed-off key frames, pictures in every visual pull request |
| Two places, 175 items today | Most questions need things we don't have | Places get quicker to write (B); parts-built items (Phase 3) |
| Styles from shows | Easy to slide from a technique into a copy | Generic preset names, original characters only, a copyright check |

## What makes this different

- **A film is a function of time.** It can be rewound to teach, restyled without asking the AI again, tested frame by frame, and shared as an exact link.
- **The picture is built from the facts.** Sizes, counts and capacities on screen come from the same numbers as the fact cards.
- **One skeleton, every style.** New styles need no new animation.
- **One grade makes a mix feel designed.** A photo room, cartoon people and a blueprint truck read as one film under one tint.
- **Kilobytes, not megabytes.** The engine loads once; each film after that is a small form.
- **Ready for learning and play.** Seven connection points, each useful to scenes already, are all a learning layer needs.

## Order of work

Scenes first. The connection points land along the way, each with the scene feature that needs it.

1. **Finish #9:** load only the cast's bodies; trim the published code. The page gets close to the ~250 KB target.
2. **Phase 1 as planned (#10, #11):** the bench and the vision judge, because everything after this needs measuring. The bench's backlog says which places and items to build first.
3. **The grade layer (D):** tint, glow, grain, edges, switchable mid-film. Cheap, visible, and the first piece of Phase 2. Built: the tone (`kit_tone.js`).
4. **Phase 2 styles:** the slots, then the presets (picture book, mixed media, indie comic, cel anime, paper cut-out). The flat sets learn to read a style. Started: `kit_style.js` has five slots (palette, line, shading, texture, timing) and thirteen presets, read by the sets, the objects, the people and the shots inside the body in every kind of film, and a film can cut, fade or wipe from one style to another part-way.
5. **More places, quicker to write (B):** a second and third place in the same format, and a faster way to write them. Started: the street is the second place.
6. **Phase 3 items, with the vehicle kit (B), then Phases 4 to 6:** explainers and facts with sources, motion, the website.
7. **Then [learning and play](LEARN_AND_PLAY.md)** builds on the connection points.

Each step lands as its own pull request, behind the same checks. Frame snapshots are what make rebuilding a section safe: every film is compared with how it looked before.

## Decisions for the owner

- **Decided:** learning and play get their own roadmap ([LEARN_AND_PLAY.md](LEARN_AND_PLAY.md)), after scenes work.
- **Photo places:** allow a family's own photos (kept on the device), or only photos from a licensed library?
- **Decided:** the second place is a street, chosen now rather than waiting for the bench's backlog.
