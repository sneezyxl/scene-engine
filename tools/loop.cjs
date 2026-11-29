#!/usr/bin/env node
/* Answer a question with the retry loop: memory first, then an AI's draft, then patches, until the film is good enough.
   node tools/loop.cjs "Why does ice float on water?"                 memory only, no AI
   node tools/loop.cjs "How does a bicycle pump work?" --ai "<cmd>"   any AI command line that reads the prompt on
                                                                      standard input and prints its reply
   Options: --drafts N (first drafts at once, default 1)  --rounds N (most AI calls, default 3)
            --aim N (score that ends early, default 90)   --pass N (lowest score shown, default 70)
            --no-memory   --show-prompt (print the first prompt and stop)   --out file.json (save the result)
   node tools/loop.cjs --validate form.json   check a form or saved run against schema/form.schema.json
   node tools/loop.cjs --show-schema          print the schema, for an AI that takes a structured-output format
   No packages, no keys in the repo: the AI is whatever command you already use, with its own sign-in. */
const fs = require('fs'), { spawn } = require('child_process');
const E = require('./engine.cjs'), { SceneLoop, SceneSchema } = E.load();

const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const valued = new Set(['ai', 'drafts', 'rounds', 'aim', 'pass', 'out', 'validate']);
const question = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && valued.has(argv[i - 1].slice(2)))).join(' ').trim();
// For an AI that takes a structured-output format: the schema its reply has to fit.
if (flag('show-schema')) { console.log(JSON.stringify(SceneSchema.schema, null, 2)); process.exit(0); }
// Check a form, or a saved run, against the schema without asking any AI.
if (opt('validate', null)) {
  const file = opt('validate'), raw = JSON.parse(fs.readFileSync(file, 'utf8')), problems = SceneSchema.validate(raw.form || raw);
  console.log(problems.length ? `${file} doesn't fit the form schema:\n  ${problems.join('\n  ')}` : `${file} fits the form schema.`);
  process.exit(problems.length ? 1 : 0);
}
if (!question) { console.log('Usage: node tools/loop.cjs "a question" [--ai "<command>"] [--drafts N] [--rounds N] [--show-prompt] [--out file.json]\n       node tools/loop.cjs --validate form.json      check a form or saved run against the schema\n       node tools/loop.cjs --show-schema             print the schema, for AIs that take a structured-output format'); process.exit(2); }

const memory = flag('no-memory') ? [] : E.memory();
const ctx = { lessons: E.lessons(), examples: E.examples() };
if (flag('show-prompt')) { const p = SceneLoop.prompts.draft(question, ctx); console.log(p.system + '\n\n' + p.user); process.exit(0); }

// The AI slot: run the given command, send the prompt on stdin, read the reply from stdout.
const cmd = opt('ai', null);
const ask = cmd ? ({ system, user }) => new Promise((resolve, reject) => {
  const c = spawn(cmd, { shell: true, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
  const kill = setTimeout(() => { c.kill('SIGKILL'); reject(new Error('the AI took longer than 5 minutes')); }, 300000);
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
  c.on('error', e => { clearTimeout(kill); reject(e); });
  c.on('close', code => { clearTimeout(kill); code === 0 ? resolve(out) : reject(new Error(`"${cmd}" exited with ${code}: ${err.trim().split('\n').slice(-2).join(' ')}`)); });
  c.stdin.end(system + '\n\n' + user + '\n');
}) : null;

(async () => {
  const r = await SceneLoop.run({ question, ask, memory, ctx, drafts: +opt('drafts', 1), rounds: +opt('rounds', 3), aim: +opt('aim', 90), pass: +opt('pass', 70) });
  console.log(`\n${question}\n`);
  for (const h of r.history) console.log(`  ${String(h.round).padStart(2)}  ${h.source.padEnd(34)} ${String(h.score).padStart(3)}  ${h.show ? 'shown  ' : 'refused'}  ${h.ms != null ? h.ms + ' ms' : ''}${h.marks.length ? '\n        ' + h.marks.join('\n        ') : ''}`);
  console.log(`\n${r.outcome === 'shown' ? 'Shown' : 'Refused'}${r.from ? ', from ' + r.from : ''}. ${r.calls} AI call(s), ${r.ms} ms in all.${r.reason ? '\n' + r.reason : ''}`);
  if (!cmd && r.outcome !== 'shown') console.log('Nothing in memory was close enough. Connect an AI with --ai "<command>", or see the prompt with --show-prompt.');
  const known = new Set(ctx.lessons.map(l => l.mark)), fresh = r.learned.filter(l => !known.has(l.mark));
  if (fresh.length) console.log(`\nNew lessons to review (add a note for each to runs/lessons.json if it should guide every first draft):\n  ${fresh.map(l => `"${l.mark}" (fixed in the ${l.fixedIn})`).join('\n  ')}`);
  if (opt('out', null)) { fs.writeFileSync(opt('out'), JSON.stringify({ question, ...r }, null, 1) + '\n'); console.log(`\nSaved to ${opt('out')}.`); }
  process.exit(r.outcome === 'shown' ? 0 : 1);
})();
