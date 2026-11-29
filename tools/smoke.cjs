#!/usr/bin/env node
/* Opens every page and every working example run in headless Chrome and checks that it finishes drawing.
   A page counts as drawn when it sets its title to "ready"; anything that throws on the way never does.
   Run: node tools/smoke.cjs                (all pages and runs)
        node tools/smoke.cjs --shots shots  (also save a picture of a few key frames into shots/)
   One Chrome for the whole run, with several tabs drawing at once (tools/chrome.cjs). Uses CHROME if set, otherwise
   the usual install path for this system. SMOKE_JOBS sets how many tabs draw at once (default: one per CPU, at most 8). */
const fs = require('fs'), path = require('path');
const { CHROME, JOBS, serve, browser, draw, pagesFor, pool, short } = require('./chrome.cjs');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), shotsDir = args.includes('--shots') ? path.resolve(args[args.indexOf('--shots') + 1] || 'shots') : null;

(async () => {
  const started = Date.now(), site = await serve(ROOT), pages = pagesFor(ROOT);
  let B;
  try { B = await browser(); } catch (e) { console.error(`Could not start Chrome at "${CHROME}": ${e.message}. Set CHROME to its path.`); process.exit(2); }

  const failed = [], broken = []; let done = 0;
  await pool(pages, JOBS, async page => {
    const r = await draw(B, site.base + page, 60000);
    // Only a slow page is worth a second try; one that threw is reported now, with what it said.
    if (r.crashed) broken.push([page, r]); else if (!r.ok) failed.push(page);
    done++; console.log(`${r.ok ? 'ok   ' : r.crashed ? 'FAIL ' : 'retry'} ${String(done).padStart(3)}/${pages.length}  ${(r.ms / 1000).toFixed(1).padStart(4)}s  ${short(page)}`);
  });
  // A slow machine can starve one tab while others draw. Try each failure again alone, with more time, and say why if it still fails.
  for (const page of failed.splice(0)) {
    const r = await draw(B, site.base + page, 180000), secs = (r.ms / 1000).toFixed(1);
    if (r.ok) { console.log(`ok    on retry, alone, in ${secs}s  ${short(page)}`); continue; }
    failed.push(page);
    console.log(`FAIL  ${short(page)}: ${r.timedOut ? `still drawing after ${secs}s` : `stopped after ${secs}s without reaching "ready"`}`);
    if (r.errors.length) console.log('      The page said:\n      ' + [...new Set(r.errors)].slice(0, 6).join('\n      '));
  }
  for (const [page, r] of broken) {
    failed.push(page);
    console.log(`FAIL  ${short(page)}: threw an error and stopped`);
    console.log('      The page said:\n      ' + [...new Set(r.errors)].slice(0, 6).join('\n      '));
  }
  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
    const shots = [['tea_wide', 'follow.html?run=k_tea&t=0.6'], ['tea_close', 'follow.html?run=k_tea&t=12'], ['wardrobe', 'flat3d.html'], ['kit', 'kit.html?t=2']];
    await Promise.all(shots.map(async ([name, page]) => { const r = await draw(B, site.base + page, 60000, { shot: true }); if (r.png) fs.writeFileSync(path.join(shotsDir, name + '.png'), Buffer.from(r.png, 'base64')); }));
    console.log(`Saved key frames to ${shotsDir}`);
  }
  B.close(); site.close();
  console.log(`\n${pages.length - failed.length} of ${pages.length} pages finished drawing in ${((Date.now() - started) / 1000).toFixed(0)} s, ${JOBS} at a time.`);
  if (failed.length) { console.log('These never reached "ready":\n  ' + failed.join('\n  ')); process.exit(1); }
  process.exit(0);
})();
