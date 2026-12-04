#!/usr/bin/env node
/* Frame snapshots: a key frame of every film, compared picture by picture.
   node tools/frames.cjs                   render every film's key frame twice and fail if any differ (the engine must
                                           draw the same frame every time)
   node tools/frames.cjs --against main    render this checkout and another version (a git ref or a folder) on this
                                           machine, and write a report of every frame that changed: before, after, and
                                           the difference in red
   Options: --out frames (where the report goes)   --times 6 (seconds into each film; several as 2,6,12)
   Each picture is of the film itself (the page's film box), wherever it sits on the page.
   No stored baseline pictures: both sides render on the same machine in the same run, so fonts, Chrome versions and
   operating systems can't cause false alarms. A frame counts as changed when more than 50 pixels differ by more than
   16 colour levels, unless every change is on one row or one column of pixels (a thin line rounded to the next pixel);
   render noise measured at most 2. A frame that differs between two renders of the same code is
   reported as unsteady, and that fails the run. Changed frames don't: a visual change is often the point, so they
   are flagged for a person to look at. */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const C = require('./chrome.cjs'), PNG = require('./png.cjs');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', 'frames')), TIMES = String(opt('times', '6')).split(',').map(Number).filter(t => t >= 0), AGAINST = opt('against', null);
const TOLERANCE = 16, NOISE = 50, SCALE = 0.5;
// Headless Chrome paints a page only when asked for a picture, in software, one picture at a time per Chrome. So frames
// are taken at half size (a quarter of the pixels) by several Chromes at once, one per pair of cores.
const BROWSERS = Number(process.env.FRAMES_BROWSERS) || Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));
const SHOWCASE = /^(flat3d|places|look|hold|people_sheet)\.html/; // pages that animate on the real clock, not films

// The frames to take: every film at each time, named so the same frame matches across versions.
function framesOf(root) {
  const list = [];
  for (const t of TIMES) for (const page of C.pagesFor(root, t).filter(p => !SHOWCASE.test(p))) {
    const [file, rest = ''] = page.split('?'), q = new URLSearchParams(rest.split('#')[0]);
    const name = [file.replace('.html', ''), q.get('run') || (page.includes('#form=') ? 'form' : 'default'), q.has('embed') ? 'embed' : '', 't' + (q.get('t') || t)].filter(Boolean).join('_');
    if (!list.some(f => f.name === name)) list.push({ name, page });
  }
  return list;
}

async function render(Bs, site, list) {
  const out = {}, q = list.slice();
  await Promise.all(Bs.map(async B => { while (q.length) { const f = q.shift(), r = await C.draw(B, site.base + f.page, 60000, { shot: true, film: true, scale: SCALE }); out[f.name] = r.png || null; } }));
  return out;
}
// The same frame: at most NOISE pixels changed, or every change sits on one row or one column of pixels. That is a
// thin line (a 2 px progress bar) landing a fraction of a pixel lower, which Chrome rounds differently now and then.
const same = r => r.changed <= NOISE || (r.box && (r.box[1] === r.box[3] || r.box[0] === r.box[2]));

// Another version to compare with: a folder as it is, or a git ref checked out into a temporary worktree.
function versionOf(ref) {
  if (fs.existsSync(ref) && fs.statSync(ref).isDirectory()) return { root: path.resolve(ref), done() {} };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-frames-'));
  execFileSync('git', ['worktree', 'add', '--detach', '--quiet', dir, ref], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  return { root: dir, done() { try { execFileSync('git', ['worktree', 'remove', '--force', dir], { cwd: ROOT, stdio: 'ignore' }); } catch (e) {} } };
}

(async () => {
  const started = Date.now();
  let Bs;
  try { Bs = await Promise.all(Array.from({ length: BROWSERS }, () => C.browser())); } catch (e) { console.error(`Could not start Chrome at "${C.CHROME}": ${e.message}. Set CHROME to its path.`); process.exit(2); }
  const B = Bs[0], closeAll = () => Bs.forEach(b => b.close());
  const here = await C.serve(ROOT), mine = framesOf(ROOT);
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const save = (file, b64) => { fs.writeFileSync(path.join(OUT, file), Buffer.from(b64, 'base64')); return file; };
  const unsteady = [], missing = [];

  if (!AGAINST) {
    // Twice, the same code: every frame has to come out the same.
    const a = await render(Bs, here, mine), b = await render(Bs.slice().reverse(), here, mine);
    for (const f of mine) {
      if (!a[f.name] || !b[f.name]) { missing.push(f.name); continue; }
      const r = PNG.compare(a[f.name], b[f.name], TOLERANCE);
      if (!same(r)) { unsteady.push({ ...f, r }); save(f.name + '_1.png', a[f.name]); save(f.name + '_2.png', b[f.name]); save(f.name + '_diff.png', r.diff); }
    }
    console.log(`${mine.length} frames rendered twice: ${mine.length - unsteady.length - missing.length} came out the same${unsteady.length ? `, ${unsteady.length} did not` : ''}${missing.length ? `, ${missing.length} never finished drawing` : ''} (${((Date.now() - started) / 1000).toFixed(0)} s).`);
    for (const u of unsteady) console.log(`  unsteady: ${u.name}  ${u.r.changed} px differ  (${C.short(u.page)})`);
    for (const m of missing) console.log(`  never drew: ${m}`);
    closeAll(); here.close();
    process.exit(unsteady.length || missing.length ? 1 : 0);
  }

  // This version against another one.
  const v = versionOf(AGAINST), there = await C.serve(v.root), theirs = framesOf(v.root);
  const after = await render(Bs, here, mine), before = await render(Bs, there, theirs.filter(f => mine.some(m => m.name === f.name)));
  const rows = [], counts = { same: 0, changed: 0, added: 0, removed: 0, unsteady: 0, missing: 0 };
  for (const f of mine) {
    if (!after[f.name]) { counts.missing++; missing.push(f.name); rows.push({ ...f, kind: 'missing' }); continue; }
    if (!(f.name in before) || !before[f.name]) { counts.added++; rows.push({ ...f, kind: 'added', after: save(f.name + '_after.png', after[f.name]) }); continue; }
    let r = PNG.compare(before[f.name], after[f.name], TOLERANCE);
    if (same(r)) { counts.same++; continue; }
    // Changed: render it once more, to tell a real change from an unsteady frame.
    const again = (await C.draw(B, here.base + f.page, 60000, { shot: true, film: true, scale: SCALE })).png, steady = again && same(PNG.compare(after[f.name], again, TOLERANCE));
    const kind = steady ? 'changed' : 'unsteady'; counts[kind]++;
    if (!steady) unsteady.push({ ...f, r });
    rows.push({ ...f, kind, share: r.changed / r.total, box: r.box, before: save(f.name + '_before.png', before[f.name]), after: save(f.name + '_after.png', after[f.name]), diff: save(f.name + '_diff.png', r.diff) });
  }
  for (const f of theirs) if (!mine.some(m => m.name === f.name)) { counts.removed++; rows.push({ ...f, kind: 'removed' }); }
  closeAll(); here.close(); there.close(); v.done();

  // The report: a page to look at, and a summary for the pull request's checks page.
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const pct = x => (x * 100).toFixed(x < .01 ? 2 : 1) + '%';
  const order = { unsteady: 0, missing: 1, changed: 2, added: 3, removed: 4 };
  rows.sort((a, b) => order[a.kind] - order[b.kind] || (b.share || 0) - (a.share || 0));
  const total = mine.length, headline = counts.changed || counts.added || counts.removed ? `${counts.changed} changed, ${counts.added} new, ${counts.removed} removed, ${counts.same} the same` : `all ${counts.same} frames the same`;
  const img = (f, label) => f ? `<figure><img src="${esc(f)}" loading="lazy" alt="${esc(label)}"><figcaption>${esc(label)}</figcaption></figure>` : '';
  fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Frame changes</title>
<style>body{margin:0;padding:24px;background:#10151f;color:#f3e7cc;font:15px/1.5 "Avenir Next",Helvetica,Arial,sans-serif}h1{margin:0 0 4px}p{color:#a29c91}
section{border-top:1px solid #293350;padding:16px 0}h2{font-size:17px;margin:0 0 8px}.k{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;border-radius:99px;padding:2px 9px;margin-right:8px}
.changed{background:#e7ad34;color:#141a2e}.added{background:#73a79e;color:#141a2e}.removed,.missing{background:#a29c91;color:#141a2e}.unsteady{background:#e4603a;color:#141a2e}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}figure{margin:0}img{width:100%;border-radius:6px;background:#000}figcaption{font-size:13px;color:#a29c91}</style>
<h1>Frame changes</h1><p>This version against ${esc(AGAINST)}: ${esc(headline)}${counts.unsteady ? `, ${counts.unsteady} unsteady` : ''}. ${total} frames at ${TIMES.join(', ')} s. Changed pixels are red in the third picture.</p>
${rows.map(r => `<section><h2><span class="k ${r.kind}">${r.kind}</span>${esc(r.name)}${r.share ? ` · ${pct(r.share)} of the frame` : ''}</h2><div class="row">${img(r.before, 'before')}${img(r.after, 'after')}${img(r.diff, 'difference')}</div></section>`).join('\n') || '<p>Nothing changed.</p>'}`);
  const md = [`### Frames: ${headline}${counts.unsteady ? `, **${counts.unsteady} unsteady**` : ''}`, '', `This pull request's films against \`${AGAINST}\`, rendered on the same machine, ${total} key frames at ${TIMES.join(', ')} s.`];
  if (rows.length) { md.push('', '| | Frame | Share of the frame |', '|---|---|---|'); for (const r of rows.slice(0, 40)) md.push(`| ${r.kind} | \`${r.name}\` | ${r.share ? pct(r.share) : ''} |`); if (rows.length > 40) md.push(`| | and ${rows.length - 40} more | |`); md.push('', 'Download the **frame-changes** artifact and open `index.html` to see each one before and after.'); }
  fs.writeFileSync(path.join(OUT, 'summary.md'), md.join('\n') + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
  if (process.env.GITHUB_ACTIONS && (counts.changed || counts.added || counts.removed)) console.log(`::notice title=Frames changed::${headline}. See the frame-changes artifact.`);

  console.log(`Against ${AGAINST}: ${headline}${counts.unsteady ? `, ${counts.unsteady} unsteady` : ''}${counts.missing ? `, ${counts.missing} never drew` : ''} (${((Date.now() - started) / 1000).toFixed(0)} s).`);
  for (const r of rows) console.log(`  ${r.kind.padEnd(8)} ${r.name}${r.share ? `  ${pct(r.share)}` : ''}`);
  if (rows.length) console.log(`Report: ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`);
  process.exit(unsteady.length || missing.length ? 1 : 0);
})();
