/* Shared by smoke.cjs and frames.cjs: a tiny static server, one headless Chrome driven over the DevTools protocol with
   Node's own WebSocket (no packages), and the list of pages and films to open. */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome');
const JOBS = Number(process.env.SMOKE_JOBS) || Math.min(8, Math.max(2, os.cpus().length));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.cjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const short = p => (p.length > 90 ? p.slice(0, 90) + '…' : p);

// Serve a folder over HTTP on a free port. Files may be cached for the length of the run.
function serve(root) {
  const server = http.createServer((req, res) => {
    const p = path.normalize(path.join(root, decodeURIComponent(req.url.split('?')[0])));
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=900' }); fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

/* Every Chrome this process started, so each one is shut and its profile folder removed however the run ends: closed,
   finished with process.exit, crashed, or stopped with Ctrl-C. (Deleting the folder on a timer after closing never ran,
   because the tools exit straight away, and each run left a profile of tens of megabytes behind.) */
const open = new Set(), made = new Set();
function shut(b) {
  if (!open.delete(b)) return;
  try { b.sock && b.sock.close(); } catch (e) {} try { b.proc.kill('SIGKILL'); } catch (e) {}
  try { fs.rmSync(b.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); } catch (e) {}
}
// Chrome's helper processes take a moment to die and can write a few files back after the folder is gone, so when the
// run ends a small detached Node process waits two seconds and removes this run's profiles once more.
process.on('exit', () => {
  open.forEach(shut);
  const left = [...made];
  if (left.length) try { spawn(process.execPath, ['-e', `setTimeout(() => { for (const p of ${JSON.stringify(left)}) try { require('fs').rmSync(p, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }); } catch (e) {} }, 2000)`], { detached: true, stdio: 'ignore' }).unref(); } catch (e) {}
});
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { open.forEach(shut); process.exit(128 + os.constants.signals[sig]); });
// A run killed outright (kill -9) can't clean up, so the first Chrome of each run clears profiles more than a day old.
let swept = false;
function sweep() {
  if (swept) return; swept = true;
  const day = Date.now() - 864e5;
  for (const n of fs.readdirSync(os.tmpdir())) if (n.startsWith('scene-chrome-')) { const p = path.join(os.tmpdir(), n); try { if (fs.statSync(p).mtimeMs < day) fs.rmSync(p, { recursive: true, force: true }); } catch (e) {} }
}

// Start one headless Chrome and connect to it. A call Chrome doesn't answer within 90 s fails rather than waiting forever.
async function browser() {
  sweep();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-chrome-'));
  const flags = ['--headless=new', '--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  if (process.env.CI) flags.push('--no-sandbox'); // CI runners block Chrome's sandbox; local runs keep it.
  const proc = spawn(CHROME, flags, { stdio: ['ignore', 'ignore', 'pipe'] }), me = { proc, profile, sock: null };
  made.add(profile);
  open.add(me);
  const ws = await new Promise((resolve, reject) => {
    let log = ''; const t = setTimeout(() => reject(new Error('Chrome did not start within 30 s')), 30000);
    proc.on('error', e => { clearTimeout(t); reject(e); });
    proc.stderr.on('data', d => { log += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(log); if (m) { clearTimeout(t); resolve(m[1]); } });
  });
  const sock = me.sock = new WebSocket(ws); let id = 0; const pending = new Map(), listeners = new Set();
  const failAll = why => { pending.forEach(p => p.reject(new Error(why))); pending.clear(); };
  proc.on('exit', () => failAll('Chrome quit')); sock.addEventListener('close', () => failAll('Chrome closed the connection'));
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } else listeners.forEach(f => f(m)); };
  await new Promise((resolve, reject) => { sock.onopen = resolve; sock.onerror = () => reject(new Error('could not connect to Chrome')); });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const i = ++id, t = setTimeout(() => { if (pending.delete(i)) reject(new Error(`Chrome did not answer ${method} within 90 s`)); }, 90000);
    pending.set(i, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
    try { sock.send(JSON.stringify({ id: i, method, params, sessionId })); } catch (e) { pending.delete(i); clearTimeout(t); reject(e); }
  });
  const on = f => { listeners.add(f); return () => listeners.delete(f); };
  const close = () => shut(me);
  return { send, on, close };
}

/* Open one page in a new tab, wait for "ready", keep any errors it throws, and close the tab.
   With shot: true, also returns a PNG of the page (base64); scale sets its size (0.5 is a quarter of the pixels).
   With film: true, the picture is of the film (the page's .stagebox) wherever it sits on the page, rather than of the
   top of the window: on kit.html the film starts below the list of example questions. */
async function draw(B, url, limit, opt = {}) {
  const t0 = Date.now(), { targetId } = await B.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await B.send('Target.attachToTarget', { targetId, flatten: true }), errors = [];
  let lastError = 0, ok = false, crashed = false, png = null;
  const off = B.on(m => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push((d.exception && d.exception.description) || d.text); lastError = Date.now(); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { errors.push(m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' ')); lastError = Date.now(); }
  });
  try {
    await B.send('Runtime.enable', {}, sessionId);
    await B.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 760, deviceScaleFactor: opt.scale || 1, mobile: false }, sessionId);
    await B.send('Page.navigate', { url }, sessionId);
    while (Date.now() - t0 < limit) {
      const r = await B.send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }, sessionId).catch(() => null);
      if (r && r.result && r.result.value === 'ready') { ok = true; break; }
      // A page that threw and then went quiet is broken, not slow: fail it now instead of waiting out the limit.
      if (lastError && Date.now() - lastError > 3000) { crashed = true; break; }
      await sleep(80);
    }
    if (ok && opt.shot) {
      // Let the frame settle before the picture: no half-finished CSS fades, fonts and images in, two frames drawn.
      await B.send('Runtime.evaluate', { awaitPromise: true, expression: `(async () => {
        const s = document.createElement('style'); s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';
        document.head.appendChild(s); await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()` }, sessionId);
      let clip;
      if (opt.film) {
        // The film's box, widened to even CSS pixels so that at half scale it starts and ends on whole pixels.
        const r = await B.send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const e = document.querySelector('.stagebox'); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.right + scrollX, b.bottom + scrollY]; })()` }, sessionId);
        const b = r.result && r.result.value;
        if (b) { const x = Math.floor(b[0] / 2) * 2, y = Math.floor(b[1] / 2) * 2; clip = { x, y, width: Math.ceil(b[2] / 2) * 2 - x, height: Math.ceil(b[3] / 2) * 2 - y, scale: 1 }; }
      }
      png = (await B.send('Page.captureScreenshot', clip ? { format: 'png', clip, captureBeyondViewport: true } : { format: 'png' }, sessionId)).data;
    }
  } finally { off(); await B.send('Target.closeTarget', { targetId }).catch(() => {}); }
  return { ok, crashed, png, ms: Date.now() - t0, timedOut: !ok && !crashed && Date.now() - t0 >= limit, errors };
}

// Every page and working film in a checkout, frozen at time t (seconds), plus the embed and a form passed in the address.
function pagesFor(root, t = 2) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'runs/manifest.json'), 'utf8')).filter(r => r.ok);
  const PAGE = { scene: (id, at) => `kit.html?run=${id}&t=${at}`, follow: (id, at) => `follow.html?run=${id}&t=${at}`, journey: (id, at) => `journey.html?run=${id}&t=${at}` };
  const pages = ['flat3d.html', 'places.html', 'look.html', 'hold.html', 'people_sheet.html', `journey.html?t=${t}`];
  // A run can ask to be drawn at more times as well ("at": [18] in the manifest), such as after it changes style.
  for (const r of manifest) if (PAGE[r.kind] && fs.existsSync(path.join(root, 'runs', r.id, 'run.json'))) for (const at of [t].concat(Array.isArray(r.at) ? r.at.filter(x => x !== t) : [])) pages.push(PAGE[r.kind](r.id, at));
  const brakes = path.join(root, 'runs/n_brakes/run.json');
  pages.push(`follow.html?run=k_tea&t=${t}&embed=1`);
  if (fs.existsSync(brakes)) { const b = JSON.parse(fs.readFileSync(brakes, 'utf8')); pages.push(`kit.html?t=${t}&embed=1#form=` + Buffer.from(JSON.stringify({ question: b.question, form: b.form })).toString('base64url')); }
  return pages;
}

// Run fn over items, n at a time.
async function pool(items, n, fn) { const q = items.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

module.exports = { CHROME, JOBS, serve, browser, draw, pagesFor, pool, short, sleep };

