# Contributing

Thanks for helping. People and AI agents both work on this repo, and everyone follows the same path: **issue → branch → pull request → checks → review → merge to `main`.** Nobody pushes to `main` directly.

If you are an AI agent, read [AGENTS.md](AGENTS.md) too.

## The one rule

**The model sends data, never code that runs.** Forms, places, items and styles are data the engine checks before it draws anything. A change that lets a model's answer run as HTML, SVG or script will not be merged, however useful it looks.

## How work flows

1. **Start from an issue.** Pick one from [Issues](../../issues), or open one first for anything bigger than a small fix, so the idea gets agreed before the work starts. The roadmap in the [README](README.md#roadmap) says what's planned.
2. **Make a branch from `main`** with a short name that says what it is:

   | Prefix | For | Example |
   |---|---|---|
   | `feat/` | Something new the engine can do | `feat/cel-outline` |
   | `fix/` | Something broken | `fix/skirt-through-legs` |
   | `data/` | Items, places, runs, styles | `data/bathroom-place` |
   | `docs/` | README, guides, diagrams | `docs/style-slots` |
   | `chore/` | Tools, checks, cleanup | `chore/compress-mesh` |

   Branch from `main` even when your work follows another open pull request, unless it can't work without it. Because merges are squashed, a branch built on another pull request's branch conflicts as soon as that one merges. If you do build on one, then once it merges, replay only your own commits onto `main` and push again: `git rebase --onto origin/main <that pull request's last commit> <your branch>`, then `git push --force-with-lease`.
3. **Keep it to one topic.** A small pull request gets reviewed today; a big one waits. Split anything that touches several areas.
4. **Run the checks** (below) and fix what they find.
5. **Open a pull request** into `main`. The template asks what changed, why, how you tested it, and for a picture of anything visual.
6. **Checks run on GitHub.** Both must pass: *Data and code* (which includes the grade) and *Every film draws*.
7. **Review.** The owner reviews every pull request. Answer comments with a new commit rather than rewriting history, so the conversation stays readable.
8. **Merge.** The owner squash-merges into `main`, so each pull request becomes one commit whose message is the pull request title. The branch is then deleted.

## Before you open a pull request

```bash
node tools/check.cjs
```

This is fast and needs no browser. It checks that every form in `runs/` fits `schema/form.schema.json` (recorded runs with a known flaw are listed in `runs/known_issues.json` and only warned about), that the schema's lists of story shapes, plan kinds and follow things match the engine's, that every JSON file parses, every script parses, every file a page loads exists, every run in `runs/manifest.json` has its form, and every picture in the Markdown exists. It also warns when pages load the same file at different `?v=` tags.

```bash
node tools/grade.cjs
```

This grades every scene film in `runs/` with the engine's own repair rules, in Node, in well under a second each. It fails if any film's score drops below its baseline in `runs/grades.json`, if a film that was shown is now refused, or if a new run has no baseline yet. If your change makes films better, or adds a run, update the baseline with `node tools/grade.cjs --update` and say why in the pull request. Follow and journey films are built straight onto the page, so the next check covers them.

```bash
node tools/referee.cjs
```

This is the body referee (`kit_referee.js`). It samples every person in every scene film 60 times a second, exactly as they are drawn, and measures the laws of the body: feet that slide, parts that jump between frames, moves that are too fast, weight that isn't over the feet, joints bent too far, bones that change length, anything in the floor, and people passing through each other. It fails if a film has more fails than its baseline in `runs/referee.json`, or if a law's worst number in a film rises past a small allowance. If your change makes bodies move better, update the baseline with `node tools/referee.cjs --update` and say why in the pull request. To see one film's findings with their times, run `node tools/referee.cjs --film party`, then open `kit.html?run=party&debug=physics&t=<seconds>` to see them drawn over the picture. `node tools/referee_test.cjs` tests the referee itself on made-up people whose right answer is known.

```bash
node tools/loop_test.cjs
```

This tests the retry loop (`kit_loop.js`) against a scripted AI whose mistakes and fixes are known in advance, so it needs no network or keys.

```bash
node tools/bench_test.cjs
```

This tests the test bench the same way, with scripted AIs run as real command lines. The bench itself (`node tools/bench.cjs`) asks real AIs, so it isn't a check: run it before and after a change meant to make films better (a prompt, a repair rule, new pictures) and put both scoreboards (`bench/out/scoreboard.md`) in the pull request. The held-out rows count most, because nothing was tuned on them. For a visual change, add `--judge` so a vision model scores the key frames too. To pick what to work on, read `bench/out/backlog.md`; `node tools/backlog.cjs --file` files its items as issues labelled `backlog` (the owner decides whether to run it).

```bash
node tools/smoke.cjs
```

This opens every page and every working example run in headless Chrome and checks that each one finishes drawing. It takes under a minute locally and about a minute on GitHub. Set `CHROME` if Chrome isn't in the usual place. Add `--shots shots` to save a few key frames.

```bash
node tools/frames.cjs --against main
```

Frame snapshots. This renders a key frame of every film for your change and for `main` on your machine, and writes `frames/index.html`: every frame that changed, before and after, with the changed pixels in red. A visual change is often the point, so changed frames don't fail anything, but say in your pull request what changed and why. Without `--against`, it renders every frame twice and fails if any come out different, because the engine must draw the same frame every time. On GitHub, the *Frames* check does the same comparison for every pull request that touches the engine, and the report is in its **frame-changes** artifact.

To look at your change in a browser:

```bash
python3 -m http.server 4703 --bind 127.0.0.1
```

## What a good pull request has

- **A title in plain words**, starting with a verb: "Add an outline pass for people", not "updates".
- **Why**, linked to its issue (`Closes #12`).
- **A picture or a short clip** for anything you can see. The *Every film draws* check also uploads key frames you can link to.
- **`?v=` tags bumped** on every page that loads a file you changed. Browsers cache these scripts.
- **Who made it.** Say if an AI wrote it, and which one. Same rules, same review.

## What not to commit

- Narration audio (`*.m4a` is ignored on purpose) or other large media without asking first.
- Secrets of any kind: API keys, tokens, `.env` files.
- New dependencies or a required build step. The engine is plain browser JavaScript; anything that changes that needs an issue and agreement first.
- Art, characters, names or logos from existing shows, films or games. Styles can be *inspired by* a kind of animation; they can't copy someone's work.
- Assets you can't license. Code is MIT. Bodies and motion are Quaternius CC0, credited in the README. Anything new from outside needs a licence that allows it and a credit.

## Releases

A tag marks a milestone, not a merge. Each one is a finished phase of the [roadmap](README.md#roadmap), so every version on the site's *Then and now* section looks clearly better than the one before.

| Tag | Milestone | Done when |
|---|---|---|
| `v0.1` | The prototype, as first imported | Tagged |
| `v0.2` | Phase 0: Foundation | Every run renders the same frames every time, and a page loads in about 250 KB |
| `v0.3` | Phase 1: Test bench | One command produces a scoreboard and a contact sheet per model |
| `v0.4` | Phase 2: One renderer, many styles | One form plays in ten looks, plus one mixed shot |
| `v0.5` | Phase 3: Endless items | A test list of 10,000 nouns all resolve to something recognisable |
| `v0.6` | Phase 4: New explainers | A machine you can adjust and watch run |
| `v0.7` | Phase 5: Skills in motion | A kickflip you can scrub frame by frame |
| `v1.0` | Phase 6: The website | Anyone can make one |

- **Only the owner tags**, and only when a phase's "done when" is true on `main`.
- **Each tag is annotated** with a one-line note naming the milestone, because the site shows it: `git tag -a v0.2 -m "Phase 0: every run renders the same, and pages load in 250 KB"`.
- **After pushing a tag**, run *Publish the demo site* once from the Actions tab so the new version appears under `v/<tag>/`.
- **A fix to a released version** can get a patch tag such as `v0.2.1`, only if the site's copy of that version is broken.

## Reporting a problem or an idea

Use the issue forms: **Bug**, **Idea**, or **Missing picture**. Missing picture is for when a film needed an item or place that doesn't exist yet. Those misses are the engine's to-do list.
