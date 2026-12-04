/* Follow one thing. A model names what travels (water, light, air), where it goes, and what it becomes at each stop.
   The engine draws the place, moves the one marked thing through it, changes its state, follows it with the camera
   and ends by pulling back to show the whole trail. Models send words and names only; nothing they send runs. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const c01 = x => Math.max(0, Math.min(1, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u);
  const easeIO = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  // The style (kit_style.js), when a film has one: every colour the drawing sets goes through its palette here.
  // KEEP is on while the thing itself is drawn: the one part a spot palette leaves in its own colour.
  let ST = null, KEEP = false;
  const PAINTED = { fill: 1, stroke: 1, 'stop-color': 1 };
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, ST && PAINTED[k] ? ST.paint(attrs[k], KEEP) : attrs[k]); if (parent) parent.appendChild(n); return n; };
  // Sets the style up on a film's layers: after they are cleared, before anything is drawn. Labels are drawn without it.
  // A film that changes style has one drawing per style, and each puts its own back in ST when it draws.
  function styleUp(layers) {
    ST = layers.style && root.SceneStyle ? root.SceneStyle.dress(layers.back, layers.style, { also: [layers.front] }) : null;
    if (ST && !ST.piece && root.SceneStyle.plain(layers.style)) ST = null;
    if (ST) ST.ground('#24323c');
    return ST;
  }
  const bare = f => { const k = ST; ST = null; try { return f(); } finally { ST = k; } };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let x = hash(String(seed)) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

  // Physical colours: water is blue and light is white wherever it appears, so the same thing always looks the same.
  const C = {
    skyLow: '#a9d0e3', skyMid: '#9cc3da', skyHigh: '#8eb4cf', skyStorm: '#7d97aa', sea: '#3f7fa8', seaDeep: '#2f6a92', seaLine: '#6aa6cb',
    land: '#86a46a', landDark: '#6f8c55', hill: '#93b076', mount: '#7b8a94', mountDark: '#66747d', snow: '#eef3f6', river: '#5c9fc9',
    cloud: '#f4f7f9', cloudShade: '#dfe7ec', storm: '#9eadb8', stormShade: '#8797a3', water: '#4f9fd1', waterLight: '#dff2ff',
    vapour: '#ffffff', dust: '#7a6a55', wall: '#e2d5bf', wallDark: '#c7b79c', roof: '#8d5b46', glass: '#6f8fa3', frame: '#f3ece0', room: '#3d4a54',
    sun: '#f5c94b', sunRay: '#fbe7a6', heat: '#f2a65a', accent: '#ef9f27', ink: '#1d2a33', label: '#ffffff'
  };

  // ---- Places. Each set is one drawing with named spots; a spot has a position and how close the camera stands.
  const SETS = {
    weather: {
      title: 'Sea, sky and land', things: ['water'], puddles: true, states: ['liquid', 'vapour', 'droplet', 'cloud', 'merge', 'fall', 'land', 'flow', 'ice'],
      // Water that has landed runs back down the hill and the river to the sea, which is what closes the loop.
      back: [[1366, 600], [1366, 652], [1290, 662], [1160, 650], [1040, 610], [930, 640], [800, 664], [700, 668], [560, 664], [430, 654]],
      // Who sees the end of it, and the part of the screen they show through.
      viewer: { at: 'window', x: 1384, y: 618, scale: 64, clip: [510, 614], yaw: 0, kid: true },
      places: { sea: [430, 652, 520], air: [500, 470, 620], high: [600, 262, 300], cloud: [780, 236, 700], fall: [1120, 420, 640], window: [1362, 566, 380], ground: [1180, 640, 560], river: [930, 610, 620], mountain: [1030, 400, 640] },
      draw(g, P) {
        el('rect', { x: -800, y: -600, width: 3200, height: 2100, fill: C.skyLow }, g);
        el('rect', { x: -800, y: -600, width: 3200, height: 760, fill: C.skyHigh }, g); el('rect', { x: -800, y: 160, width: 3200, height: 220, fill: C.skyMid }, g);
        P.sky = el('rect', { x: -800, y: -600, width: 3200, height: 1260, fill: C.skyStorm, opacity: 0 }, g);
        const sun = el('g', { transform: 'translate(210 150)' }, g); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; el('path', { d: `M${Math.cos(a) * 96} ${Math.sin(a) * 96}L${Math.cos(a + .08) * 128} ${Math.sin(a + .08) * 128}L${Math.cos(a - .08) * 128} ${Math.sin(a - .08) * 128}Z`, fill: C.sunRay }, sun); }
        el('circle', { r: 80, fill: C.sun }, sun); P.sun = sun;
        P.rays = el('g', { opacity: 0 }, g); [[290, 210, 360, 640], [310, 180, 470, 640], [270, 230, 250, 640]].forEach(([x1, y1, x2, y2]) => el('path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: C.sunRay, 'stroke-width': 10, 'stroke-linecap': 'round', opacity: .55 }, P.rays));
        el('path', { d: 'M780 660L1000 380L1060 420L1180 300L1340 660Z', fill: C.mount }, g); el('path', { d: 'M1180 300L1340 660L1260 660L1190 420Z', fill: C.mountDark }, g);
        el('path', { d: 'M1180 300L1215 380L1196 372L1180 392L1160 366L1140 376Z', fill: C.snow }, g); el('path', { d: 'M1000 380L1026 414L1010 410L996 424L984 400Z', fill: C.snow }, g);
        el('path', { d: 'M640 660Q760 560 880 600Q980 630 1060 660Z', fill: C.hill }, g);
        el('rect', { x: 700, y: 650, width: 1700, height: 400, fill: C.land }, g); el('rect', { x: 700, y: 700, width: 1700, height: 350, fill: C.landDark }, g);
        P.river = el('path', { d: 'M1190 420Q1120 520 1000 600Q880 660 720 668', fill: 'none', stroke: C.river, 'stroke-width': 14, 'stroke-linecap': 'round' }, g);
        el('rect', { x: -800, y: 650, width: 1520, height: 400, fill: C.sea }, g); el('rect', { x: -800, y: 740, width: 1520, height: 320, fill: C.seaDeep }, g);
        P.waves = el('path', { fill: 'none', stroke: C.seaLine, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
        // The house: a wall cut away so we can see in through the window.
        el('rect', { x: 1290, y: 470, width: 230, height: 190, fill: C.wall }, g); el('path', { d: 'M1272 476L1405 386L1538 476Z', fill: C.roof }, g); el('rect', { x: 1490, y: 470, width: 30, height: 190, fill: C.wallDark }, g);
        el('rect', { x: 1322, y: 510, width: 96, height: 104, fill: C.room }, g); P.glassBox = [1322, 510, 96, 104];
        el('rect', { x: 1442, y: 560, width: 40, height: 100, fill: C.wallDark }, g);
        P.winGlass = el('rect', { x: 1322, y: 510, width: 96, height: 104, fill: C.glass, opacity: .5 }, P.fg);
        P.frame = el('g', {}, P.fg); el('path', { d: 'M1322 510h96v104h-96z M1370 510v104 M1322 562h96', fill: 'none', stroke: C.frame, 'stroke-width': 6 }, P.frame);
      },
      update(P, t, u, st) {
        const k = []; for (let x = -800; x <= 720; x += 20) k.push((x === -800 ? 'M' : 'L') + x + ' ' + (652 + Math.sin(x / 38 + t * 1.8) * 3.2 + Math.sin(x / 17 - t * 2.6) * 1.4).toFixed(1));
        P.waves.setAttribute('d', k.join(''));
        // Sun rays land on the water being warmed, wherever it is.
        const h = st.heatAt, key = h ? h[0] + ',' + h[1] : ''; if (key && P.raysKey !== key) { P.raysKey = key; while (P.rays.firstChild) P.rays.firstChild.remove(); [[290, 210, -90], [310, 180, 20], [270, 230, -200]].forEach(([x1, y1, dx]) => el('path', { d: `M${x1} ${y1}L${h[0] + dx * .5} ${h[1]}`, stroke: C.sunRay, 'stroke-width': 10, 'stroke-linecap': 'round', opacity: .55 }, P.rays)); }
        P.rays.setAttribute('opacity', (.9 * st.heat).toFixed(2)); P.sky.setAttribute('opacity', (.62 * st.storm).toFixed(2));
      }
    },
    // A room at night seen like a doll's house, so walls, ceiling and floor all face us. One lamp is the only light.
    room: {
      title: 'A room at night with one lamp',
      things: ['light'], states: ['glow', 'beam', 'scatter', 'bounce', 'absorb', 'block', 'pass', 'see'],
      source: [300, 346], rayColor: '#fff3cc', rayEdge: '#7d5c22',
      // Which way each surface faces, so light bouncing off it sprays the right way (degrees on screen, 90 is down).
      normals: { ceiling: 90, floor: -90, rug: -90, book: -110, shadow: -90, face: 0 },
      places: { bulb: [300, 346, 300], lamp: [300, 372, 380], ceiling: [610, 98, 560], wall: [860, 290, 520], window: [530, 350, 440], mirror: [1240, 330, 340], floor: [430, 768, 520], rug: [790, 748, 460], book: [988, 612, 260], eye: [1006, 530, 260], face: [994, 540, 260], chair: [1060, 590, 380], shadow: [1290, 712, 520], door: [1535, 470, 520] },
      viewer: { at: 'eye', who: 'reader', x: 1010, y: 742, scale: 170, yaw: -90, always: true, pose: 'Sitting_Idle_Loop', hp: 16, hy: 0, sway: 2,
        // When light bounces off a mirror or the night window to the reader's eye or face, the reader turns to look into it.
        reflect: { mirror: { yaw: 140, hp: 0, spots: { eye: [1018, 524, 260], face: [1022, 532, 260] } }, window: { yaw: -128, hp: 0, spots: { eye: [998, 526, 260], face: [990, 534, 260] } } } },
      events: [{ t: .9, k: 'tick', a: .7 }],
      draw(g, P) {
        const defs = el('defs', {}, g), rg = el('radialGradient', { id: 'roomGlow', gradientUnits: 'userSpaceOnUse', cx: 300, cy: 380, r: 1500 }, defs);
        [[0, 0], [.45, .16], [1, .5]].forEach(([o, a]) => el('stop', { offset: o, 'stop-color': '#0b1016', 'stop-opacity': a }, rg));
        el('rect', { x: -800, y: -600, width: 3200, height: 2100, fill: '#1b2129' }, g);
        el('path', { d: 'M-40 40L1640 40L1440 150L160 150Z', fill: '#efe7d8' }, g);
        el('rect', { x: 160, y: 150, width: 1280, height: 490, fill: '#e7dcc6' }, g);
        el('path', { d: 'M-40 40L160 150L160 640L-40 840Z', fill: '#d6c8ae' }, g); el('path', { d: 'M1640 40L1440 150L1440 640L1640 840Z', fill: '#d6c8ae' }, g);
        el('path', { d: 'M160 640L1440 640L1640 840L-40 840Z', fill: '#b88a5c' }, g);
        for (let i = 1; i < 10; i++) el('path', { d: `M${160 + i * 128} 640L${-40 + i * 168} 840`, stroke: '#a87b50', 'stroke-width': 2 }, g);
        el('rect', { x: 160, y: 628, width: 1280, height: 12, fill: '#cdbfa5' }, g);
        // A night window: dark sky, so the lamp is plainly the only light.
        el('rect', { x: 420, y: 230, width: 220, height: 240, fill: '#1d2b47' }, g); el('circle', { cx: 592, cy: 278, r: 16, fill: '#f1ecd6' }, g);
        [[450, 260], [500, 300], [470, 400], [610, 380], [540, 250]].forEach(([x, y]) => el('circle', { cx: x, cy: y, r: 2, fill: '#dfe6f0' }, g));
        P.winGlass = el('rect', { x: 420, y: 230, width: 220, height: 240, fill: '#9fb6c8', opacity: .12 }, g);
        P.reflectWin = el('g', { opacity: 0, transform: 'translate(586 410) scale(.62) translate(-1240 -360)' }, g); el('path', { d: 'M1196 420Q1200 370 1240 362Q1280 370 1284 420Z', fill: '#7d8a96' }, P.reflectWin); el('rect', { x: 1232, y: 344, width: 16, height: 22, fill: '#c99a7a' }, P.reflectWin); el('circle', { cx: 1240, cy: 318, r: 26, fill: '#c99a7a' }, P.reflectWin); el('path', { d: 'M1214 316Q1216 288 1240 288Q1266 288 1266 314Q1252 300 1236 302Q1222 304 1214 316Z', fill: '#2b2622' }, P.reflectWin);
        el('path', { d: 'M420 230h220v240h-220z M530 230v240 M420 350h220', fill: 'none', stroke: '#f3ece0', 'stroke-width': 8 }, g);
        el('rect', { x: 1180, y: 240, width: 120, height: 180, rx: 6, fill: '#b9c9d2' }, g); el('path', { d: 'M1196 300L1236 256M1200 340L1262 272', stroke: '#e8f0f4', 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
        P.reflect = el('g', { opacity: 0 }, g); el('path', { d: 'M1196 420Q1200 370 1240 362Q1280 370 1284 420Z', fill: '#7d8a96' }, P.reflect); el('rect', { x: 1232, y: 344, width: 16, height: 22, fill: '#c99a7a' }, P.reflect); el('circle', { cx: 1240, cy: 318, r: 26, fill: '#c99a7a' }, P.reflect); el('path', { d: 'M1214 316Q1216 288 1240 288Q1266 288 1266 314Q1252 300 1236 302Q1222 304 1214 316Z', fill: '#2b2622' }, P.reflect);
        el('rect', { x: 1180, y: 240, width: 120, height: 180, rx: 6, fill: 'none', stroke: '#8f6f4a', 'stroke-width': 7 }, g);
        // The doorway on the right wall opens onto a dark hall.
        el('path', { d: 'M1480 249L1590 227L1590 790L1480 680Z', fill: '#11161c' }, g); el('path', { d: 'M1480 680L1480 249L1590 227L1590 790', fill: 'none', stroke: '#f3ece0', 'stroke-width': 6 }, g);
        P.hall = el('path', { d: 'M1480 680L1590 790L1590 600L1480 560Z', fill: '#fff3cc', opacity: 0 }, g);
        el('ellipse', { cx: 790, cy: 750, rx: 270, ry: 46, fill: '#3a3350' }, g); el('ellipse', { cx: 790, cy: 750, rx: 230, ry: 36, fill: 'none', stroke: '#4c4466', 'stroke-width': 4 }, g);
        // Lamp light: a cone under the shade and a pool on the floor; the chair's shadow falls away from the lamp.
        P.pool = el('ellipse', { cx: 300, cy: 750, rx: 200, ry: 30, fill: '#ffe9a8', opacity: 0 }, g);
        P.cone = el('path', { d: 'M240 340L360 340L480 748L120 748Z', fill: '#ffe9a8', opacity: 0 }, g);
        // The shadow is the chair and reader's own outline, projected from the lamp onto the wall (f is how far behind them the wall is).
        const L = [300, 346], f = 1.2, cp = el('clipPath', { id: 'roomWall' }, defs); el('rect', { x: 160, y: 150, width: 1280, height: 490 }, cp);
        P.shadow = el('g', { opacity: 0, 'clip-path': 'url(#roomWall)' }, g); const sg = el('g', { transform: `translate(${L[0]} ${L[1]}) scale(${f}) translate(${-L[0]} ${-L[1]})`, fill: '#000000' }, P.shadow);
        el('rect', { x: 1046, y: 548, width: 62, height: 196, rx: 16 }, sg); el('rect', { x: 922, y: 628, width: 182, height: 116, rx: 12 }, sg); el('circle', { cx: 1010, cy: 494, r: 28 }, sg); el('path', { d: 'M986 520Q1010 508 1036 522L1046 640L978 640Z' }, sg); el('path', { d: 'M960 600L1000 590L1004 612L962 620Z' }, sg);
        P.floorShade = el('ellipse', { cx: 1120, cy: 752, rx: 150, ry: 16, fill: '#000000', opacity: 0 }, g);
        const top = [1010, 466], far = [L[0] + (top[0] - L[0]) * f, L[1] + (top[1] - L[1]) * f]; P.edge = el('path', { d: `M300 346L${far[0].toFixed(1)} ${far[1].toFixed(1)}`, fill: 'none', stroke: '#fff3cc', 'stroke-width': 3, 'stroke-dasharray': '10 12', opacity: 0 }, g);
        el('ellipse', { cx: 300, cy: 744, rx: 46, ry: 9, fill: '#3b3838' }, g); el('rect', { x: 296, y: 360, width: 8, height: 384, fill: '#4a4545' }, g);
        P.bulb = el('circle', { cx: 300, cy: 346, r: 13, fill: '#fff6d8' }, g); P.fil = el('path', { d: 'M292 346l4 -5l4 5l4 -5l4 5', fill: 'none', stroke: '#c9a46a', 'stroke-width': 2 }, g);
        el('path', { d: 'M264 270L336 270L360 338L240 338Z', fill: '#f6e3b4' }, g); el('path', { d: 'M240 338L360 338', stroke: '#e2c98f', 'stroke-width': 4 }, g);
        // Armchair, side on, facing the lamp. Its arm is in front of the reader.
        el('rect', { x: 1046, y: 548, width: 62, height: 196, rx: 16, fill: '#6d4c41' }, g); el('rect', { x: 922, y: 652, width: 176, height: 52, rx: 12, fill: '#7d5a4c' }, g); el('rect', { x: 930, y: 700, width: 168, height: 44, fill: '#664437' }, g);
        el('rect', { x: 932, y: 742, width: 12, height: 10, fill: '#3b2a22' }, g); el('rect', { x: 1086, y: 742, width: 12, height: 10, fill: '#3b2a22' }, g);
        el('rect', { x: 916, y: 628, width: 188, height: 30, rx: 12, fill: '#86604f' }, P.fg);
        P.book = el('path', { d: 'M962 608L988 618L1014 608L1014 622L988 632L962 622Z', fill: '#f7f2e6', stroke: '#8a7a64', 'stroke-width': 2 }, P.fg);
        el('rect', { x: -800, y: -600, width: 3200, height: 2100, fill: 'url(#roomGlow)' }, P.fg);
        P.many = el('g', {}, g); const r = rng('photons'), surf = [[610, 120], [860, 290], [560, 780], [790, 748], [1240, 330], [938, 616], [200, 500], [1400, 400], [1100, 200], [400, 700]];
        P.paths = []; for (let i = 0; i < 40; i++) { const a = surf[Math.floor(r() * surf.length)], c = surf[Math.floor(r() * surf.length)], j = () => (r() - .5) * 160; P.paths.push(`M300 346L${a[0] + j()} ${a[1] + j() * .4}L${c[0] + j()} ${c[1] + j() * .4}`); }
        P.dark = el('rect', { x: -800, y: -600, width: 3200, height: 2100, fill: '#05080c', opacity: .85 }, P.fg);
      },
      update(P, t, u, st) {
        const on = c01((t - .9) / .12);
        P.dark.setAttribute('opacity', (.85 * (1 - on)).toFixed(2)); P.cone.setAttribute('opacity', (.2 * on).toFixed(2)); P.pool.setAttribute('opacity', (.3 * on).toFixed(2)); P.shadow.setAttribute('opacity', ((.1 + .18 * (st.block || 0)) * on).toFixed(2)); P.floorShade.setAttribute('opacity', ((.14 + .1 * (st.block || 0)) * on).toFixed(2)); P.edge.setAttribute('opacity', (.8 * (st.block || 0)).toFixed(2)); P.reflect.setAttribute('opacity', (.85 * (st.reflectAt === 'mirror' ? st.reflect || 0 : 0)).toFixed(2)); P.reflectWin.setAttribute('opacity', (.55 * (st.reflectAt === 'window' ? st.reflect || 0 : 0)).toFixed(2));
        P.fil.setAttribute('stroke', ST ? ST.paint(on ? '#ff9d3b' : '#c9a46a') : on ? '#ff9d3b' : '#c9a46a'); P.bulb.setAttribute('fill', ST ? ST.paint(on ? '#fffbe8' : '#d9d2bf') : on ? '#fffbe8' : '#d9d2bf'); P.hall.setAttribute('opacity', (.12 * on).toFixed(2));
        // At the end, many more bits of light show what one did: the room is full of them, all the time.
        while (P.many.firstChild) P.many.firstChild.remove(); if (st.close > 0) P.paths.forEach((d, i) => el('path', { d, fill: 'none', stroke: '#fff3cc', 'stroke-width': 2, opacity: (.5 * c01(st.close * 2 - i / 40)).toFixed(2) }, P.many));
      }
    },
    sunlight: {
      title: 'Sun, rain and you', things: ['light'], states: ['beam', 'bend', 'split', 'bounce', 'exit', 'arc'], source: [200, 150],
      places: { sun: [236, 176, 700], air: [640, 280, 900], drop: [1024, 364, 120], back: [1061, 388, 110], out: [1026, 397, 120], eye: [548, 560, 760], arc: [900, 420, 1500] },
      viewer: { at: 'eye', x: 540, y: 652, scale: 96, yaw: 90, always: true },
      draw(g, P) {
        el('rect', { x: -800, y: -600, width: 3200, height: 2100, fill: C.skyLow }, g); el('rect', { x: 760, y: -600, width: 1700, height: 1300, fill: C.skyStorm }, g);
        const sun = el('g', { transform: 'translate(200 150)' }, g); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; el('path', { d: `M${Math.cos(a) * 80} ${Math.sin(a) * 80}L${Math.cos(a + .08) * 108} ${Math.sin(a + .08) * 108}L${Math.cos(a - .08) * 108} ${Math.sin(a - .08) * 108}Z`, fill: C.sunRay }, sun); }
        el('circle', { r: 66, fill: C.sun }, sun);
        P.rain = el('g', {}, g); const r = rng('rain'); P.drops = []; for (let i = 0; i < 160; i++) P.drops.push([800 + r() * 900, -300 + r() * 1000, .6 + r() * .6]);
        P.arc = el('g', { opacity: 0 }, g); ['#e5484d', '#f08c2e', '#f2cf3c', '#59b25a', '#3d8fd8', '#6b5bd2'].forEach((c, i) => el('path', { d: `M${560 + i * 14} 660A${440 - i * 14} ${440 - i * 14} 0 0 1 ${1440 - i * 14} 660`, fill: 'none', stroke: c, 'stroke-width': 14, opacity: .9 }, P.arc));
        el('rect', { x: -800, y: 650, width: 3200, height: 400, fill: C.land }, g); el('rect', { x: -800, y: 700, width: 3200, height: 350, fill: C.landDark }, g);
        // One raindrop is ours: drawn big enough that the camera can go inside it.
        P.big = el('circle', { cx: 1040, cy: 380, r: 22, fill: C.water, opacity: .82 }, g); el('circle', { cx: 1034, cy: 373, r: 5, fill: C.waterLight, opacity: .8 }, g);
      },
      update(P, t, u, st) {
        while (P.rain.firstChild) P.rain.firstChild.remove();
        P.drops.forEach(([x, y, s]) => { const yy = ((y + t * 520 * s) % 1000) - 300; if (Math.abs(x - 1040) < 40 && Math.abs(yy - 380) < 40) return; el('path', { d: `M${x} ${yy}l-3 ${18 * s}`, stroke: '#cfe3f0', 'stroke-width': 2.4, opacity: .7 }, P.rain); });
        P.arc.setAttribute('opacity', st.arc.toFixed(2));
      }
    }
  };

  // ---- What the thing can be at each stop. Each state draws the one thing plus whatever around it shows the change.
  // r is its size in the world, so a droplet is tiny next to the sea and the camera has to come close to see it.
  const STATES = {
    water: {
      liquid: { r: 7, sound: 'drip', draw(fx, p, s) { s.heat = 1; ring(fx, p, 7, s); } },
      vapour: { r: 6, sound: 'whoosh', draw(fx, p, s) { s.heat = 1; wisps(fx, p, s); el('circle', { cx: p[0], cy: p[1], r: 7, fill: C.vapour, opacity: .55 }, fx); el('circle', { cx: p[0], cy: p[1], r: 3.5, fill: C.vapour, opacity: .9 }, fx); marker(fx, p, 13, s); } },
      droplet: { r: 4, sound: 'tick', draw(fx, p, s) { specks(fx, p, s); const j = ease(c01(s.k / .45)), dx = mix(46, .4, j), dy = mix(-30, .6, j); if (s.k < .45) { el('circle', { cx: p[0], cy: p[1], r: 7, fill: C.vapour, opacity: .55 }, fx); el('circle', { cx: p[0], cy: p[1], r: 3.5, fill: C.vapour, opacity: .9 }, fx); el('circle', { cx: p[0] + dx, cy: p[1] + dy, r: 1.8, fill: C.dust }, fx); marker(fx, p, 13, s); return; } const g = ease(c01((s.k - .45) / .25)); el('circle', { cx: p[0], cy: p[1], r: mix(3, 5, g), fill: C.water }, fx); el('circle', { cx: p[0] + .4, cy: p[1] + .6, r: 1.6, fill: C.dust }, fx); el('circle', { cx: p[0] - 1.6, cy: p[1] - 1.8, r: 1.2, fill: C.waterLight }, fx); marker(fx, p, 11, s); } },
      cloud: { r: 4, sound: 'swell', draw(fx, p, s) { cloudAt(fx, s.place, s.grow, s.storm, s); el('circle', { cx: p[0], cy: p[1], r: 5, fill: C.water }, fx); marker(fx, p, 11, s); } },
      merge: { r: 6, sound: 'drip', draw(fx, p, s) { s.storm = Math.max(s.storm, s.k); cloudAt(fx, s.place, 1, s.storm, s); const n = 6, rr = 5 + 5 * s.k; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 1, d = mix(60, 0, c01(s.k * 1.25 - i * .12)); if (d > 1) el('circle', { cx: p[0] + Math.cos(a) * d, cy: p[1] + Math.sin(a) * d * .7, r: 4, fill: C.water }, fx); } el('circle', { cx: p[0], cy: p[1], r: rr, fill: C.water }, fx); el('circle', { cx: p[0] - rr * .35, cy: p[1] - rr * .35, r: rr * .25, fill: C.waterLight }, fx); marker(fx, p, rr + 6, s); } },
      fall: { r: 10, sound: 'whoosh', draw(fx, p, s) { s.storm = 1; cloudAt(fx, s.prevPlace || s.place, 1, 1, s); rainAround(fx, s); tear(fx, p, 10, s.dir); el('path', { d: `M${p[0]} ${p[1] - 18}l0 -40`, stroke: C.water, 'stroke-width': 2, opacity: .35 }, fx); marker(fx, p, 18, s); } },
      land: { r: 8, sound: 'drip', draw(fx, p, s) { s.storm = Math.max(.6, 1 - s.k * .4); rainAround(fx, s); const run = s.k, q = [p[0], p[1] + run * 34]; el('path', { d: `M${p[0]} ${p[1]}L${q[0] + Math.sin(run * 9) * 1.5} ${q[1]}`, stroke: C.waterLight, 'stroke-width': 3, opacity: .7, 'stroke-linecap': 'round' }, fx); tear(fx, q, 7, 1); if (run < .25) el('circle', { cx: p[0], cy: p[1], r: 6 + run * 50, fill: 'none', stroke: C.waterLight, 'stroke-width': 2, opacity: 1 - run * 4 }, fx); marker(fx, q, 14, s); s.held = q; } },
      flow: { r: 7, sound: 'drip', draw(fx, p, s) { el('circle', { cx: p[0], cy: p[1], r: 7, fill: C.water }, fx); marker(fx, p, 14, s); } },
      ice: { r: 7, sound: 'chime', draw(fx, p, s) { snow(fx, p, 9); marker(fx, p, 16, s); } }
    },
    // Light draws as a ray; a state can add what happens where it arrives. "end" means the light stops existing there.
    light: {
      glow: { ray: true, sound: 'swell', draw(fx, p, s) { const f = 1 + .12 * Math.sin(s.t * 9); el('circle', { cx: p[0], cy: p[1], r: 24 * f, fill: '#ffd27a', opacity: .35 }, fx); el('circle', { cx: p[0], cy: p[1], r: 10, fill: '#fffbe8', opacity: .9 }, fx); } },
      beam: { ray: true, sound: 'swell', color: '#fffbe8' },
      bend: { ray: true, sound: 'tick', color: '#fffbe8' },
      split: { ray: true, split: true, sound: 'chime' },
      // A matt surface sends light off in any direction; the faint fan shows where else it could have gone.
      scatter: { ray: true, sound: 'tick', draw(fx, p, s, n) { const base = n === null || n === undefined ? null : n * Math.PI / 180, L = s.cam.w * .13, a0 = c01(s.k * 3) * (1 - c01((s.k - .5) * 2)); for (let i = 0; i < 13; i++) { const a = base === null ? i / 13 * Math.PI * 2 : base + (i / 12 - .5) * Math.PI * .92; if (s.rayEdge) el('path', { d: `M${p[0]} ${p[1]}L${p[0] + Math.cos(a) * L} ${p[1] + Math.sin(a) * L}`, stroke: s.rayEdge, 'stroke-width': Math.max(2, s.cam.w / 330), 'stroke-dasharray': `${(s.cam.w / 200).toFixed(1)} ${(s.cam.w / 160).toFixed(1)}`, opacity: (.35 * a0).toFixed(2) }, fx); el('path', { d: `M${p[0]} ${p[1]}L${p[0] + Math.cos(a) * L} ${p[1] + Math.sin(a) * L}`, stroke: '#fff3cc', 'stroke-width': Math.max(1, s.cam.w / 700), 'stroke-dasharray': `${(s.cam.w / 200).toFixed(1)} ${(s.cam.w / 160).toFixed(1)}`, opacity: (.55 * a0).toFixed(2) }, fx); } el('circle', { cx: p[0], cy: p[1], r: s.cam.w / 60 * (.5 + c01(s.k * 2)), fill: 'none', stroke: '#fff3cc', 'stroke-width': s.cam.w / 500, opacity: (.8 * (1 - c01(s.k * 1.6))).toFixed(2) }, fx); } },
      bounce: { ray: true, split: true, sound: 'tick', draw(fx, p, s) { const r = s.cam.w / 50 * (1 - c01(s.k * 1.5)); if (r > 0) el('path', { d: `M${p[0] - r} ${p[1]}L${p[0] + r} ${p[1]}M${p[0]} ${p[1] - r}L${p[0]} ${p[1] + r}`, stroke: '#ffffff', 'stroke-width': s.cam.w / 400, 'stroke-linecap': 'round' }, fx); } },
      // Soaked up: the light is gone, and the spot is a little warmer.
      absorb: { ray: true, end: true, sound: 'tick', draw(fx, p, s) { const k = c01(s.k * 1.4); el('circle', { cx: p[0], cy: p[1], r: s.cam.w / 40 * (.4 + k), fill: '#f2a65a', opacity: (.45 * (1 - k * .6)).toFixed(2) }, fx); for (let i = 0; i < 3; i++) { const x = p[0] + (i - 1) * s.cam.w / 45, d = []; for (let j = 0; j <= 6; j++) d.push((j ? 'L' : 'M') + (x + Math.sin(s.t * 3 + j + i) * s.cam.w / 300).toFixed(1) + ' ' + (p[1] - s.cam.w / 80 - j * s.cam.w / 90 * k).toFixed(1)); el('path', { d: d.join(''), fill: 'none', stroke: '#f2a65a', 'stroke-width': s.cam.w / 500, opacity: (.8 * k).toFixed(2) }, fx); } } },
      // Something solid stops it. Behind that thing, where light like ours can't reach, is the shadow.
      block: { ray: true, end: true, sound: 'tick', draw(fx, p, s) { const k = c01(s.k * 1.5), r = s.cam.w / 45 * (.5 + k); el('circle', { cx: p[0], cy: p[1], r, fill: 'none', stroke: '#3b2a22', 'stroke-width': s.cam.w / 350, opacity: (.7 * (1 - k)).toFixed(2) }, fx); } },
      pass: { ray: true, sound: 'chime', draw(fx, p, s) { el('circle', { cx: p[0], cy: p[1], r: s.cam.w / 70, fill: '#ffffff', opacity: (.6 * (1 - c01(s.k * 2))).toFixed(2) }, fx); } },
      see: { ray: true, end: true, sound: 'chime', draw(fx, p, s) { const k = c01(s.k * 1.2); el('circle', { cx: p[0], cy: p[1], r: s.cam.w / 60 * (.4 + k * 1.6), fill: 'none', stroke: '#ffffff', 'stroke-width': s.cam.w / 450, opacity: (.9 * (1 - k)).toFixed(2) }, fx); } },
      exit: { ray: true, split: true, sound: 'chime' },
      arc: { ray: true, split: true, sound: 'swell', arc: true }
    },
    // Heat is a warm glowing bit. A gas carrying it is a pale bubble around it, so you can see what moves it.
    heat: {
      made: { sound: 'swell', draw(fx, p, s) { const b = c01(s.k * 1.5); el('circle', { cx: p[0], cy: p[1], r: 8 + 28 * b, fill: 'none', stroke: '#f2a65a', 'stroke-width': 3, opacity: (1 - b).toFixed(2) }, fx); heatDot(fx, p, 1, 1.2); heatLines(fx, p, s, 1); marker(fx, p, 19, s); } },
      // Heat passes through metal as shaking: each atom jostles the next one.
      conduct: { sound: 'tick', draw(fx, p, s) { for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) { if (!ix && !iy) continue; el('circle', { cx: p[0] + ix * 12 + Math.sin(s.t * 31 + ix * 2 + iy) * 1.6, cy: p[1] + iy * 12 + Math.cos(s.t * 29 + iy * 3 + ix) * 1.6, r: 2.4, fill: '#7d8388' }, fx); } heatDot(fx, [p[0] + Math.sin(s.t * 47) * 1.4, p[1]], 1, 1); marker(fx, p, 21, s); } },
      // Through a poor conductor (wood, plastic) heat only creeps a little way in the same time: partial is how far along it gets.
      slow: { sound: 'tick', partial: .28, draw(fx, p, s) { for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) { if (!ix && !iy) continue; el('circle', { cx: p[0] + ix * 12 + Math.sin(s.t * 6 + ix * 2 + iy) * .6, cy: p[1] + iy * 12 + Math.cos(s.t * 5 + iy * 3 + ix) * .6, r: 2.4, fill: '#8a6a4a' }, fx); } heatDot(fx, p, .8, .6); marker(fx, p, 21, s); } },
      carry: { sound: 'whoosh', draw(fx, p, s) { bubble(fx, p, 13, '#cfe4f1'); heatDot(fx, p, .7, 1); marker(fx, p, 21, s); } },
      soak: { sound: 'tick', draw(fx, p, s) { const g = ease(c01(s.k * 1.4)); bubble(fx, p, mix(30, 13, g), '#cfe4f1', mix(.25, .9, g)); heatDot(fx, p, mix(1, .7, g), 1); marker(fx, p, 21, s); } },
      squeeze: { sound: 'tick', draw(fx, p, s) { const g = ease(c01(s.k * 1.3)), r = mix(13, 9, g); [-1, 1].forEach(d => el('rect', { x: p[0] + d * (r + 5) - 3, y: p[1] - r - 3, width: 6, height: 2 * r + 6, rx: 2, fill: '#d9dde0', stroke: '#2b2b2b', 'stroke-width': 1.2 }, fx)); bubble(fx, p, r, mixHex('#cfe4f1', '#f6c7a5', g)); heatDot(fx, p, mix(.7, .85, g), 1 + g * .6); marker(fx, p, 23, s); } },
      release: { sound: 'whoosh', draw(fx, p, s) { const g = ease(c01(s.k * 1.3)), q = [p[0], p[1] - 24 * g]; if (s.carried) bubble(fx, p, 11, mixHex('#f6c7a5', '#cfe4f1', g)); heatDot(fx, q, .85, 1); heatLines(fx, q, s, g); marker(fx, q, 20, s); } },
      // Infrared: invisible light that warms what it lands on, drawn as faint rings going out.
      radiate: { sound: 'swell', draw(fx, p, s) { for (let i = 0; i < 3; i++) { const ph = (s.t * .8 + i / 3) % 1; el('circle', { cx: p[0], cy: p[1], r: 10 + ph * 44, fill: 'none', stroke: '#e5484d', 'stroke-width': 2.4, 'stroke-dasharray': '4 6', opacity: (.8 * (1 - ph)).toFixed(2) }, fx); } heatDot(fx, p, 1, 1); marker(fx, p, 19, s); } },
      store: { sound: 'tick', draw(fx, p, s) { heatDot(fx, p, 1, .7 + .3 * Math.sin(s.t * 3)); marker(fx, p, 19, s); } },
      // Warming a solid makes it swell; two metals that swell by different amounts bend. Brackets push outward.
      expand: { sound: 'tick', draw(fx, p, s) { const g = ease(c01(s.k * 1.4)), d = 11 + 7 * g; [-1, 1].forEach(k => el('path', { d: `M${p[0] + k * d} ${p[1] - 8}q${k * 4} 8 0 16`, fill: 'none', stroke: '#7a2a12', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: (.4 + .6 * g).toFixed(2) }, fx)); heatDot(fx, p, .85, 1); marker(fx, p, 21, s); } },
      // Spread into the room: one warm bit becomes many faint ones, and is gone into the air.
      spread: { end: true, sound: 'whoosh', draw(fx, p, s) { const g = ease(c01(s.k * 1.2)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .3; heatDot(fx, [p[0] + Math.cos(a) * (3 + 36 * g), p[1] + Math.sin(a) * (3 + 30 * g) - 10 * g], .45, 1, 1 - .8 * g); } marker(fx, p, 19, { mark: s.mark * (1 - g) }); } }
    },
    // Electric power is a small spark that runs along wires and is used up where it does its job.
    power: {
      supply: { sound: 'tick', draw(fx, p, s) { const ph = (s.t * 1.4) % 1; el('circle', { cx: p[0], cy: p[1], r: 8 + 22 * ph, fill: 'none', stroke: '#d9a400', 'stroke-width': 2.2, opacity: (1 - ph).toFixed(2) }, fx); spark(fx, p, s); marker(fx, p, 16, s); } },
      wire: { sound: 'tick', draw(fx, p, s) { spark(fx, p, s); marker(fx, p, 16, s); } },
      switch: { sound: 'tick', draw(fx, p, s) { const g = ease(c01(s.k * 2)), a = mix(-.9, 0, g), o = [p[0] - 9, p[1] - 15]; el('path', { d: `M${o[0] - 3} ${o[1]}h24`, stroke: '#4a4f55', 'stroke-width': 2.2, opacity: .8 }, fx); el('path', { d: `M${o[0]} ${o[1]}l${(Math.cos(a) * 18).toFixed(1)} ${(Math.sin(a) * 18).toFixed(1)}`, stroke: '#2b2b2b', 'stroke-width': 3, 'stroke-linecap': 'round' }, fx); spark(fx, p, s); marker(fx, p, 16, s); } },
      spin: { end: true, sound: 'swell', draw(fx, p, s) { const g = c01(s.k * 1.5); for (let i = 0; i < 4; i++) { const a = s.t * 12 * g + i * Math.PI / 2; el('path', { d: `M${p[0]} ${p[1]}l${(Math.cos(a) * 17).toFixed(1)} ${(Math.sin(a) * 17).toFixed(1)}`, stroke: '#d9a400', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: (.4 + .6 * g).toFixed(2) }, fx); } spark(fx, p, s, 1 - g); marker(fx, p, 22, s); } },
      // A switch opens: the two contacts part and the power stops.
      cut: { end: true, sound: 'tick', draw(fx, p, s) { const g = ease(c01(s.k * 2)), gap = 2 + 9 * g; [-1, 1].forEach(k => el('path', { d: `M${p[0] + k * gap} ${p[1] - 10}v20`, stroke: '#2b2b2b', 'stroke-width': 3, 'stroke-linecap': 'round' }, fx)); spark(fx, p, s, 1 - g); marker(fx, p, 18, s); } },
      warm: { end: true, sound: 'swell', draw(fx, p, s) { const g = ease(c01(s.k * 1.3)); spark(fx, p, s, 1 - g); heatDot(fx, p, .4 + .6 * g, 1, g); marker(fx, p, 18, s); } }
    }
  };
  // Water's kitchen states share the water drawing helpers.
  Object.assign(STATES.water, {
    boil: { r: 6, sound: 'swell', draw(fx, p, s) { for (let i = 0; i < 6; i++) { const ph = (s.t * .9 + i / 6) % 1; el('circle', { cx: p[0] - 18 + i * 7 + Math.sin(s.t * 4 + i) * 2, cy: p[1] + 16 - ph * 40, r: 1.6 + ph * 2.4, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.4, opacity: (1 - ph * .7).toFixed(2) }, fx); } el('circle', { cx: p[0] + Math.sin(s.t * 13) * 1.2, cy: p[1], r: 6, fill: C.water, stroke: '#ffffff', 'stroke-width': 1.2 }, fx); marker(fx, p, 14, s); } },
    condense: { r: 5, sound: 'drip', draw(fx, p, s) { const g = ease(c01(s.k * 1.6)), q = [p[0], p[1] + 12 * ease(c01((s.k - .55) * 2.2))]; if (g < 1) el('circle', { cx: p[0], cy: p[1], r: 6, fill: C.vapour, stroke: '#8a9aa6', 'stroke-width': 1, opacity: (1 - g).toFixed(2) }, fx); if (g > 0) tear(fx, q, 2.5 + 2 * g, 1); marker(fx, q, 13, s); } }
  });
  // Small drawing helpers shared by the states.
  function marker(fx, p, r, s) { el('circle', { cx: p[0], cy: p[1], r, fill: 'none', stroke: s.ring || C.accent, 'stroke-width': 2.2, opacity: s.mark }, fx); }
  function ring(fx, p, r, s) { el('ellipse', { cx: p[0], cy: p[1] + 1, rx: r + 2, ry: 3, fill: C.waterLight, opacity: .8 }, fx); marker(fx, p, r + 7, s); }
  // Over the sea, wisps rise from the water surface; indoors (local) they rise from just under the thing itself.
  function wisps(fx, p, s) { const loc = s.wispLocal; for (let i = 0; i < 7; i++) { const x0 = loc ? p[0] - 42 + i * 14 + Math.sin(i * 3.1) * 4 : p[0] - 150 + i * 46 + Math.sin(i * 3.1) * 20, y0 = loc ? p[1] + 36 : 650, h = loc ? 50 + (i % 3) * 18 : 120 + (i % 3) * 50, ph = s.t * 1.6 + i; if (loc) { const d = []; for (let j = 0; j <= 8; j++) { const y = y0 - j / 8 * h - ((s.t * 16 + i * 12) % 16); d.push((j ? 'L' : 'M') + (x0 + Math.sin(ph + j * .7) * 4).toFixed(1) + ' ' + y.toFixed(1)); } el('path', { d: d.join(''), fill: 'none', stroke: '#8a9aa6', 'stroke-width': 3.4, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round', opacity: .35 }, fx); el('path', { d: d.join(''), fill: 'none', stroke: C.vapour, 'stroke-width': 2, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round', opacity: .8 }, fx); continue; } const d = []; for (let j = 0; j <= 8; j++) { const y = y0 - j / 8 * h - ((s.t * 40 + i * 30) % 40); d.push((j ? 'L' : 'M') + (x0 + Math.sin(ph + j * .7) * 10).toFixed(1) + ' ' + y.toFixed(1)); } el('path', { d: d.join(''), fill: 'none', stroke: C.vapour, 'stroke-width': 3, 'stroke-dasharray': '2 9', 'stroke-linecap': 'round', opacity: .55 }, fx); } }
  function specks(fx, p, s) { const r = rng('dust'); for (let i = 0; i < 26; i++) { const x = p[0] - 220 + r() * 440, y = p[1] - 130 + r() * 260; el('circle', { cx: x + Math.sin(s.t + i) * 4, cy: y + Math.cos(s.t * .8 + i) * 3, r: 1.4 + r(), fill: C.dust, opacity: .55 }, fx); } }
  function cloudAt(fx, pl, grow, storm, s) { if (!pl || grow <= 0) return; const [cx, cy] = pl, k = ease(c01(grow)), f = storm > .3 ? C.storm : C.cloud, sh = storm > .3 ? C.stormShade : C.cloudShade, r = rng('cloud'); const g = el('g', { transform: `translate(${cx} ${cy}) scale(${(.3 + .7 * k).toFixed(3)})`, opacity: k.toFixed(2) }, fx); [[-170, 30, 70], [-90, -10, 96], [10, -40, 118], [120, -6, 92], [200, 30, 64], [40, 30, 90]].forEach(([x, y, rr]) => el('circle', { cx: x, cy: y + 10, r: rr, fill: sh }, g)); [[-170, 22, 66], [-90, -18, 92], [10, -48, 114], [120, -14, 88], [200, 22, 60], [40, 22, 86]].forEach(([x, y, rr]) => el('circle', { cx: x, cy: y, r: rr, fill: f }, g)); el('rect', { x: -236, y: 20, width: 500, height: 70, fill: f }, g); for (let i = 0; i < 70; i++) el('circle', { cx: -220 + r() * 460, cy: -90 + r() * 170, r: 2.2, fill: C.water, opacity: .35 }, g); }
  function rainAround(fx, s) { const r = rng('streaks'); for (let i = 0; i < 60; i++) { const x = s.cam.x - s.cam.w / 2 + r() * s.cam.w, y0 = s.cam.y - s.cam.w * .3 + r() * s.cam.w * .6, y = y0 + ((s.t * 620 + r() * 600) % (s.cam.w * .6)) - s.cam.w * .3; el('path', { d: `M${x.toFixed(1)} ${y.toFixed(1)}l-2 ${(s.cam.w * .03).toFixed(1)}`, stroke: '#d4e6f2', 'stroke-width': Math.max(1.2, s.cam.w / 500), opacity: .65 }, fx); } }
  function snowAround(fx, s) { const r = rng('flakes'); for (let i = 0; i < 70; i++) { const x0 = s.cam.x - s.cam.w / 2 + r() * s.cam.w, y0 = r() * s.cam.w * .6, y = s.cam.y - s.cam.w * .3 + ((y0 + s.t * s.cam.w * .05) % (s.cam.w * .6)), x = x0 + Math.sin(s.t * 1.1 + i) * s.cam.w * .01; el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: Math.max(1, s.cam.w / 420), fill: '#ffffff', opacity: .85 }, fx); } }
  function tear(fx, p, r, dir) { const [x, y] = p; el('path', { d: `M${x} ${y - r * 1.7}Q${x + r} ${y - r * .4} ${x + r} ${y + r * .2}A${r} ${r} 0 1 1 ${x - r} ${y + r * .2}Q${x - r} ${y - r * .4} ${x} ${y - r * 1.7}Z`, fill: C.water }, fx); el('circle', { cx: x - r * .35, cy: y, r: r * .26, fill: C.waterLight }, fx); }
  // A crystal has a blue edge so it still reads against white cloud and snow.
  function snow(fx, p, r) { [['#5f8fb0', 4.4], ['#ffffff', 2.2]].forEach(([c, w]) => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; el('path', { d: `M${p[0]} ${p[1]}l${Math.cos(a) * r} ${Math.sin(a) * r}`, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }, fx); } }); }
  const hexRGB = h => { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixHex = (a, b, u) => { const x = hexRGB(a), y = hexRGB(b); return '#' + x.map((v, i) => Math.round(mix(v, y[i], c01(u))).toString(16).padStart(2, '0')).join(''); };
  // Heat: a red core with a warm halo and a dark edge, so it reads on pale walls and dark metal alike.
  function heatDot(fx, p, sc, br, op) { op = op === undefined ? 1 : op; el('circle', { cx: p[0], cy: p[1], r: 13 * sc, fill: '#f2a65a', opacity: (.42 * Math.min(1.6, br) * op).toFixed(2) }, fx); el('circle', { cx: p[0], cy: p[1], r: 6 * sc, fill: '#e5484d', stroke: '#7a2a12', 'stroke-width': 1.4 * sc, opacity: op.toFixed(2) }, fx); }
  function heatLines(fx, p, s, a) { for (let i = 0; i < 3; i++) { const x = p[0] + (i - 1) * 9, d = []; for (let j = 0; j <= 5; j++) d.push((j ? 'L' : 'M') + (x + Math.sin(s.t * 4 + j + i) * 2.2).toFixed(1) + ' ' + (p[1] - 16 - j * 5).toFixed(1)); el('path', { d: d.join(''), fill: 'none', stroke: '#e5484d', 'stroke-width': 1.8, 'stroke-linecap': 'round', opacity: (.75 * a).toFixed(2) }, fx); } }
  function bubble(fx, p, r, fill, op) { el('circle', { cx: p[0], cy: p[1], r, fill, stroke: '#5f8fb0', 'stroke-width': 1.6, opacity: (op === undefined ? .9 : op).toFixed(2) }, fx); }
  // Power: a yellow spark with a dark edge and little flickers round it.
  function spark(fx, p, s, op) { op = op === undefined ? 1 : op; if (op <= 0) return; for (let i = 0; i < 3; i++) { const a = s.t * 7 + i * 2.1, x = p[0] + Math.cos(a) * 9, y = p[1] + Math.sin(a) * 9; el('path', { d: `M${x.toFixed(1)} ${y.toFixed(1)}l3 -3l-2 0l3 -3`, fill: 'none', stroke: '#d9a400', 'stroke-width': 1.6, opacity: (op * (.5 + .5 * Math.sin(s.t * 31 + i))).toFixed(2) }, fx); } el('circle', { cx: p[0], cy: p[1], r: 5, fill: '#ffe066', stroke: '#6b4e00', 'stroke-width': 1.5, opacity: op.toFixed(2) }, fx); }
  // How each thing looks as a plain dot: in the ending, and for the many others like it.
  const DOT = { water: (fx, p, sc, op) => el('circle', { cx: p[0], cy: p[1], r: 7 * sc, fill: C.water, opacity: op }, fx), heat: (fx, p, sc, op) => heatDot(fx, p, sc, 1, op), power: (fx, p, sc, op) => spark(fx, p, { t: 0 }, op) };

  // Light travels as a growing ray through its stops instead of a moving dot, and splits into colours where the steps say.
  const SPECTRUM = ['#e5484d', '#f08c2e', '#f2cf3c', '#59b25a', '#3d8fd8', '#6b5bd2'];
  function drawRay(fx, pts, upto, splitAt, s) {
    const seg = []; for (let i = 1; i < pts.length; i++) seg.push([pts[i - 1], pts[i]]);
    seg.forEach(([a, b], i) => { const u = c01(upto - i); if (u <= 0) return; const e = [mix(a[0], b[0], u), mix(a[1], b[1], u)];
      if ((splitAt === null || i < splitAt) && s.rayEdge) el('path', { d: `M${a[0]} ${a[1]}L${e[0]} ${e[1]}`, stroke: s.rayEdge, 'stroke-width': Math.max(3, s.cam.w / 150), 'stroke-linecap': 'round', opacity: .45 }, fx);
      if (splitAt === null || i < splitAt) el('path', { d: `M${a[0]} ${a[1]}L${e[0]} ${e[1]}`, stroke: s.rayColor || '#fffbe8', 'stroke-width': Math.max(1.6, s.cam.w / 260), 'stroke-linecap': 'round', opacity: .95 }, fx);
      else SPECTRUM.forEach((c, j) => { const spread = (j - 2.5) * (i - splitAt + 1) * .9, nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1, off = spread * u / L * 1; const o0 = (j - 2.5) * (i - splitAt) * .9; el('path', { d: `M${a[0] + nx / L * o0} ${a[1] + ny / L * o0}L${e[0] + nx * off} ${e[1] + ny * off}`, stroke: c, 'stroke-width': Math.max(.8, s.cam.w / 520), opacity: .95 }, fx); }); });
  }

  // ---- Places written as data. A place file holds only shapes, colours, spots and rules: nothing in it runs.
  // A seed picks the details (time of day, colours, what's on the shelves), so the same question can look different
  // each time while every spot stays exactly where the story needs it.
  const zigzag = ([xa, xb, y0, y1, step]) => { const p = []; let left = false; for (let y = y0; y >= y1 - 1e-6; y -= step) { p.push(`L${left ? xa : xb} ${y}L${left ? xb : xa} ${y}`); left = !left; } return p.join(''); };
  const pathD = v => Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : x && x.zigzag ? zigzag(x.zigzag) : '').join('') : String(v);
  function pickLook(D, seed, force) {
    const tok = Object.assign({}, D.tokens || {}), pick = {};
    Object.entries(D.choose || {}).forEach(([k, opts]) => {
      const r = rng(seed + ':' + k), keys = Array.isArray(opts) ? opts.map((_, i) => i) : Object.keys(opts);
      let key = keys[Math.floor(r() * keys.length)]; if (force && force[k] !== undefined && (Array.isArray(opts) ? opts[+force[k]] !== undefined : opts[force[k]])) key = Array.isArray(opts) ? +force[k] : force[k];
      const v = opts[key]; if (v && typeof v === 'object') { Object.assign(tok, v); pick[k] = Array.isArray(opts) ? key : key; } else { tok[k] = v; pick[k] = v; }
    });
    return { tok, pick };
  }
  function drawShape(g, s, ctx) {
    if (s.if && !Object.entries(s.if).every(([k, v]) => [].concat(v).map(String).includes(String(ctx.pick[k])))) return;
    const col = v => typeof v === 'string' && v[0] === '@' ? (ctx.tok[v.slice(1)] !== undefined ? ctx.tok[v.slice(1)] : '#ff00ff') : v;
    const a = { fill: s.fill !== undefined ? col(s.fill) : s.stroke ? 'none' : '#000000' };
    if (s.stroke) { a.stroke = col(s.stroke); a['stroke-width'] = s.width || 2; } if (s.cap) a['stroke-linecap'] = s.cap; if (s.join) a['stroke-linejoin'] = s.join; if (s.dash) a['stroke-dasharray'] = s.dash; if (s.opacity !== undefined) a.opacity = s.opacity; if (s.rx) a.rx = s.rx;
    let n = null;
    if (s.rect) n = el('rect', Object.assign({ x: s.rect[0], y: s.rect[1], width: s.rect[2], height: s.rect[3] }, a), g);
    else if (s.circle) n = el('circle', Object.assign({ cx: s.circle[0], cy: s.circle[1], r: s.circle[2] }, a), g);
    else if (s.ellipse) n = el('ellipse', Object.assign({ cx: s.ellipse[0], cy: s.ellipse[1], rx: s.ellipse[2], ry: s.ellipse[3] }, a), g);
    else if (s.path) n = el('path', Object.assign({ d: pathD(s.path) }, a), g);
    else if (s.tiles) { const [x, y, w, h, dx, dy] = s.tiles, pat = col(s.pattern || 'grid'), d = []; if (pat === 'plain') return; for (let yy = y; yy <= y + h + 1e-6; yy += dy) d.push(`M${x} ${yy}h${w}`); let r = 0; for (let yy = y; yy < y + h - 1e-6; yy += dy, r++) { const off = pat === 'brick' && r % 2 ? dx / 2 : 0; for (let xx = x + off; xx <= x + w; xx += dx) d.push(`M${xx} ${yy}v${Math.min(dy, y + h - yy)}`); } n = el('path', { d: d.join(''), fill: 'none', stroke: col(s.stroke || '#000000'), 'stroke-width': s.width || 1.5, opacity: s.opacity !== undefined ? s.opacity : 1 }, g); }
    else if (s.group) { n = el('g', s.opacity !== undefined ? { opacity: s.opacity } : {}, g); s.group.forEach(c => drawShape(n, c, ctx)); }
    else if (s.prop) {
      // A slot gets one of the props its kit allows, without repeating a prop already placed.
      const kit = (ctx.D.kits || {})[s.prop] || [], r = rng(ctx.seed + ':' + s.prop + ':' + s.at.join(',')), used = ctx.used[s.prop] = ctx.used[s.prop] || [];
      const free = kit.filter(k => k === 'none' || !used.includes(k)), v = (free.length ? free : kit)[Math.floor(r() * (free.length || kit.length))]; used.push(v);
      n = el('g', { transform: `translate(${s.at[0]} ${s.at[1]})${s.scale ? ` scale(${s.scale})` : ''}` }, g); ((ctx.D.props || {})[v] || []).forEach(c => drawShape(n, c, ctx));
    }
    if (n && s.name) { ctx.P.named[s.name] = n; ctx.P.init[s.name] = { fill: n.getAttribute('fill'), stroke: n.getAttribute('stroke'), opacity: n.getAttribute('opacity') }; }
  }
  // How far a rule has been switched on by the story so far: 0 before its stop, rising there, and held after if it stays.
  function ruleLevel(rule, st) {
    const stops = st.stops || [], base = rule.always || 0, when = rule.when || (rule.at || rule.as ? [{ at: rule.at, as: rule.as }] : null);
    if (!when) return rule.always !== undefined ? rule.always : 1;
    const hit = s => !!s && when.some(w => (!w.at || [].concat(w.at).includes(s.at)) && (!w.as || [].concat(w.as).includes(s.as)));
    const i = stops.findIndex(hit); if (i < 0) return base; const stay = rule.stay !== false; let v = 0;
    if (st.inClose) v = stay ? 1 : 0; else if (st.idx > i) v = stay ? 1 : (hit(stops[st.idx]) ? c01(st.k * 2) : 0); else if (st.idx === i) v = c01(st.k * 2);
    return Math.max(base, v);
  }
  // The moving parts a place file can ask for. Each is one small, fixed animation.
  const FX = {
    steam(g, f, t, v) { for (let i = 0; i < (f.n || 4); i++) { const ph = (t * .5 + i / (f.n || 4)) % 1, x0 = f.x + (i - ((f.n || 4) - 1) / 2) * (f.w || 9), d = []; for (let j = 0; j <= 6; j++) d.push((j ? 'L' : 'M') + (x0 + Math.sin(t * 2 + i + j * .8) * 4).toFixed(1) + ' ' + (f.y - ph * (f.h || 70) - j * 7).toFixed(1)); const o = v * .8 * Math.sin(Math.PI * ph); el('path', { d: d.join(''), fill: 'none', stroke: '#8a9aa6', 'stroke-width': (f.size || 3) + 2, 'stroke-linecap': 'round', opacity: (o * .3).toFixed(2) }, g); el('path', { d: d.join(''), fill: 'none', stroke: '#ffffff', 'stroke-width': f.size || 3, 'stroke-linecap': 'round', opacity: o.toFixed(2) }, g); } },
    waves(g, f, t, v) { const [x, y, w, h] = f.box; for (let i = 0; i < (f.n || 3); i++) { const xx = x + (i + .5) * w / (f.n || 3), d = []; for (let j = 0; j <= 10; j++) d.push((j ? 'L' : 'M') + (xx + Math.sin(t * 3 + j * .9 + i * 2) * 4).toFixed(1) + ' ' + (y + h - j / 10 * h).toFixed(1)); el('path', { d: d.join(''), fill: 'none', stroke: f.color || '#e5484d', 'stroke-width': f.size || 2.4, 'stroke-dasharray': '10 8', 'stroke-dashoffset': (t * 30).toFixed(1), 'stroke-linecap': 'round', opacity: (v * .8).toFixed(2) }, g); } },
    flow(g, f, t, v, P) { [].concat(f.along).forEach(nm => { const n = P.named[nm]; if (!n) return; el('path', { d: n.getAttribute('d'), fill: 'none', stroke: f.color || '#ffffff', 'stroke-width': f.size || 2, 'stroke-dasharray': f.dash || '4 12', 'stroke-dashoffset': (-t * (f.speed || 30)).toFixed(1), 'stroke-linecap': 'round', opacity: (v * .9).toFixed(2) }, g); }); },
    drift(g, f, t, v) { const [x, y, w, h] = f.box, r = rng('drift' + x + y); for (let i = 0; i < (f.n || 16); i++) { const px = x + r() * w, py = y + ((r() * h + t * (f.dy || 10)) % h + h) % h; el('circle', { cx: (px + Math.sin(t + i) * 3).toFixed(1), cy: py.toFixed(1), r: f.size || 2.2, fill: f.color || '#ffffff', opacity: (v * .7 * Math.sin(Math.PI * (py - y) / h)).toFixed(2) }, g); } },
    bubbles(g, f, t, v) { const [x, y, w, h] = f.box; for (let i = 0; i < (f.n || 9); i++) { const ph = (t * .8 + i / (f.n || 9)) % 1; el('circle', { cx: (x + ((i * 37) % w) + Math.sin(t * 5 + i) * 1.5).toFixed(1), cy: (y + h - ph * h).toFixed(1), r: (1.2 + ph * 2).toFixed(1), fill: 'none', stroke: '#ffffff', 'stroke-width': 1.3, opacity: (v * (1 - ph * .6)).toFixed(2) }, g); } },
    hum(g, f, t, v) { [-1, 1].forEach(d => [0, 1].forEach(k => el('path', { d: `M${f.x + d * (f.w + 6 + k * 7)} ${f.y - 10}q${d * 5} 10 0 20`, fill: 'none', stroke: f.color || '#4a4f55', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: (v * (.4 + .6 * Math.abs(Math.sin(t * 18 + k)))).toFixed(2) }, g))); },
    drips(g, f, t, v) { const ph = (t * 1.3) % 1; if (v > 0) tear(g, [f.x, f.y + ph * (f.len || 40)], 3, 1); }
  };
  function addPlace(name, D) {
    const set = { title: D.title, things: D.things, states: D.states, places: D.places, viewer: D.viewer, routes: D.routes || {}, events: D.events, many: !!D.many, heroFront: D.heroFront !== false, wispLocal: true, meanings: D.meanings, data: D };
    set.draw = (g, P) => {
      const { tok, pick } = pickLook(D, String(P.look || 'look'), P.force), ctx = { D, P, tok, pick, seed: String(P.look || 'look'), used: {} };
      P.named = {}; P.init = {}; P.pick = pick; P.ground = typeof D.ground === 'string' && D.ground[0] === '@' ? tok[D.ground.slice(1)] : D.ground; (D.layers || []).forEach(s => drawShape(g, s, ctx)); P.fxg = el('g', {}, g); (D.front || []).forEach(s => drawShape(P.fg, s, ctx));
    };
    set.update = (P, t, u, st) => {
      const lvl = r => st.lanes ? Math.max(...st.lanes.map(l => ruleLevel(r, Object.assign({}, st, { stops: l })))) : ruleLevel(r, st);
      (D.react || []).forEach(r => { const n = P.named[r.name]; if (!n) return; const v = lvl(r), attr = r.attr || 'opacity', from = r.from === 'now' ? n.getAttribute(attr) : r.from !== undefined ? r.from : P.init[r.name][attr]; if (typeof r.to === 'number') n.setAttribute(attr, mix(from === null || from === undefined ? 1 : +from, r.to, v).toFixed(3)); else if (from) n.setAttribute(attr, mixHex(from, ST ? ST.paint(r.to) : r.to, v)); });
      while (P.fxg.firstChild) P.fxg.firstChild.remove();
      (D.fx || []).forEach(f => { if (f.if && !Object.entries(f.if).every(([k, v]) => [].concat(v).map(String).includes(String(P.pick[k])))) return; const v = lvl(f); if (v > .01 && FX[f.kind]) FX[f.kind](P.fxg, f, t, v, P); });
    };
    SETS[name] = set; SPOT[name] = D.spots || {}; return set;
  }
  const allowedStates = (s, t) => Array.isArray(s.states) ? s.states : s.states && s.states[t] ? s.states[t] : Object.keys(STATES[t] || {});
  // Names a model might use for a thing we already have.
  const ALIAS = { electricity: 'power', current: 'power', electric: 'power', warmth: 'heat', steam: 'water', vapour: 'water' };

  // ---- Compare two. Two things go through the same place at the same time, beat by beat, each with its own
  // ring colour, label and trail, and the camera keeps both in shot. A model sends the same kind of stops, in two lanes.
  function createCompare(layers, spec) {
    const { back, front, people } = layers, set = SETS[spec.set] || SETS.weather, notes = [];
    if (!SETS[spec.set]) notes.push('no place called ' + spec.set + ', used weather');
    const thingOf = n => { const k = String(n || '').toLowerCase().trim(); return STATES[k] ? k : ALIAS[k] && STATES[ALIAS[k]] ? ALIAS[k] : null; };
    const base = thingOf(spec.thing) || (set.things ? set.things[0] : 'water'); if (!thingOf(spec.thing)) notes.push('no thing called ' + spec.thing + ', used ' + base);
    const RING = [C.accent, '#2a9d8f'], LANE = ['#ef9f27', '#2a9d8f'];
    const lanes = ['a', 'b'].map((key, li) => { const m = spec[key] && typeof spec[key] === 'object' ? spec[key] : { name: spec[key] }; const th = thingOf(m.thing) || base; if (set.things && !set.things.includes(th)) notes.push(set.title + ' does not show ' + th); return { key, li, name: String(m.name || (li ? 'Second' : 'First')), thing: th, S: STATES[th], ring: RING[li] }; });
    // Each beat has an entry per lane. A lane entry the place can't show keeps that lane where it was, and is written down.
    const raw = (Array.isArray(spec.stops) ? spec.stops : []).slice(0, 7), beatsIn = [];
    raw.forEach((s, i) => { const e = lanes.map(L => { const x = s && s[L.key] || {}; const okAt = set.places[x.at], okAs = L.S[x.as] && allowedStates(set, L.thing).includes(x.as); if (x.at !== undefined || x.as !== undefined) { if (!okAt) notes.push(L.name + ': no spot called ' + x.at); if (!okAs) notes.push(L.name + ': ' + L.thing + ' cannot be ' + x.as + ' here'); } return okAt && okAs ? { at: x.at, as: x.as, label: x.label || '' } : null; }); beatsIn.push({ say: s && s.say, e }); });
    lanes.forEach(L => { let prev = null, ended = false; const first = beatsIn.find(b => b.e[L.li]); beatsIn.forEach(b => { let x = b.e[L.li]; if (ended) x = Object.assign({}, prev, { gone: true, label: '' }); else if (!x) x = prev ? Object.assign({}, prev, { stay: true, label: '' }) : first ? Object.assign({}, first.e[L.li], { label: '' }) : null; if (x && !x.gone && L.S[x.as] && L.S[x.as].end) ended = true; b.e[L.li] = x; prev = x; }); });
    const beatsOk = beatsIn.filter(b => b.e[0] && b.e[1]); if (beatsOk.length < beatsIn.length) notes.push('dropped ' + (beatsIn.length - beatsOk.length) + ' beats with nothing to show');
    back.innerHTML = ''; front.innerHTML = ''; const sty = styleUp(layers);
    const world = el('g', sty && sty.piece ? { filter: sty.piece } : {}, back), P = { fg: el('g', {}, front), look: spec.look || spec.seed || 'look', force: spec.force }; set.draw(world, P);
    const trails = lanes.map(L => el('path', { fill: 'none', stroke: LANE[L.li], 'stroke-width': 3, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round', opacity: 0 }, back));
    const fxF = el('g', {}, front), font = '"Avenir Next","Futura","Helvetica Neue",-apple-system,sans-serif';
    const callouts = bare(() => lanes.map(L => { const g = el('g', { opacity: 0, class: 'sk-no' }, front); return { g, lead: el('path', { fill: 'none', stroke: '#ffffff', 'stroke-width': 1.5 }, g), pill: el('rect', { rx: 6, fill: C.ink, opacity: .86 }, g), dot: el('circle', { fill: LANE[L.li] }, g), word: el('text', { fill: C.label, 'font-family': font, 'font-weight': 600 }, g) }; }));
    const endText = bare(() => el('text', { 'text-anchor': 'middle', fill: '#ffffff', stroke: C.ink, 'stroke-opacity': .55, 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'font-family': font, 'font-weight': 700, opacity: 0 }, front));
    const voice = spec.voice || [], OPEN = 1.6, beats = []; let t = OPEN;
    beatsOk.forEach((s, i) => { const said = voice[i] || Math.max(2.4, String(s.say || '').split(/\s+/).length / 2.6), d = Math.max(3.4, said + .9); beats.push({ s, i, t0: t, t1: t + d, travel: i === 0 ? 0 : Math.min(1.7, d * .42) }); t += d; });
    const close = { t0: t, t1: t + Math.max(4.2, (voice[beatsOk.length] || 3) + 1.2) }, END = close.t1;
    // Where each lane really is at each beat: a partial state (heat creeping through wood) stops part way along its route.
    const L2 = lanes.map(L => { const st = beatsOk.map(b => b.e[L.li]), rest = [], routes = []; st.forEach((x, i) => { const spot = set.places[x.at].slice(0, 2), from = i ? rest[i - 1] : spot; let w = i && set.routes ? set.routes[st[i - 1].at + '>' + x.at] : null, rev = false; if (i && !w && set.routes && set.routes[x.at + '>' + st[i - 1].at]) { w = set.routes[x.at + '>' + st[i - 1].at]; rev = true; } const pts = [from].concat(w ? (rev ? w.slice().reverse() : w) : [], [spot]), Ls = [0]; for (let j = 1; j < pts.length; j++) Ls.push(Ls[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); routes.push({ pts, Ls }); const part = x.stay ? 0 : L.S[x.as] && L.S[x.as].partial; rest.push(part !== undefined && part !== null ? along(routes[i], part) : x.stay ? from : spot); }); return { stops: st, rest, routes }; });
    // Two things at the same spot sit a little apart, so neither hides the other.
    L2[0].rest.forEach((p, i) => { const q = L2[1].rest[i]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 10) { const nxt = li => { for (let j = i + 1; j < L2[li].stops.length; j++) { const s = set.places[L2[li].stops[j].at]; if (Math.hypot(s[0] - p[0], s[1] - p[1]) > 10) return s[0]; } return p[0] + (li ? 1 : -1); }, d = nxt(0) <= nxt(1) ? 1 : -1; L2[0].rest[i] = [p[0] - 18 * d, p[1]]; L2[1].rest[i] = [q[0] + 18 * d, q[1]]; [0, 1].forEach(li => { const r = L2[li].routes[i]; r.pts[r.pts.length - 1] = L2[li].rest[i].slice(); const nx = L2[li].routes[i + 1]; if (nx) nx.pts[0] = L2[li].rest[i].slice(); }); } });
    L2.forEach(Q => Q.routes.forEach(r => { r.Ls = [0]; for (let j = 1; j < r.pts.length; j++) r.Ls.push(r.Ls[j - 1] + Math.hypot(r.pts[j][0] - r.pts[j - 1][0], r.pts[j][1] - r.pts[j - 1][1])); }));
    function along(r, u) { const d = u * r.Ls[r.Ls.length - 1]; let j = 1; while (j < r.Ls.length - 1 && r.Ls[j] < d) j++; const f = c01((d - r.Ls[j - 1]) / ((r.Ls[j] - r.Ls[j - 1]) || 1)); return [mix(r.pts[j - 1][0], r.pts[j][0], f), mix(r.pts[j - 1][1], r.pts[j][1], f)]; }
    const beatAt = tt => { let b = beats[0]; for (const x of beats) if (tt >= x.t0) b = x; return b; };
    // Far apart, a shared shot would make both tiny, so the film cuts between them: each beat shows the first, then the second, close up.
    const far = beatsOk.some((_, i) => Math.hypot(L2[0].rest[i][0] - L2[1].rest[i][0], L2[0].rest[i][1] - L2[1].rest[i][1]) > 480);
    const half = b => (b.t1 - b.t0) / 2, startOf = (b, li) => b.t0 + (far && li === 1 ? half(b) : 0), travelOf = b => far ? Math.min(b.travel, half(b) * .7) : b.travel, focusAt = tt => { const b = beatAt(tt); return b && tt >= b.t0 + half(b) ? 1 : 0; };
    const heroAt = (li, tt) => { const Q = L2[li]; if (!beats.length) return [800, 450]; const b = beatAt(tt); if (tt < b.t0 || !b.i) return Q.rest[0]; if (tt < startOf(b, li)) return Q.rest[b.i - 1]; const x = Q.stops[b.i], end = Q.rest[b.i], start = Q.rest[b.i - 1]; if (x.stay || x.gone) return end; const tv = travelOf(b), u = tv ? easeIO(c01((tt - startOf(b, li)) / tv)) : 1, r = Q.routes[b.i], part = L2[li] && lanes[li].S[x.as] && lanes[li].S[x.as].partial; return along(r, (part !== undefined && part !== null ? part : 1) * u); };
    const widthAt = i => Math.max(...lanes.map(L => set.places[L2[L.li].stops[i].at][2]));
    const frame = (pa, pb, w0) => { const cx = (pa[0] + pb[0]) / 2, cy = (pa[1] + pb[1]) / 2, w = Math.max(w0, Math.abs(pa[0] - pb[0]) * 2.1 + 120, Math.abs(pa[1] - pb[1]) * 2.1 * 16 / 9 + 120); return { x: cx, y: cy, w: Math.min(1640, w) }; };
    const rawCam = tt => { if (!beats.length || tt < OPEN * .6) return { x: 800, y: 450, w: 1600 }; if (tt >= close.t0) { const u = easeIO(c01((tt - close.t0) / 2.2)), a = frame(heroAt(0, close.t0), heroAt(1, close.t0), widthAt(beats.length - 1)), z = closeBox(); return { x: mix(a.x, z.x, u), y: mix(a.y, z.y, u), w: Math.exp(mix(Math.log(a.w), Math.log(z.w), u)) }; } const b = beatAt(tt); if (far) { const li = focusAt(tt), p = heroAt(li, tt); return { x: p[0], y: p[1] - set.places[L2[li].stops[b.i].at][2] * .05, w: set.places[L2[li].stops[b.i].at][2] * 1.15 }; } const f = frame(heroAt(0, tt), heroAt(1, tt), Math.exp(mix(Math.log(widthAt(Math.max(0, b.i - 1))), Math.log(widthAt(b.i)), b.travel ? easeIO(c01((tt - b.t0) / b.travel)) : 1))); return { x: f.x, y: f.y - f.w * .05, w: f.w }; };
    const trailPts = lanes.map(L => { const q = []; for (let tt = OPEN; tt < close.t0; tt += .08) q.push(heroAt(L.li, tt)); return q; });
    // The ending stays on the two routes side by side, wide enough to see both whole, rather than the whole place.
    let box = null; const closeBox = () => { if (box) return box; const all = trailPts[0].concat(trailPts[1]); if (!all.length) return (box = { x: 800, y: 430, w: 1640 }); const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return (box = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 20, w: Math.min(1640, Math.max(620, (x1 - x0) * 1.7 + 200, ((y1 - y0) * 1.7 + 200) * 16 / 9)) }); };
    const dt = 1 / 30, N = Math.ceil(END / dt) + 2, cams = []; for (let i = 0; i < N; i++) cams.push(rawCam(i * dt));
    const A = 1 - Math.exp(-dt / .32); ['x', 'y'].forEach(k => { for (let i = 1; i < N; i++) cams[i][k] = cams[i - 1][k] + (cams[i][k] - cams[i - 1][k]) * A; for (let i = N - 2; i >= 0; i--) cams[i][k] = cams[i + 1][k] + (cams[i][k] - cams[i + 1][k]) * A; });
    for (let i = 1; i < N; i++) cams[i].w = Math.exp(Math.log(cams[i - 1].w) + (Math.log(cams[i].w) - Math.log(cams[i - 1].w)) * A); for (let i = N - 2; i >= 0; i--) cams[i].w = Math.exp(Math.log(cams[i + 1].w) + (Math.log(cams[i].w) - Math.log(cams[i + 1].w)) * A);
    const camAt = tt => { const f = c01(tt / END) * (N - 2), i = Math.floor(f), u = f - i, a = cams[i], b = cams[i + 1]; return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), w: mix(a.w, b.w, u) }; };
    const V = set.viewer, person = people && V && layers.dressFor ? { dress: Object.assign(layers.dressFor(V.who || 'kid', spec.seed || 'rain'), { hat: 'none', extra: 'none' }, V.kid ? { height: .7 } : {}), lead: true, x: V.x, y: V.y, order: .4, scale: V.scale } : null;
    const events = (set.events || []).map(e => Object.assign({}, e)); beats.forEach(b => { const x = b.s.e[0], st = lanes[0].S[x.as]; if (st && st.sound && !x.stay && !x.gone) events.push({ t: b.t0 + b.travel * .6 + .1, k: st.sound, a: .6, pan: ((L2[0].rest[b.i][0] / 1600) * 2 - 1) * .7 }); });
    const label = (b, li) => b.s.e[li].label;
    return {
      end: END, notes, stops: beatsOk, lanes: lanes.map(L => L.name), events,
      chapters: [['Starting out', 0]].concat(beats.map(b => [label(b, 0) && label(b, 1) ? label(b, 0) + ' / ' + label(b, 1) : (label(b, 0) || label(b, 1) || 'Next'), b.t0])).concat([['Side by side', close.t0]]),
      voiceAt: beats.map(b => b.t0 + .25).concat([close.t0 + .3]),
      sayAt(tt) { if (tt >= close.t0) return spec.closing || ''; const b = beatAt(tt); return b && tt >= b.t0 ? String(b.s.say || '') : ''; },
      check() { return { seconds: +END.toFixed(1), stops: beatsOk.length, notes }; },
      draw(tt) {
        ST = sty; KEEP = false; if (ST) { ST.use(); ST.size(); }
        const cam = camAt(tt), b = beats.length ? beatAt(tt) : null, inClose = tt >= close.t0, k = b ? c01((tt - b.t0 - b.travel) / Math.max(.4, b.t1 - b.t0 - b.travel)) : 0, idx = b ? b.i : 0;
        const st = { t: tt, k, cam, close: inClose ? c01((tt - close.t0 - .6) / 2.4) : 0, mark: inClose ? .9 : 1, idx, inClose, stops: L2[0].stops, lanes: L2.map(q => q.stops.map(x => x.stay || x.gone ? { at: null, as: null } : x)), wispLocal: !!set.wispLocal, storm: 0, heat: .3, grow: 0, arc: 0 };
        while (fxF.firstChild) fxF.firstChild.remove(); if (set.update) set.update(P, tt, k, st);
        KEEP = true;
        lanes.forEach(L => { const x = b ? L2[L.li].stops[idx] : null; if (!b || x.gone) return; const p = heroAt(L.li, tt), kL = far ? c01((tt - startOf(b, L.li) - travelOf(b)) / Math.max(.4, half(b) - travelOf(b))) : k, s = Object.assign({}, st, { k: kL, ring: L.ring, carried: idx > 0 && ['carry', 'soak', 'squeeze'].includes(L2[L.li].stops[idx - 1].as) }); if (inClose) { const q = trailPts[L.li][trailPts[L.li].length - 1] || p; if (!L.S[x.as].end) DOT[L.thing](fxF, q, 1, 1); marker(fxF, q, 14, s); } else { const travelling = travelOf(b) && tt < startOf(b, L.li) + travelOf(b) * .5 && idx > 0, prev = L2[L.li].stops[idx - 1]; (travelling && !x.stay ? L.S[prev.as] : L.S[x.as]).draw(fxF, p, s); } });
        trails.forEach((tr, li) => { if (inClose && trailPts[li].length > 1) { const u = c01((tt - close.t0 - .2) / 1.4), q = trailPts[li], n = Math.max(2, Math.floor(q.length * u)); tr.setAttribute('d', q.slice(0, n).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')); tr.setAttribute('opacity', .95); tr.setAttribute('stroke-width', (cam.w / 300).toFixed(2)); tr.setAttribute('stroke-dasharray', `${(cam.w / 400).toFixed(1)} ${(cam.w / 110).toFixed(1)}`); } else tr.setAttribute('opacity', 0); });
        KEEP = false;
        const W = cam.w, H = W * 9 / 16, vb = [cam.x - W / 2, cam.y - H / 2, W, H], vs = vb.map(v => v.toFixed(2)).join(' '); back.setAttribute('viewBox', vs); front.setAttribute('viewBox', vs);
        // Two callouts, each beside its own thing, pointing away from the other so they never sit on top of each other.
        const pa = heroAt(0, Math.min(tt, close.t0 - .01)), pb = heroAt(1, Math.min(tt, close.t0 - .01)), sc = W / 1600, fs = 26 * sc;
        callouts.forEach((c, li) => { const x = b ? L2[li].stops[idx] : null, txt = b && x && !x.gone ? (inClose ? lanes[li].name : lanes[li].name + (x.label ? ': ' + x.label : '')) : '', s0 = b ? startOf(b, li) : 0, s1 = b ? (far && li === 0 ? b.t0 + half(b) : b.t1) : 0, ca = !txt || (far && !inClose && focusAt(tt) !== li) ? 0 : inClose ? c01((tt - close.t0 - 1.6) / .6) : c01((tt - s0 - travelOf(b) - .1) / .4) * (1 - c01((tt - s1 + .35) / .3)); c.g.setAttribute('opacity', ca.toFixed(2)); if (!txt) return; const p = li ? pb : pa, o = li ? pa : pb, wd0 = txt.length * fs * .56 + 40 * sc; let left = far && !inClose ? false : p[0] < o[0] || (p[0] === o[0] && li === 0); if (!left && p[0] + 60 * sc + wd0 > vb[0] + vb[2] - 10 * sc) left = true; else if (left && p[0] - 60 * sc - wd0 < vb[0] + 10 * sc) left = false; const up = li === 0 || far ? -1 : (Math.abs(pa[1] - pb[1]) < 60 * sc ? 1 : -1), wd = wd0, ox = left ? p[0] - 60 * sc - wd : p[0] + 60 * sc, oy = p[1] + up * 64 * sc; c.word.textContent = txt; c.word.setAttribute('font-size', fs.toFixed(2)); c.word.setAttribute('x', (ox + 30 * sc).toFixed(2)); c.word.setAttribute('y', (oy + fs * .35).toFixed(2)); c.pill.setAttribute('x', ox.toFixed(2)); c.pill.setAttribute('y', (oy - fs * .75).toFixed(2)); c.pill.setAttribute('width', wd.toFixed(2)); c.pill.setAttribute('height', (fs * 1.5).toFixed(2)); c.dot.setAttribute('cx', (ox + 15 * sc).toFixed(2)); c.dot.setAttribute('cy', oy.toFixed(2)); c.dot.setAttribute('r', (7 * sc).toFixed(2)); c.lead.setAttribute('d', `M${(p[0] + (left ? -12 : 12) * sc).toFixed(2)} ${(p[1] + up * 12 * sc).toFixed(2)}L${(left ? ox + wd : ox).toFixed(2)} ${oy.toFixed(2)}`); c.lead.setAttribute('stroke-width', (2 * sc).toFixed(2)); });
        const eo = inClose ? c01((tt - close.t0 - 2.6) / .6) : 0; endText.textContent = spec.conclusion || ''; endText.setAttribute('opacity', eo.toFixed(2)); endText.setAttribute('font-size', (54 * W / 1600).toFixed(2)); endText.setAttribute('stroke-width', (7 * W / 1600).toFixed(2)); endText.setAttribute('x', cam.x.toFixed(1)); endText.setAttribute('y', (cam.y - H * .34).toFixed(1));
        if (people) { const ppl = []; if (person && b && V.always) { const at = L2[0].stops[idx].at, act = V.acts && !inClose ? V.acts[at] : null, ta = act ? c01((tt - b.t0) / .7) : 0; person.pose = { layers: act ? [{ name: V.pose || 'Idle_Loop', t: tt, w: 1 - ta }, { name: act.pose, t: Math.min(act.hold === undefined ? 1e9 : act.hold, Math.max(0, tt - b.t0) * (act.speed || 1)), w: ta }] : [{ name: V.pose || 'Idle_Loop', t: tt, w: 1 }], yaw: mix(V.yaw, act && act.yaw !== undefined ? act.yaw : V.yaw, ease(ta)) + (V.sway === undefined ? 14 : V.sway) * Math.sin(tt * .5) * (1 - ta), hp: V.hp === undefined ? 8 : V.hp, hy: V.hy === undefined ? 10 : V.hy }; ppl.push(person); } people.draw(vb, ppl, P.ground || C.room, V && V.clip ? { clip: V.clip } : undefined); }
        return cam;
      }
    };
  }

  function create(layers, spec) {
    if (spec && spec.story === 'compare') return createCompare(layers, spec);
    const { back, front, people } = layers;
    const set = SETS[spec.set] || SETS.weather, notes = [];
    // A name the engine doesn't know ("a beam of light") becomes the thing this set follows, and is written down.
    const named = String(spec.thing || '').toLowerCase().trim(), asked = STATES[named] ? named : ALIAS[named];
    const thing = asked && STATES[asked] ? asked : (set.things ? set.things[0] : 'water'), S = STATES[thing]; if (!STATES[named]) notes.push('no thing called ' + spec.thing + ', used ' + thing);
    if (!SETS[spec.set]) notes.push('no place called ' + spec.set + ', used weather');
    // Only stops the set and the thing can show are kept, and anything changed is written down.
    if (set.things && !set.things.includes(thing)) notes.push(set.title + ' does not show ' + thing);
    const stops = (Array.isArray(spec.stops) ? spec.stops : []).slice(0, 8).map(s => Object.assign({}, s)).filter(s => { const okAt = set.places[s.at], okAs = S[s.as] && allowedStates(set, thing).includes(s.as); if (!okAt) notes.push('no spot called ' + s.at + ' in ' + set.title); if (!okAs) notes.push(thing + ' cannot be ' + s.as + ' here'); return okAt && okAs; });
    // Light that is soaked up or seen is gone, so nothing can happen to it afterwards.
    const endAt = stops.findIndex(s => S[s.as] && S[s.as].end); if (endAt >= 0 && endAt < stops.length - 1) { notes.push('light ends at ' + stops[endAt].as + ', dropped ' + (stops.length - 1 - endAt) + ' later stops'); stops.length = endAt + 1; }
    back.innerHTML = ''; front.innerHTML = ''; const sty = styleUp(layers);
    const world = el('g', sty && sty.piece ? { filter: sty.piece } : {}, back), P = { fg: el('g', {}, front), look: spec.look || spec.seed || 'look', force: spec.force }; set.draw(world, P); const trail = el('path', { fill: 'none', stroke: C.accent, 'stroke-width': 3, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round', opacity: 0 }, back); const fx = el('g', {}, back);
    const fxF = el('g', {}, front), [callout, lead, pill, word, endText] = bare(() => { const callout = el('g', { opacity: 0, class: 'sk-no' }, front); return [callout, el('path', { fill: 'none', stroke: '#ffffff', 'stroke-width': 1.5 }, callout), el('rect', { rx: 6, fill: C.ink, opacity: .86 }, callout), el('text', { fill: C.label, 'font-family': '"Avenir Next","Futura","Helvetica Neue",-apple-system,sans-serif', 'font-weight': 600 }, callout), el('text', { 'text-anchor': 'middle', fill: '#ffffff', stroke: C.ink, 'stroke-opacity': .55, 'paint-order': 'stroke', 'stroke-linejoin': 'round','font-family': '"Avenir Next","Futura","Helvetica Neue",-apple-system,sans-serif', 'font-weight': 700, opacity: 0 }, front)]; });
    // Timing: each stop lasts as long as its line takes to say, plus a breath. The thing travels at the start of each stop.
    const voice = spec.voice || [], OPEN = 1.6, beats = []; let t = OPEN;
    stops.forEach((s, i) => { const said = voice[i] || Math.max(2.4, String(s.say || '').split(/\s+/).length / 2.6), d = Math.max(3.4, said + .9); beats.push({ s, i, t0: t, t1: t + d, travel: i === 0 ? 0 : Math.min(1.7, d * .42) }); t += d; });
    const close = { t0: t, t1: t + Math.max(4.2, (voice[stops.length] || 3) + 1.2) }; const END = close.t1;
    // Where each stop really is. A model names spots; the engine keeps physics straight, so vapour rises above
    // the water it came from (a puddle on a field, not the sea) instead of jumping to wherever "air" is drawn.
    const spots = stops.map(s => set.places[s.at].slice());
    stops.forEach((s, i) => { if (set.puddles && s.as === 'vapour' && i > 0 && stops[i - 1].as === 'liquid' && stops[i - 1].at !== 'sea') { const p = spots[i - 1]; spots[i] = [p[0] - 40, p[1] - 170, spots[i][2]]; } });
    const Vw = set.viewer, mirrorIdx = Vw && Vw.reflect ? stops.findIndex(s => Vw.reflect[s.at] && (s.as === 'bounce' || s.at === 'mirror')) : -1, reflector = mirrorIdx >= 0 ? stops[mirrorIdx].at : null;
    const turn = reflector && stops.some(s => s.at === 'eye' || s.at === 'face') ? Vw.reflect[reflector] : null, facesMirror = !!turn;
    if (turn) stops.forEach((s, i) => { if (turn.spots[s.at]) spots[i] = turn.spots[s.at].slice(); });
    // The shadow stands out when our light is stopped, or when we follow light into the shadow itself.
    const blockIdx = stops.findIndex(s => s.as === 'block' || s.at === 'shadow');
    const at = i => spots[i];
    const liquidIdx = stops.findIndex(s => s.as === 'liquid'), seaIdx = stops.findIndex(s => s.as === 'liquid' && s.at === 'sea'), puddleIdx = set.puddles && liquidIdx >= 0 && stops[liquidIdx].at !== 'sea' ? liquidIdx : -1;
    const lastAs = stops.length ? stops[stops.length - 1].as : '';
    // The path between stops bends a little, sideways for rising and falling, so nothing moves on a ruler line.
    // A place can say how a thing really gets from one spot to another (along a wire, through a pipe), and it goes that way.
    const routes = stops.map((s, i) => { if (!set.routes || i < 1) return null; const a = stops[i - 1].at, b = s.at; let w = set.routes[a + '>' + b], rev = false; if (!w && set.routes[b + '>' + a]) { w = set.routes[b + '>' + a]; rev = true; } if (!w) return null; const pts = [at(i - 1).slice(0, 2)].concat(rev ? w.slice().reverse() : w, [at(i).slice(0, 2)]), L = [0]; for (let j = 1; j < pts.length; j++) L.push(L[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); return { pts, L }; });
    const pathPoint = (i, u) => { if (routes[i]) { const { pts, L } = routes[i], d = u * L[L.length - 1]; let j = 1; while (j < L.length - 1 && L[j] < d) j++; const f = c01((d - L[j - 1]) / ((L[j] - L[j - 1]) || 1)); return [mix(pts[j - 1][0], pts[j][0], f), mix(pts[j - 1][1], pts[j][1], f)]; } const a = at(Math.max(0, i - 1)), b = at(i), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, bow = thing === 'light' ? 0 : Math.min(90, L * .18) * (i % 2 ? 1 : -1), cx = mx - dy / L * bow, cy = my + dx / L * bow, w = 1 - u; return [w * w * a[0] + 2 * w * u * cx + u * u * b[0], w * w * a[1] + 2 * w * u * cy + u * u * b[1]]; };
    const beatAt = tt => { let b = beats[0]; for (const x of beats) if (tt >= x.t0) b = x; return b; };
    const heroAt = tt => { if (!beats.length) return [800, 450]; const b = beatAt(tt); if (tt < b.t0) return at(0); const u = b.travel ? easeIO(c01((tt - b.t0) / b.travel)) : 1; const p = b.travel ? pathPoint(b.i, u) : at(b.i).slice(0, 2); const st = S[b.s.as]; const sway = st && st.r ? Math.sin(tt * 1.7 + b.i) * (b.s.as === 'vapour' ? 6 : b.s.as === 'cloud' || b.s.as === 'droplet' ? 2.5 : b.s.as === 'liquid' ? 1.4 : 0) : 0; return [p[0] + sway, p[1] + (b.s.as === 'liquid' ? Math.sin(tt * 1.8) * 2.4 : 0)]; };
    // The camera follows the thing. Wide at the start, close at each stop as the place says, and wide again at the end to show the whole trail.
    const rawCam = tt => { if (!beats.length || tt < OPEN * .6) return { x: 800, y: 450, w: 1600 }; if (tt >= close.t0) { const u = easeIO(c01((tt - close.t0) / 2.2)); const a = heroAt(close.t0); return { x: mix(a[0], 800, u), y: mix(a[1], 430, u), w: Math.exp(mix(Math.log(at(stops.length - 1)[2]), Math.log(1640), u)) }; } const b = beatAt(tt), p = heroAt(tt), wNow = at(b.i)[2], wPrev = at(Math.max(0, b.i - 1))[2]; const u = b.travel ? c01((tt - b.t0) / b.travel) : 1; const pull = b.travel ? Math.sin(Math.PI * u) * .35 : 0; const w = Math.exp(mix(Math.log(wPrev), Math.log(wNow), easeIO(u)) + pull); const settle = c01((tt - b.t0 - b.travel) / Math.max(.1, b.t1 - b.t0 - b.travel)); return { x: p[0], y: p[1] - w * .06, w: w * (1 - .06 * settle) }; };
    const dt = 1 / 30, N = Math.ceil(END / dt) + 2, cams = []; for (let i = 0; i < N; i++) cams.push(rawCam(i * dt));
    const A = 1 - Math.exp(-dt / .32); ['x', 'y'].forEach(k => { for (let i = 1; i < N; i++) cams[i][k] = cams[i - 1][k] + (cams[i][k] - cams[i - 1][k]) * A; for (let i = N - 2; i >= 0; i--) cams[i][k] = cams[i + 1][k] + (cams[i][k] - cams[i + 1][k]) * A; });
    for (let i = 1; i < N; i++) cams[i].w = Math.exp(Math.log(cams[i - 1].w) + (Math.log(cams[i].w) - Math.log(cams[i - 1].w)) * A); for (let i = N - 2; i >= 0; i--) cams[i].w = Math.exp(Math.log(cams[i + 1].w) + (Math.log(cams[i].w) - Math.log(cams[i + 1].w)) * A);
    const camAt = tt => { const f = c01(tt / END) * (N - 2), i = Math.floor(f), u = f - i, a = cams[i], b = cams[i + 1]; return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), w: mix(a.w, b.w, u) }; };
    // The trail is sampled once so the ending can draw where the thing has been.
    const trailPts = []; for (let tt = OPEN; tt < close.t0; tt += .08) trailPts.push(heroAt(tt));
    // The same route spaced evenly by distance, so the many others in the ending spread along it instead of bunching at stops.
    const evenPts = []; { const L = [0]; for (let i = 1; i < trailPts.length; i++) L.push(L[i - 1] + Math.hypot(trailPts[i][0] - trailPts[i - 1][0], trailPts[i][1] - trailPts[i - 1][1])); const tot = L[L.length - 1] || 1; let j = 1; for (let n = 0; n <= 200; n++) { const d = n / 200 * tot; while (j < L.length - 1 && L[j] < d) j++; const f = c01((d - L[j - 1]) / ((L[j] - L[j - 1]) || 1)); if (trailPts.length > 1) evenPts.push([mix(trailPts[j - 1][0], trailPts[j][0], f), mix(trailPts[j - 1][1], trailPts[j][1], f)]); } }
    // The way home starts where the thing actually ended, and is skipped when it has already come back by itself.
    const backPts = []; if (spec.loop && set.back && stops.length > 1 && stops[stops.length - 1].at !== stops[0].at) { const end = at(stops.length - 1); let j = 0, best = 1e9; set.back.forEach((q, n) => { const d = Math.hypot(q[0] - end[0], q[1] - end[1]); if (d < best) { best = d; j = n; } }); const pts = [end.slice(0, 2)].concat(set.back.slice(j)); for (let i = 1; i < pts.length; i++) for (let u = 0; u < 1; u += .1) backPts.push([mix(pts[i - 1][0], pts[i][0], u), mix(pts[i - 1][1], pts[i][1], u)]); }
    const backAt = u => backPts.length ? backPts[Math.min(backPts.length - 1, Math.floor(u * (backPts.length - 1)))] : null;
    const ray = thing === 'light' ? stops.map((_, i) => at(i).slice(0, 2)) : null, splitAt = ray ? stops.findIndex(s => s.as === 'split') : -1; // only splitting makes colours; a bounce by itself keeps light white
    // A child at the window sees the end of it, when the set has a window and the last stop is there.
    const V = set.viewer, kid = people && V && stops.length && (V.always || stops.some(x => x.at === V.at)) && layers.dressFor ? { dress: Object.assign(layers.dressFor(V.who || 'kid', spec.seed || 'rain'), { hat: 'none', extra: 'none' }, V.kid ? { height: .7 } : {}), lead: true, x: V.x, y: V.y, order: .4, scale: V.scale } : null;
    const events = (set.events || []).map(e => Object.assign({}, e)); beats.forEach(b => { const st = S[b.s.as]; if (st && st.sound) events.push({ t: b.t0 + b.travel * .6 + .1, k: st.sound, a: .6, pan: ((at(b.i)[0] / 1600) * 2 - 1) * .7 }); if (b.s.as === 'merge') [.5, 1.1, 1.7].forEach(d => events.push({ t: b.t0 + b.travel + d, k: 'drip', a: .45 })); });
    const api = {
      end: END, notes, stops, chapters: [['Starting out', 0]].concat(beats.map(b => [b.s.label || b.s.as, b.t0])).concat([['All together', close.t0]]), events,
      voiceAt: beats.map(b => b.t0 + .25).concat([close.t0 + .3]),
      sayAt(tt) { if (tt >= close.t0) return spec.closing || ''; const b = beatAt(tt); return tt >= b.t0 ? String(b.s.say || '') : ''; },
      check() { const cs = []; let still = 0, longest = 0, prev = camAt(0); for (let tt = .1; tt < END; tt += .1) { const c = camAt(tt), d = Math.hypot(c.x - prev.x, c.y - prev.y) / c.w + Math.abs(Math.log(c.w / prev.w)); if (d < .002) { still += .1; longest = Math.max(longest, still); } else still = 0; prev = c; } return { seconds: +END.toFixed(1), stops: stops.length, longestStill_s: +longest.toFixed(1), notes }; },
      draw(tt) {
        ST = sty; KEEP = false; if (ST) { ST.use(); ST.size(); }
        const cam = camAt(tt), b = beats.length ? beatAt(tt) : null, inClose = tt >= close.t0, k = b ? c01((tt - b.t0 - b.travel) / Math.max(.4, b.t1 - b.t0 - b.travel)) : 0;
        // Weather builds up and clears: the sky darkens only once rain is on its way.
        const idx = b ? b.i : 0, stormIdx = stops.findIndex(s => s.as === 'merge' || s.as === 'fall'), heatIdx = stops.findIndex(s => s.as === 'liquid' || s.as === 'vapour');
        const st = { t: tt, k, cam, close: inClose ? c01((tt - close.t0 - .6) / 2.4) : 0, mark: inClose ? .9 : 1, grow: 0, storm: stormIdx >= 0 && idx >= stormIdx ? (idx === stormIdx ? k : 1) * (inClose ? .4 : 1) : 0, heat: heatIdx >= 0 && idx <= heatIdx + 1 && !inClose ? 1 : .3, arc: 0, place: null, prevPlace: null, dir: 1 };
        st.idx = idx; st.inClose = inClose; st.stops = stops; st.wispLocal = !!set.wispLocal;
        // Heat that arrived inside a gas leaves that gas; heat that was simply sitting in something has no bubble round it.
        st.carried = !!b && b.i > 0 && ['carry', 'soak', 'squeeze'].includes(stops[b.i - 1].as);
        st.heatAt = stops.length ? at(liquidIdx >= 0 ? liquidIdx : 0) : null; st.icy = thing === 'water' && b && b.s.as === 'ice' && stops.slice(0, idx + 1).some(s => s.at === 'cloud' || s.as === 'cloud');
        // A cloud is drawn wherever the thing is said to be inside one, whatever state it is in there.
        const cloudIdx = stops.findIndex(s => s.as === 'cloud' || s.as === 'merge' || s.at === 'cloud'); if (cloudIdx >= 0 && b && idx >= cloudIdx) { st.place = at(cloudIdx); st.grow = idx === cloudIdx ? c01((tt - b.t0) / 2.2) : 1; }
        while (fx.firstChild) fx.firstChild.remove(); while (fxF.firstChild) fxF.firstChild.remove();
        if (set.update) set.update(P, tt, k, st);
        KEEP = true;
        if (thing === 'light' && ray) {
          // The ray starts at the set's light source, and its tip moves exactly as the camera and label expect.
          const src = set.source || [200, 150], pre = Math.hypot(src[0] - ray[0][0], src[1] - ray[0][1]) > 4 ? 1 : 0, pts = (pre ? [src] : []).concat(ray);
          const tu = b ? (b.travel ? easeIO(c01((tt - b.t0) / b.travel)) : 1) : 0, upto = b ? b.i - 1 + tu + pre : 0;
          st.rayColor = set.rayColor; st.rayEdge = set.rayEdge;
          if (b) drawRay(fx, pts, upto, splitAt >= 0 ? splitAt - 1 + pre : null, st);
          const n = Math.max(0, Math.min(pts.length - 1, Math.floor(upto))), tip = n >= pts.length - 1 ? pts[pts.length - 1] : [mix(pts[n][0], pts[n + 1][0], upto - n), mix(pts[n][1], pts[n + 1][1], upto - n)];
          const ended = b && S[b.s.as].end && tu >= 1, whole = splitAt < 0 || n < splitAt - 1 + pre;
          if (b && !inClose && tu >= 1 && S[b.s.as].draw) S[b.s.as].draw(fx, at(b.i), st, set.normals ? set.normals[b.s.at] : null);
          // One bit of light is the hero: a bright point at the tip, until it is soaked up or seen.
          if (b && whole && !inClose) { const fade = ended ? 1 - c01(k * 1.6) : 1, r = Math.max(3, cam.w / 170); if (fade > 0) { if (set.rayEdge) el('circle', { cx: tip[0], cy: tip[1], r: r * 1.35, fill: set.rayEdge, opacity: (.4 * fade).toFixed(2) }, fx); el('circle', { cx: tip[0], cy: tip[1], r, fill: set.rayColor || '#fffbe8', opacity: fade.toFixed(2) }, fx); marker(fx, tip, r * 2.6, { mark: fade }); } }
          // The shadow shows when our light is the one that was stopped; the reflection shows once light from the mirror reaches the eye.
          st.block = blockIdx >= 0 && b && (inClose || (b.i === blockIdx && tu >= 1)) ? (inClose ? 1 : c01(k * 2)) : 0;
          st.reflectAt = reflector; st.reflect = facesMirror && b && (inClose || (b.i > mirrorIdx && S[b.s.as].end && tu >= 1)) ? (inClose ? 1 : c01(k * 2)) : 0;
          st.arc = inClose ? c01((tt - close.t0) / 1.6) : 0; if (set.update) set.update(P, tt, k, st);
        }
        else if (b) {
          const p = heroAt(tt), state = S[b.s.as], prevSt = b.travel && tt < b.t0 + b.travel * .5 && b.i > 0 ? S[stops[b.i - 1].as] : state;
          if (st.place && (inClose || (b.s.as !== 'cloud' && b.s.as !== 'merge' && b.s.as !== 'fall'))) cloudAt(fx, st.place, st.grow, st.storm, st);
          // Water that starts on land is a puddle, and it shrinks as its water leaves.
          if (puddleIdx >= 0) { const sz = idx < puddleIdx + 1 ? 1 : idx === puddleIdx + 1 && !inClose ? 1 - .65 * c01((tt - b.t0) / Math.max(1, b.t1 - b.t0)) : .35, q = at(puddleIdx); el('ellipse', { cx: q[0], cy: q[1] + 3, rx: 46 * sz, ry: 7 * sz, fill: C.water, opacity: .9 }, fx); el('ellipse', { cx: q[0] - 10 * sz, cy: q[1] + 1, rx: 16 * sz, ry: 2 * sz, fill: C.waterLight, opacity: .7 }, fx); }
          // Sea water carries salt. The grains stay in the sea when the water leaves as vapour.
          if (seaIdx >= 0) { const q = at(seaIdx), r = rng('salt'); for (let n = 0; n < 9; n++) { const gx = q[0] - 30 + r() * 60, gy = q[1] + 2 + r() * 12 + Math.sin(tt * 1.6 + n) * 1.2; el('rect', { x: gx.toFixed(1), y: gy.toFixed(1), width: 2.6, height: 2.6, fill: '#f3efe6', opacity: .9, transform: `rotate(${(n * 37) % 90} ${gx.toFixed(1)} ${gy.toFixed(1)})` }, fx); } }
          if (st.icy) snowAround(fx, st); if (lastAs === 'ice' && stops[stops.length - 1].at === 'ground' && idx === stops.length - 1 || (inClose && lastAs === 'ice' && stops[stops.length - 1].at === 'ground')) { const q = at(stops.length - 1), g = inClose ? 1 : c01(k * 1.3); el('path', { d: `M${q[0] - 260 * g} ${q[1] + 12}Q${q[0]} ${q[1] - 6} ${q[0] + 260 * g} ${q[1] + 12}Z`, fill: C.snow, opacity: .95 }, fx); }
          if (b.s.as === 'fall' || (stops[b.i].as === 'land')) st.prevPlace = st.place;
          if (inClose) {
            const bu = easeIO(c01((tt - close.t0) / 3.2)), q = backAt(bu) || trailPts[trailPts.length - 1] || p;
            // The ending also shows the many others like it, travelling the same way all the time.
            if (set.many && evenPts.length > 4) { const o = .55 * c01((tt - close.t0 - .8) / 1.5); for (let m = 0; m < 14; m++) { const ph = ((tt - close.t0) * .07 + m / 14) % 1; DOT[thing](fxF, evenPts[Math.floor(ph * (evenPts.length - 1))], .6, o); } }
            if (lastAs === 'ice' && !backPts.length) snow(fxF, q, 9); else if (thing === 'water') el('circle', { cx: q[0], cy: q[1], r: 7, fill: C.water }, fxF); else if (!S[lastAs].end) DOT[thing](fxF, q, 1, 1); marker(fxF, q, 14, st);
          }
          else (prevSt || state).draw((b.s.as === 'land' && prevSt === state) || set.heroFront ? fxF : fx, p, st);
        }
        // The ending draws the whole route the thing took, so the loop is seen, not said.
        if (inClose && trailPts.length > 1) { const bu = easeIO(c01((tt - close.t0) / 3.2)), nb = Math.floor(backPts.length * bu), all = trailPts.concat(backPts.slice(0, nb)); const u = c01((tt - close.t0 - .2) / 1.4), n = Math.max(2, Math.floor(trailPts.length * u)) + (u >= 1 ? nb : 0); trail.setAttribute('d', all.slice(0, n).map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('')); trail.setAttribute('opacity', .95); trail.setAttribute('stroke-width', (cam.w / 300).toFixed(2)); trail.setAttribute('stroke-dasharray', `${(cam.w / 400).toFixed(1)} ${(cam.w / 110).toFixed(1)}`); } else trail.setAttribute('opacity', 0);
        KEEP = false;
        const W = cam.w, H = W * 9 / 16, vb = [cam.x - W / 2, cam.y - H / 2, W, H], vs = vb.map(v => v.toFixed(2)).join(' '); back.setAttribute('viewBox', vs); front.setAttribute('viewBox', vs);
        // A label sits beside the thing like a callout on a diagram, always the same size on screen.
        const label = b && !inClose ? String(b.s.label || '') : ''; const ca = label ? c01((tt - b.t0 - b.travel - .1) / .4) * (1 - c01((tt - b.t1 + .35) / .3)) : 0; callout.setAttribute('opacity', ca.toFixed(2));
        if (label) { const p = (st.held || heroAt(tt)), sc = W / 1600, fs = 30 * sc, ox = p[0] + 70 * sc, oy = p[1] - 70 * sc; word.textContent = label; word.setAttribute('font-size', fs.toFixed(2)); word.setAttribute('x', (ox + 12 * sc).toFixed(2)); word.setAttribute('y', (oy + fs * .35).toFixed(2)); const wd = label.length * fs * .56 + 24 * sc; pill.setAttribute('x', ox.toFixed(2)); pill.setAttribute('y', (oy - fs * .75).toFixed(2)); pill.setAttribute('width', wd.toFixed(2)); pill.setAttribute('height', (fs * 1.5).toFixed(2)); lead.setAttribute('d', `M${(p[0] + 14 * sc).toFixed(2)} ${(p[1] - 14 * sc).toFixed(2)}L${ox.toFixed(2)} ${oy.toFixed(2)}`); lead.setAttribute('stroke-width', (2 * sc).toFixed(2)); }
        const eo = inClose ? c01((tt - close.t0 - 2.6) / .6) : 0; endText.textContent = spec.conclusion || ''; endText.setAttribute('opacity', eo.toFixed(2)); endText.setAttribute('font-size', (54 * W / 1600).toFixed(2)); endText.setAttribute('stroke-width', (7 * W / 1600).toFixed(2)); endText.setAttribute('x', cam.x.toFixed(1)); endText.setAttribute('y', (cam.y - H * .34).toFixed(1));
        if (people) { const ppl = []; if (kid && b && (V.always || b.i >= stops.length - 1 || inClose)) { // A place can ask the person to act when the story reaches a spot, like reaching for a hot spoon.
          const act = V.acts && b && !inClose ? V.acts[b.s.at] : null, ta = act ? c01((tt - b.t0) / .7) : 0; kid.pose = { layers: act ? [{ name: V.pose || 'Idle_Loop', t: tt, w: 1 - ta }, { name: act.pose, t: Math.min(act.hold === undefined ? 1e9 : act.hold, Math.max(0, tt - b.t0 - (act.delay || 0)) * (act.speed || 1)), w: ta }] : [{ name: V.pose || 'Idle_Loop', t: tt, w: 1 }], yaw: mix(turn ? turn.yaw : V.yaw, act && act.yaw !== undefined ? act.yaw : (turn ? turn.yaw : V.yaw), ease(ta)) + (V.sway === undefined ? 14 : V.sway) * Math.sin(tt * .5) * (1 - ta), hp: turn ? turn.hp : V.hp === undefined ? 8 : V.hp, hy: V.hy === undefined ? 10 : V.hy }; ppl.push(kid); } people.draw(vb, ppl, P.ground || C.room, V && V.clip ? { clip: V.clip } : undefined); }
        return cam;
      }
    };
    return api;
  }
  // What a model is told it can use: places per set, and what each thing can become.
  // Each word comes with what it shows, so a model picks by meaning instead of guessing from the name.
  const SPOT = {
    weather: { sea: 'sea surface', air: 'air above it', high: 'cold air high up', cloud: 'inside a cloud', fall: 'sky over the hills', window: 'a house window with a child', ground: 'field by the house', river: 'river running to the sea', mountain: 'snowy mountain top' },
    sunlight: { sun: 'the sun', air: 'sky between sun and rain', drop: 'front of one raindrop', back: 'back inside the drop', out: 'leaving the drop', eye: 'a person watching, sun behind them', arc: 'the rainbow in the rain' },
    room: { bulb: 'the hot filament inside the lamp', lamp: 'the open bottom of the lampshade', ceiling: 'pale ceiling', wall: 'pale painted wall', window: 'night window glass', mirror: 'a mirror on the wall', floor: 'wooden floor', rug: 'dark rug', book: 'the page of a book being read', eye: 'the reader\'s eye', face: 'the reader\'s face', chair: 'the armchair and reader, solid', shadow: 'floor in the chair\'s shadow', door: 'doorway to a dark hall' }
  };
  const STATE = {
    liquid: 'water warmed by the sun', vapour: 'invisible gas, rising', droplet: 'vapour clings to dust and becomes a tiny drop', cloud: 'one droplet among billions in a cloud', merge: 'droplets bump and join; cloud darkens', fall: 'falls as a raindrop', land: 'splashes and runs down', flow: 'runs downhill', ice: 'freezes into ice',
    glow: 'made in the hot filament', beam: 'light travelling straight', bend: 'bends as it enters water', split: 'fans out into colours', scatter: 'hits a matt surface and bounces off in a random direction', bounce: 'reflects cleanly, like off a mirror', absorb: 'soaked up by a dark surface and becomes a little warmth; the light ends', block: 'stopped by something solid, leaving a shadow behind it; the light ends', pass: 'passes through clear glass', see: 'enters an eye, so the person sees; the light ends', exit: 'leaves the drop toward a person', arc: 'many drops line up into a rainbow'
  };
  Object.assign(STATE, { boil: 'heated until bubbles of vapour form inside it', condense: 'vapour touches a cold surface and turns back into a drop on it' });
  // Some state names mean something different for another thing, so each thing can have its own.
  const STATE_T = {
    heat: { made: 'made where electricity or a flame heats something', conduct: 'passes through solid metal, each atom shaking the next', carry: 'carried along inside a moving gas or liquid', soak: 'flows from something warmer into a colder gas or liquid, which soaks it up', squeeze: 'the gas carrying it is squeezed, so the gas gets hotter than the room', release: 'flows out of something hot into cooler air around it', radiate: 'glows out as invisible infrared, warming what it lands on', store: 'held in food or water, keeping it warm', expand: 'warms a solid so it swells; a strip of two metals bends', slow: 'creeps only a little way, because wood or plastic passes heat on poorly', spread: 'spreads out through the room air and is lost in it; the heat ends' },
    power: { supply: 'comes in from the wall socket', wire: 'flows along a wire', switch: 'passes a switch or thermostat that can stop it', spin: 'drives a motor, so it becomes motion; the power ends', warm: 'pushes through a thin metal element, which gets hot; the power ends', cut: 'a switch opens and the power stops flowing; the power ends' }
  };
  const said = (k, m) => m && m[k] ? `${k} (${m[k]})` : k;
  function describe() { return Object.entries(SETS).map(([k, s]) => { const th = s.things || Object.keys(STATES); return `${k} (${s.title}). Follows ${th.join(' or ')}.\n  spots: ${Object.keys(s.places).map(n => said(n, SPOT[k])).join(', ')}\n` + th.map(t => `  ${t} can be: ${allowedStates(s, t).map(n => said(n, Object.assign({}, STATE, STATE_T[t] || {}, (s.meanings || {})[t] || {}))).join(', ')}`).join('\n'); }).join('\n'); }
  root.SceneFollow = { create, describe, addPlace, SETS, STATES, C };
})(typeof window !== 'undefined' ? window : globalThis);
