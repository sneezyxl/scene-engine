/* The wardrobe: every garment is a few numbers on one body, so a new one costs a line and no download.
   Slots are tops, bottoms, shoes, hats and extras. A family rule keeps combinations sensible. No drawing in this file. */
(function (root) {
  // hem is measured from the hip, neck from the neck joint, waist from the hip. T along a limb: 0 at the joint, .5 at elbow or knee, 1 at wrist or ankle.
  const L = o => Object.assign({ mesh: 'body', sleeve: -1, pant: -1, legFrom: 0, hem: -.04, neck: -.02, vd: .045, vw: .1, skirt: -1, shoe: 0, pat: 0, armX: 0, armTop: -.04, inf: .012, flare: 0, fit: .006, c1: 'a', c2: 'b', c3: 'c', decal: 0, glove: 0 }, o);
  const LEGS = o => L(Object.assign({ pant: 1, hem: -.09, waist: .125, vd: 0, inf: .008, flare: .012, fit: .004, c1: 'b', c2: 'c' }, o));
  const SKIRT = (len, flare, o) => L(Object.assign({ mesh: 'skirt', skirt: len, flare, inf: .002, fit: 0, c1: 'b', c2: 'c' }, o));
  const FOOT = o => L(Object.assign({ shoe: 1, hem: 9, neck: 0, vd: 0, inf: .012, fit: 0, c1: 'shoe', c2: 'lite' }, o));
  // pat: 1 stripes, 2 button line, 3 open jacket over shirt and tie, 4 hem band, 5 cuffs and collar, 6 plaid, 7 reflective bands, 8 side stripe, 9 cargo pockets,
  // 10 uniform shirt, 11 jeans, 12 double buttons, 13 hoodie, 14 raglan, 15 puffer, 16 hi-vis, 17 sneaker sole, 18 boot, 19 waistband and cuffs, 22 buttons, 24 denim jacket, 25 open cardigan, 26 jersey,
  // 30 skirt hem band, 31 skirt plaid, 32 pleats, 33 two-tone hem.
  const TOPS = {
    tee: { fam: 'c h', l: [L({ sleeve: .26, vd: -.035, vw: .085 })] },
    vneck: { fam: 'c h', l: [L({ sleeve: .26, vd: .09, vw: .09 })] },
    longtee: { fam: 'c', l: [L({ sleeve: .96, vd: -.035, vw: .085 })] },
    ringer: { fam: 'c s', l: [L({ sleeve: .26, pat: 5 })] },
    raglan: { fam: 'c s', l: [L({ sleeve: .52, pat: 14 })] },
    henley: { fam: 'c', l: [L({ sleeve: .96, vd: .08, pat: 2 })] },
    tank: { fam: 's h', l: [L({ armX: .1, armTop: -.05, vd: .09, neck: -.035 })] },
    muscle: { fam: 's h', for: 'm', l: [L({ armX: .135, armTop: -.03, vd: .05 })] },
    crop: { fam: 'c h s', for: 'f', l: [L({ sleeve: .24, hem: .24 })] },
    croptank: { fam: 'c h s', for: 'f', l: [L({ armX: .085, armTop: -.06, vd: -.08, neck: -.04, hem: .24 })] },
    cami: { fam: 'c h f', for: 'f', l: [L({ armX: .06, armTop: -.09, vd: -.1, neck: -.07 })] },
    polo: { fam: 'c o s h', l: [L({ sleeve: .27, vd: .07, pat: 5 })] },
    shirt: { fam: 'c o f', l: [L({ sleeve: .97, vd: .07, pat: 2, hem: .06 })] },
    rolled: { fam: 'c o h', l: [L({ sleeve: .58, vd: .07, pat: 5 })] },
    shortshirt: { fam: 'c o h', l: [L({ sleeve: .3, vd: .07, pat: 2 })] },
    flannel: { fam: 'c w', l: [L({ sleeve: .97, vd: .07, pat: 6, c2: 'c' })] },
    stripes: { fam: 'c h', l: [L({ sleeve: .5, pat: 1, c2: 'lite' })] },
    breton: { fam: 'c', l: [L({ sleeve: .96, pat: 1, c1: 'lite', c2: 'a', vd: -.05 })] },
    turtleneck: { fam: 'c o f', l: [L({ sleeve: .97, neck: .04, vd: 0, inf: .013 })] },
    sweater: { fam: 'c o', l: [L({ sleeve: .96, inf: .016, pat: 5, vd: .02, c2: 'c' })] },
    sweatshirt: { fam: 'c s', l: [L({ sleeve: .97, inf: .018, pat: 4, vd: .02, c2: 'c' })] },
    hoodie: { fam: 'c s', hood: true, l: [L({ sleeve: .97, inf: .02, pat: 13, neck: 0, vd: .03, c2: 'c', hem: -.06 })] },
    blouse: { fam: 'c o f', for: 'f', l: [L({ sleeve: .55, vd: -.075, neck: -.03, hem: .06 })] },
    vest: { fam: 'o f', l: [L({ sleeve: .97, c1: 'lite', vd: .05, hem: .06 }), L({ inf: .017, armX: .11, armTop: -.03, hem: .02, vd: .16, pat: 22, c2: 'c' })] },
    cardigan: { fam: 'c o', l: [L({ sleeve: .26, c1: 'lite', vd: .05 }), L({ sleeve: .96, inf: .02, hem: -.08, pat: 25, c2: 'lite', vd: .1 })] },
    denimjacket: { fam: 'c w', l: [L({ sleeve: .26, c1: 'lite' }), L({ sleeve: .97, inf: .022, hem: .01, vd: .1, pat: 24, c2: 'c' })] },
    bomber: { fam: 'c', l: [L({ sleeve: .26, c1: 'lite' }), L({ sleeve: .97, inf: .026, hem: 0, vd: .06, pat: 4, c2: 'c' })] },
    blazer: { fam: 'o f', l: [L({ sleeve: .98, inf: .02, hem: -.1, vd: 0, pat: 3, c2: 'lite', c3: 'accent', neck: -.005 }), SKIRT(.3, 0, { c1: 'a', inf: .014 })] },
    puffer: { fam: 'c w', l: [L({ sleeve: .97, inf: .036, pat: 15, hem: -.02, neck: .025, vd: 0, c2: 'c' })] },
    raincoat: { fam: 'c w', l: [L({ sleeve: .98, inf: .024, pat: 2, neck: .01, vd: .05, hem: -.1, c2: 'c' }), SKIRT(.62, .04, { c1: 'a', inf: .018 })] },
    trench: { fam: 'o f', l: [L({ sleeve: .98, inf: .024, pat: 22, neck: .005, vd: .09, hem: -.1, c2: 'c' }), SKIRT(.76, .05, { c1: 'a', inf: .018 })] },
    jersey: { fam: 's', l: [L({ sleeve: .27, pat: 26, c2: 'lite' })] },
    // Made for uniforms; not offered to everyday casting.
    unishirt: { uni: 1, l: [L({ sleeve: .96, vd: .05, pat: 10, hem: .06 })] },
    unishort: { uni: 1, l: [L({ sleeve: .3, vd: .05, pat: 10, hem: .06 })] },
    firecoat: { uni: 1, l: [L({ sleeve: .98, inf: .032, pat: 7, neck: .02, vd: 0, hem: -.16, c2: 'lite' })] },
    labcoat: { uni: 1, l: [L({ sleeve: .98, inf: .02, hem: -.1, vd: .09, pat: 3, c1: 'lite', c2: 'c', c3: 'accent', neck: 0 }), SKIRT(.66, .03, { c1: 'lite', inf: .014 })] },
    chefcoat: { uni: 1, l: [L({ sleeve: .97, inf: .018, pat: 12, neck: .012, vd: 0, hem: -.06 })] },
    scrubs: { uni: 1, l: [L({ sleeve: .28, inf: .014, vd: .09, pat: 0 })] },
    hivis: { uni: 1, l: [L({ sleeve: .27, c1: 'c' }), L({ inf: .02, armX: .11, armTop: -.03, vd: .12, hem: -.03, pat: 16, c1: 'lite', c2: 'a' })] },
    robe: { uni: 1, l: [L({ sleeve: .99, inf: .026, neck: -.005, vd: .05, hem: -.1, pat: 5 }), SKIRT(.96, .12, { c1: 'a', inf: .02 })] },
    yoke: { uni: 1, l: [L({ sleeve: .97, vd: .07, pat: 27, hem: .05 })] },
    refshirt: { uni: 1, l: [L({ sleeve: .27, pat: 1, c2: 'lite', c1: 'd' })] }
  };
  const BOTTOMS = {
    jeans: { fam: 'c w', l: [LEGS({ pat: 11 })] },
    slimjeans: { fam: 'c', l: [LEGS({ pat: 11, flare: 0, inf: .005 })] },
    bootcut: { fam: 'c w', l: [LEGS({ pat: 11, flare: .036 })] },
    slacks: { fam: 'o f', l: [LEGS({ flare: .014 })] },
    chinos: { fam: 'c o', l: [LEGS({ flare: .008 })] },
    cargo: { fam: 'c w', l: [LEGS({ pat: 9, flare: .02, inf: .012 })] },
    sweats: { fam: 'c s', l: [LEGS({ pat: 19, flare: .008, inf: .014 })] },
    firepants: { uni: 1, l: [LEGS({ pat: 7, c2: 'lite', inf: .018, flare: .02 })] },
    track: { fam: 's', l: [LEGS({ pat: 8, flare: .012, c2: 'lite' })] },
    leggings: { fam: 's c', for: 'f', l: [LEGS({ inf: .003, flare: 0 })] },
    capris: { fam: 'h', for: 'f', l: [LEGS({ pant: .78, flare: .004 })] },
    bermuda: { fam: 'h w', l: [LEGS({ pant: .54, flare: .03, inf: .012 })] },
    shorts: { fam: 'h s', l: [LEGS({ pant: .4, flare: .05, inf: .012 })] },
    cargoshorts: { fam: 'h w', l: [LEGS({ pant: .48, flare: .04, inf: .012, pat: 9 })] },
    jorts: { fam: 'h', l: [LEGS({ pant: .36, flare: .04, inf: .012, pat: 11 })] },
    shortshorts: { fam: 'h s', for: 'f', l: [LEGS({ pant: .2, flare: .04, inf: .01 })] },
    mini: { fam: 'h f', for: 'f', l: [SKIRT(.4, .05)] },
    pencil: { fam: 'o f', for: 'f', l: [SKIRT(.6, 0)] },
    kneeskirt: { fam: 'c o', for: 'f', l: [SKIRT(.62, .07)] },
    pleated: { fam: 'c o', for: 'f', l: [SKIRT(.6, .12, { pat: 32 })] },
    plaidskirt: { fam: 'c', for: 'f', l: [SKIRT(.46, .08, { pat: 31 })] },
    midi: { fam: 'c o f h', for: 'f', l: [SKIRT(.8, .12)] },
    maxi: { fam: 'c f h', for: 'f', l: [SKIRT(.97, .18, { pat: 30 })] }
  };
  // One piece: a top and bottom that belong together, so no mix and match.
  const ONEPIECE = {
    dress: { fam: 'c o', for: 'f', l: [L({ sleeve: .24, vd: .06, hem: .08 }), SKIRT(.62, .07, { c1: 'a', pat: 33, c2: 'c' })] },
    sundress: { fam: 'c h', for: 'f', l: [L({ armX: .07, armTop: -.08, vd: -.09, neck: -.05, hem: .08 }), SKIRT(.66, .16, { c1: 'a' })] },
    shirtdress: { fam: 'c o', for: 'f', l: [L({ sleeve: .56, vd: .07, pat: 2, hem: .08 }), SKIRT(.64, .05, { c1: 'a' })] },
    cocktail: { fam: 'f', for: 'f', l: [L({ armX: .08, armTop: -.07, vd: .1, neck: -.04, hem: .08 }), SKIRT(.48, .04, { c1: 'a' })] },
    gown: { fam: 'f', for: 'f', l: [L({ armX: .07, armTop: -.08, vd: .14, neck: -.04, hem: .08 }), SKIRT(.98, .22, { c1: 'a' })] },
    jumpsuit: { fam: 'c w', l: [L({ sleeve: .96, vd: .08, pat: 2, hem: -.09, c2: 'c' }), LEGS({ c1: 'a', flare: .012, waist: .2 })] },
    overalls: { fam: 'c w', l: [L({ sleeve: .27, c1: 'lite', hem: -.05 }), LEGS({ c1: 'a', inf: .012, flare: .012, waist: .2 }), L({ inf: .016, armX: .08, armTop: -.13, hem: -.03, neck: -.12, vd: 0, c1: 'a' })] },
    suit: { fam: 'o f', l: [LEGS({ c1: 'a', flare: .014 }), L({ sleeve: .98, inf: .02, hem: -.1, vd: 0, pat: 3, c2: 'lite', c3: 'accent', neck: -.005 }), SKIRT(.3, 0, { c1: 'a', inf: .014 })] },
    tuxedo: { fam: 'f', for: 'm', l: [LEGS({ c1: 'd', pat: 8, c2: 'm' }), L({ sleeve: .98, inf: .02, hem: -.1, vd: 0, pat: 3, c1: 'd', c2: 'p', c3: 'd', neck: -.005 }), SKIRT(.3, 0, { c1: 'd', inf: .014 })] },
    tracksuit: { fam: 's', l: [LEGS({ c1: 'a', pat: 8, c2: 'lite' }), L({ sleeve: .97, inf: .018, vd: .03, neck: .01, pat: 2, hem: -.03, c2: 'lite' })] }
  };
  const SHOES = {
    sneakers: { fam: 'c s h o', l: [FOOT({ pat: 17 })] },
    hightops: { fam: 'c s', l: [FOOT({ legFrom: .86, pant: 1, pat: 17 })] },
    runners: { fam: 's c', l: [FOOT({ pat: 17, c1: 'a', c2: 'lite' })] },
    loafers: { fam: 'c o f h', l: [FOOT({ shoe: 4 })] },
    dress: { fam: 'o f', l: [FOOT({})] },
    heels: { fam: 'o f h', for: 'f', l: [FOOT({ shoe: 5, c1: 'a' })] },
    sandals: { fam: 'h', l: [FOOT({ shoe: 2 })] },
    flipflops: { fam: 'h', l: [FOOT({ shoe: 3, c1: 'a' })] },
    boots: { fam: 'c w', l: [FOOT({ legFrom: .74, pant: 1, inf: .016, pat: 18, c2: 'c' })] },
    work: { fam: 'w', l: [FOOT({ legFrom: .86, pant: 1, inf: .018, pat: 18, c2: 'lite' })] },
    rainboots: { fam: 'c w', l: [FOOT({ legFrom: .62, pant: 1, inf: .018, c1: 'a' })] },
    tallboots: { fam: 'c o f', for: 'f', l: [FOOT({ legFrom: .5, pant: 1, inf: .012 })] },
    cowboy: { fam: 'w', l: [FOOT({ legFrom: .68, pant: 1, inf: .02, pat: 18, c2: 'm' })] },
    barefoot: { fam: 'h', l: [] }
  };
  const HATS = { none: { fam: 'c o f s w h' }, cap: { fam: 'c s w h' }, beanie: { fam: 'c w' }, sun: { fam: 'c h w' }, beret: { fam: 'c f' }, cowboy: { fam: 'w' }, top: { fam: 'f' }, hard: { fam: 'w', uni: 1 }, fire: { uni: 1 }, pilot: { uni: 1 }, police: { uni: 1 }, chef: { uni: 1 } };
  // Small things worn over the rest. decal numbers are shapes drawn by the shader.
  const EXTRAS = {
    none: { fam: 'c o f s w h' },
    tie: { fam: 'o f', decal: 1, c1: 'accent', onlyOn: 'shirt rolled unishirt yoke' },
    bowtie: { fam: 'f', decal: 2, c1: 'accent', onlyOn: 'shirt vest' },
    scarf: { fam: 'c o', decal: 3, c1: 'c', inf: .012 },
    bandana: { fam: 'w c', decal: 13, c1: 'c', inf: .006 },
    belt: { fam: 'c o w f', decal: 4, c1: 'shoe', c2: 'lite', bottomsOnly: 1 },
    badge: { fam: 'o', decal: 5, c1: 'lite' },
    suspenders: { fam: 'c f', decal: 6, c1: 'c', noShort: 1, onlyOn: 'shirt rolled longtee tee henley' },
    satchel: { fam: 'c w o', decal: 7, c1: 'c' },
    necklace: { fam: 'c f h', decal: 8, c1: 'lite', for: 'f' },
    lanyard: { fam: 'o', decal: 9, c1: 'lite' },
    apron: { fam: 'w', decal: 11, c1: 'lite', inf: .004 },
    toolbelt: { fam: 'w', decal: 12, c1: 'shoe', c2: 'a', bottomsOnly: 1 },
    stethoscope: { decal: 10, c1: 'd', uni: 1 }
  };
  const SCHEMES = [{ a: 'm', b: 'd', c: 'd' }, { a: 'd', b: 'm', c: 'p' }, { a: 'p', b: 'd', c: 'm' }, { a: 'd', b: 'd', c: 'm' }, { a: 'm', b: 'p', c: 'd' }, { a: 'p', b: 'm', c: 'd' }, { a: 'm', b: 'd', c: 'p' }, { a: 'p', b: 'p', c: 'd' }];
  // A uniform names its slots and fixes its colours, so a firefighter reads as a firefighter on any background.
  const UNIFORMS = {
    firefighter: { top: 'firecoat', bottom: 'firepants', shoes: 'work', hat: 'fire', tones: { a: 'd', b: 'd', c: 'p', h: 'p', h2: 'd' }, bands: 1 },
    pilot: { top: 'unishirt', bottom: 'slacks', shoes: 'dress', hat: 'pilot', extra: 'tie', tones: { a: 'p', b: 'd', c: 'd', h: 'd', h2: 'p' } },
    mail: { top: 'unishort', bottom: 'shorts', shoes: 'sneakers', hat: 'cap', extra: 'satchel', tones: { a: 'm', b: 'd', c: 'd', h: 'd', h2: 'p' } },
    police: { top: 'unishirt', bottom: 'slacks', shoes: 'boots', hat: 'police', extra: 'badge', extra2: 'belt', tones: { a: 'd', b: 'd', c: 'p', h: 'd', h2: 'p' } },
    security: { top: 'unishirt', bottom: 'slacks', shoes: 'dress', hat: 'cap', extra: 'badge', tones: { a: 'p', b: 'd', c: 'd', h: 'd', h2: 'p' } },
    chef: { top: 'chefcoat', bottom: 'slacks', shoes: 'dress', hat: 'chef', tones: { a: 'p', b: 'm', c: 'd', h: 'p', h2: 'p' } },
    waiter: { top: 'vest', bottom: 'slacks', shoes: 'dress', hat: 'none', extra: 'bowtie', tones: { a: 'd', b: 'd', c: 'p' } },
    doctor: { top: 'labcoat', bottom: 'slacks', shoes: 'dress', hat: 'none', extra: 'stethoscope', tones: { a: 'p', b: 'm', c: 'd' } },
    scientist: { top: 'labcoat', bottom: 'chinos', shoes: 'sneakers', hat: 'none', glasses: 'glasses', tones: { a: 'p', b: 'd', c: 'm' } },
    nurse: { top: 'scrubs', bottom: 'chinos', shoes: 'sneakers', hat: 'none', extra: 'lanyard', tones: { a: 'm', b: 'm', c: 'p' }, same: 1 },
    construction: { top: 'hivis', bottom: 'jeans', shoes: 'work', hat: 'hard', extra: 'toolbelt', tones: { a: 'd', b: 'm', c: 'd', h: 'p', h2: 'p' } },
    cowboy: { top: 'yoke', bottom: 'bootcut', shoes: 'cowboy', hat: 'cowboy', extra: 'bandana', extra2: 'belt', tones: { a: 'm', b: 'd', c: 'p', h: 'd', h2: 'p' } },
    farmer: { top: 'overalls', onepiece: 1, shoes: 'boots', hat: 'sun', tones: { a: 'm', b: 'd', c: 'd', h: 'p', h2: 'd' } },
    mechanic: { top: 'jumpsuit', onepiece: 1, shoes: 'work', hat: 'cap', extra: 'toolbelt', tones: { a: 'm', b: 'd', c: 'p', h: 'd', h2: 'p' } },
    sailor: { top: 'breton', bottom: 'chinos', shoes: 'dress', hat: 'cap', tones: { a: 'd', b: 'p', c: 'd', h: 'p', h2: 'd' } },
    soldier: { top: 'unishirt', bottom: 'cargo', shoes: 'boots', hat: 'beret', tones: { a: 'm', b: 'm', c: 'd', h: 'd', h2: 'd' } },
    judge: { top: 'robe', bottom: 'slacks', shoes: 'dress', hat: 'none', tones: { a: 'd', b: 'd', c: 'p' } },
    referee: { top: 'refshirt', bottom: 'shorts', shoes: 'sneakers', hat: 'cap', tones: { a: 'd', b: 'd', c: 'p', h: 'd', h2: 'p' } },
    athlete: { top: 'jersey', bottom: 'shorts', shoes: 'runners', hat: 'none', tones: { a: 'm', b: 'd', c: 'p' } },
    lifeguard: { top: 'muscle', bottom: 'shorts', shoes: 'flipflops', hat: 'sun', tones: { a: 'p', b: 'm', c: 'd', h: 'p', h2: 'd' } },
    business: { top: 'suit', onepiece: 1, shoes: 'dress', hat: 'none', tones: { a: 'd', b: 'd', c: 'm' } },
    artist: { top: 'breton', bottom: 'slacks', shoes: 'loafers', hat: 'beret', tones: { a: 'd', b: 'd', c: 'm', h: 'd', h2: 'd' } }
  };
  // Hair is a drawn cap plus, for longer styles, a shape. a: back and sides, d: forehead, c: where they meet, e: tilt for a side part, m: width limit, wave: uneven edge.
  const CAP = { a: -.06, d: .4, c: .55, e: 0, m: 0, wave: .025, inf: .007, back: .5 };
  const cap = o => Object.assign({}, CAP, o);
  const HAIRDO = {
    bald: { none: 1 },
    buzz: { cap: cap({ a: -.08, d: .46, inf: .002, wave: 0 }) },
    crew: { cap: cap({ a: .02, d: .5, inf: .007, wave: .012 }) },
    side: { cap: cap({ a: -.08, d: .42, e: .2, inf: .011, wave: .02 }) },
    slick: { cap: cap({ a: -.14, d: .6, inf: .009, wave: 0 }) },
    parted: { cap: cap({ a: -.06, d: .36, e: -.24, inf: .012, wave: .03 }) },
    receding: { cap: cap({ a: -.14, d: .72, c: .1, inf: .005, wave: .02 }) },
    fringe: { cap: cap({ a: -.08, d: .14, c: .6, inf: .012, wave: .03 }) },
    mohawk: { cap: cap({ a: .05, d: .55, m: .2, inf: .004 }), vol: 'mohawk', tall: 1 },
    curly: { cap: cap({ inf: .014 }), vol: 'curly', tall: 1 },
    afro: { cap: cap({ inf: .014 }), vol: 'afro', tall: 1 },
    topknot: { cap: cap({ a: -.1, d: .5, inf: .006, wave: 0 }), vol: 'topknot', tall: 1 },
    man_bun: { cap: cap({ a: -.1, d: .5, inf: .006, wave: 0 }), vol: 'man_bun', tall: 1 },
    shag: { cap: cap({ a: -.2, d: .24, inf: .012, wave: .04 }), vol: 'shag' },
    long: { cap: cap({ a: -.25, d: .42, inf: .01 }), vol: 'long' },
    long_fringe: { cap: cap({ a: -.25, d: .12, c: .6, inf: .012 }), vol: 'long' },
    wavy: { cap: cap({ a: -.25, d: .38, e: .18, inf: .012 }), vol: 'wavy' },
    bob: { cap: cap({ a: -.25, d: .42, inf: .012 }), vol: 'bob' },
    bob_fringe: { cap: cap({ a: -.25, d: .12, c: .6, inf: .012 }), vol: 'bob' },
    ponytail: { cap: cap({ a: -.14, d: .5, inf: .007, wave: .008 }), vol: 'ponytail' },
    ponytail_fringe: { cap: cap({ a: -.14, d: .14, c: .6, inf: .01 }), vol: 'ponytail' },
    pigtails: { cap: cap({ a: -.12, d: .42, inf: .008 }), vol: 'pigtails' },
    braid: { cap: cap({ a: -.14, d: .46, e: .15, inf: .007, wave: .008 }), vol: 'braid' },
    updo: { cap: cap({ a: -.08, d: .5, inf: .008, wave: .008 }), vol: 'updo', tall: 1 },
    buns: { cap: cap({ a: -.08, d: .46, inf: .007, wave: .008 }), vol: 'buns', tall: 1 },
    pixie: { cap: cap({ a: -.06, d: .28, e: .24, inf: .012, wave: .04 }), vol: 'pixie' },
    highbun: { cap: cap({ a: -.08, d: .5, inf: .007, wave: .008 }), vol: 'man_bun', tall: 1 }
  };
  const HAIR = {
    m: ['bald', 'buzz', 'crew', 'side', 'slick', 'parted', 'receding', 'fringe', 'mohawk', 'curly', 'afro', 'topknot', 'man_bun', 'shag', 'long', 'ponytail', 'wavy'],
    f: ['bob', 'bob_fringe', 'ponytail', 'ponytail_fringe', 'pigtails', 'updo', 'buns', 'wavy', 'long', 'long_fringe', 'pixie', 'braid', 'afro', 'curly', 'shag', 'topknot', 'highbun', 'side', 'buzz', 'fringe']
  };
  const FACES = ['none', 'beard', 'none', 'mustache', 'goatee', 'none'];
  const FAMILY_WEIGHT = ['c', 'c', 'c', 'c', 'o', 'o', 'f', 's', 'w', 'h', 'h'];
  const has = (item, f) => (item.fam || '').split(' ').includes(f);
  const fits = (item, g) => !item.for || item.for === g;

  // Rule: every piece shares the family, and extras only go where they make sense.
  const extraFits = (x, topKey, bottomKey, onepiece) => {
    if (x.onlyOn && !x.onlyOn.split(' ').includes(topKey)) return false;
    if (x.bottomsOnly && (BOTTOMS[bottomKey] && BOTTOMS[bottomKey].l[0].mesh === 'skirt')) return false;
    if (x.noShort && BOTTOMS[bottomKey] && BOTTOMS[bottomKey].l[0].pant < .9) return false;
    return true;
  };

  // Older scripts and models may use a plain word.
  const ALIAS = { coat: 'trench', skirt: 'kneeskirt', fireman: 'firefighter', mailman: 'mail', cowgirl: 'cowboy', nurses: 'nurse', worker: 'construction', pants: 'chinos' };
  function cast(rand, gender, clothes, want) {
    want = want || {}; clothes = ALIAS[clothes] || clothes;
    const pick = a => a[Math.floor(rand() * a.length) % a.length];
    const g = gender;
    if (clothes && UNIFORMS[clothes]) return { uniform: clothes };
    if (clothes && ONEPIECE[clothes]) return { onepiece: clothes, shoes: pick(Object.keys(SHOES).filter(k => has(SHOES[k], ONEPIECE[clothes].fam.split(' ')[0]) && fits(SHOES[k], g))) || 'dress', hat: 'none', extra: 'none', scheme: Math.floor(rand() * SCHEMES.length) };
    const f = pick(FAMILY_WEIGHT);
    const pool = (T) => Object.keys(T).filter(k => !T[k].uni && has(T[k], f) && fits(T[k], g));
    const usedOne = !clothes && rand() < (g === 'f' ? .24 : .1);
    const onePool = pool(ONEPIECE);
    const r = {};
    if (usedOne && onePool.length) r.onepiece = pick(onePool);
    else {
      r.top = clothes && TOPS[clothes] ? clothes : pick(pool(TOPS));
      r.bottom = clothes && BOTTOMS[clothes] ? clothes : pick(pool(BOTTOMS));
    }
    r.hood = r.top === 'hoodie' && rand() < .35;
    r.shoes = pick(pool(SHOES)) || 'sneakers';
    const hats = pool(HATS).filter(h => h !== 'none');
    r.hat = hats.length && rand() < (f === 'f' ? .04 : .18) ? pick(hats) : 'none';
    const extras = pool(EXTRAS).filter(e => e !== 'none' && fits(EXTRAS[e], g) && extraFits(EXTRAS[e], r.top, r.bottom));
    r.extra = extras.length && rand() < .35 ? pick(extras) : 'none';
    r.glasses = rand() < .12 ? 'glasses' : rand() < .05 ? 'shades' : 'none';
    r.scheme = Math.floor(rand() * SCHEMES.length);
    return r;
  }

  // Everything the renderer needs for one person: garment layers in order, hat, hair and tones.
  function outfitOf(dress) {
    const u = dress.uniform && UNIFORMS[dress.uniform];
    const o = u ? { top: u.onepiece ? null : u.top, onepiece: u.onepiece ? u.top : null, bottom: u.bottom, shoes: u.shoes, hat: u.hat, extra: u.extra || 'none', extra2: u.extra2, glasses: u.glasses || 'none' } : dress;
    const layers = [];
    const shoes = SHOES[o.shoes]; if (shoes) layers.push(...shoes.l);
    const bottom = BOTTOMS[o.bottom], top = TOPS[o.top], one = ONEPIECE[o.onepiece];
    if (one) layers.push(...one.l);
    else {
      if (bottom) layers.push(...bottom.l);
      // A top goes inside a skirt, so nothing of it hangs below the waistband.
      const skirted = bottom && bottom.l[0].mesh === 'skirt';
      if (top) layers.push(...top.l.map(x => skirted && x.mesh === 'body' && x.hem < .08 ? Object.assign({}, x, { hem: .08 }) : x));
    }
    const inf = layers.reduce((m, x) => x.mesh === 'body' && !x.shoe ? Math.max(m, x.inf) : m, 0);
    for (const n of [o.extra, o.extra2]) {
      const x = n && EXTRAS[n]; if (!x || !x.decal) continue;
      layers.push(L({ decal: x.decal, inf: inf + .002 + (x.inf || 0), fit: .006, c1: x.c1, c2: x.c2 || 'c', hem: -.09, neck: .1, sleeve: -1, vd: 0 }));
    }
    let hat = o.hat && o.hat !== 'none' ? o.hat : null;
    if (!hat && top && top.hood && dress.hood) hat = 'hood';
    return { layers, hat, tones: u ? u.tones : SCHEMES[(dress.scheme || 0) % SCHEMES.length], glasses: o.glasses || 'none' };
  }

  // Counts combinations that pass the rule, one number per body. Colours, hair and build are left out so the number means clothing only.
  function count() {
    const out = { m: 0, f: 0 };
    for (const g of ['m', 'f']) {
      const seen = new Set();
      for (const f of ['c', 'o', 'f', 's', 'w', 'h']) {
        const pool = T => Object.keys(T).filter(k => !T[k].uni && has(T[k], f) && fits(T[k], g));
        const tops = pool(TOPS), bots = pool(BOTTOMS), ones = pool(ONEPIECE), shoes = pool(SHOES), hats = pool(HATS), extras = pool(EXTRAS);
        for (const s of shoes) for (const h of hats) for (const x of extras) {
          for (const t of tops) for (const b of bots) if (extraFits(EXTRAS[x], t, b)) seen.add(`${t}|${b}|${s}|${h}|${x}`);
          for (const t of ones) if (extraFits(EXTRAS[x], t, null)) seen.add(`${t}||${s}|${h}|${x}`);
        }
      }
      out[g] = seen.size;
    }
    const pub = T => Object.keys(T).filter(k => !T[k].uni).length;
    out.pieces = { tops: pub(TOPS), bottoms: pub(BOTTOMS), onepiece: pub(ONEPIECE), shoes: pub(SHOES), hats: pub(HATS), extras: pub(EXTRAS), uniforms: Object.keys(UNIFORMS).length, hair: { m: HAIR.m.length, f: HAIR.f.length }, tones: SCHEMES.length };
    return out;
  }

  const names = () => [...Object.keys(ALIAS), ...Object.keys(UNIFORMS), ...Object.keys(ONEPIECE), ...Object.keys(TOPS).filter(k => !TOPS[k].uni), ...Object.keys(BOTTOMS).filter(k => !BOTTOMS[k].uni)];
  root.Wardrobe = { TOPS, BOTTOMS, ONEPIECE, SHOES, HATS, EXTRAS, UNIFORMS, SCHEMES, HAIRDO, HAIR, FACES, cast, outfitOf, count, names };
})(typeof window !== 'undefined' ? window : globalThis);
