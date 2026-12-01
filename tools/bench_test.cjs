#!/usr/bin/env node
/* Tests the bench end to end with scripted AIs, so it needs no network and no keys: node tools/bench_test.cjs
   The scripted AIs are this file run with --as-ai (and the scripted judge with --as-judge), a real command line the
   bench starts for every call, exactly as it would start a real AI. The judge test draws key frames, so it needs Chrome
   (CHROME if it isn't in the usual place); without one it is skipped and says so. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

// ---- the scripted AIs: read the prompt, answer from the recorded runs
if (process.argv.includes('--as-ai')) {
  const mode = process.argv[process.argv.indexOf('--as-ai') + 1], prompt = fs.readFileSync(0, 'utf8');
  if (process.env.BENCH_TEST_LOG) fs.appendFileSync(process.env.BENCH_TEST_LOG, mode + '\n');
  if (process.cwd().startsWith(ROOT)) { console.log('{"story":"none","reason":"I was run inside the repository"}'); process.exit(0); }
  if (mode === 'declines') { console.log('{"story":"none","reason":"nothing fits"}'); process.exit(0); }
  if (mode === 'broken') { console.error('out of credit'); process.exit(3); }
  if (mode === 'loud') { console.log(JSON.stringify({ story: 'none', reason: 'nothing fits, ask @octocat at https://example.com/x `now`\n# heading' })); process.exit(0); }
  if (mode === 'follow') { console.log(JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/k_tea/run.json'), 'utf8')).form)); process.exit(0); }
  // "good": the recorded form for a tuning question, the brakes form retitled for any other.
  const q = [...prompt.matchAll(/^Question: (.+)$/gm)].pop()[1].trim(), runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8'));
  const hit = runs.map(r => { const p = path.join(ROOT, 'runs', r.id, 'run.json'); return fs.existsSync(p) && JSON.parse(fs.readFileSync(p, 'utf8')); }).find(r => r && r.question === q && r.form && r.form.story !== 'follow');
  const form = hit ? hit.form : Object.assign(JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/n_brakes/run.json'), 'utf8')).form, { title: q });
  // "cards": the same, with a picture the library doesn't have.
  if (mode === 'cards') form.steps[0].picture = 'firehose';
  console.log('Here is the form:\n' + JSON.stringify(form));
  process.exit(0);
}
// ---- the scripted judge: checks it was given the frames and nothing else, then scores them
if (process.argv.includes('--as-judge')) {
  const mode = process.argv[process.argv.indexOf('--as-judge') + 1], prompt = fs.readFileSync(0, 'utf8'), files = fs.readdirSync('.').sort();
  if (process.env.BENCH_JUDGE_LOG) fs.appendFileSync(process.env.BENCH_JUDGE_LOG, JSON.stringify({ files, prompt }) + '\n');
  if (mode === 'garbled') { console.log('These frames look lovely.'); process.exit(0); }
  // Only frame_1.png to frame_N.png, every one named in the prompt with what the narrator says.
  const want = files.map((_, i) => `frame_${i + 1}.png`), ok = files.length > 0 && files.join() === want.slice().sort().join() && want.every(f => new RegExp(`${f.replace('.', '\\.')}, at [\\d.]+ s\\. The narrator says: "`).test(prompt));
  if (!ok) { console.log(JSON.stringify({ clear: 1, framing: 1, people: 1, pictures: 1, problems: [`saw ${files.join()}, and the prompt didn't name each with its line`] })); process.exit(0); }
  if (mode === 'low') { console.log(JSON.stringify({ clear: 2, framing: 2, people: 2, pictures: 2, problems: ['a sun stands in for `lightning`, ask @octocat at https://example.com/x', '# the plane floats'] })); process.exit(0); }
  console.log(JSON.stringify({ clear: 5, framing: 4, people: 3, pictures: 4, problems: ['the man <b>floats</b> above the floor'] }));
  process.exit(0);
}

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('ok    ' + name); } catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + e.message); } };
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-bench-test-')), out = path.join(tmp, 'out'), log = path.join(tmp, 'calls.log');
const ai = mode => `${JSON.stringify(process.execPath)} ${JSON.stringify(__filename)} --as-ai ${mode}`;
// With --ai and no --models, only the --ai models are asked: the real AIs in bench/models.json are never called here.
const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'bench.cjs'), '--no-frames', '--out', out, ...args], { encoding: 'utf8', env: Object.assign({}, process.env, { BENCH_TEST_LOG: log }) });
const models = ['--ai', `good=${ai('good')}`, '--ai', `declines=${ai('declines')}`, '--ai', `broken=${ai('broken')}`, '--ai', 'missing=no-such-program-for-the-bench --reply'];
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []);

let first;
test('a run over three questions asks each model and writes the scoreboard', () => {
  first = run(...models, '--questions', 'ice,brakes,pump', '--jobs', '3');
  expect(first.status === 0, `bench exited ${first.status}:\n${first.stdout}\n${first.stderr}`);
  for (const f of ['index.html', 'scoreboard.json', 'scoreboard.md', 'good/sheet.html', 'good/ice.json', 'declines/pump.json', 'broken/sheet.html']) expect(fs.existsSync(path.join(out, f)), `${f} was not written`);
});

const board = () => JSON.parse(fs.readFileSync(path.join(out, 'scoreboard.json'), 'utf8')).board, of = name => board().find(b => b.model === name);
test('the models are scored and ranked by the held-out questions', () => {
  const b = board();
  expect(b[0].model === 'good', 'expected "good" first, got ' + b.map(x => x.model).join());
  expect(of('good').heldOut.questions === 1 && of('good').heldOut.shown === 1, 'good should show the held-out question: ' + JSON.stringify(of('good').heldOut));
  expect(of('good').tuning.shown === 2, 'good should show both tuning questions: ' + JSON.stringify(of('good').tuning));
  expect(of('declines').all.declined === 3 && of('declines').all.grade === 0, 'a decline should count as 0: ' + JSON.stringify(of('declines').all));
  expect(of('broken').all.shown === 0, 'a failing command shows nothing');
});

test('a model whose program isn\'t installed is skipped, and only the --ai models are asked', () => {
  expect(/skipping missing/.test(first.stdout), 'expected "skipping missing":\n' + first.stdout);
  expect(board().length === 3 && !fs.existsSync(path.join(out, 'claude-sonnet')), 'expected only good, declines and broken: ' + board().map(b => b.model).join());
});

test('each answer is saved like a recorded run, and every AI ran outside the repository', () => {
  const a = JSON.parse(fs.readFileSync(path.join(out, 'good/pump.json'), 'utf8'));
  expect(a.question === 'How does a bicycle pump push air into a tyre?' && a.form && a.form.story === 'chain', 'expected {question, form}');
  expect(a.outcome === 'shown' && a.score === 100 && a.calls === 1, 'expected one call, shown at 100: ' + JSON.stringify({ outcome: a.outcome, score: a.score, calls: a.calls }));
  const d = JSON.parse(fs.readFileSync(path.join(out, 'declines/ice.json'), 'utf8'));
  expect(d.declined && d.reason === 'the AI declined: nothing fits', 'expected the AI\'s own reason, got ' + d.reason);
});

test('a command that keeps failing is reported, not scored, and its questions are asked again next time', () => {
  expect(/broken: the command failed 2 times in a row\. Check/.test(first.stdout), 'expected the bench to give up on "broken", skipping nothing (all three were already asked):\n' + first.stdout);
  expect(/^failed +0 +broken /m.test(first.stdout) && !/^refused .*broken/m.test(first.stdout), 'a failed command should print as failed, not refused:\n' + first.stdout);
  expect(/class="k failed">failed/.test(fs.readFileSync(path.join(out, 'broken/sheet.html'), 'utf8')), 'the sheet should mark a failed command as failed');
  expect(of('broken').all.failed === 3, 'expected 3 failed: ' + JSON.stringify(of('broken').all));
  expect(of('broken').all.questions === 0 && of('broken').all.grade === null, 'a failed command has no scores'); expect(/broken: the command failed on 3 of 3 questions, which are left out of its scores \(the AI command failed: .*out of credit/.test(fs.readFileSync(path.join(out, 'scoreboard.md'), 'utf8')), 'expected the error under the table');
  expect(!fs.existsSync(path.join(out, 'broken/ice.json')), 'a failed command is not an answer to keep');
});

test('a give-up asked one at a time says how many questions it really skips', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'bench.cjs'), '--no-frames', '--out', path.join(tmp, 'out3'), '--ai', `broken=${ai('broken')}`, '--questions', 'ice,brakes,pump', '--jobs', '1'], { encoding: 'utf8' });
  expect(r.status === 0 && /broken: the command failed 2 times in a row, so its 1 question\(s\) not yet asked are skipped/.test(r.stdout), r.stdout + r.stderr);
});

test('a sheet shows what an AI wrote as text, never as markup', () => {
  const html = fs.readFileSync(path.join(out, 'declines/sheet.html'), 'utf8');
  expect(!/<script/i.test(html), 'a sheet should have no scripts');
  expect(html.includes('the AI declined: nothing fits'), 'expected the decline reason on the sheet');
});

test('running again reuses every saved answer and asks again only the failed command', () => {
  const answered = () => calls().filter(c => c !== 'broken').length, before = answered(), again = run(...models, '--questions', 'ice,brakes,pump');
  expect(again.status === 0, again.stdout + again.stderr);
  expect(answered() === before, `expected no new calls to the models that answered, got ${answered() - before}`);
  expect(/, 6 reused/.test(again.stdout), 'expected 6 reused (good and declines):\n' + again.stdout.split('\n').slice(-2).join('\n'));
});

test('--again asks again', () => {
  const before = calls().length, again = run(...models, '--questions', 'ice', '--again');
  expect(again.status === 0 && calls().length > before, 'expected new AI calls');
});

test('a held-out question close to a recorded run stops the bench before any AI is asked', () => {
  const suite = path.join(tmp, 'suite.json'), before = calls().length;
  fs.writeFileSync(suite, JSON.stringify({ questions: [{ id: 'brakes2', set: 'held-out', question: 'How do the brakes stop a car?' }] }));
  const r = run(...models, '--suite', suite);
  expect(r.status === 2 && /isn't held out/.test(r.stderr), `expected a refusal, got ${r.status}:\n${r.stderr}`);
  expect(calls().length === before, 'no AI should have been asked');
});

test('the questions in bench/questions.json are all fine', () => {
  const r = run('--ai', `good=${ai('good')}`, '--limit', '0');
  expect(/no questions left/.test(r.stderr), 'expected the suite to load and only --limit 0 to stop it, got:\n' + r.stderr);
});

// ---- the backlog, and filing it (without --file, so nothing reaches GitHub)
const out2 = path.join(tmp, 'out2'), run2 = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'bench.cjs'), '--out', out2, ...args], { encoding: 'utf8' });
let second;
test('the backlog lists missing pictures, declines and what refused films were marked for', () => {
  second = run2('--no-frames', '--ai', `cards=${ai('cards')}`, '--ai', `loud=${ai('loud')}`, '--ai', `follow=${ai('follow')}`, '--questions', 'pump,soap');
  expect(second.status === 0, second.stdout + second.stderr);
  const items = JSON.parse(fs.readFileSync(path.join(out2, 'backlog.json'), 'utf8')).items, titles = items.map(t => t.title);
  const pic = items.find(t => t.title === 'Add a picture: firehose');
  expect(pic && pic.questions.join() === 'pump,soap' && pic.models.join() === 'cards', 'expected firehose from cards in both questions: ' + JSON.stringify(titles));
  expect(titles.filter(t => t.startsWith('An AI declined')).length === 2, 'expected one decline item per question: ' + JSON.stringify(titles));
  expect(titles.some(t => /^Refused films were marked down for: story "follow" can't be staged/.test(t)), 'expected the follow refusal: ' + JSON.stringify(titles));
  expect(/Backlog, \d+ item/.test(second.stdout) && fs.existsSync(path.join(out2, 'backlog.md')), 'expected the backlog printed and written');
});

test('the backlog shown for filing carries an AI\'s words as plain text, and nothing is filed without --file', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'backlog.cjs'), '--from', out2], { encoding: 'utf8', env: Object.assign({}, process.env, { PATH: '' }) });
  expect(r.status === 0, r.stdout + r.stderr);
  expect(/--- Add a picture: firehose/.test(r.stdout) && /would be filed/.test(r.stdout), 'expected a dry run:\n' + r.stdout);
  expect(!/@octocat|https:\/\/example|`now`|# heading/.test(r.stdout), 'an AI\'s mention, link or markup reached an issue:\n' + r.stdout);
  expect(/ask at octocat at \(link removed\) now heading/.test(r.stdout), 'expected the reason as plain text:\n' + r.stdout);
});

// ---- the judge (needs Chrome for the key frames)
const judgeLog = path.join(tmp, 'judge.log'), judgeAI = mode => `${JSON.stringify(process.execPath)} ${JSON.stringify(__filename)} --as-judge ${mode}`;
const judgeRun = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'bench.cjs'), '--out', out2, ...args], { encoding: 'utf8', env: Object.assign({}, process.env, { BENCH_JUDGE_LOG: judgeLog }) });
const prompts = () => (fs.existsSync(judgeLog) ? fs.readFileSync(judgeLog, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const judged = judgeRun('--ai', `good=${ai('good')}`, '--questions', 'pump', '--judge-ai', judgeAI('fine'));
if (judged.status === 2 && /could not start Chrome/.test(judged.stderr)) console.log('skip  the judge tests: no Chrome to draw key frames (set CHROME)');
else {
  test('the judge sees only the film\'s frames and what the narrator says, and its score lands on the board', () => {
    expect(judged.status === 0, judged.stdout + judged.stderr);
    const a = JSON.parse(fs.readFileSync(path.join(out2, 'good/pump.json'), 'utf8')).judge;
    expect(a && a.score === 75 && a.clear === 5 && a.people === 3, 'expected a judge score of 75, got ' + JSON.stringify(a));
    const b = JSON.parse(fs.readFileSync(path.join(out2, 'scoreboard.json'), 'utf8')).board.find(x => x.model === 'good');
    expect(b.all.judge === 75 && /\| Judge \|/.test(fs.readFileSync(path.join(out2, 'scoreboard.md'), 'utf8')), 'expected a Judge column of 75');
    const sheet = fs.readFileSync(path.join(out2, 'good/sheet.html'), 'utf8');
    expect(sheet.includes('the man &lt;b&gt;floats&lt;/b&gt; above the floor') && !sheet.includes('<b>floats'), 'the judge\'s words should be escaped text on the sheet');
  });
  test('there is a key frame for each spoken beat, taken once the beat has settled and while its line plays', () => {
    const { SceneStory, SceneRepair } = require('./engine.cjs').load(), form = JSON.parse(fs.readFileSync(path.join(out2, 'good/pump.json'), 'utf8')).form;
    const tl = SceneRepair.run(SceneStory.vary(SceneStory.toScript(form), null)).tl, spoken = tl.beats.filter(b => b.say);
    const p = prompts()[0], at = [...p.prompt.matchAll(/frame_\d+\.png, at ([\d.]+) s\. The narrator says: (".*")$/gm)].map(m => ({ t: +m[1], say: JSON.parse(m[2]) }));
    expect(at.length === Math.min(6, spoken.length) && p.files.length === at.length, `expected ${Math.min(6, spoken.length)} frames, got ${at.length} (${p.files.join()})`);
    at.forEach((f, i) => {
      const b = spoken[i], k = tl.beats.indexOf(b);
      expect(f.t > b.t0 && f.t < b.t1 && f.t <= b.voiceAt + b.vd, `frame ${i + 1} at ${f.t} s is outside its beat's line (${b.t0.toFixed(2)} to ${(b.voiceAt + b.vd).toFixed(2)})`);
      expect(f.say === b.say, `frame ${i + 1} should carry its beat's line`);
      for (const id of tl.order) for (const l of tl.ents[id].labels) if (l.beat === k) expect(f.t >= Math.min(b.voiceAt + b.vd - .2, l.t0 + l.text.length / 34), `frame ${i + 1} at ${f.t} s catches "${l.text}" half typed`);
    });
  });
  test('a film the judge scores low goes on the backlog, and its words reach an issue as plain text', () => {
    const r = judgeRun('--ai', `good=${ai('good')}`, '--questions', 'pump', '--judge-ai', judgeAI('low'));
    expect(r.status === 0, r.stdout + r.stderr);
    const it = JSON.parse(fs.readFileSync(path.join(out2, 'backlog.json'), 'utf8')).items.find(t => t.kind === 'judge');
    expect(it && it.title === 'The judge scored the film low: How does a bicycle pump push air into a tyre?' && it.models.join() === 'good' && /^good, judge 25: a sun stands in/.test(it.examples[0]), 'expected a judge item: ' + JSON.stringify(it));
    const shown = spawnSync(process.execPath, [path.join(__dirname, 'backlog.cjs'), '--from', out2], { encoding: 'utf8', env: Object.assign({}, process.env, { PATH: '' }) }).stdout;
    expect(/--- The judge scored the film low/.test(shown) && /vision judge scored them under 60/.test(shown), 'expected the judge item with its fix:\n' + shown);
    expect(!/@octocat|https:\/\/example|`lightning`|# the plane/.test(shown), 'the judge\'s mention, link or markup reached an issue:\n' + shown);
  });
  test('a judge that doesn\'t reply with scores is reported, and its verdict is left out', () => {
    const r = run2('--ai', `good=${ai('good')}`, '--questions', 'pump', '--again', '--judge-ai', `${JSON.stringify(process.execPath)} ${JSON.stringify(__filename)} --as-judge garbled`);
    expect(r.status === 0 && /gave no usable verdict \(the judge did not reply with one JSON object\)/.test(r.stdout), r.stdout + r.stderr);
    expect(JSON.parse(fs.readFileSync(path.join(out2, 'scoreboard.json'), 'utf8')).board[0].all.judge === null, 'an unusable verdict has no score');
  });
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
