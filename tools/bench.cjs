#!/usr/bin/env node
/* The test bench: the same questions sent to several AIs, each answer repaired, graded and drawn, and a scoreboard.
   node tools/bench.cjs                          every model in bench/models.json whose command is installed
   node tools/bench.cjs --models claude-sonnet   only these models (names from bench/models.json, comma-separated)
   node tools/bench.cjs --ai name="command"      only this model, which needn't be in the file (repeatable; add --models to
                                                 ask the file's models too)
   Options: --set tuning|held-out  --questions id,id  --limit N (first N questions)  --suite file (default bench/questions.json)
            --rounds N (AI calls per question, default 3)  --drafts N (first drafts at once, default 1)  --jobs N (AI calls at once, default 4)
            --memory (let recorded films answer; off by default, because the bench measures the AIs)
            --no-frames  --times 0.2,0.5,0.8 (key frames, as shares of each film)  --out bench/out  --again (ask again)
   Writes into the out folder:
     index.html          the scoreboard, and every model's middle frame for each question side by side
     <model>/sheet.html  that model's contact sheet: every question with its key frames, grade and marks
     <model>/<id>.json   each answer, shaped like a run in runs/ ({question, form}), so a good one can be kept
     scoreboard.json and scoreboard.md, the scores as data and as a table for a pull request
   Answers are saved as they arrive, and running again reuses an answer the same command gave before, so a crash or a
   change to the report costs no AI calls. --again asks every question again.
   Each AI runs in an empty folder, so an AI that can read files can't find the recorded answers in runs/.
   Held-out questions are ones no recorded run is close to, and the bench refuses to start if one is. Every question is
   one the engine can draw, so a decline counts as a miss here, even though an honest decline is right for a viewer. */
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
const TIMES = String(opt('times', '0.2,0.5,0.8')).split(',').map(Number).filter(x => x >= 0 && x <= 1), FRAMES = !flag('no-frames');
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
const file = path.join(ROOT, 'bench/models.json');
// With --ai and no --models, only the --ai models are asked.
let models = fs.existsSync(file) && !(every('ai').length && !opt('models', null)) ? JSON.parse(fs.readFileSync(file, 'utf8')).models || [] : [];
if (opt('models', null)) { const want = opt('models').split(','); for (const w of want) if (!models.some(m => m.name === w)) fail(`bench/models.json has no model called ${w}`); models = models.filter(m => want.includes(m.name)); }
for (const a of every('ai')) { const i = a.indexOf('='); if (i < 1) fail(`--ai takes name="command", got ${a}`); models = models.filter(m => m.name !== a.slice(0, i)).concat({ name: a.slice(0, i), ai: a.slice(i + 1) }); }
for (const m of models) if (!NAME.test(m.name || '') || typeof m.ai !== 'string' || !m.ai.trim()) fail(`each model needs a name (letters, digits, - . _) and an ai command: ${JSON.stringify(m)}`);
// A model whose program isn't installed is skipped, so one file can list every AI anyone might have.
const installed = cmd => { const exe = cmd.trim().split(/\s+/)[0].replace(/^["']|["']$/g, ''); if (path.isAbsolute(exe)) return fs.existsSync(exe); return spawnSync(process.platform === 'win32' ? 'where' : 'sh', process.platform === 'win32' ? [exe] : ['-c', 'command -v "$0"', exe], { stdio: 'ignore' }).status === 0; };
const skipped = models.filter(m => !installed(m.ai)); models = models.filter(m => installed(m.ai));
for (const m of skipped) console.log(`skipping ${m.name}: "${m.ai.split(/\s+/)[0]}" isn't installed`);
if (!models.length) fail('no model to ask. Install one of the commands in bench/models.json, or pass --ai name="command".');

// ---- one answer: the retry loop with this model, saved as soon as it's back
const EMPTY = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-bench-'));
const ctx = { lessons: E.lessons(), examples: E.examples() }, memory = MEMORY ? E.memory() : [];
// What the engine makes of a form: how long the film is, and the pictures it asked for that the library doesn't have.
function look(form) {
  try {
    const fixed = SceneRepair.run(SceneStory.vary(SceneStory.toScript(form), null));
    return { length: +fixed.tl.end.toFixed(2), cards: [...new Set(fixed.tl.misses || [])], standIns: [...new Set(fixed.repairs.filter(r => r.rule === 'picture').map(r => r.what.replace(/^no picture called /, '')))] };
  } catch (e) { return { length: 0, cards: [], standIns: [], error: e.message }; }
}
let asked = 0, reused = 0;
// A model whose command fails twice with nothing usable (not signed in, no such model) isn't asked the rest of the
// questions; those aren't saved, so the next run asks them.
const failing = {}, GIVE_UP = 2;
const commandError = r => !r.tried && r.history.length && r.history.every(h => h.source === 'ai error' || h.marks[0] === 'the reply was not one JSON object') && (r.history.find(h => h.source === 'ai error') || {}).marks;
async function answer(m, q) {
  const out = path.join(OUT, m.name, q.id + '.json');
  if ((failing[m.name] || 0) >= GIVE_UP) return { id: q.id, question: q.question, set: q.set, model: m.name, skipped: true, outcome: 'refused', declined: false, score: 0, first: null, calls: 0, seconds: 0, reason: 'not asked: the command kept failing', marks: [], cards: [], standIns: [], length: 0 };
  if (!AGAIN && fs.existsSync(out)) {
    const was = JSON.parse(fs.readFileSync(out, 'utf8'));
    if (was.ai === m.ai && was.question === q.question && was.rounds === ROUNDS && was.drafts === DRAFTS && was.memory === MEMORY) { reused++; return Object.assign(was, { set: q.set }); }
  }
  const r = await SceneLoop.run({ question: q.question, ask: E.commandAI(m.ai, { cwd: EMPTY }), memory, ctx, rounds: ROUNDS, drafts: DRAFTS });
  asked++;
  const tried = r.form || r.tried, first = r.history.find(h => h.round === 1), broke = commandError(r);
  if (broke) { failing[m.name] = (failing[m.name] || 0) + 1; r.reason = 'the AI command failed: ' + broke[0]; if (failing[m.name] === GIVE_UP) console.log(`${m.name}: the command failed ${GIVE_UP} times in a row, so the rest of its questions are skipped. Check that "${m.ai}" works on its own.`); } else failing[m.name] = 0;
  const saved = {
    question: q.question, form: r.form, id: q.id, set: q.set, model: m.name, ai: m.ai, rounds: ROUNDS, drafts: DRAFTS, memory: MEMORY,
    outcome: r.outcome, declined: /^the AI declined/.test(r.reason || ''), score: r.grade ? r.grade.score : 0, first: first ? first.score : null,
    calls: r.calls, seconds: +(r.ms / 1000).toFixed(1), reason: r.reason, marks: r.grade ? r.grade.marks : [], from: r.from,
    tried: r.form ? undefined : tried, ...(tried ? look(tried) : { length: 0, cards: [], standIns: [] }), history: r.history, learned: r.learned
  };
  // A failed command isn't an answer, so it isn't kept: the next run asks again.
  fs.mkdirSync(path.dirname(out), { recursive: true }); if (broke) fs.rmSync(out, { force: true }); else fs.writeFileSync(out, JSON.stringify(saved, null, 1) + '\n');
  console.log(`${saved.outcome === 'shown' ? 'shown  ' : saved.declined ? 'decline' : 'refused'} ${String(saved.score).padStart(3)}  ${m.name.padEnd(14)} ${q.id.padEnd(12)} ${saved.calls} call(s), ${saved.seconds} s${saved.outcome === 'shown' ? '' : '  ' + saved.reason}`);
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
    calls: avg(rs.map(r => r.calls)), seconds: avg(rs.map(r => r.seconds)), cards: rs.reduce((n, r) => n + r.cards.length, 0)
  };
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
      TIMES.forEach((f, i) => { const file = `${name}/${r.id}_${i + 1}.png`; r.frames.push({ t: +(f * r.length).toFixed(2), file }); shots.push({ file, page: `kit.html?t=${(f * r.length).toFixed(2)}&embed=1#form=${hash}` }); });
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

  // The scoreboard: held-out questions first, since they're the ones nothing was tuned on.
  const board = models.map(m => { const rs = results[m.name]; return { model: m.name, ai: m.ai, all: tally(rs), heldOut: tally(rs.filter(r => r.set === 'held-out')), tuning: tally(rs.filter(r => r.set === 'tuning')) }; });
  const key = b => [b.heldOut.questions ? b.heldOut.shown / b.heldOut.questions : 0, b.heldOut.grade || 0, b.all.grade || 0];
  board.sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; });
  const when = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'scoreboard.json'), JSON.stringify({ at: when, rounds: ROUNDS, drafts: DRAFTS, memory: MEMORY, questions: questions.map(q => q.id), board }, null, 1) + '\n');
  const frac = t => (t.questions ? `${t.shown} of ${t.questions}` : '–'), num = x => (x === null ? '–' : String(x));
  const cols = ['Model', 'Held-out shown', 'Held-out grade', 'Tuning shown', 'Tuning grade', 'First drafts', 'AI calls', 'Seconds', 'Plain cards'];
  const cells = b => [b.model, frac(b.heldOut), num(b.heldOut.grade), frac(b.tuning), num(b.tuning.grade), num(b.all.first), num(b.all.calls), num(b.all.seconds), String(b.all.cards)];
  const md = ['### Bench scoreboard', '', `${questions.length} questions (${questions.filter(q => q.set === 'held-out').length} held out), up to ${ROUNDS} AI calls each, memory ${MEMORY ? 'on' : 'off'}. Grade is the average out of 100, a decline counting as 0. First drafts is the grade before any patch.`, '', '| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|', ...board.map(b => '| ' + cells(b).join(' | ') + ' |')];
  // A model whose command failed is a setup problem, not a score: say so under the table.
  const broken = board.filter(b => b.all.failed).map(b => `${b.model}: the command failed on ${b.all.failed} of ${b.all.failed + b.all.questions} questions, which are left out of its scores (${(results[b.model].find(r => /^the AI command failed/.test(r.reason || '')) || { reason: 'skipped after failing' }).reason})`);
  if (broken.length) md.push('', ...broken.map(x => '- ' + x));
  fs.writeFileSync(path.join(OUT, 'scoreboard.md'), md.join('\n') + '\n');

  // The pages. Everything an AI wrote goes in as escaped text; the only pictures are the frames drawn above.
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const STYLE = `<style>body{margin:0;padding:24px;background:#10151f;color:#f3e7cc;font:15px/1.5 "Avenir Next",Helvetica,Arial,sans-serif}h1{margin:0 0 4px}p,.dim{color:#a29c91}a{color:#e7ad34}
table{border-collapse:collapse;margin:12px 0 24px}th,td{padding:6px 12px;border-bottom:1px solid #293350;text-align:left;font-variant-numeric:tabular-nums}th{font-size:13px;color:#a29c91;font-weight:600}
.k{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:2px 9px;margin-right:6px;color:#141a2e}.shown{background:#73a79e}.refused{background:#e7ad34}.declined{background:#a29c91}.held-out{background:#c9b6e4}.tuning{background:#3a4566;color:#f3e7cc}
section{border-top:1px solid #293350;padding:14px 0}h2{font-size:16px;margin:0 0 6px}.row{display:grid;gap:10px}img{width:100%;border-radius:6px;background:#000;display:block}figure{margin:0}figcaption{font-size:13px;color:#a29c91}ul{margin:4px 0;padding-left:20px;color:#a29c91;font-size:14px}.none{aspect-ratio:16/9;border-radius:6px;background:#1a2132;display:grid;place-items:center;color:#a29c91;font-size:13px}</style>`;
  const badge = r => `<span class="k ${r.outcome === 'shown' ? 'shown' : r.declined ? 'declined' : 'refused'}">${r.outcome === 'shown' ? 'shown' : r.declined ? 'declined' : 'refused'} ${r.declined ? '' : r.score}</span>`;
  const frame = (f, rel) => (f ? `<figure><img src="${esc(rel + f.file)}" loading="lazy" alt="key frame at ${f.t} s"><figcaption>${f.t} s</figcaption></figure>` : '<div class="none">no frame</div>');
  const head = (title, sub) => `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>${STYLE}<h1>${esc(title)}</h1><p>${sub}</p>`;
  const table = `<table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${board.map(b => `<tr>${cells(b).map((c, i) => `<td>${i ? esc(c) : `<a href="${esc(b.model)}/sheet.html">${esc(c)}</a>`}</td>`).join('')}</tr>`).join('')}</table>`;
  const lead = `${questions.length} questions, ${questions.filter(q => q.set === 'held-out').length} of them held out (no recorded run is close to them), up to ${ROUNDS} AI calls each, memory ${MEMORY ? 'on' : 'off'}, ${esc(when.slice(0, 16).replace('T', ' '))} UTC. Grade is the average out of 100, a decline counting as 0. First drafts is the grade before any patch. Plain cards are pictures the library doesn't have.`;
  const mid = r => (r.frames && r.frames.length ? r.frames[Math.floor(r.frames.length / 2)] : null);
  fs.writeFileSync(path.join(OUT, 'index.html'), head('Bench scoreboard', lead) + table + (broken.length ? `<ul>${broken.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '') +
    `<h2>Each question, the middle frame from every model</h2>` + questions.map(q => `<section><h2><span class="k ${q.set}">${q.set}</span>${esc(q.question)}</h2><div class="row" style="grid-template-columns:repeat(${models.length},minmax(0,420px))">${board.map(b => { const r = results[b.model].find(x => x.id === q.id); return `<div>${frame(mid(r), '')}<div class="dim"><a href="${esc(b.model)}/sheet.html#${esc(q.id)}">${esc(b.model)}</a> ${badge(r)}</div></div>`; }).join('')}</div></section>`).join('\n'));
  for (const b of board) {
    const rs = results[b.model];
    fs.writeFileSync(path.join(OUT, b.model, 'sheet.html'), head(`Contact sheet: ${b.model}`, `<a href="../index.html">Scoreboard</a> · <code>${esc(b.ai)}</code> · held out: ${esc(frac(b.heldOut))} shown, grade ${esc(num(b.heldOut.grade))} · tuning: ${esc(frac(b.tuning))} shown, grade ${esc(num(b.tuning.grade))}`) +
      rs.map(r => `<section id="${esc(r.id)}"><h2><span class="k ${r.set}">${r.set}</span>${badge(r)}${esc(r.question)}</h2>
<div class="dim">${esc((r.form || r.tried || {}).title || '')}${(r.form || r.tried) ? ` · ${esc((r.form || r.tried).story)} · ${r.length} s` : ''} · ${r.calls} AI call(s), ${r.seconds} s${r.first !== null ? ` · first draft ${r.first}` : ''} · <a href="${esc(r.id)}.json">answer</a></div>
${r.outcome === 'shown' ? '' : `<ul><li>${esc(r.reason)}</li></ul>`}${r.marks.length ? `<ul>${r.marks.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${r.cards.length ? `<ul><li>No picture for: ${esc(r.cards.join(', '))}</li></ul>` : ''}
<div class="row" style="grid-template-columns:repeat(${TIMES.length},minmax(0,420px))">${TIMES.map((_, i) => frame(r.frames && r.frames[i], '../')).join('')}</div></section>`).join('\n'));
  }

  console.log('\n' + md.slice(4).join('\n'));
  console.log(`\n${asked} question(s) asked, ${reused} reused from earlier runs, in ${((Date.now() - started) / 1000).toFixed(0)} s. Scoreboard: ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`);
  process.exit(0);
})();
