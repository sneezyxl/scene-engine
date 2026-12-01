#!/usr/bin/env node
/* The test bench: the same questions sent to several AIs, each answer repaired, graded and drawn, and a scoreboard.
   node tools/bench.cjs                          every model in bench/models.json whose command is installed
   node tools/bench.cjs --models claude-sonnet   only these models (names from bench/models.json, comma-separated)
   node tools/bench.cjs --ai name="command"      only this model, which needn't be in the file (repeatable; add --models to
                                                 ask the file's models too)
   Options: --set tuning|held-out  --questions id,id  --limit N (first N questions)  --suite file (default bench/questions.json)
            --rounds N (AI calls per question, default 3)  --drafts N (first drafts at once, default 1)  --jobs N (AI calls at once, default 4)
            --memory (let recorded films answer; off by default, because the bench measures the AIs)
            --no-frames  --times 0.2,0.5,0.8 (key frames at these shares of each film, instead of one per beat)
            --out bench/out  --again (ask again)
            --judge (a vision model looks at each film's key frames: the "judge" command in bench/models.json)
            --judge-ai "command" (the same, with this command; {images} in it becomes the frames' file names)
   Writes into the out folder:
     index.html          the scoreboard, and every model's middle frame for each question side by side
     <model>/sheet.html  that model's contact sheet: every question with its key frames, grade and marks
     <model>/<id>.json   each answer, shaped like a run in runs/ ({question, form}), so a good one can be kept
     scoreboard.json and scoreboard.md, the scores as data and as a table for a pull request
     backlog.json and backlog.md, the engine's to-do list from this run: pictures the AIs asked for that the library
                         doesn't have, questions an AI declined, what refused films were marked down for, and
                         films the judge scored low (node tools/backlog.cjs files them as GitHub issues)
   Answers are saved as they arrive, and running again reuses an answer the same command gave before, so a crash or a
   change to the report costs no AI calls. --again asks every question again.
   Each AI runs in an empty folder, so an AI that can read files can't find the recorded answers in runs/.
   Held-out questions are ones no recorded run is close to, and the bench refuses to start if one is. Every question is
   one the engine can draw, so a decline counts as a miss here, even though an honest decline is right for a viewer.
   Key frames: one for each spoken beat (at most 6, spread over the film), taken once the beat has settled: its labels
   typed out and the camera framed, while its line is still being spoken. So nothing a viewer sees is missed, and no
   frame catches a label half typed or the camera halfway through a move.
   The judge sees each film's key frames, with what the narrator says at each, and scores four things a grade can't see
   from 1 to 5: clear, framing, people, pictures. It runs in a folder holding only those frames, and its reply is read
   as data. Its score (0 to 100) sits beside the grade; it never decides what's shown. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const E = require('./engine.cjs'), { SceneLoop, SceneStory, SceneRepair } = E.load(), C = require('./chrome.cjs');
const ROOT = E.ROOT, argv = process.argv.slice(2);
const flag = n => argv.includes('--' + n);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const every = n => argv.flatMap((a, i) => (a === '--' + n && argv[i + 1] !== undefined ? [argv[i + 1]] : []));
const fail = msg => { console.error('bench: ' + msg); process.exit(2); };
if (flag('help')) { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\*([\s\S]*?)\*\//)[1].replace(/^ {3}/gm, '').trim()); process.exit(0); }

const OUT = path.resolve(opt('out', path.join(ROOT, 'bench/out'))), SUITE = path.resolve(opt('suite', path.join(ROOT, 'bench/questions.json')));
const ROUNDS = +opt('rounds', 3), DRAFTS = +opt('drafts', 1), JOBS = Math.max(1, +opt('jobs', 4)), AGAIN = flag('again'), MEMORY = flag('memory');
const TIMES = opt('times', null) && String(opt('times')).split(',').map(Number).filter(x => x >= 0 && x <= 1), FRAMES = !flag('no-frames');
const HELD = 0.34; // a held-out question this alike to a recorded one (0 to 1) isn't held out
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,40}$/;

// ---- the questions
const suite = JSON.parse(fs.readFileSync(SUITE, 'utf8')).questions || fail(`${SUITE} has no "questions" list`);
for (const q of suite) {
  if (!q.id || !NAME.test(q.id) || typeof q.question !== 'string' || !q.question.trim()) fail(`each question needs an id (letters, digits, - . _) and a question: ${JSON.stringify(q)}`);
  if (q.set !== 'tuning' && q.set !== 'held-out') fail(`${q.id}: set must be "tuning" or "held-out"`);
}
if (new Set(suite.map(q => q.id)).size !== suite.length) fail('two questions share an id');
const recorded = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8')).map(r => { const p = path.join(ROOT, 'runs', r.id, 'run.json'); return fs.existsSync(p) ? { id: r.id, question: E.readJSON(`runs/${r.id}/run.json`).question } : null; }).filter(r => r && r.question);
for (const q of suite.filter(q => q.set === 'held-out')) {
  const near = recorded.map(r => ({ r, s: SceneLoop.similarity(q.question, r.question) })).sort((a, b) => b.s - a.s)[0];
  if (near && near.s >= HELD) fail(`held-out question ${q.id} is ${Math.round(near.s * 100)}% alike to the recorded run ${near.r.id} ("${near.r.question}"), so it isn't held out. Move it to tuning, or ask something else.`);
}
let questions = suite;
if (opt('set', null)) questions = questions.filter(q => q.set === opt('set'));
if (opt('questions', null)) { const want = opt('questions').split(','); for (const w of want) if (!suite.some(q => q.id === w)) fail(`no question with id ${w}`); questions = questions.filter(q => want.includes(q.id)); }
if (opt('limit', null)) questions = questions.slice(0, +opt('limit'));
if (!questions.length) fail('no questions left to ask');

// ---- the models: bench/models.json, filtered by --models, plus any --ai name="command"
const file = path.join(ROOT, 'bench/models.json'), config = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
// With --ai and no --models, only the --ai models are asked.
let models = !(every('ai').length && !opt('models', null)) ? config.models || [] : [];
if (opt('models', null)) { const want = opt('models').split(','); for (const w of want) if (!models.some(m => m.name === w)) fail(`bench/models.json has no model called ${w}`); models = models.filter(m => want.includes(m.name)); }
for (const a of every('ai')) { const i = a.indexOf('='); if (i < 1) fail(`--ai takes name="command", got ${a}`); models = models.filter(m => m.name !== a.slice(0, i)).concat({ name: a.slice(0, i), ai: a.slice(i + 1) }); }
for (const m of models) if (!NAME.test(m.name || '') || typeof m.ai !== 'string' || !m.ai.trim()) fail(`each model needs a name (letters, digits, - . _) and an ai command: ${JSON.stringify(m)}`);
// A model whose program isn't installed is skipped, so one file can list every AI anyone might have.
const installed = cmd => { const exe = cmd.trim().split(/\s+/)[0].replace(/^["']|["']$/g, ''); if (path.isAbsolute(exe)) return fs.existsSync(exe); return spawnSync(process.platform === 'win32' ? 'where' : 'sh', process.platform === 'win32' ? [exe] : ['-c', 'command -v "$0"', exe], { stdio: 'ignore' }).status === 0; };
const skipped = models.filter(m => !installed(m.ai)); models = models.filter(m => installed(m.ai));
for (const m of skipped) console.log(`skipping ${m.name}: "${m.ai.split(/\s+/)[0]}" isn't installed`);
if (!models.length) fail('no model to ask. Install one of the commands in bench/models.json, or pass --ai name="command".');
const JUDGE = opt('judge-ai', null) || (flag('judge') ? config.judge || fail('bench/models.json has no "judge" command; pass --judge-ai "command"') : null);
if (JUDGE && !FRAMES) fail('the judge looks at key frames, so it can\'t run with --no-frames');
if (JUDGE && !installed(JUDGE)) fail(`the judge's command "${JUDGE.split(/\s+/)[0]}" isn't installed`);

// ---- one answer: the retry loop with this model, saved as soon as it's back
const EMPTY = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-bench-'));
const ctx = { lessons: E.lessons(), examples: E.examples() }, memory = MEMORY ? E.memory() : [];
// The film the engine stages from a form, the same way kit.html does (no theme, no recorded voice).
const stage = form => SceneRepair.run(SceneStory.vary(SceneStory.toScript(form), null));
// What the engine makes of a form: how long the film is, and the pictures it asked for that the library doesn't have.
function look(form) {
  try {
    const fixed = stage(form);
    return { length: +fixed.tl.end.toFixed(2), cards: [...new Set(fixed.tl.misses || [])], standIns: [...new Set(fixed.repairs.filter(r => r.rule === 'picture').map(r => r.what.replace(/^no picture called /, '')))] };
  } catch (e) { return { length: 0, cards: [], standIns: [], error: e.message }; }
}
let asked = 0, reused = 0;
const started = {}; // how many of each model's questions have been started, to tell what a give-up really skips
// A model whose command fails twice with nothing usable (not signed in, no such model) isn't asked the rest of the
// questions; those aren't saved, so the next run asks them.
const failing = {}, GIVE_UP = 2;
const commandError = r => !r.tried && r.history.length && r.history.every(h => h.source === 'ai error' || h.marks[0] === 'the reply was not one JSON object') && (r.history.find(h => h.source === 'ai error') || {}).marks;
async function answer(m, q) {
  const out = path.join(OUT, m.name, q.id + '.json');
  started[m.name] = (started[m.name] || 0) + 1;
  if ((failing[m.name] || 0) >= GIVE_UP) return { id: q.id, question: q.question, set: q.set, model: m.name, skipped: true, outcome: 'refused', declined: false, score: 0, first: null, calls: 0, seconds: 0, reason: 'not asked: the command kept failing', marks: [], cards: [], standIns: [], length: 0 };
  if (!AGAIN && fs.existsSync(out)) {
    const was = JSON.parse(fs.readFileSync(out, 'utf8'));
    if (was.ai === m.ai && was.question === q.question && was.rounds === ROUNDS && was.drafts === DRAFTS && was.memory === MEMORY) { reused++; return Object.assign(was, { set: q.set }); }
  }
  const r = await SceneLoop.run({ question: q.question, ask: E.commandAI(m.ai, { cwd: EMPTY }), memory, ctx, rounds: ROUNDS, drafts: DRAFTS });
  asked++;
  const tried = r.form || r.tried, first = r.history.find(h => h.round === 1), broke = commandError(r);
  if (broke) { failing[m.name] = (failing[m.name] || 0) + 1; r.reason = 'the AI command failed: ' + broke[0]; if (failing[m.name] === GIVE_UP) { const left = questions.length - started[m.name]; console.log(`${m.name}: the command failed ${GIVE_UP} times in a row${left ? `, so its ${left} question(s) not yet asked are skipped` : ''}. Check that "${m.ai}" works on its own.`); } } else failing[m.name] = 0;
  const saved = {
    question: q.question, form: r.form, id: q.id, set: q.set, model: m.name, ai: m.ai, rounds: ROUNDS, drafts: DRAFTS, memory: MEMORY,
    outcome: r.outcome, declined: /^the AI declined/.test(r.reason || ''), score: r.grade ? r.grade.score : 0, first: first ? first.score : null,
    calls: r.calls, seconds: +(r.ms / 1000).toFixed(1), reason: r.reason, marks: r.grade ? r.grade.marks : [], from: r.from,
    tried: r.form ? undefined : tried, ...(tried ? look(tried) : { length: 0, cards: [], standIns: [] }), history: r.history, learned: r.learned
  };
  // A failed command isn't an answer, so it isn't kept: the next run asks again.
  fs.mkdirSync(path.dirname(out), { recursive: true }); if (broke) fs.rmSync(out, { force: true }); else fs.writeFileSync(out, JSON.stringify(saved, null, 1) + '\n');
  console.log(`${broke ? 'failed ' : saved.outcome === 'shown' ? 'shown  ' : saved.declined ? 'decline' : 'refused'} ${String(saved.score).padStart(3)}  ${m.name.padEnd(14)} ${q.id.padEnd(12)} ${saved.calls} call(s), ${saved.seconds} s${saved.outcome === 'shown' ? '' : '  ' + saved.reason}`);
  return saved;
}

// ---- the scores
const avg = xs => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : null);
// A question whose command failed wasn't answered, so it's counted apart and left out of every average.
const failedOn = r => r.skipped || /^the AI command failed/.test(r.reason || '');
function tally(all) {
  const rs = all.filter(r => !failedOn(r));
  return {
    questions: rs.length, failed: all.length - rs.length, shown: rs.filter(r => r.outcome === 'shown').length, declined: rs.filter(r => r.declined).length,
    grade: avg(rs.map(r => (r.declined ? 0 : r.score))), first: avg(rs.filter(r => r.first !== null).map(r => r.first)),
    calls: avg(rs.map(r => r.calls)), seconds: avg(rs.map(r => r.seconds)), cards: rs.reduce((n, r) => n + r.cards.length, 0),
    judge: avg(rs.filter(r => r.judge && !r.judge.error).map(r => r.judge.score))
  };
}

// ---- the judge: a vision model looks at the key frames and scores what the grade can't see
const CRITERIA = {
  clear: 'each frame shows what the narrator is saying at that moment, so a viewer could follow it with the sound off',
  framing: 'the main thing is in view, a sensible size, not cut off and not hidden behind a caption or another object',
  people: 'people stand on the floor, face what they are doing and hold things in their hands, with no limbs through objects',
  pictures: 'each picture looks like what it is meant to be; a plain labelled card counts against it'
};
const JUDGE_BRIEF = [
  'You judge key frames from a short animated explainer film. An engine drew it from a form an AI filled in, and the engine has already checked the form by rules.',
  'You check what rules can\'t see: how it looks. Score each of these from 1 (bad) to 5 (good):',
  ...Object.entries(CRITERIA).map(([k, v]) => `- ${k}: ${v}.`),
  'List each problem a viewer would notice as one short sentence. Judge only what you see; don\'t suggest new content.',
  'Reply with JSON only: {"clear":n,"framing":n,"people":n,"pictures":n,"problems":["..."]}'
].join('\n');
// ---- the key frames: when to photograph each film, and what the narrator is saying then
const MAX_FRAMES = 6, TYPED = 34; // labels type on at 34 letters a second (labelsAt in kit_paper.js)
/* One frame for each spoken beat, at most MAX_FRAMES spread over the film. Each is taken once the beat has settled:
   every label it puts up has typed out, and the camera has framed it. A cut starts framed; anything else is a smooth
   move that settles about 1.5 s in (the operator in kit_camera.js lags by about half a second). The frame stays inside
   the beat and before its line ends, so it shows what the narrator is saying. */
function beatFrames(form) {
  let tl; try { tl = stage(form).tl; } catch (e) { return []; }
  const typed = new Map(); // beat index: when the last label it puts up has typed out
  for (const id of tl.order) for (const l of tl.ents[id].labels || []) typed.set(l.beat, Math.max(typed.get(l.beat) || 0, l.t0 + String(l.text).length / TYPED + .3));
  let picks = tl.beats.map((b, i) => ({ b, i })).filter(x => x.b.say);
  if (picks.length > MAX_FRAMES) picks = Array.from({ length: MAX_FRAMES }, (_, k) => picks[Math.round(k * (picks.length - 1) / (MAX_FRAMES - 1))]);
  return picks.map(({ b, i }) => {
    const want = Math.max(b.t0 + (b.cut ? .6 : 1.6), typed.get(i) || 0), last = Math.min(b.t1 - .15, b.voiceAt + (+b.vd || 0) - .2);
    return { t: +Math.max(b.t0 + .1, Math.min(want, last)).toFixed(2), say: String(b.say) };
  });
}
// With --times: frames at fixed shares of the film, and the line being spoken at each.
function shareFrames(form, length) {
  let tl = null; try { tl = stage(form).tl; } catch (e) {}
  return TIMES.map(f => { const t = +(f * length).toFixed(2), b = tl && (tl.beats.find(b => t >= b.t0 && t < b.t1) || tl.beats[tl.beats.length - 1]); return { t, say: b ? String(b.say || '') : '' }; });
}
// The judge's reply, read as data: four whole numbers from 1 to 5 and a few short sentences, or the reason it's unusable.
function verdict(text) {
  const v = SceneLoop.parse(text); if (!v) return { error: 'the judge did not reply with one JSON object' };
  const out = {};
  for (const k of Object.keys(CRITERIA)) { const n = Number(v[k]); if (!(n >= 1 && n <= 5)) return { error: `the judge gave no 1 to 5 score for ${k}` }; out[k] = Math.round(n); }
  out.score = Math.round((Object.keys(CRITERIA).reduce((s, k) => s + out[k], 0) / Object.keys(CRITERIA).length - 1) * 25);
  out.problems = (Array.isArray(v.problems) ? v.problems : []).filter(p => typeof p === 'string' && p.trim()).slice(0, 8).map(p => p.trim().slice(0, 240));
  return out;
}
// A judge whose command fails three times running is stopped, like a model, and the rest go unjudged.
let judged = 0, judgeFails = 0;
async function judge(r) {
  if (!r.frames || !r.frames.length || r.skipped || judgeFails >= 3) return;
  const at = r.frames.map(f => f.t).join();
  if (!AGAIN && r.judge && r.judge.by === JUDGE && r.judge.at === at && !r.judge.error) return;
  // A folder holding only this film's frames: the judge can open them by name, and nothing else.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-judge-')), names = r.frames.map((f, i) => `frame_${i + 1}.png`);
  r.frames.forEach((f, i) => fs.copyFileSync(path.join(OUT, f.file), path.join(dir, names[i])));
  const form = r.form || r.tried;
  const user = [`Question: ${r.question}`, `Film: ${form.title || ''} (${r.length} s)`, '', `The frames are the picture files ${names.join(', ')} in the current folder. Look at each one.`,
    ...r.frames.map((f, i) => `${names[i]}, at ${f.t} s. The narrator says: ${JSON.stringify(f.say || '')}`), '', 'Reply with the JSON only.'].join('\n');
  const cmd = JUDGE.includes('{images}') ? JUDGE.split('{images}').join(names.join(' ')) : JUDGE;
  try { r.judge = verdict(await E.commandAI(cmd, { cwd: dir })({ system: JUDGE_BRIEF, user })); judgeFails = 0; }
  catch (e) { r.judge = { error: 'the judge command failed: ' + String(e.message || e) }; if (++judgeFails === 3) console.log(`The judge's command failed 3 times in a row, so the rest go unjudged. Check that "${JUDGE}" works on its own.`); }
  fs.rmSync(dir, { recursive: true, force: true });
  Object.assign(r.judge, { by: JUDGE, frames: names.length, at }); judged++;
  const file = path.join(OUT, r.model, r.id + '.json');
  if (fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(Object.assign(JSON.parse(fs.readFileSync(file, 'utf8')), { judge: r.judge }), null, 1) + '\n');
  console.log(`judged ${r.judge.error ? '  –' : String(r.judge.score).padStart(3)}  ${r.model.padEnd(14)} ${r.id.padEnd(12)} ${r.judge.error || r.judge.problems.slice(0, 2).join(' ')}`);
}

// ---- the backlog: what this run says the engine should get next
const JUDGE_LOW = 60; // a judge score below this (an average under 3.4 of 5) goes on the backlog
const tidy = s => String(s).toLowerCase().replace(/[^a-z0-9 _-]+/g, '').trim().slice(0, 40) || 'unnamed';
function backlog(all) {
  const items = new Map();
  const add = (key, kind, title, r, example) => {
    const it = items.get(key) || { kind, title, times: 0, questions: [], models: [], examples: [] };
    it.times++; if (!it.questions.includes(r.id)) it.questions.push(r.id); if (!it.models.includes(r.model)) it.models.push(r.model);
    if (example && it.examples.length < 6 && !it.examples.includes(example)) it.examples.push(example);
    items.set(key, it);
  };
  for (const r of all) {
    if (failedOn(r)) continue;
    for (const p of new Set([...r.cards, ...r.standIns].map(tidy))) add('picture:' + p, 'picture', `Add a picture: ${p}`, r, `${r.id} (${r.model})`);
    if (r.declined) add('decline:' + r.id, 'decline', `An AI declined a question the engine can draw: ${r.question}`, r, `${r.model}: ${String(r.reason).replace(/^the AI declined: /, '').slice(0, 240)}`);
    else if (r.outcome !== 'shown') for (const m of new Set(r.marks.map(SceneLoop.pattern))) add('mark:' + m, 'refusal', `Refused films were marked down for: ${m}`, r, `${r.id} (${r.model}) scored ${r.score}`);
    // A film the grade let through but the judge scored low: what the grade can't see, one item per question.
    if (r.judge && !r.judge.error && r.judge.score < JUDGE_LOW) add('judge:' + r.id, 'judge', `The judge scored the film low: ${r.question}`, r, `${r.model}, judge ${r.judge.score}: ${r.judge.problems.slice(0, 2).join(' ').slice(0, 240) || 'no problems listed'}`);
  }
  return [...items.values()].sort((a, b) => b.questions.length - a.questions.length || b.times - a.times || a.title.localeCompare(b.title));
}

(async () => {
  const started = Date.now(), tasks = [];
  for (const q of questions) for (const m of models) tasks.push([m, q]);
  console.log(`Asking ${models.map(m => m.name).join(', ')} ${questions.length} question(s) each (${questions.filter(q => q.set === 'held-out').length} held out), ${JOBS} at a time.`);
  const results = {}; models.forEach(m => { results[m.name] = []; });
  await C.pool(tasks, JOBS, async ([m, q]) => { results[m.name].push(await answer(m, q)); });
  fs.rmSync(EMPTY, { recursive: true, force: true });
  const order = new Map(questions.map((q, i) => [q.id, i]));
  for (const rs of Object.values(results)) rs.sort((a, b) => order.get(a.id) - order.get(b.id));

  // Key frames of every film the engine could stage, shown or not, from the same page a viewer would see (kit.html, as
  // an embed with the form in the address).
  if (FRAMES) {
    const shots = [];
    for (const [name, rs] of Object.entries(results)) for (const r of rs) {
      r.frames = [];
      const form = r.form || r.tried; if (!form || !r.length) continue;
      const hash = Buffer.from(JSON.stringify({ question: r.question, form })).toString('base64url');
      // Last run's frames go, since this run may take a different number of them.
      for (const old of fs.existsSync(path.join(OUT, name)) ? fs.readdirSync(path.join(OUT, name)) : []) if (new RegExp(`^${r.id.replace(/[.]/g, '\\.')}_\\d+\\.png$`).test(old)) fs.rmSync(path.join(OUT, name, old));
      (TIMES ? shareFrames(form, r.length) : beatFrames(form)).forEach((f, i) => { const file = `${name}/${r.id}_${i + 1}.png`; r.frames.push({ t: f.t, say: f.say, file }); shots.push({ file, page: `kit.html?t=${f.t}&embed=1#form=${hash}` }); });
    }
    let Bs;
    try { Bs = await Promise.all(Array.from({ length: Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2))) }, () => C.browser())); }
    catch (e) { fail(`could not start Chrome at "${C.CHROME}" for the key frames (${e.message}). Set CHROME, or pass --no-frames.`); }
    const site = await C.serve(ROOT), q = shots.slice(); let broken = 0;
    await Promise.all(Bs.map(async B => { while (q.length) { const s = q.shift(), r = await C.draw(B, site.base + s.page, 60000, { shot: true, film: true, scale: 0.5 }); if (r.png) fs.writeFileSync(path.join(OUT, s.file), Buffer.from(r.png, 'base64')); else { broken++; s.missing = true; } } }));
    Bs.forEach(b => b.close()); site.close();
    const gone = new Set(shots.filter(s => s.missing).map(s => s.file));
    for (const rs of Object.values(results)) for (const r of rs) r.frames = r.frames.filter(f => !gone.has(f.file));
    console.log(`Drew ${shots.length - broken} key frames${broken ? `; ${broken} never finished drawing` : ''}.`);
  }
  if (JUDGE) {
    await C.pool(Object.values(results).flat(), JOBS, judge);
    const bad = Object.values(results).flat().filter(r => r.judge && r.judge.error);
    console.log(`The judge looked at ${judged} film(s)${bad.length ? `; ${bad.length} gave no usable verdict (${bad[0].judge.error})` : ''}.`);
  } else for (const r of Object.values(results).flat()) delete r.judge; // a verdict from an earlier run isn't this run's

  // The scoreboard: held-out questions first, since they're the ones nothing was tuned on.
  const board = models.map(m => { const rs = results[m.name]; return { model: m.name, ai: m.ai, all: tally(rs), heldOut: tally(rs.filter(r => r.set === 'held-out')), tuning: tally(rs.filter(r => r.set === 'tuning')) }; });
  const key = b => [b.heldOut.questions ? b.heldOut.shown / b.heldOut.questions : 0, b.heldOut.grade || 0, b.all.grade || 0];
  board.sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; });
  const when = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'scoreboard.json'), JSON.stringify({ at: when, rounds: ROUNDS, drafts: DRAFTS, memory: MEMORY, questions: questions.map(q => q.id), board }, null, 1) + '\n');
  const frac = t => (t.questions ? `${t.shown} of ${t.questions}` : '–'), num = x => (x === null ? '–' : String(x));
  const cols = ['Model', 'Held-out shown', 'Held-out grade', 'Tuning shown', 'Tuning grade', ...(JUDGE ? ['Judge'] : []), 'First drafts', 'AI calls', 'Seconds', 'Plain cards'];
  const cells = b => [b.model, frac(b.heldOut), num(b.heldOut.grade), frac(b.tuning), num(b.tuning.grade), ...(JUDGE ? [num(b.all.judge)] : []), num(b.all.first), num(b.all.calls), num(b.all.seconds), String(b.all.cards)];
  const judgeNote = JUDGE ? ` Judge is a vision model's score out of 100 for how the key frames look (\`${JUDGE}\`).` : '';
  const md = ['### Bench scoreboard', '', `${questions.length} questions (${questions.filter(q => q.set === 'held-out').length} held out), up to ${ROUNDS} AI calls each, memory ${MEMORY ? 'on' : 'off'}. Grade is the average out of 100, a decline counting as 0. First drafts is the grade before any patch.${judgeNote}`, '', '| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|', ...board.map(b => '| ' + cells(b).join(' | ') + ' |')];
  // A model whose command failed is a setup problem, not a score: say so under the table.
  const broken = board.filter(b => b.all.failed).map(b => `${b.model}: the command failed on ${b.all.failed} of ${b.all.failed + b.all.questions} questions, which are left out of its scores (${(results[b.model].find(r => /^the AI command failed/.test(r.reason || '')) || { reason: 'skipped after failing' }).reason})`);
  if (broken.length) md.push('', ...broken.map(x => '- ' + x));
  fs.writeFileSync(path.join(OUT, 'scoreboard.md'), md.join('\n') + '\n');
  const todo = backlog(Object.values(results).flat());
  fs.writeFileSync(path.join(OUT, 'backlog.json'), JSON.stringify({ at: when, questions: questions.length, models: models.map(m => m.name), items: todo }, null, 1) + '\n');
  const bl = ['### Backlog from the bench', '', todo.length ? `${todo.length} thing(s) this run says the engine should get, most questions first. \`node tools/backlog.cjs\` shows how each would be filed as an issue.` : `Nothing: no missing pictures, no declines, no refused films${JUDGE ? ', no film the judge scored low' : ''}.`, ''];
  if (todo.length) bl.push('| What | Questions | Models | Times |', '|---|---|---|---|', ...todo.map(t => `| ${t.title.replace(/\|/g, '/')} | ${t.questions.join(', ')} | ${t.models.join(', ')} | ${t.times} |`));
  fs.writeFileSync(path.join(OUT, 'backlog.md'), bl.join('\n') + '\n');

  // The pages. Everything an AI wrote goes in as escaped text; the only pictures are the frames drawn above.
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const STYLE = `<style>body{margin:0;padding:24px;background:#10151f;color:#f3e7cc;font:15px/1.5 "Avenir Next",Helvetica,Arial,sans-serif}h1{margin:0 0 4px}p,.dim{color:#a29c91}a{color:#e7ad34}
table{border-collapse:collapse;margin:12px 0 24px}th,td{padding:6px 12px;border-bottom:1px solid #293350;text-align:left;font-variant-numeric:tabular-nums}th{font-size:13px;color:#a29c91;font-weight:600}
.k{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:2px 9px;margin-right:6px;color:#141a2e}.shown{background:#73a79e}.refused{background:#e7ad34}.failed{background:#e4603a}.declined{background:#a29c91}.held-out{background:#c9b6e4}.tuning{background:#3a4566;color:#f3e7cc}
section{border-top:1px solid #293350;padding:14px 0}h2{font-size:16px;margin:0 0 6px}.row{display:grid;gap:10px}img{width:100%;border-radius:6px;background:#000;display:block}figure{margin:0}figcaption{font-size:13px;color:#a29c91}ul{margin:4px 0;padding-left:20px;color:#a29c91;font-size:14px}.none{aspect-ratio:16/9;border-radius:6px;background:#1a2132;display:grid;place-items:center;color:#a29c91;font-size:13px}</style>`;
  const kindOf = r => (failedOn(r) ? 'failed' : r.outcome === 'shown' ? 'shown' : r.declined ? 'declined' : 'refused');
  const badge = r => `<span class="k ${kindOf(r)}">${kindOf(r)} ${r.declined || failedOn(r) ? '' : r.score}</span>`;
  const frame = (f, rel) => (f ? `<figure><img src="${esc(rel + f.file)}" loading="lazy" alt="key frame at ${f.t} s"><figcaption>${f.t} s</figcaption></figure>` : '<div class="none">no frame</div>');
  const head = (title, sub) => `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>${STYLE}<h1>${esc(title)}</h1><p>${sub}</p>`;
  const table = `<table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${board.map(b => `<tr>${cells(b).map((c, i) => `<td>${i ? esc(c) : `<a href="${esc(b.model)}/sheet.html">${esc(c)}</a>`}</td>`).join('')}</tr>`).join('')}</table>`;
  const lead = `${questions.length} questions, ${questions.filter(q => q.set === 'held-out').length} of them held out (no recorded run is close to them), up to ${ROUNDS} AI calls each, memory ${MEMORY ? 'on' : 'off'}, ${esc(when.slice(0, 16).replace('T', ' '))} UTC. Grade is the average out of 100, a decline counting as 0. First drafts is the grade before any patch. Plain cards are pictures the library doesn't have.${esc(judgeNote.replace(/`/g, ''))} The <a href="backlog.md">backlog</a> lists what this run says the engine should get.`;
  const mid = r => (r.frames && r.frames.length ? r.frames[Math.floor(r.frames.length / 2)] : null);
  fs.writeFileSync(path.join(OUT, 'index.html'), head('Bench scoreboard', lead) + table + (broken.length ? `<ul>${broken.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '') +
    (todo.length ? `<h2>Backlog</h2><table><tr><th>What</th><th>Questions</th><th>Models</th><th>Times</th></tr>${todo.map(t => `<tr><td>${esc(t.title)}</td><td>${esc(t.questions.join(', '))}</td><td>${esc(t.models.join(', '))}</td><td>${t.times}</td></tr>`).join('')}</table>` : '') +
    `<h2>Each question, the middle frame from every model</h2>` + questions.map(q => `<section><h2><span class="k ${q.set}">${q.set}</span>${esc(q.question)}</h2><div class="row" style="grid-template-columns:repeat(${models.length},minmax(0,420px))">${board.map(b => { const r = results[b.model].find(x => x.id === q.id); return `<div>${frame(mid(r), '')}<div class="dim"><a href="${esc(b.model)}/sheet.html#${esc(q.id)}">${esc(b.model)}</a> ${badge(r)}</div></div>`; }).join('')}</div></section>`).join('\n'));
  for (const b of board) {
    const rs = results[b.model];
    fs.writeFileSync(path.join(OUT, b.model, 'sheet.html'), head(`Contact sheet: ${b.model}`, `<a href="../index.html">Scoreboard</a> · <code>${esc(b.ai)}</code> · held out: ${esc(frac(b.heldOut))} shown, grade ${esc(num(b.heldOut.grade))} · tuning: ${esc(frac(b.tuning))} shown, grade ${esc(num(b.tuning.grade))}`) +
      rs.map(r => `<section id="${esc(r.id)}"><h2><span class="k ${r.set}">${r.set}</span>${badge(r)}${esc(r.question)}</h2>
<div class="dim">${esc((r.form || r.tried || {}).title || '')}${(r.form || r.tried) ? ` · ${esc((r.form || r.tried).story)} · ${r.length} s` : ''} · ${r.calls} AI call(s), ${r.seconds} s${r.first !== null ? ` · first draft ${r.first}` : ''} · <a href="${esc(r.id)}.json">answer</a></div>
${r.outcome === 'shown' ? '' : `<ul><li>${esc(r.reason)}</li></ul>`}${r.marks.length ? `<ul>${r.marks.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${r.cards.length ? `<ul><li>No picture for: ${esc(r.cards.join(', '))}</li></ul>` : ''}${r.standIns.length ? `<ul><li>Stood in for, with a close picture: ${esc(r.standIns.join(', '))}</li></ul>` : ''}
${r.judge ? (r.judge.error ? `<ul><li>Judge: ${esc(r.judge.error)}</li></ul>` : `<div class="dim">Judge ${r.judge.score}: ${Object.keys(CRITERIA).map(k => `${k} ${r.judge[k]}`).join(', ')}</div>${r.judge.problems.length ? `<ul>${r.judge.problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}`) : ''}
<div class="row" style="grid-template-columns:repeat(${Math.max(1, (r.frames || []).length)},minmax(0,300px))">${(r.frames && r.frames.length ? r.frames : [null]).map(f => frame(f, '../')).join('')}</div></section>`).join('\n'));
  }

  console.log('\n' + md.slice(4).join('\n'));
  if (todo.length) console.log(`\nBacklog, ${todo.length} item(s), most questions first:\n  ${todo.slice(0, 8).map(t => `${t.title} (${t.questions.length} question(s))`).join('\n  ')}${todo.length > 8 ? `\n  and ${todo.length - 8} more in backlog.md` : ''}`);
  console.log(`\n${asked} question(s) asked, ${reused} reused from earlier runs, in ${((Date.now() - started) / 1000).toFixed(0)} s. Scoreboard: ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`);
  process.exit(0);
})();
