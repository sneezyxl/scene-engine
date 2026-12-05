/* Loads the engine into Node the way kit.html does, in the same order, with this process standing in for the window.
   Used by grade.cjs, loop.cjs, loop_test.cjs and bench.cjs. Returns the engine's globals. */
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILES = ['motion_clips.js', 'rig.js', 'kit_wardrobe.js', 'kit_objects.js', 'kit_camera.js', 'kit_narration.js', 'kit_repair.js', 'kit_core.js', 'kit_story.js', 'kit_worlds.js', 'kit_schema.js', 'kit_tone.js', 'kit_style.js', 'kit_loop.js'];
let loaded = null;
function load() {
  if (loaded) return loaded;
  globalThis.window = globalThis;
  for (const f of FILES) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
  globalThis.SceneSchema.schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema/form.schema.json'), 'utf8'));
  const { SceneStory, SceneRepair, SceneKit, SceneWorlds, SceneLoop, SceneSchema, SceneTone, SceneStyle, SceneNarration } = globalThis;
  return (loaded = { SceneStory, SceneRepair, SceneKit, SceneWorlds, SceneLoop, SceneSchema, SceneTone, SceneStyle, SceneNarration, ROOT });
}
const readJSON = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// Past forms that played well, for the loop's memory: every scene run in the grade baseline at or above a score.
function memory(min = 70) {
  const grades = fs.existsSync(path.join(ROOT, 'runs/grades.json')) ? readJSON('runs/grades.json') : {};
  return Object.entries(grades).filter(([, g]) => g.show && g.score >= min).map(([id, g]) => { const r = readJSON(`runs/${id}/run.json`); return r.form ? { id, question: r.question, form: r.form, score: g.score } : null; }).filter(Boolean);
}
// One example form per story shape, the best-graded one, so the AI sees what a good form looks like.
function examples(mem = memory(90)) {
  const best = {};
  for (const m of mem) if (!best[m.form.story] || m.score > best[m.form.story].score) best[m.form.story] = m;
  return Object.values(best).map(m => ({ question: m.question, form: m.form }));
}
const lessons = () => (fs.existsSync(path.join(ROOT, 'runs/lessons.json')) ? readJSON('runs/lessons.json') : []);


// An AI as a command line: the prompt goes in on standard input, the reply comes back on standard output.
// cwd sets the folder it runs in (the bench uses an empty one, so an AI that reads files can't find the recorded answers).
function commandAI(cmd, { cwd, minutes = 5 } = {}) {
  return ({ system, user }) => new Promise((resolve, reject) => {
    const c = spawn(cmd, { shell: true, cwd, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
    const kill = setTimeout(() => { c.kill('SIGKILL'); reject(new Error(`the AI took longer than ${minutes} minutes`)); }, minutes * 60000);
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
    c.on('error', e => { clearTimeout(kill); reject(e); });
    c.stdin.on('error', () => {}); // a command that exits without reading its input is reported by its exit code
    // Some commands print their error on standard output, so say whichever has something.
    c.on('close', code => { clearTimeout(kill); code === 0 ? resolve(out) : reject(new Error(`"${cmd}" exited with ${code}: ${(err.trim() || out.trim()).split('\n').slice(-2).join(' ').slice(0, 300)}`)); });
    c.stdin.end(system + '\n\n' + user + '\n');
  });
}

module.exports = { load, memory, examples, lessons, readJSON, commandAI, ROOT };
