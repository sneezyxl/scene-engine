#!/usr/bin/env node
/* Turns the bench's backlog into GitHub issues, so the engine's to-do list writes itself.
   node tools/backlog.cjs           show each issue that would be filed from bench/out/backlog.json (changes nothing)
   node tools/backlog.cjs --file    file them with the gh command line, labelled "backlog", skipping any whose title an
                                    open issue already has
   Options: --from bench/out  --top N (the N items found in the most questions, default 10)  --min N (only items found
            in at least N questions, default 1)
   Picture names and decline reasons come from AIs, so they go into issues as plain text: no mentions, no links, no
   markup, cut to a short length. */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const FROM = path.resolve(opt('from', path.join(ROOT, 'bench/out'))), TOP = +opt('top', 10), MIN = +opt('min', 1), FILE = argv.includes('--file');
const fail = msg => { console.error('backlog: ' + msg); process.exit(2); };

const src = path.join(FROM, 'backlog.json');
if (!fs.existsSync(src)) fail(`${path.relative(process.cwd(), src)} doesn't exist yet; run node tools/bench.cjs first`);
const B = JSON.parse(fs.readFileSync(src, 'utf8')), items = (B.items || []).filter(t => t.questions.length >= MIN).slice(0, TOP);

// Text an AI chose, made safe for an issue: one line, no @mentions, no links or markup, short.
const plain = (s, n = 240) => String(s).replace(/[\r\n]+/g, ' ').replace(/[`*_[\]<>#|~]/g, '').replace(/@/g, 'at ').replace(/\b(https?|ftp):\/\/\S*/gi, '(link removed)').replace(/\s+/g, ' ').trim().slice(0, n);
const ids = xs => xs.map(x => '`' + String(x).replace(/[^A-Za-z0-9._-]/g, '') + '`').join(', ');
const NEXT = {
  picture: 'Draw it in `kit_objects.js` and give it a size in `kit_core.js` (`ICONS`), or, if a picture the library already has would do, add the word to `SAME` in `kit_repair.js` so the repair stands it in.',
  decline: 'Every bench question is one the engine can draw, so a decline means the prompt or the story shapes don\'t make that clear. Read the reasons, then the prompt the AI got: `node tools/loop.cjs "<the question>" --show-prompt`.',
  judge: 'The grade let these films through, but the vision judge scored them under 60 for how they look. Open the contact sheets (`bench/out/<model>/sheet.html`) and see what the key frames show: a picture the library lacks or draws badly, framing or placement the engine gets wrong, a set that doesn\'t fit, or a choice the prompt could steer. Fix the engine\'s part first; if every model makes the same poor choice, the prompt or the story shapes are the place.',
  refusal: 'A repair rule in `kit_repair.js`, a lesson in `runs/lessons.json`, or a clearer prompt could stop this. Check the refused answers in the contact sheets (`bench/out/<model>/sheet.html`).'
};
function issue(t) {
  const title = plain(t.title, 120), body = [
    `Found by the test bench (\`node tools/bench.cjs\`, ${String(B.at || '').slice(0, 10)}): ${t.times} time(s), in ${t.questions.length} of ${B.questions} question(s), from ${t.models.length} of ${(B.models || []).length} model(s).`,
    '', `**Questions:** ${ids(t.questions)}`, `**Models:** ${ids(t.models)}`,
    ...(t.examples.length ? ['', '**Where:**', ...t.examples.map(e => '- ' + plain(e))] : []),
    '', '**What would fix it:** ' + (NEXT[t.kind] || ''), '', '_Filed by `tools/backlog.cjs`. If the bench keeps finding it after a fix, the fix didn\'t take._'
  ].join('\n');
  return { title, body };
}

if (!items.length) { console.log(`Nothing to file: the backlog in ${path.relative(process.cwd(), src)} is empty${MIN > 1 ? ` (or nothing was found in ${MIN} questions)` : ''}.`); process.exit(0); }
if (!FILE) {
  for (const t of items) { const i = issue(t); console.log(`--- ${i.title}\n${i.body}\n`); }
  console.log(`${items.length} issue(s) would be filed${B.items.length > items.length ? ` (of ${B.items.length}; see --top and --min)` : ''}. Run with --file to file them.`);
  process.exit(0);
}

// Filing: gh, run with arguments (never through a shell), so nothing in an issue is ever run as a command.
const gh = args => { const r = spawnSync('gh', args, { cwd: ROOT, encoding: 'utf8' }); if (r.error) fail('the gh command line is needed to file issues: ' + r.error.message); return r; };
const made = gh(['label', 'create', 'backlog', '--color', 'c9b6e4', '--description', 'Found by the test bench']);
if (made.status !== 0 && !/already exists/i.test(made.stderr)) fail('could not make the backlog label: ' + made.stderr.trim());
const open = gh(['issue', 'list', '--state', 'open', '--label', 'backlog', '--limit', '500', '--json', 'title']);
if (open.status !== 0) fail('could not list the open backlog issues: ' + open.stderr.trim());
const have = new Set(JSON.parse(open.stdout || '[]').map(i => i.title));
let filed = 0;
for (const t of items) {
  const i = issue(t);
  if (have.has(i.title)) { console.log(`already open: ${i.title}`); continue; }
  const r = gh(['issue', 'create', '--label', 'backlog', '--title', i.title, '--body', i.body]);
  if (r.status !== 0) fail(`could not file "${i.title}": ${r.stderr.trim()}`);
  filed++; console.log(`filed: ${i.title}  ${r.stdout.trim()}`);
}
console.log(`${filed} issue(s) filed, ${items.length - filed} already open.`);
