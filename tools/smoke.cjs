#!/usr/bin/env node
/* Opens every page and every working example run in headless Chrome and checks that it finishes drawing.
   A page counts as drawn when it sets its title to "ready"; anything that throws on the way never does.
   Run: node tools/smoke.cjs            (all pages and runs)
        node tools/smoke.cjs --shots shots   (also save a picture of a few key frames into shots/)
   Uses CHROME if set, otherwise the usual install path for this system. */
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), shotsDir = args.includes('--shots') ? path.resolve(args[args.indexOf('--shots') + 1] || 'shots') : null;
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.cjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };

// A tiny static server, so no Python or packages are needed.
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});

const flags = ['--headless=new', '--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--virtual-time-budget=10000', '--window-size=1000,760'];
if (process.env.CI) flags.push('--no-sandbox'); // CI runners block Chrome's sandbox; local runs keep it.
const run = extra => new Promise(resolve => {
  const c = spawn(CHROME, [...flags, ...extra], { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
  const kill = setTimeout(() => c.kill('SIGKILL'), 60000);
  c.stdout.on('data', d => { out += d; }); c.on('error', e => { clearTimeout(kill); resolve({ out: '', err: e.message }); }); c.on('close', () => { clearTimeout(kill); resolve({ out }); });
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'runs/manifest.json'), 'utf8')).filter(r => r.ok);
  const PAGE = { scene: id => `kit.html?run=${id}&t=2`, follow: id => `follow.html?run=${id}&t=2`, journey: id => `journey.html?run=${id}&t=2` };
  const pages = ['flat3d.html', 'places.html', 'look.html', 'hold.html', 'people_sheet.html', 'journey.html?t=2'];
  for (const r of manifest) if (PAGE[r.kind]) pages.push(PAGE[r.kind](r.id));
  const failed = []; let done = 0;
  const queue = pages.slice(), workers = Array.from({ length: Number(process.env.SMOKE_JOBS) || 4 }, async () => {
    while (queue.length) {
      const page = queue.shift(), { out, err } = await run(['--dump-dom', base + page]);
      if (err) { console.error(`Could not start Chrome at "${CHROME}": ${err}. Set CHROME to its path.`); process.exit(2); }
      const ok = /<title>ready<\/title>/.test(out); if (!ok) failed.push(page);
      done++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${String(done).padStart(3)}/${pages.length}  ${page}`);
    }
  });
  await Promise.all(workers);
  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
    for (const [name, page] of [['tea_wide', 'follow.html?run=k_tea&t=0.6'], ['tea_close', 'follow.html?run=k_tea&t=12'], ['wardrobe', 'flat3d.html'], ['kit', 'kit.html?t=2']]) await run([`--screenshot=${path.join(shotsDir, name + '.png')}`, base + page]);
    console.log(`Saved key frames to ${shotsDir}`);
  }
  server.close();
  console.log(`\n${pages.length - failed.length} of ${pages.length} pages finished drawing.`);
  if (failed.length) { console.log('These never reached "ready":\n  ' + failed.join('\n  ')); process.exit(1); }
})();
