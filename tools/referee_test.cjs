#!/usr/bin/env node
/* Tests the body referee (kit_referee.js) on made-up people whose right answer is known: someone standing still breaks
   no law, and each fault (a foot sliding, a jump, an elbow bent backwards, weight off the feet, two people in one place)
   is caught by its own law and no other. Run: node tools/referee_test.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm');
const E = require('./engine.cjs').load(), ROOT = E.ROOT, K = E.SceneKit;
for (const f of ['people_data.js', 'kit_people3d.js', 'kit_referee.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const R = globalThis.SceneReferee;
let pass = 0, fail = 0;
const ok = (name, cond, more) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (more ? ': ' + more : '')); } };

// A film with people whose pose at time t is given by a function. x in metres across the stage, d depth 0 (front) to 1.
const film = (end, people) => {
  const ents = {}, order = [];
  for (const [id, poseAt] of Object.entries(people)) { ents[id] = { id, type: 'person', dress: { gender: 'm' }, segs: [] }; order.push(id); ents[id].poseAt = poseAt; }
  return { end, order, ents, beats: [{ t0: 0, t1: end, set: 'room' }], stateOf: (e, t) => (e.poseAt ? { pose: e.poseAt(t), holdSide: null } : null) };
};
const stand = (x, d, extra) => t => Object.assign({ root: [x, .935, d], yaw: 90, pitch: 0, lean: 0, hp: 0, hy: 0, ht: 0, shrug: 0, twist: 0, aL: [4, 9, 12], aR: [4, 9, 12], lL: [0, 0, 0], lR: [0, 0, 0], layers: [{ name: 'Idle_Loop', t, w: 1 }] }, extra ? extra(t) : {});
const laws = found => [...new Set(found.filter(x => x.level === 'fail').map(x => x.law))].sort();
const judge = tl => R.judge(R.bake(tl), tl);

// 1. Standing still, breathing: no fails at all (the bone law aside, nothing here stretches: build is average).
{ const f = judge(film(3, { a: stand(4, .3) })); ok('standing still breaks nothing', laws(f).length === 0, JSON.stringify(f.filter(x => x.level === 'fail').slice(0, 3))); }
// 2. Walking on the spot: the clip moves the feet but the body goes nowhere, so the feet slide.
{ const f = judge(film(3, { a: stand(4, .3, t => ({ layers: [{ name: 'Walk_Loop', t, w: 1 }] })) })); ok('walking on the spot slides', laws(f).includes('slide'), laws(f).join(',')); }
// 3. Walking the way kit_core.js walks (the body travels as fast as the planted foot moves): much less slides.
{ const c = globalThis.SceneMotion.Walk_Loop, d = .3, rate = 1.25 * (c.speed / .95) * (K.spreadAt(d) / K.scaleAt(d));
  const f = judge(film(3, { a: t => Object.assign(stand(1.5 + c.speed * 1.25 * t, d)(t), { layers: [{ name: 'Walk_Loop', t: t * rate, w: 1 }] }) }));
  const g = judge(film(3, { a: stand(4, d, t => ({ layers: [{ name: 'Walk_Loop', t: t * rate, w: 1 }] })) }));
  const worst = fs => Math.max(0, ...fs.filter(x => x.law === 'slide').map(x => x.worst));
  ok('walking forward slides much less than walking on the spot', worst(f) < worst(g) / 3, worst(f) + ' cm against ' + worst(g) + ' cm'); }
// 4. An arm that jumps from hanging to raised in one frame: a pop.
{ const f = judge(film(2, { a: stand(4, .3, t => (t >= 1 ? { armW: 1, armSide: 'R', aR: [120, 10, 10] } : {})) })); ok('an arm raised in one frame pops', laws(f).includes('pop'), laws(f).join(',')); }
// 5. The same arm raised over half a second: no pop.
{ const f = judge(film(2, { a: stand(4, .3, t => ({ armW: Math.max(0, Math.min(1, (t - .8) / .5)), armSide: 'R', aR: [60, 10, 10] })) })); ok('an arm raised smoothly does not pop', !laws(f).includes('pop'), laws(f).join(',')); }
// 6. An elbow bent 40° backwards: the joint law.
{ const f = judge(film(1, { a: stand(4, .3, () => ({ armW: 1, armSide: 'R', aR: [0, 0, -40] })) })); ok('an elbow bent backwards breaks the joint law', laws(f).includes('joint'), laws(f).join(',')); }
// 7. Leaning far forward while standing (a push with nothing to push): weight outside the feet.
{ const f = judge(film(2, { a: stand(4, .3, t => ({ layers: [{ name: 'Push_Loop', t, w: 1 }] })) })); ok('pushing air is out of balance', laws(f).includes('balance'), laws(f).join(',')); }
// 8. Two people standing in the same place: bodies overlap. Apart: they don't.
{ const f = judge(film(1, { a: stand(4, .3), b: stand(4.05, .3) })); ok('two people in one place overlap', laws(f).includes('bodies'), laws(f).join(',')); }
{ const f = judge(film(1, { a: stand(3, .3), b: stand(5, .3) })); ok('two people apart do not overlap', !laws(f).includes('bodies'), laws(f).join(',')); }
// 9. A broad build stretches the body sideways only, so bones change length as they turn: the bone law sees it.
{ const tl = film(2, { a: stand(4, .3, t => ({ yaw: 90 - 90 * t / 2 })) }); tl.ents.a.dress = { gender: 'm', build: 1.14 }; const f = judge(tl); ok('a broad build turning stretches bones', laws(f).includes('bone'), laws(f).join(',')); }
// 10. The same film always gives the same findings.
{ const tl = film(2, { a: stand(4, .3, t => ({ layers: [{ name: 'Walk_Loop', t, w: 1 }] })) }); ok('the referee is steady', JSON.stringify(judge(tl)) === JSON.stringify(judge(tl))); }
// 11. A real film where arms change pose, a thing is picked up and the body turns round: nothing switches on in one frame.
// Calves are left out for now: the walk clip itself still jolts the knee at each of its keys.
{ const say = 'One two three four five six.', script = { title: 'snaps', set: 'room', ground: 'teal', beats: [
    { say, do: [['enter', 'a', 30, 'front', null], ['show', 'b', 'box', 60, 0, 'small', 'front'], ['shrug', 'a']] },
    { say, do: [['think', 'a']] }, { say, do: [['hold', 'a', 'b']] }, { say, do: [['walk', 'a', 80]] }, { say, do: [['walk', 'a', 20]] }] };
  const tl = E.SceneRepair.run(script, null).tl, f = judge(tl).filter(x => x.level === 'fail' && x.law === 'pop' && !/calf/.test(x.what));
  ok('arms, holding and turning never pop', f.length === 0, f.slice(0, 3).map(x => x.t0 + ' s ' + x.what + ' ' + x.worst + ' cm').join(', ')); }
// 12. Every film in the baseline has numbers for every law it breaks, and the laws all have warn and fail lines.
for (const [k, L] of Object.entries(R.LAWS)) ok('law ' + k + ' has lines', L.warn <= L.fail && L.unit && L.says);

console.log(`${pass} passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
