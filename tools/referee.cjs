#!/usr/bin/env node
/* The body referee: bakes every scene film's people 60 times a second and measures the laws of the body (kit_referee.js).
   Run: node tools/referee.cjs              (compare against runs/referee.json; fails if any film got worse)
        node tools/referee.cjs --update     (write the current numbers as the new baseline; say why in the pull request)
        node tools/referee.cjs --film party  (one film, every finding with its time, to look at with ?debug=physics)
        node tools/referee.cjs --laws        (the laws and their warn and fail lines)
   A film gets worse when it has more fails than its baseline, or a law's worst value rises by more than a small allowance. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const E = require('./engine.cjs').load(), ROOT = E.ROOT;
for (const f of ['people_data.js', 'kit_people3d.js', 'kit_referee.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const R = globalThis.SceneReferee, arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const BASE = path.join(ROOT, 'runs/referee.json'), update = process.argv.includes('--update'), one = arg('--film');

if (process.argv.includes('--laws')) {
  for (const [k, L] of Object.entries(R.LAWS)) console.log(`${k.padEnd(8)} ${L.says}: warn over ${L.warn} ${L.unit}, fail over ${L.fail} ${L.unit}`);
  process.exit(0);
}
// Each film is compiled the way the page and the grade compile it.
const compile = id => { const run = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs', id, 'run.json'), 'utf8')), base = run.form ? E.SceneStory.toScript(run.form) : run.script; return E.SceneRepair.run(E.SceneStory.vary(base, null), run.voice).tl; };
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8')).filter(r => r.kind === 'scene' && (!one || r.id === one));
if (one && !manifest.length) { console.log(`No scene film called ${one} in runs/manifest.json.`); process.exit(1); }
const before = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
const now = {}, problems = [], better = [], all = [];
let bakeMs = 0, frames = 0;
const t0 = Date.now();
for (const r of manifest) {
  let tl; try { tl = compile(r.id); } catch (e) { problems.push(`${r.id}: threw while compiling (${e.message})`); continue; }
  const B = R.bake(tl), found = R.judge(B, tl), sum = R.summary(found);
  bakeMs += B.ms; frames += Object.values(B.people).reduce((a, p) => a + p.vis.reduce((x, v) => x + v, 0), 0);
  if (!Object.keys(B.people).length) continue; // no people, nothing for the body laws to judge
  now[r.id] = sum; found.forEach(x => all.push(Object.assign({ film: r.id }, x)));
  if (one) {
    console.log(`${r.id}: ${tl.end.toFixed(1)} s, ${Object.keys(B.people).length} people, baked in ${B.ms.toFixed(0)} ms. ${sum.fails} fails, ${sum.warns} warns.`);
    for (const x of found.sort((a, b) => a.t0 - b.t0)) console.log(`  ${x.level.padEnd(4)} ${x.t0.toFixed(2)}–${x.t1.toFixed(2)} s  ${x.who}: ${x.law} ${x.worst} ${R.LAWS[x.law].unit}, ${x.what}`);
    console.log(`\nLook: kit.html?run=${r.id}&debug=physics&t=<seconds>`);
  }
  const was = before[r.id];
  if (!was) { if (!update && !one) problems.push(`${r.id}: no baseline yet. Run node tools/referee.cjs --update and say why in the pull request.`); continue; }
  // A small allowance, so a tiny change in timing doesn't count as worse.
  const worse = Object.entries(sum.worst).filter(([law, v]) => v > (was.worst[law] || 0) * 1.1 + (R.LAWS[law].fail > 1 ? .3 : .02) && v > R.LAWS[law].warn);
  if (sum.fails > was.fails) problems.push(`${r.id}: ${was.fails} → ${sum.fails} fails`);
  else if (worse.length) problems.push(`${r.id}: worse at ${worse.map(([law, v]) => `${law} ${(was.worst[law] || 0).toFixed(2)} → ${v.toFixed(2)} ${R.LAWS[law].unit}`).join(', ')}`);
  else if (sum.fails < was.fails) better.push(`${r.id}: ${was.fails} → ${sum.fails} fails`);
}
// How the films stand overall: fails and warns per law, and the films where each law is broken worst.
if (!one) {
  const films = Object.keys(now).length;
  console.log(`Refereed ${films} films with people (${frames.toLocaleString()} person-frames, baked in ${(bakeMs / 1000).toFixed(1)} s, ${(bakeMs / frames * 1000).toFixed(0)} µs a person-frame; ${((Date.now() - t0) / 1000).toFixed(0)} s in all).`);
  console.log('\nlaw       fails  warns  films  worst');
  for (const law of Object.keys(R.LAWS)) {
    const xs = all.filter(x => x.law === law); if (!xs.length) { console.log(`${law.padEnd(9)} ${'0'.padStart(5)}  ${'0'.padStart(5)}  ${'0'.padStart(5)}`); continue; }
    const w = xs.reduce((a, b) => (b.worst > a.worst ? b : a));
    console.log(`${law.padEnd(9)} ${String(xs.filter(x => x.level === 'fail').length).padStart(5)}  ${String(xs.filter(x => x.level === 'warn').length).padStart(5)}  ${String(new Set(xs.map(x => x.film)).size).padStart(5)}  ${w.worst} ${R.LAWS[law].unit} (${w.film} at ${w.t0} s, ${w.who}: ${w.what})`);
  }
}
if (better.length) console.log(`\nBetter than the baseline (update it with --update):\n  ${better.join('\n  ')}`);
if (update) {
  fs.writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 1) + '\n');
  console.log(`\nWrote ${path.relative(ROOT, BASE)}.`);
  process.exit(0);
}
if (problems.length) { console.log(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`); process.exit(1); }
if (!one) console.log('\nNo film got worse.');
