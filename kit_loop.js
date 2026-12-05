/* The retry loop. An AI drafts a form, the engine grades it in milliseconds, and only the problems go back for a patch,
   until the film is good enough or the rounds run out. The person waiting sees only the film that passed.
   It also remembers: a question close to one answered well before starts from that answer, often with no AI call at all,
   and lessons learned from past failures go into the first prompt so the same mistake isn't made twice.

   The AI is a slot, not a dependency: pass ask({ system, user }) that resolves to the AI's text reply.
   Nothing here touches the network, and nothing the AI writes ever runs: replies are parsed as JSON and checked as data.
   Works in a page and in Node (tools/loop.cjs). Needs SceneStory and SceneRepair loaded first. */
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const now = () => (root.performance ? root.performance.now() : Date.now());

  // How alike two questions are: shared meaningful words over all meaningful words (0 to 1).
  const STOP = new Set('a an the of to in on is are was were do does did why how what when where which who whom it its it\'s and or for with that this these those be been by from as at into can could would should you your we our they their there here so if then than about'.split(' '));
  const stem = w => w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '');
  const words = q => new Set(String(q || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(stem));
  function similarity(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let both = 0; A.forEach(w => { if (B.has(w)) both++; }); return both / (A.size + B.size - both); }
  // A grade mark with its numbers taken out, so "3 kinds for 8 steps" and "2 kinds for 6 steps" count as the same lesson.
  const pattern = m => String(m).replace(/\d+(\.\d+)?/g, 'N').trim();

  // The shape a form must have before it's worth staging: schema/form.schema.json when kit_schema.js has it loaded,
  // so the AI is told exactly which field is wrong ("steps[1].picture is missing"). A few basic checks otherwise.
  function check(form) {
    if (!form || typeof form !== 'object' || Array.isArray(form)) return ['the reply was not one JSON object'];
    const S = root.SceneStory, V = root.SceneSchema;
    if (V && V.schema) { const out = V.validate(form); if (out.length) return out; }
    else {
      const out = [];
      if (typeof form.title !== 'string' || !form.title.trim()) out.push('title is missing');
      if (form.say !== undefined && !(Array.isArray(form.say) && form.say.every(s => typeof s === 'string'))) out.push('say should be a list of sentences');
      if (out.length) return out;
    }
    // Follow and journey films are drawn straight onto a page, so the loop can't stage them yet.
    if (!S.SHAPES.includes(form.story)) return [`story "${form.story}" can't be staged by the loop yet; use one of: ${S.SHAPES.join(', ')}`];
    return [];
  }

  // Stage the form exactly as kit.html would, and grade it. Never throws.
  function grade(form, voice) {
    const t0 = now(), broken = check(form);
    if (broken.length) return { score: 0, show: false, marks: broken, notes: [], ms: now() - t0 };
    try {
      const script = root.SceneStory.toScript(form), fixed = root.SceneRepair.run(root.SceneStory.vary(script, null), voice), g = fixed.grade;
      // notes: what to fix line by line (the form's lost lines, the narration's weak ones). They go back with the marks in a patch.
      return { score: g.score, show: g.show, marks: [...new Set(g.marks)], notes: [...(script.problems || []), ...(g.notes || [])], narration: (g.notes || []).length, repaired: (fixed.repairs || []).length, ms: now() - t0 };
    } catch (e) { return { score: 0, show: false, marks: ['the form could not be staged: ' + e.message], notes: [], ms: now() - t0 }; }
  }

  // The AI's reply as a form: the first {...} in the text, parsed as data. Anything else is a reply we can't use.
  function parse(text) {
    const s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
  }

  // What the AI is told. Everything comes from the engine's own data, so it can't drift from what the engine can draw.
  function brief(ctx) {
    const S = root.SceneStory, K = root.SceneKit, W = root.SceneWorlds;
    const pictures = ctx.pictures || (K && K.ICONS ? Object.keys(K.ICONS) : []);
    const worlds = ctx.worlds !== undefined ? ctx.worlds : (W && W.describe ? W.describe() : '');
    const lines = [
      'You plan short animated explainer films by filling in a JSON form. You never write code, HTML or SVG: only the form.',
      'The engine stages, draws and checks the film from your form, and refuses forms that would play badly.',
      '',
      `Story shapes ("story"): ${S.SHAPES.join(', ')}.`,
      'Keep the film under a minute: one short spoken sentence or two per beat in "say".',
      root.SceneNarration ? `Write each line the way a person would say it out loud: plain words, no stock phrases (${root.SceneNarration.PHRASES.slice(0, 4).map(p => '"' + p.eg + '"').join(', ')}), and every number with the unit that fits what it measures (kW for power, kWh for energy, km/h for speed).` : '',
      'Use a different picture for most steps; repeat one only when the same thing really comes back.',
      'When a step or side\'s picture stands for an idea rather than being the real thing there (a clock for "a gap in time", a sun for "light", a bolt for "electricity"), add "idea": true to it. Ideas are drawn on a card; real things are placed in the scene, and outdoors the sun, moon and lightning go up in the sky.',
      pictures.length ? `Pictures you can use: ${pictures.join(', ')}.` : '',
      worlds ? `Worlds you can go inside: ${worlds}.` : '',
      root.SceneTone ? `Tones ("tone", optional): ${root.SceneTone.NAMES.join(', ')}. Leave it out for the usual look. "tone_changes": [{"from": 3, "tone": "night"}] changes it from that spoken line on.` : '',
      root.SceneStyle ? `Styles ("style", optional): ${root.SceneStyle.NAMES.join(', ')}: how the whole film is drawn. Leave it out for the usual look unless the asker wants one. "style_changes": [{"from": 3, "style": "vintage"}] cuts to another style from that spoken line on, for a part that should feel different, such as a memory; add "via": "fade" to dissolve into it (a memory, a dream) or "via": "wipe" to sweep to it (another view of the same thing).` : '',
      'If no shape fits the question, answer {"story":"none","reason":"..."}: an honest refusal is better than a confusing film.'
    ];
    if (ctx.lessons && ctx.lessons.length) lines.push('', 'Films have failed for these reasons before. Avoid them:', ...ctx.lessons.map(l => `- ${l.note}`));
    if (ctx.examples && ctx.examples.length) lines.push('', 'Forms that played well:', ...ctx.examples.map(e => `Question: ${e.question}\n${JSON.stringify(e.form)}`));
    lines.push('', 'Reply with the JSON form only.');
    return lines.filter(Boolean).join('\n').replace(/\n(?=Story shapes|Films have|Forms that|Reply with)/g, '\n\n');
  }
  const prompts = {
    draft: (question, ctx) => ({ system: brief(ctx), user: `Question: ${question}` }),
    patch: (question, form, g, ctx) => ({
      system: brief(ctx),
      user: [`Question: ${question}`, '', 'Your last form:', JSON.stringify(form), '', `The engine scored it ${g.score} out of 100${g.show ? '' : ' and would not show it'}. Fix only these problems and keep everything else:`,
        ...[...g.marks, ...g.notes].map(m => `- ${m}`), '', 'Reply with the whole corrected form as JSON only.'].join('\n')
    })
  };

  /* Run the loop.
     question  what the person asked
     ask       ({system, user}) => Promise<string>, the AI. Optional: without it only memory can answer.
     memory    [{ id, question, form, score }] past forms that played well
     ctx       { lessons, examples, pictures, worlds } for the prompt
     rounds    most AI calls in a row (parallel drafts count as one round)
     drafts    how many first drafts to ask for at once; the best-graded one goes forward
     pass      lowest score that may be shown; aim: score that ends the loop early, once the narration has no notes left
     recall    how alike a past question must be to start from its form (0 to 1) */
  async function run(opt) {
    const { question, ask, memory = [], ctx = {}, rounds = 3, drafts = 1, pass = 70, aim = 90, recall = .6, voice } = opt;
    const t0 = now(), history = [];
    let calls = 0, best = null, declined = null;
    // Good enough to stop: shown, at the aim, and nothing left to fix in the narration (a weak line is worth one more patch while rounds remain).
    const good = () => declined || (best && best.grade.show && best.grade.score >= aim && !best.grade.narration);
    const consider = (form, source, round) => {
      // An honest "nothing fits" ends the loop: it's a refusal, not a broken form to patch.
      if (form && form.story === 'none') { declined = String(form.reason || 'no story shape fits'); history.push({ round, source, score: 0, show: false, marks: ['declined: ' + declined], ms: 0 }); return; }
      const g = grade(form, voice);
      history.push({ round, source, score: g.score, show: g.show, marks: g.marks, ms: +g.ms.toFixed(1) });
      if (form && (!best || g.score > best.grade.score)) best = { form, grade: g, source };
    };
    const call = async p => { calls++; try { return await ask(p); } catch (e) { history.push({ round: -1, source: 'ai error', score: 0, show: false, marks: [String(e.message || e)] }); return ''; } };

    // 1. Memory: a question close enough to one answered well before starts from that answer.
    const hit = memory.filter(m => m.form).map(m => ({ m, s: similarity(question, m.question) })).filter(x => x.s >= recall).sort((a, b) => b.s - a.s || (b.m.score || 0) - (a.m.score || 0))[0];
    if (hit) consider(hit.m.form, `memory: ${hit.m.id || hit.m.question} (${Math.round(hit.s * 100)}% alike)`, 0);

    // 2. Drafts, only if memory had nothing good enough to start from.
    let round = 1;
    if (!good() && ask && !(best && best.grade.show)) {
      const replies = await Promise.all(Array.from({ length: Math.max(1, drafts) }, () => call(prompts.draft(question, ctx))));
      replies.forEach((text, i) => consider(parse(text), drafts > 1 ? `draft ${i + 1} of ${drafts}` : 'draft', round));
      round++;
    }
    // 3. Patches: send back only what the grade found, until it's good enough or the rounds run out.
    // With nothing usable yet (a garbled reply, an error), ask for a fresh draft instead.
    for (; ask && !good() && round <= rounds; round++) {
      const p = best ? prompts.patch(question, best.form, best.grade, ctx) : prompts.draft(question, ctx);
      consider(parse(await call(p)), best ? 'patch' : 'draft again', round);
    }

    // 4. What was learned: problems that one attempt had and a later, better attempt fixed.
    const learned = [];
    for (let i = 0; i < history.length; i++) for (let j = i + 1; j < history.length; j++) {
      if (history[j].score <= history[i].score) continue;
      history[i].marks.filter(m => !history[j].marks.includes(m)).forEach(m => { const p = pattern(m); if (!learned.some(l => l.mark === p)) learned.push({ mark: p, fixedIn: history[j].source }); });
    }
    // A decline only refuses when nothing good enough exists: a remembered film that played well still plays.
    const shown = !!(best && best.grade.show && best.grade.score >= pass);
    return {
      // tried: the best attempt even when it wasn't good enough to show, for a person (or the bench) to look at. Never shown to a viewer.
      outcome: shown ? 'shown' : 'refused', form: shown ? best.form : null, tried: best ? best.form : null, grade: best ? best.grade : null, from: best ? best.source : null,
      calls, rounds: history.length, history, learned, ms: +(now() - t0).toFixed(1),
      reason: shown ? null : declined ? 'the AI declined: ' + declined : best ? `best attempt scored ${best.grade.score}: ${best.grade.marks.slice(0, 3).join('; ')}` : 'no usable answer'
    };
  }

  root.SceneLoop = { run, grade, check, parse, brief, prompts, similarity, pattern };
})();
