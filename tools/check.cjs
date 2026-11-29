#!/usr/bin/env node
/* Fast checks that need no browser. Run before every pull request: node tools/check.cjs
   Fails on: broken JSON, JavaScript that doesn't parse, a page loading a file that doesn't exist,
   a manifest entry with no run.json, or a Markdown picture that points nowhere.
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

for (const w of warnings) console.log('warning: ' + w);
for (const e of errors) console.log('error: ' + e);
console.log(`\nChecked ${jsonCount} JSON files, ${scripts.length} scripts, ${manifest.length} runs: ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);
