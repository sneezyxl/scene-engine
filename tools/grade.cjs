#!/usr/bin/env node
/* Grades every scene run in runs/ with the engine's own repair rules, in Node, with no browser.
   Run: node tools/grade.cjs            (compare against runs/grades.json; fails on any drop)
        node tools/grade.cjs --update   (write the current scores as the new baseline)
   A run fails the check when its score goes down, when a film that was shown is now refused, or when it
   has no baseline yet. Scores going up never fail; they print a note to update the baseline.
   Follow and journey films are built straight onto the page, so tools/smoke.cjs covers those instead. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), BASE = path.join(ROOT, 'runs/grades.json'), update = process.argv.includes('--update');

// Load the engine the way kit.html does, in the same order, with this process standing in for the window.
globalThis.window = globalThis;
for (const f of ['motion_clips.js', 'rig.js', 'kit_wardrobe.js', 'kit_objects.js', 'kit_camera.js', 'kit_repair.js', 'kit_core.js', 'kit_story.js', 'kit_worlds.js'])
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const { SceneStory, SceneRepair } = globalThis;

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8')).filter(r => r.kind === 'scene');
const before = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
const now = {}, problems = [], better = [];
for (const r of manifest) {
  const run = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs', r.id, 'run.json'), 'utf8'));
  let g;
  try {
    const base = run.form ? SceneStory.toScript(run.form) : run.script;
    g = SceneRepair.run(SceneStory.vary(base, null), run.voice).grade;
  } catch (e) { problems.push(`${r.id}: threw while grading (${e.message})`); continue; }
  now[r.id] = { score: g.score, show: g.show, marks: [...new Set(g.marks)] };
  const was = before[r.id];
  if (!was) { if (!update) problems.push(`${r.id}: no baseline yet (scored ${g.score}). Run node tools/grade.cjs --update and say why in the pull request.`); continue; }
  if (was.show && !g.show) problems.push(`${r.id}: was shown, now refused (${was.score} → ${g.score}: ${now[r.id].marks.join('; ')})`);
  else if (g.score < was.score) problems.push(`${r.id}: score dropped ${was.score} → ${g.score} (${now[r.id].marks.join('; ') || 'no marks'})`);
  else if (g.score > was.score) better.push(`${r.id}: ${was.score} → ${g.score}`);
}

const scores = Object.values(now).map(v => v.score), shown = Object.values(now).filter(v => v.show).length;
console.log(`Graded ${scores.length} scene runs: ${shown} shown, ${scores.length - shown} refused, average score ${(scores.reduce((a, b) => a + b, 0) / (scores.length || 1)).toFixed(1)}.`);
for (const [id, v] of Object.entries(now)) if (!v.show) console.log(`  refused on purpose: ${id} (${v.score}) ${v.marks.slice(0, 1).join('')}`);
if (better.length) console.log(`\nBetter than the baseline (update it with --update):\n  ${better.join('\n  ')}`);
if (update) {
  fs.writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 1) + '\n');
  console.log(`\nWrote ${path.relative(ROOT, BASE)}.`);
  process.exit(problems.filter(p => !p.includes('no baseline')).length ? 1 : 0);
}
if (problems.length) { console.log(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log('No film got worse.');
