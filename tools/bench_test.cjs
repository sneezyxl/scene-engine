#!/usr/bin/env node
/* Tests the bench end to end with scripted AIs, so it needs no network, no keys and no browser: node tools/bench_test.cjs
   The scripted AIs are this file run with --as-ai, a real command line the bench starts for every call, exactly as it
   would start a real AI. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

// ---- the scripted AIs: read the prompt, answer from the recorded runs
if (process.argv.includes('--as-ai')) {
  const mode = process.argv[process.argv.indexOf('--as-ai') + 1], prompt = fs.readFileSync(0, 'utf8');
  if (process.env.BENCH_TEST_LOG) fs.appendFileSync(process.env.BENCH_TEST_LOG, mode + '\n');
  if (process.cwd().startsWith(ROOT)) { console.log('{"story":"none","reason":"I was run inside the repository"}'); process.exit(0); }
  if (mode === 'declines') { console.log('{"story":"none","reason":"nothing fits"}'); process.exit(0); }
  if (mode === 'broken') { console.error('out of credit'); process.exit(3); }
  // "good": the recorded form for a tuning question, the brakes form retitled for any other.
  const q = [...prompt.matchAll(/^Question: (.+)$/gm)].pop()[1].trim(), runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8'));
  const hit = runs.map(r => { const p = path.join(ROOT, 'runs', r.id, 'run.json'); return fs.existsSync(p) && JSON.parse(fs.readFileSync(p, 'utf8')); }).find(r => r && r.question === q && r.form && r.form.story !== 'follow');
  const form = hit ? hit.form : Object.assign(JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/n_brakes/run.json'), 'utf8')).form, { title: q });
  console.log('Here is the form:\n' + JSON.stringify(form));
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
  expect(/broken: the command failed 2 times in a row/.test(first.stdout), 'expected the bench to give up on "broken":\n' + first.stdout);
  expect(of('broken').all.failed === 3, 'expected 3 failed: ' + JSON.stringify(of('broken').all));
  expect(of('broken').all.questions === 0 && of('broken').all.grade === null, 'a failed command has no scores'); expect(/broken: the command failed on 3 of 3 questions, which are left out of its scores \(the AI command failed: .*out of credit/.test(fs.readFileSync(path.join(out, 'scoreboard.md'), 'utf8')), 'expected the error under the table');
  expect(!fs.existsSync(path.join(out, 'broken/ice.json')), 'a failed command is not an answer to keep');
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

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
