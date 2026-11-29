#!/usr/bin/env node
/* Opens every page and every working example run in headless Chrome and checks that it finishes drawing.
   A page counts as drawn when it sets its title to "ready"; anything that throws on the way never does.
   Run: node tools/smoke.cjs                (all pages and runs)
        node tools/smoke.cjs --shots shots  (also save a picture of a few key frames into shots/)
   One Chrome for the whole run, with several tabs drawing at once, driven over the DevTools protocol with Node's own
   WebSocket: no packages. Starting Chrome once instead of once per page is most of the speed, and the browser cache
   means the engine's large files load once. Uses CHROME if set, otherwise the usual install path for this system.
   SMOKE_JOBS sets how many tabs draw at once (default: one per CPU, at most 8). */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), shotsDir = args.includes('--shots') ? path.resolve(args[args.indexOf('--shots') + 1] || 'shots') : null;
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome');
const JOBS = Number(process.env.SMOKE_JOBS) || Math.min(8, Math.max(2, os.cpus().length));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.cjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// A tiny static server, so no Python or packages are needed. Files may be cached for the length of the run.
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=900' }); fs.createReadStream(p).pipe(res);
});

// Start one headless Chrome and connect to it.
async function browser() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-smoke-'));
  const flags = ['--headless=new', '--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  if (process.env.CI) flags.push('--no-sandbox'); // CI runners block Chrome's sandbox; local runs keep it.
  const proc = spawn(CHROME, flags, { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((resolve, reject) => {
    let log = ''; const t = setTimeout(() => reject(new Error('Chrome did not start within 30 s')), 30000);
    proc.on('error', e => { clearTimeout(t); reject(e); });
    proc.stderr.on('data', d => { log += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(log); if (m) { clearTimeout(t); resolve(m[1]); } });
  });
  const sock = new WebSocket(ws); let id = 0; const pending = new Map(), listeners = new Set();
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } else listeners.forEach(f => f(m)); };
  await new Promise((resolve, reject) => { sock.onopen = resolve; sock.onerror = () => reject(new Error('could not connect to Chrome')); });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); sock.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const on = f => { listeners.add(f); return () => listeners.delete(f); };
  const close = () => { try { sock.close(); } catch (e) {} proc.kill('SIGKILL'); setTimeout(() => fs.rmSync(profile, { recursive: true, force: true }), 500); };
  return { send, on, close };
}

// Open one page in a new tab, wait for "ready", keep any errors it throws, and close the tab.
async function draw(B, url, limit, shot) {
  const t0 = Date.now(), { targetId } = await B.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await B.send('Target.attachToTarget', { targetId, flatten: true }), errors = [];
  let lastError = 0;
  const off = B.on(m => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push((d.exception && d.exception.description) || d.text); lastError = Date.now(); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { errors.push(m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' ')); lastError = Date.now(); }
  });
  let ok = false, crashed = false;
  try {
    await B.send('Runtime.enable', {}, sessionId);
    await B.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 760, deviceScaleFactor: 1, mobile: false }, sessionId);
    await B.send('Page.navigate', { url }, sessionId);
    while (Date.now() - t0 < limit) {
      const r = await B.send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }, sessionId).catch(() => null);
      if (r && r.result && r.result.value === 'ready') { ok = true; break; }
      // A page that threw and then went quiet is broken, not slow: fail it now instead of waiting out the limit.
      if (lastError && Date.now() - lastError > 3000) { crashed = true; break; }
      await sleep(80);
    }
    if (ok && shot) { const s = await B.send('Page.captureScreenshot', { format: 'png' }, sessionId); fs.writeFileSync(shot, Buffer.from(s.data, 'base64')); }
  } finally { off(); await B.send('Target.closeTarget', { targetId }).catch(() => {}); }
  return { ok, crashed, ms: Date.now() - t0, timedOut: !ok && !crashed && Date.now() - t0 >= limit, errors };
}

(async () => {
  const started = Date.now();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8')).filter(r => r.ok);
  const PAGE = { scene: id => `kit.html?run=${id}&t=2`, follow: id => `follow.html?run=${id}&t=2`, journey: id => `journey.html?run=${id}&t=2` };
  const pages = ['flat3d.html', 'places.html', 'look.html', 'hold.html', 'people_sheet.html', 'journey.html?t=2'];
  for (const r of manifest) if (PAGE[r.kind]) pages.push(PAGE[r.kind](r.id));
  // The embed, and a form handed over in the address instead of a saved run, the way <scene-player> uses them.
  const brakes = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/n_brakes/run.json'), 'utf8'));
  pages.push('follow.html?run=k_tea&t=2&embed=1', 'kit.html?t=2&embed=1#form=' + Buffer.from(JSON.stringify({ question: brakes.question, form: brakes.form })).toString('base64url'));
  const short = p => (p.length > 90 ? p.slice(0, 90) + '…' : p);

  let B;
  try { B = await browser(); } catch (e) { console.error(`Could not start Chrome at "${CHROME}": ${e.message}. Set CHROME to its path.`); process.exit(2); }

  const failed = [], broken = []; let done = 0;
  const queue = pages.slice();
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (queue.length) {
      const page = queue.shift(), r = await draw(B, base + page, 60000);
      // Only a slow page is worth a second try; one that threw is reported now, with what it said.
      if (r.crashed) broken.push([page, r]); else if (!r.ok) failed.push(page);
      done++; console.log(`${r.ok ? 'ok   ' : r.crashed ? 'FAIL ' : 'retry'} ${String(done).padStart(3)}/${pages.length}  ${(r.ms / 1000).toFixed(1).padStart(4)}s  ${short(page)}`);
    }
  }));
  // A slow machine can starve one tab while others draw. Try each failure again alone, with more time, and say why if it still fails.
  for (const page of failed.splice(0)) {
    const r = await draw(B, base + page, 180000), secs = (r.ms / 1000).toFixed(1);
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
    await Promise.all(shots.map(([name, page]) => draw(B, base + page, 60000, path.join(shotsDir, name + '.png'))));
    console.log(`Saved key frames to ${shotsDir}`);
  }
  B.close(); server.close();
  console.log(`\n${pages.length - failed.length} of ${pages.length} pages finished drawing in ${((Date.now() - started) / 1000).toFixed(0)} s, ${JOBS} at a time.`);
  if (failed.length) { console.log('These never reached "ready":\n  ' + failed.join('\n  ')); process.exit(1); }
  process.exit(0);
})();
