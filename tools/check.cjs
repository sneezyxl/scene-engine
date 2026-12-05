#!/usr/bin/env node
/* Fast checks that need no browser. Run before every pull request: node tools/check.cjs
   Fails on: broken JSON, JavaScript that doesn't parse, a page loading a file that doesn't exist,
   a manifest entry with no run.json, a Markdown picture that points nowhere, a form that doesn't fit the schema,
   or people data that isn't packed or doesn't unpack to the same mesh and motion.
   Warns (without failing) when pages load the same file with different ?v= tags. */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), rel = f => path.relative(ROOT, f);
const errors = [], warnings = [];
const walk = (dir, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = path.join(dir, e.name); e.isDirectory() ? walk(p, out) : out.push(p); } return out; };
const files = walk(ROOT);

// 1. Every JSON file parses.
let jsonCount = 0;
for (const f of files.filter(f => f.endsWith('.json'))) { jsonCount++; try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { errors.push(`${rel(f)}: bad JSON (${e.message})`); } }

// 2. Every script parses.
const scripts = files.filter(f => /\.(c?js)$/.test(f));
for (const f of scripts) { const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); if (r.status !== 0) errors.push(`${rel(f)}: does not parse\n${(r.stderr || '').split('\n').slice(0, 5).join('\n')}`); }

// 3. Every file a page loads exists, and the same file isn't pinned to different versions.
const versions = {};
for (const f of files.filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/(?:src|href|poster)="([^"#:]*)(?:#[^"]*)?"/g)) {
    const [target, query = ''] = m[1].split('?'), v = (/(?:^|&)v=([^&]*)/.exec(query) || [])[1];
    if (!target || target.startsWith('//')) continue;
    if (!fs.existsSync(path.join(path.dirname(f), target))) errors.push(`${rel(f)}: loads ${target}, which doesn't exist`);
    if (v !== undefined) (versions[target] = versions[target] || {})[v] = (versions[target][v] || []).concat(rel(f));
  }
}
for (const [file, vs] of Object.entries(versions)) if (Object.keys(vs).length > 1) warnings.push(`${file} is loaded at different versions: ${Object.entries(vs).map(([v, p]) => `v=${v} (${p.join(', ')})`).join('; ')}`);

// 4. Every run in the manifest has its form.
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8'));
for (const r of manifest) if (!fs.existsSync(path.join(ROOT, 'runs', r.id, 'run.json'))) errors.push(`runs/manifest.json: ${r.id} has no runs/${r.id}/run.json`);

// 5. Pictures in Markdown point at real files.
for (const f of files.filter(f => f.endsWith('.md'))) {
  const md = fs.readFileSync(f, 'utf8');
  for (const m of md.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)|<img[^>]+src="([^"]+)"/g)) { const t = m[1] || m[2]; if (/^https?:/.test(t)) continue; if (!fs.existsSync(path.join(path.dirname(f), t))) errors.push(`${rel(f)}: picture ${t} doesn't exist`); }
}

// 6. Every form in runs/ fits schema/form.schema.json, and the schema's fixed lists match the engine's own.
//    Runs are records, so a recorded run with a known flaw is listed in runs/known_issues.json and only warned about.
{
  const E = require('./engine.cjs').load(), schema = E.SceneSchema.schema;
  const known = fs.existsSync(path.join(ROOT, 'runs/known_issues.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/known_issues.json'), 'utf8')) : {};
  for (const r of manifest) {
    const p = path.join(ROOT, 'runs', r.id, 'run.json'); if (!fs.existsSync(p)) continue;
    const form = JSON.parse(fs.readFileSync(p, 'utf8')).form; if (!form) continue;
    const problems = E.SceneSchema.validate(form);
    if (problems.length && known[r.id]) warnings.push(`runs/${r.id}: known issue, kept as recorded (${problems[0]})`);
    else if (problems.length) errors.push(`runs/${r.id}/run.json doesn't fit the form schema: ${problems.slice(0, 3).join('; ')}`);
    else if (known[r.id]) warnings.push(`runs/${r.id} now fits the form schema; remove it from runs/known_issues.json`);
  }
  const has = (list, want, where) => { for (const w of want) if (!list.includes(w)) errors.push(`schema/form.schema.json: ${where} is missing "${w}", which the engine has`); };
  has(schema.properties.story.enum, [...E.SceneStory.SHAPES, 'follow', 'journey', 'none'], 'story');
  has(schema.$defs.plan.properties.kind.enum, E.SceneStory.PATTERNS, 'plan kind');
  has(schema.$defs.tone.enum, E.SceneTone.NAMES, 'tone');
  for (const n of schema.$defs.tone.enum) if (!E.SceneTone.NAMES.includes(n)) errors.push(`schema/form.schema.json: tone "${n}" isn't one of the engine's tones (kit_tone.js)`);
  has(schema.$defs.style.enum, E.SceneStyle.NAMES, 'style');
  for (const n of schema.$defs.style.enum) if (!E.SceneStyle.NAMES.includes(n)) errors.push(`schema/form.schema.json: style "${n}" isn't one of the engine's styles (kit_style.js)`);
  try {
    require('vm').runInThisContext(fs.readFileSync(path.join(ROOT, 'kit_follow.js'), 'utf8'), { filename: 'kit_follow.js' });
    has(schema.$defs.follow.properties.thing.enum, Object.keys(globalThis.SceneFollow.STATES), 'follow thing');
  } catch (e) { errors.push('could not load kit_follow.js to compare its things with the schema: ' + e.message); }
}

// 6b. Every thing a person can hold has one true size and a grip point, so it is drawn the same size on a table and in a hand.
{
  const K = require('./engine.cjs').load().SceneKit, O = globalThis.SceneObjects;
  for (const [n, h] of Object.entries(O.HOLDS)) {
    if (!K.ICONS[n]) errors.push(`kit_objects.js: ${n} can be held but has no size (INFO in kit_objects.js or ICONS in kit_core.js)`);
    if (!Array.isArray(h.grip) || h.grip.length !== 2 || !h.grip.every(Number.isFinite) || h.grip[1] > 0) errors.push(`kit_objects.js: ${n} needs a grip point on its drawing, [x, y] with y at or above its base`);
  }
}

// 7. The people data is packed, and unpacks to the same mesh and motion (tools/pack_people.cjs).
{ const r = spawnSync(process.execPath, [path.join(__dirname, 'pack_people.cjs'), '--check'], { encoding: 'utf8' }); if (r.status !== 0) errors.push((r.stderr || r.stdout || 'pack_people.cjs --check failed').trim()); }

for (const w of warnings) console.log('warning: ' + w);
for (const e of errors) console.log('error: ' + e);
console.log(`\nChecked ${jsonCount} JSON files, ${scripts.length} scripts, ${manifest.length} runs against the form schema: ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);
