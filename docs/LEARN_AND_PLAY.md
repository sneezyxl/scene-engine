# Learning and play: their own roadmap

Learning and play get a roadmap of their own, because they're a big subject: teaching methods, age bands, missions, privacy law. They come **after scenes work**. The [main roadmap](../README.md#roadmap) and [the design](DESIGN.md) are about making scenes work first.

Scenes don't wait for any of this. What they do is leave **connection points** (listed below) where learning and play will plug in later. Each one is useful to scenes on its own, so nothing here is built ahead of time for a feature that isn't there yet.

## The idea

A child reads about an airport fire truck in a library book and types it in. The engine:

1. **shows how it works:** the truck is built from its parts, with fact cards for what it carries, how fast it gets to the runway, and how many crew it needs;
2. **lets them play it:** drive to the runway, choose water or foam, put the fire out, and find out for themselves why foam wins on a fuel fire;
3. **turns what they write into new things to play with:** list four things you learned and the roof nozzle unlocks;
4. **meets them where they are:** a picture-book look for a four-year-old, a mixed-media cartoon at eight, an ink-and-panels comic at twelve, and simpler or harder questions depending on how they're doing.

The AI fills in data, as it does for scenes. It never writes code, and never decides whether a child "failed".

## Rules

- **Nobody fails outside school.** A wrong answer starts a teaching moment, never a dead end. Scores exist only in a school mode a teacher turns on.
- **A child's data stays on their device.** What they write, how they answer and how they click is read on the device and never sent anywhere, unless a parent or teacher turns that on.
- **Fights are against weather and fire, not people.** Military vehicles are explained by how they work and what it takes to run them, never how they're used to fight.

## Connection points: what scenes leave open

These are the variables a learning layer will use. Each one is built when a scene needs it for its own sake.

| Connection point | What it is | Why scenes want it anyway | What learning and play use it for |
|---|---|---|---|
| **Named moments** | Every beat has an id and a start and end time (`foam_lands`: 12.4–15.1 s), and the film can jump to one | Chapters, share links to a moment, cutting a clip for the README | A correction replays the exact moment that shows the answer |
| **Facts as data** | `facts[]` in the form, each `{ text, value, unit, source }`, drawn as labels and cards | Labels with real numbers; the picture built from the facts | Quiz questions, and checking what a child wrote against the facts |
| **Events out** | The engine announces when a beat starts, a state changes ("fire out"), or a thing reaches a spot | Sound effects, captions, narration timing | Noticing a goal is met; knowing what the child has seen |
| **Inputs in** | The film accepts a list of inputs with times: `film(form, t, inputs)`. Empty for a plain film | Live sliders (Phase 4) and scrubbing need it | Driving, aiming, choosing, while staying replayable and testable |
| **Switches** | Items, tools and layers can be turned on and off by data | Simple and detailed versions of a film; hiding labels | Write to unlock: the roof nozzle switches on |
| **Detail level** | One number for how much a film shows at once: labels, facts, speed | One form playing as a quick version and a full version | Age bands and the level dial |
| **Style while playing** | The style and the grade can change mid-film (Phase 2) | Cutting to another style for one beat | Picking a look by age |

If all seven exist, learning and play can be built on top without reaching into the drawing code.

## Phases

| Phase | What gets built | Done when |
|---|---|---|
| **L0. Connection points** | The seven above, each landing with the scene feature that needs it, during main Phases 1–4 | All seven are in the schema and used by at least one film |
| **L1. Watch and check** | After a film, a few questions drawn from its facts. A wrong answer goes through the correction ladder: a hint, then the answer with its reason, then a comparison they know, then the same thing asked later in a new way, with the moment replayed. Nobody is blocked | A child can watch a film, answer, be corrected kindly, and finish |
| **L2. Age bands** | Ages 4–6, 7–10 and 11–14 each set words, sentence length, pacing, detail level, question type and a default style preset | One form plays well at all three ages, judged by people, not just the grade |
| **L3. Write to unlock** | "List four things you learned" and "write a paragraph" unlock switches. The page checks the writing against the film's facts on the device, with no AI | A short list in a child's own words is recognised fairly, and nothing leaves the device |
| **L4. Play** | Missions in the form (`goal`, `place`, `vehicle`, `hazards`, `tools`, `unlocks`); tap, drag and drive controls with big targets; a choice that doesn't work shows *why* and lets you try again. The first mission: the airport fire truck | A child can drive to the runway, put the fire out and learn why foam beats water on a fuel fire |
| **L5. Boss fights** | A storm cloud, a tornado or a wildfire as the boss; each attack is a question; flashes within photosensitivity limits | A fight that teaches, where a wrong answer still moves the fight forward |
| **L6. Reading engagement** | The page notices very fast answers, always the first choice, clicks on nothing, the tab in the background, or fast correct answers, and moves a level dial one step at a time. Random tapping turns into play: the horn honks, the hose sprays. While one part plays, the next is prepared one level easier and one harder, so the change is instant | The dial follows a child up and down, on the device, without ever telling them off |
| **L7. School mode** | Turned on by a teacher: scores, a short exam, a class view, after a review of children's privacy and school data law | A teacher can run it with a class |

## Research

- **Learning science:** retrieval practice, spaced repetition, worked examples, scaffolding, dual coding (words and pictures together), cognitive load. For young children, whether correcting gently beats letting them get it wrong first.
- **Ages:** reading levels and attention spans by age; how long a beat should hold for a four-year-old against a twelve-year-old.
- **Controls:** what children of each age can comfortably do on a tablet.
- **Game feel:** quick feedback, small shakes, sparkles, sounds, timing. This is what makes a tap feel like it did something.
- **Checking writing without an AI:** matching a short list against facts by words and near-synonyms, generously enough that "it sprays foam" counts.
- **Engagement signals:** which ones are reliable, and when they mislead (a fast answer might be a bright child).
- **Law:** children's privacy and school data rules, before anything leaves a device.

## Limits

- **Looking ahead costs AI calls.** Preparing an easier and a harder next part triples the calls. Memory in `kit_loop.js` reuses close answers, and the test bench should measure the cost.
- **Engagement signals are guesses.** The dial moves one step at a time and can always come back.
- **Facts must be right.** A quiz built from a wrong fact teaches the wrong thing. L1 waits for facts with sources (L0).

## Decisions for the owner, when this roadmap starts

- **The first mission:** is it the airport fire truck?
- **Which AI answers children's questions,** and who picks it: the site, a parent or a school?
- **School mode:** how far it goes in the first version (scores only, or an exam and a class view).
