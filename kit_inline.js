/* Lets a film page play a form handed to it in the address, instead of a saved run, and sit cleanly inside an embed.
   follow.html#form=<base64url JSON>  plays {question, form, voice} straight from the link; ?embed=1 shows only the film.
   The form is parsed as JSON data and nothing else: the engine checks it like any other form, and its text is only
   ever drawn as text. The hash never reaches the server, so a shared film stays between the people who share it. */
(function () {
  const MAX = 96 * 1024;
  const Q = new URLSearchParams(location.search);
  if (Q.has('embed')) document.documentElement.classList.add('embed');

  const toB64 = s => s.replace(/-/g, '+').replace(/_/g, '/');
  function decode(s) { const bin = atob(toB64(s)); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
  function encode(run) { const bytes = new TextEncoder().encode(JSON.stringify(run)); let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  // The run in the address, or null. Only the three fields a film needs are kept.
  function read() {
    const m = /(?:^#|&)form=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m || m[1].length > MAX) return null;
    try {
      const run = JSON.parse(decode(m[1]));
      if (!run || typeof run !== 'object' || !run.form || typeof run.form !== 'object' || Array.isArray(run.form)) return null;
      return { question: String(run.question || run.form.title || ''), form: run.form, voice: Array.isArray(run.voice) ? run.voice.filter(Number.isFinite) : undefined };
    } catch (e) { return null; }
  }

  // Inside an embed, tell the page around it how tall the film is, so its frame fits with no scrollbar.
  if (window.parent !== window) {
    const send = () => parent.postMessage({ type: 'scene-size', height: Math.ceil(document.documentElement.scrollHeight) }, '*');
    addEventListener('load', send);
    if (window.ResizeObserver) new ResizeObserver(send).observe(document.documentElement);
  }

  window.SceneInline = { read, encode };
})();
