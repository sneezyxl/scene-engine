#!/usr/bin/env node
/* Builds the demo site: the engine as it is now at the root, and every tagged release (v0.1, v0.2, ...) under v/<tag>/,
   each a complete copy exactly as it was, so a film can be watched in an early version and in today's.
   node tools/site.cjs _site      (needs the tags: in CI, actions/checkout with fetch-depth: 0)
   Writes versions.json for the "Then and now" section of index.html. Uses git and tar only. */
const { execFileSync, execSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), out = path.resolve(process.argv[2] || '_site');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const SAFE = /^v[0-9A-Za-z._-]+$/;
// Only what a visitor needs: the repo's own tooling stays out of the site.
const SKIP = ['.github', '.claude', 'tools', 'AGENTS.md', 'CLAUDE.md', 'CONTRIBUTING.md'];

function extract(ref, dir) {
  fs.mkdirSync(dir, { recursive: true });
  execSync(`git archive --format=tar "${ref}" | tar -x -C "${dir}"`, { cwd: ROOT, shell: '/bin/bash' });
  for (const p of SKIP) fs.rmSync(path.join(dir, p), { recursive: true, force: true });
}

fs.rmSync(out, { recursive: true, force: true });
extract('HEAD', out);
const tags = git('tag', '-l', 'v*', '--sort=version:refname').split('\n').filter(t => SAFE.test(t));
const versions = tags.map(tag => {
  extract(tag, path.join(out, 'v', tag));
  const date = git('log', '-1', '--format=%cs', tag + '^{commit}');
  const subject = git('tag', '-l', '--format=%(contents:subject)', tag) || git('log', '-1', '--format=%s', tag + '^{commit}');
  return { tag, date, subject };
});
fs.writeFileSync(path.join(out, 'versions.json'), JSON.stringify(versions, null, 1) + '\n');
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const size = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`Built ${path.relative(process.cwd(), out) || out}: latest at the root, ${versions.length} release(s) under v/ (${versions.map(v => v.tag).join(', ') || 'none yet'}), ${(size(out) / 1e6).toFixed(1)} MB.`);
