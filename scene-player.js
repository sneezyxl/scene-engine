/* <scene-player>: put a scene-engine film on any page.

     <script src="https://sneezyxl.github.io/scene-engine/scene-player.js"></script>
     <scene-player run="k_tea"></scene-player>                       a saved film from runs/
     <scene-player>                                                  or a form of your own, a few KB of data
       <script type="application/json">{"question": "...", "form": {"story": "chain", ...}}</script>
     </scene-player>

   Attributes: run, poster (an image shown until play), t (start time in seconds), seed (a different room and colours),
   autoplay (load straight away instead of waiting for a click), src (where the engine lives; defaults to this script's folder).
   The film plays in a frame, so your page and the film can't reach into each other. Forms are only read as JSON data. */
(function () {
  if (customElements.get('scene-player')) return;
  const here = (document.currentScript && document.currentScript.src) || location.href;
  const BASE = new URL('.', here).href;
  const PAGE = { follow: 'follow.html', journey: 'journey.html' };
  let manifest = null;
  const kinds = base => manifest || (manifest = fetch(new URL('runs/manifest.json', base)).then(r => r.json()).then(list => Object.fromEntries(list.map(r => [r.id, r.kind]))).catch(() => ({})));
  const b64url = s => { const bytes = new TextEncoder().encode(s); let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

  const CSS = `
    :host { display: block; position: relative; border-radius: 10px; overflow: hidden; background: #10151f; color: #f3e7cc;
      font: 15px/1.4 "Avenir Next", Futura, "Helvetica Neue", Helvetica, Arial, sans-serif; }
    .poster { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; cursor: pointer;
      background: #151c33 center / cover no-repeat; position: relative; }
    .poster::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 45%, rgba(10, 13, 22, .78)); }
    .play { position: relative; z-index: 1; width: 68px; height: 68px; border-radius: 50%; background: #e7ad34; display: grid; place-items: center;
      box-shadow: 0 6px 24px rgba(0, 0, 0, .35); transition: transform .15s; }
    .play::before { content: ""; margin-left: 6px; border-style: solid; border-width: 13px 0 13px 21px; border-color: transparent transparent transparent #141a2e; }
    .poster:hover .play, .poster:focus-visible .play { transform: scale(1.08); }
    .poster:focus-visible { outline: 3px solid #e7ad34; outline-offset: -3px; }
    .q { position: absolute; z-index: 1; left: 16px; right: 16px; bottom: 14px; font-weight: 700; font-size: clamp(14px, 2.2vw, 19px); text-shadow: 0 1px 8px rgba(0, 0, 0, .5); }
    iframe { display: block; width: 100%; border: 0; aspect-ratio: 16 / 11; background: #10151f; }
    .err { padding: 18px; color: #e8ae6d; }`;

  class ScenePlayer extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>`;
      this.inline = this.readInline();
      const poster = document.createElement('button');
      poster.className = 'poster';
      const label = this.getAttribute('label') || (this.inline && this.inline.question) || '';
      poster.setAttribute('aria-label', 'Play film' + (label ? ': ' + label : ''));
      const img = this.getAttribute('poster');
      if (img) poster.style.backgroundImage = `url("${new URL(img, document.baseURI).href.replace(/"/g, '%22')}")`;
      poster.innerHTML = '<span class="play"></span>';
      if (label) { const q = document.createElement('span'); q.className = 'q'; q.textContent = label; poster.append(q); }
      poster.onclick = () => this.load();
      root.append(poster);
      if (this.hasAttribute('autoplay')) this.load();
    }
    // A form of your own, inside a <script type="application/json"> child. Parsed as data only.
    readInline() {
      const s = this.querySelector('script[type="application/json"]');
      if (!s) return null;
      try { const run = JSON.parse(s.textContent); return run && typeof run === 'object' && run.form && typeof run.form === 'object' ? { question: String(run.question || run.form.title || ''), form: run.form, voice: run.voice } : null; } catch (e) { return null; }
    }
    async load() {
      const root = this.shadowRoot, base = this.getAttribute('src') ? new URL(this.getAttribute('src'), document.baseURI).href : BASE;
      const run = this.getAttribute('run'), q = new URLSearchParams({ embed: '1' });
      let page = 'kit.html', hash = '';
      if (this.inline) { page = PAGE[this.inline.form.story] || page; hash = '#form=' + b64url(JSON.stringify(this.inline)); }
      else if (run) { q.set('run', run); page = PAGE[(await kinds(base))[run]] || page; }
      else { root.querySelector('.poster').outerHTML = '<p class="err">This player has no film: give it run="..." or a form.</p>'; return; }
      for (const k of ['t', 'seed']) if (this.hasAttribute(k)) q.set(k, this.getAttribute(k));
      const frame = document.createElement('iframe');
      frame.title = this.getAttribute('label') || (this.inline && this.inline.question) || 'Animated explainer film';
      frame.allow = 'autoplay; fullscreen';
      frame.src = new URL(page, base).href + '?' + q + hash;
      // The film reports its height, so the frame fits it exactly.
      addEventListener('message', e => { if (e.source === frame.contentWindow && e.data && e.data.type === 'scene-size' && e.data.height > 100) { frame.style.aspectRatio = 'auto'; frame.style.height = e.data.height + 'px'; } });
      root.querySelector('.poster').replaceWith(frame);
    }
  }
  customElements.define('scene-player', ScenePlayer);
})();
