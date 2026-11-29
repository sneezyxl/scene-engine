#!/usr/bin/env node
/* Tests the retry loop with a scripted AI whose mistakes and fixes are known in advance, so it needs no network,
   no keys and no money, and gives the same answer every run. node tools/loop_test.cjs */
const E = require('./engine.cjs'), { SceneLoop } = E.load();
const memory = E.memory(), ctx = { lessons: E.lessons(), examples: E.examples() };
const good = E.readJSON('runs/n_brakes/run.json').form;                  // scores 100
const clone = o => JSON.parse(JSON.stringify(o));
// A draft with two classic mistakes: one picture for every step, and a picture name that doesn't exist.
const bad = Object.assign(clone(good), { title: 'How a bicycle pump works', steps: good.steps.map((s, i) => ({ picture: i === 1 ? 'pump' : 'gear', name: s.name })) });
// A script of replies, one per call, recording every prompt it was sent.
const scripted = replies => { const seen = []; const ask = async p => { seen.push(p); const r = replies[seen.length - 1]; if (r instanceof Error) throw r; if (r === undefined) throw new Error('called more times than scripted'); return typeof r === 'string' ? r : 'Here is the form:\n' + JSON.stringify(r); }; ask.seen = seen; return ask; };
const never = async () => { throw new Error('the AI should not have been called'); };

let failed = 0, passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('ok    ' + name); } catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + e.message); } };
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  await test('the bad draft really has the mistakes this test is about', () => {
    const g = SceneLoop.grade(bad);
    expect(g.score < 90, `expected the bad draft to score under 90, got ${g.score}`);
    expect(g.marks.some(m => /pictures barely change/.test(m)), 'expected "pictures barely change" in ' + JSON.stringify(g.marks));
    expect(g.marks.some(m => /plain cards/.test(m)), 'expected "plain cards" in ' + JSON.stringify(g.marks));
  });

  await test('grading is deterministic', () => { expect(JSON.stringify(SceneLoop.grade(bad).marks) === JSON.stringify(SceneLoop.grade(bad).marks), 'two grades of one form differ'); });

  await test('a patch sent only the problems, and the fixed film is shown', async () => {
    const ask = scripted([bad, good]);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx });
    expect(r.outcome === 'shown', 'expected shown, got ' + r.outcome + ': ' + r.reason);
    expect(r.calls === 2, 'expected 2 AI calls, got ' + r.calls);
    expect(r.history[0].score < r.history[1].score, 'the score did not go up');
    const patch = ask.seen[1].user;
    expect(/Your last form/.test(patch) && /pictures barely change/.test(patch) && /plain cards/.test(patch), 'the patch prompt did not carry the problems:\n' + patch);
    expect(r.learned.some(l => l.mark === 'the pictures barely change (N kinds for N steps)'), 'expected a lesson about repeated pictures, got ' + JSON.stringify(r.learned));
  });

  await test('a question answered well before needs no AI call', async () => {
    const r = await SceneLoop.run({ question: 'How do brakes stop a car?', ask: never, memory, ctx });
    expect(r.outcome === 'shown' && r.calls === 0, `expected shown with 0 calls, got ${r.outcome} with ${r.calls}`);
    expect(/^memory: n_brakes/.test(r.from), 'expected it to come from n_brakes, got ' + r.from);
  });

  await test('a close memory below the aim skips the draft and goes straight to a patch', async () => {
    const ask = scripted([good]);
    const r = await SceneLoop.run({ question: 'Why does ice float on water?', ask, memory, ctx, aim: 95 });
    expect(r.calls === 1, 'expected 1 call, got ' + r.calls);
    expect(/Your last form/.test(ask.seen[0].user) && /floats/i.test(ask.seen[0].user), 'the first call was not a patch of the remembered ice form');
    expect(r.outcome === 'shown' && r.from === 'patch', `expected shown from the patch, got ${r.outcome} from ${r.from}`);
  });

  await test('an AI that never gets it right is refused, never shown, after the round limit', async () => {
    const ask = scripted(['Sorry, I am not sure.', 'still not sure', '{ broken json']);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx, rounds: 3 });
    expect(r.outcome === 'refused' && r.form === null, 'expected a refusal with no form');
    expect(r.calls === 3, 'expected it to keep asking for fresh drafts up to 3 calls, got ' + r.calls);
    expect(ask.seen.every(p => !/Your last form/.test(p.user)), 'with nothing usable it should ask for drafts, not patches');
  });

  await test('a bad draft that patches never fix stops at the round limit', async () => {
    const worse = Object.assign(clone(bad), { story: 'chain', steps: bad.steps.map(s => ({ picture: 'nothing_like_this', name: s.name })) });
    const ask = scripted([bad, worse, 'no idea']);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx, rounds: 3, aim: 101 });
    expect(r.calls === 3, 'expected 3 calls, got ' + r.calls);
    expect(r.history.length === 3, 'expected 3 attempts recorded');
  });

  await test('three drafts at once: the best-graded one wins', async () => {
    const ask = scripted([bad, good, bad]);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx, drafts: 3 });
    expect(r.calls === 3 && r.from === 'draft 2 of 3', `expected draft 2 of 3 after 3 calls, got ${r.from} after ${r.calls}`);
  });

  await test('an honest "nothing fits" ends the loop as a refusal', async () => {
    const ask = scripted([{ story: 'none', reason: 'this needs a cutaway of a pump, which there is no picture for' }]);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx });
    expect(r.outcome === 'refused' && r.calls === 1 && /cutaway of a pump/.test(r.reason), 'expected one call and the AI\'s reason, got ' + r.reason);
  });

  await test('a decline while polishing a remembered film still shows that film', async () => {
    const ask = scripted([{ story: 'none', reason: 'nothing to add' }]);
    const r = await SceneLoop.run({ question: 'Why does ice float on water?', ask, memory, ctx, aim: 95 });
    expect(r.outcome === 'shown' && /^memory: ice3/.test(r.from) && r.calls === 1, `expected the ice film from memory after 1 call, got ${r.outcome} from ${r.from}`);
  });

  await test('an AI error is recorded and the loop carries on', async () => {
    const ask = scripted([bad, new Error('rate limited'), good]);
    const r = await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx });
    expect(r.outcome === 'shown' && r.history.some(h => h.source === 'ai error'), 'expected the error in the history and a shown film');
  });

  await test('lessons from runs/lessons.json reach the first prompt', async () => {
    const ask = scripted([good]);
    await SceneLoop.run({ question: 'How does a bicycle pump work?', ask, memory: [], ctx });
    expect(ctx.lessons.length > 0, 'runs/lessons.json is empty');
    expect(ctx.lessons.every(l => ask.seen[0].system.includes(l.note)), 'a lesson is missing from the first prompt');
  });

  await test('a form with the wrong shape gets field-by-field problems, and the patch fixes it', async () => {
    const broken = Object.assign(clone(good), { steps: good.steps.map((st, i) => (i === 1 ? { name: st.name, picture: 7 } : st)), say: undefined });
    const g = SceneLoop.grade(broken);
    expect(g.score === 0 && !g.show, 'a form with the wrong shape should never be staged, got score ' + g.score);
    expect(g.marks.includes('steps[1].picture should be text, not a number') && g.marks.includes('say is missing'), 'expected exact field problems, got ' + JSON.stringify(g.marks));
    const ask = scripted([broken, good]);
    const r = await SceneLoop.run({ question: 'How do brakes stop a car?', ask, memory: [], ctx });
    expect(r.outcome === 'shown' && r.calls === 2, `expected the patch to fix it in 2 calls, got ${r.outcome} after ${r.calls}`);
    expect(/steps\[1\]\.picture should be text/.test(ask.seen[1].user), 'the patch prompt did not name the broken field');
  });

  await test('a made-up story shape is named in the problem, with the shapes that exist', () => {
    const g = SceneLoop.grade(Object.assign(clone(good), { story: 'chian' }));
    expect(g.score === 0 && /story is "chian"; it should be one of: .*chain/.test(g.marks[0]), 'expected the story problem, got ' + JSON.stringify(g.marks));
  });

  await test('too many steps is caught before staging, since the engine would drop the extra ones', () => {
    const g = SceneLoop.grade(Object.assign(clone(good), { steps: Array.from({ length: 7 }, (_, i) => ({ picture: 'gear', name: 'Step ' + i })) }));
    expect(g.marks.some(m => m === 'steps has 7; only 5 are used, so cut it to 5'), 'expected the step limit, got ' + JSON.stringify(g.marks));
  });

  await test('every saved form fits the schema, apart from the recorded known issues', () => {
    const fs = require('fs'), path = require('path'), known = E.readJSON('runs/known_issues.json');
    const misfits = E.readJSON('runs/manifest.json').filter(r => fs.existsSync(path.join(E.ROOT, 'runs', r.id, 'run.json')))
      .map(r => [r.id, E.readJSON(`runs/${r.id}/run.json`).form]).filter(([id, f]) => f && !known[id] && globalThis.SceneSchema.validate(f).length);
    expect(!misfits.length, 'these runs do not fit: ' + misfits.map(m => m[0]).join(', '));
  });

  await test('the prompt only offers pictures the engine can draw', () => {
    const p = SceneLoop.prompts.draft('anything', ctx).system, list = p.match(/Pictures you can use: ([^.]+)\./)[1].split(', ');
    expect(list.length > 100 && list.every(n => globalThis.SceneKit.ICONS[n]), 'the picture list has names the engine does not know');
  });

  console.log(`\n${passed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
})();
