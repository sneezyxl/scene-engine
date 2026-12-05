/* Draws the general kit in the signage style. One flat ground, a floor line, tinted objects, people with no faces. */
(function () {
  const K = window.SceneKit, Rig = window.SceneRig, NS = 'http://www.w3.org/2000/svg', U = 100;
  const PAL = {
    teal: ['#3b7470', '#73a79e', '#5b918a'], ochre: ['#c77a33', '#e8ae6d', '#d99450'], navy: ['#151c33', '#3a4566', '#293350'], coral: ['#a8452f', '#d6806a', '#c2654f'],
    slate: ['#2d4f73', '#5f83a6', '#4a6d90'], plum: ['#5c3a63', '#927098', '#785580'], green: ['#3f6b45', '#7ea57d', '#638c66']
  };
  // Older drawings named fixed colours. Everything is now a tint of the ground, plus one accent chosen to stand out from it.
  const TONE = { i: 'D', c: 'P', s: 'M', n: 'D', d: 'M', b: 'M', g: 'M', k: 'A', m: 'A' };
  const ACCENT = { teal: '#e4603a', ochre: '#7c2a22', navy: '#e4603a', coral: '#f0c04a', slate: '#e7ad34', plum: '#e7ad34', green: '#e7ad34' };
  const T = { i: '#141a2e', c: '#f3e7cc', s: '#c9b998', k: '#e4603a', m: '#e7ad34', b: '#6aa4c6', g: '#5d9a63', n: '#7c2a22', d: '#4a5678' };
  // Each picture: bottom-centre at 0,0, about 100 tall. A list of [tone, path].
  const ART = {
    computer: [['D', 'M-46 -82H46V-22H-46Z'], ['P', 'M-41 -77H41V-27H-41Z'], ['D', 'M-5 -22H5V-8H-5Z'], ['D', 'M-20 -8H20V0H-20Z'], ['M', 'M-34 -68H10V-63H-34ZM-34 -58H24V-53H-34ZM-34 -48H-4V-43H-34Z']],
    laptop: [['D', 'M-36 -52H36L32 -6H-32Z'], ['P', 'M-31 -47H31L28 -10H-28Z'], ['D', 'M-44 -6H44L40 0H-40Z'], ['M', 'M-22 -38H12V-34H-22ZM-22 -29H20V-25H-22Z']],
    tv: [['D', 'M-60 -88H60V-16H-60Z'], ['M', 'M-55 -83H55V-21H-55Z'], ['P', 'M-55 -83L-10 -83L-40 -21H-55Z'], ['D', 'M-20 -16H20L26 -6H-26Z'], ['D', 'M-32 -6H32V0H-32Z']],
    sofa: [['D', 'M-66 -46H-52V-8H-66ZM52 -46H66V-8H52Z'], ['M', 'M-54 -58H54V-30H-54Z'], ['P', 'M-52 -30H-2V-12H-52ZM2 -30H52V-12H2Z'], ['D', 'M-60 -12H60V-5H-60ZM-56 -5H-50V0H-56ZM50 -5H56V0H50Z']],
    table: [['M', 'M-62 -50H62V-44H-62Z'], ['D', 'M-54 -44H-48V0H-54ZM48 -44H54V0H48Z']],
    desk: [['M', 'M-66 -50H66V-44H-66Z'], ['D', 'M-60 -44H-54V0H-60ZM26 -44H60V0H26Z'], ['P', 'M31 -38H55V-26H31ZM31 -22H55V-10H31Z']],
    fridge: [['P', 'M-30 -140H30V0H-30Z'], ['M', 'M-30 -96H30V-92H-30Z'], ['D', 'M-24 -120H-20V-104H-24ZM-24 -84H-20V-58H-24Z']],
    stove: [['M', 'M-34 -62H34V0H-34Z'], ['D', 'M-28 -46H28V-8H-28Z'], ['P', 'M-24 -41H24V-13H-24Z'], ['D', 'M-34 -66H34V-62H-34ZM-22 -70H-6V-66H-22ZM6 -70H22V-66H6Z']],
    radiator: [['M', 'M-46 -56H-38V-6H-46ZM-32 -56H-24V-6H-32ZM-18 -56H-10V-6H-18ZM-4 -56H4V-6H-4ZM10 -56H18V-6H10ZM24 -56H32V-6H24ZM38 -56H46V-6H38Z'], ['D', 'M-48 -14H48V-11H-48ZM-48 -50H48V-47H-48ZM-44 -6H-40V0H-44ZM40 -6H44V0H40Z']],
    floorlamp: [['D', 'M-2 -130H2V-5H-2ZM-16 -5H16V0H-16Z'], ['P', 'M-22 -130L-13 -160H13L22 -130Z']],
    bike: [['D', 'M-34 -38a18 18 0 1 0 .01 0Zm0 5a13 13 0 1 1 -.01 0ZM34 -38a18 18 0 1 0 .01 0Zm0 5a13 13 0 1 1 -.01 0Z'], ['M', 'M-34 -21L-14 -46H20L34 -21L28 -18L17 -40H-11L-4 -18ZM-4 -18L-1 -20L20 -46L17 -48ZM-18 -52H-4V-48H-18ZM17 -52L30 -56L31 -52L20 -46Z']],
    bus: [['P', 'M-92 -74H88Q94 -74 94 -66V-14H-92Z'], ['D', 'M-84 -66H-54V-44H-84ZM-48 -66H-18V-44H-48ZM-12 -66H18V-44H-12ZM24 -66H54V-44H24ZM60 -66H90V-40H60Z'], ['A', 'M-92 -36H94V-30H-92Z'], ['D', 'M-54 -22a11 11 0 1 0 .01 0ZM56 -22a11 11 0 1 0 .01 0Z']],
    truck: [['M', 'M-90 -74H28V-16H-90Z'], ['P', 'M32 -56H66L88 -36V-16H32Z'], ['D', 'M40 -50H62L78 -36H40Z'], ['D', 'M-60 -22a11 11 0 1 0 .01 0ZM58 -22a11 11 0 1 0 .01 0Z']],
    window: [['M', 'M-46 -120H46V-20H-46Z'], ['P', 'M-40 -114H-3V-74H-40ZM3 -114H40V-74H3ZM-40 -68H-3V-26H-40ZM3 -68H40V-26H3Z'], ['D', 'M-52 -20H52V-14H-52Z']],
    picture: [['D', 'M-34 -90H34V-40H-34Z'], ['P', 'M-29 -85H29V-45H-29Z'], ['M', 'M-25 -49L-8 -74L4 -58L13 -68L25 -49Z']],
    shelf: [['D', 'M-46 -100H-41V0H-46ZM41 -100H46V0H41ZM-46 -100H46V-95H-46ZM-46 -52H46V-47H-46ZM-46 -5H46V0H-46Z'], ['M', 'M-36 -95h8v43h-8zM-25 -88h7v36h-7zM-14 -95h9v43h-9zM2 -84h7v32h-7zM14 -95h8v43h-8zM-34 -47h9v42h-9zM-20 -40h7v35h-7zM-8 -47h8v42h-8zM8 -38h8v33h-8zM22 -47h9v42h-9z']],
    coatstand: [['D', 'M-2 -140H2V-6H-2ZM-16 -6H16V0H-16ZM-14 -128L0 -136L14 -128L14 -124L0 -130L-14 -124Z'], ['M', 'M-18 -126C-20 -92 -16 -66 -12 -56H4C6 -76 6 -104 2 -128Z']],
    bin: [['D', 'M-18 -44H18L14 0H-14Z'], ['M', 'M-22 -48H22V-44H-22Z']],
    rug: [['M', 'M-80 -3H80L92 12H-92Z'], ['P', 'M-64 0H64L72 9H-72Z']],
    chair: [['M', 'M-24 -48H22V-42H-24ZM-24 -42H-19V0H-24ZM17 -42H22V0H17ZM-24 -92H-19V-46H-24Z'], ['D', 'M-19 -86H-14V-76H-19ZM-19 -70H-14V-60H-19Z']],
    plant: [['D', 'M-20 -38H20L14 0H-14Z'], ['M', 'M0 -36C-6 -62 -24 -70 -38 -70C-32 -52 -18 -40 0 -36ZM0 -36C6 -66 22 -78 38 -78C32 -58 18 -42 0 -36ZM0 -36C-8 -70 -4 -92 4 -100C14 -80 10 -56 0 -36Z']],
    ball: [['i', 'M0 -60a30 30 0 1 0 .01 0Z'], ['c', 'M-20 -42a24 24 0 0 1 14 -13a30 30 0 0 0 -14 13Z'], ['d', 'M8 -5a26 26 0 0 0 17 -17a34 34 0 0 1 -17 17Z']],
    box: [['s', 'M-38 -72H38V0H-38Z'], ['c', 'M-38 -72H38V-52H-38Z'], ['i', 'M-7 -72H7V-40H-7Z']],
    feather: [['c', 'M-46 -18C-30 -36 8 -44 46 -30C22 -8 -20 -4 -46 -18Z'], ['k', 'M-56 -9C-24 -24 12 -30 46 -30L46 -28C12 -27 -24 -21 -55 -7Z']],
    book: [['n', 'M-42 -66H42V-8H-42Z'], ['c', 'M-34 -8H42V-1H-34Z'], ['m', 'M-20 -50H20V-44H-20ZM-14 -38H14V-34H-14Z']],
    cup: [['c', 'M-32 -72H32L25 0H-25Z'], ['b', 'M-29 -48H29L25 -4H-25Z'], ['c', 'M30 -60C52 -62 52 -26 28 -24L29 -32C42 -34 42 -52 30 -51Z']],
    flask: [['c', 'M-10 -96H10V-62L34 -8Q38 0 28 0H-28Q-38 0 -34 -8L-10 -62Z'], ['g', 'M-20 -36H20L31 -8Q33 -4 27 -4H-27Q-33 -4 -31 -8Z'], ['s', 'M-14 -100H14V-92H-14Z']],
    ice: [['c', 'M0 -80L34 -60L0 -40L-34 -60Z'], ['b', 'M-34 -60L0 -40V0L-34 -20Z'], ['s', 'M34 -60L0 -40V0L34 -20Z']],
    water: [['b', 'M0 -84C14 -60 32 -42 32 -26A32 26 0 0 1 -32 -26C-32 -42 -14 -60 0 -84Z'], ['c', 'M-18 -28C-18 -20 -12 -14 -5 -12C-12 -18 -14 -24 -14 -30Z']],
    lamp: [['s', 'M-3 -66H3V-6H-3Z'], ['i', 'M-20 -6H20V0H-20Z'], ['m', 'M-28 -66L-16 -96H16L28 -66Z']],
    plane: [['M', 'M-52 -44L-41 -44L-26 -24L-48 -24Z'], ['M', 'M-54 -27L-40 -27L-30 -21L-50 -21Z'], ['P', 'M-50 -25C-36 -28 -14 -30 22 -30C38 -30 47 -27 52 -21C47 -16 36 -14 20 -14C-6 -14 -30 -15 -42 -18Z'], ['D', 'M-44 -19C-22 -16.5 2 -15.8 20 -15.8C36 -15.8 45 -17 50 -20.5C51 -18 42 -14.5 20 -14.5C-4 -14.5 -28 -15.2 -42 -17.6Z'], ['M', 'M-10 -20L12 -20L-14 -1L-24 -1Z'], ['D', 'M-5 -13H8Q11 -10 8 -8H-5Q-7 -10 -5 -13Z'], ['D', 'M39 -27L46 -25L47 -23H39Z'], ['A', 'M-38 -21.8C-16 -20 8 -19.6 37 -20.2V-19C8 -18.4 -16 -18.8 -38 -20.4Z'], ['D', 'M-30 -25.5h2.4v2.6h-2.4zM-24.5 -25.5h2.4v2.6h-2.4zM-19 -25.8h2.4v2.6h-2.4zM-13.5 -26h2.4v2.6h-2.4zM-8 -26.2h2.4v2.6h-2.4zM-2.5 -26.3h2.4v2.6h-2.4zM3 -26.4h2.4v2.6h-2.4zM8.5 -26.5h2.4v2.6h-2.4zM14 -26.5h2.4v2.6h-2.4zM19.5 -26.5h2.4v2.6h-2.4zM25 -26.5h2.4v2.6h-2.4zM30.5 -26.4h2.4v2.6h-2.4z']],
    tree: [['n', 'M-6 -40H6V0H-6Z'], ['g', 'M0 -100C22 -100 34 -82 28 -66C40 -54 30 -30 8 -34H-8C-30 -30 -40 -54 -28 -66C-34 -82 -22 -100 0 -100Z']],
    sun: [['m', 'M0 -74a26 26 0 1 0 .01 0Z'], ['m', 'M-3 -100H3V-80H-3ZM-3 -20H3V0H-3ZM-50 -53V-47H-30V-53ZM30 -53V-47H50V-53ZM-37 -84L-33 -88L-19 -74L-23 -70ZM19 -26L23 -30L37 -16L33 -12ZM-37 -16L-33 -12L-19 -26L-23 -30ZM19 -74L23 -70L37 -84L33 -88Z']],
    cloud: [['c', 'M-34 0A18 18 0 0 1 -38 -34A24 24 0 0 1 2 -46A20 20 0 0 1 36 -34A17 17 0 0 1 36 0Z']],
    bolt: [['m', 'M12 -100L-24 -44H-2L-14 0L28 -60H4Z']],
    coin: [['s', 'M0 -66a33 33 0 1 0 .01 0Z'], ['m', 'M-4 -66a33 33 0 1 0 .01 0Z'], ['n', 'M-7 -52H-1V-14H-7Z']],
    heart: [['k', 'M0 0C-46 -28 -44 -68 -20 -68C-10 -68 -3 -60 0 -54C3 -60 10 -68 20 -68C44 -68 46 -28 0 0Z']],
    car: [['P', 'M-50 -13V-22C-48 -26 -40 -28 -30 -29L-16 -41C-13 -43 -8 -44 -2 -44H14C20 -44 24 -42 28 -38L37 -29C44 -28 49 -25 50 -21V-13C50 -11 49 -10 47 -10H-47C-49 -10 -50 -11 -50 -13Z'], ['M', 'M-22 -29L-12 -39C-10 -40.5 -7 -41 -3 -41H5V-29ZM9 -41H14C18 -41 21 -39.5 24 -36.5L31 -29H9Z'], ['A', 'M-50 -21C-48 -22 -46 -22 -44 -21V-18H-50ZM44 -22L50 -20V-17H44Z'], ['D', 'M-50 -13H50V-10H-50Z'], ['D', 'M-26 -24a11 11 0 1 0 .01 0ZM26 -24a11 11 0 1 0 .01 0Z'], ['P', 'M-26 -18a5 5 0 1 0 .01 0ZM26 -18a5 5 0 1 0 .01 0Z']],
    phone: [['i', 'M-20 -80H20V0H-20Z'], ['b', 'M-16 -72H16V-10H-16Z'], ['c', 'M-3 -7H3V-3H-3Z']],
    headphones: [['i', 'M-36 -30C-40 -88 40 -88 36 -30H28C30 -76 -30 -76 -28 -30Z'], ['k', 'M-42 -40H-24V-4H-42ZM24 -40H42V-4H24Z']],
    wave: [['c', 'M-50 -22C-38 -46 -26 -46 -14 -22C-2 2 10 2 22 -22C30 -38 40 -44 50 -36V-28C42 -34 34 -30 28 -18C14 8 -4 8 -20 -18C-30 -36 -38 -34 -46 -18Z']],
    house: [['c', 'M-36 -52H36V0H-36Z'], ['k', 'M-46 -48L0 -90L46 -48Z'], ['n', 'M-9 -28H9V0H-9Z'], ['b', 'M16 -38H30V-22H16ZM-30 -38H-16V-22H-30Z']],
    magnet: [['k', 'M-34 -80H-12V-40C-12 -24 12 -24 12 -40V-80H34V-40C34 0 -34 0 -34 -40Z'], ['c', 'M-34 -80H-12V-64H-34ZM12 -80H34V-64H12Z']],
    rocket: [['M', 'M-9 -30L-19 -6V-2L-8 -12ZM9 -30L19 -6V-2L8 -12Z'], ['P', 'M0 -100C7 -92 9.5 -80 9.5 -68V-8H-9.5V-68C-9.5 -80 -7 -92 0 -100Z'], ['A', 'M0 -100C6 -93 8.2 -85 9 -76H-9C-8.2 -85 -6 -93 0 -100Z'], ['D', 'M-9.5 -52H9.5V-49H-9.5ZM-9.5 -26H9.5V-23H-9.5Z'], ['D', 'M-6 -8H6L8 0H-8Z'], ['M', 'M-1 -74H3V-58H-1Z']],
    clock: [['c', 'M0 -80a40 40 0 1 0 .01 0Z'], ['i', 'M-2 -68H2V-40H-2ZM-2 -42H22V-38H-2Z']],
    speaker: [['i', 'M-30 -92H30V0H-30Z'], ['s', 'M0 -40a20 20 0 1 0 .01 0ZM0 -86a10 10 0 1 0 .01 0Z'], ['i', 'M0 -28a8 8 0 1 0 .01 0Z']],
    battery: [['i', 'M-20 -80H20V0H-20Z'], ['s', 'M-8 -88H8V-80H-8Z'], ['g', 'M-14 -34H14V-6H-14Z']],
    gear: [['s', 'M-7 -80H7L9 -68L18 -64L28 -71L38 -61L31 -51L35 -42L47 -40V-26L35 -24L31 -15L38 -5L28 5L18 -2L9 2L7 14H-7L-9 2L-18 -2L-28 5L-38 -5L-31 -15L-35 -24L-47 -26V-40L-35 -42L-31 -51L-38 -61L-28 -71L-18 -64L-9 -68Z'], ['i', 'M0 -48a15 15 0 1 0 .01 0Z']],
    ear: [['s', 'M-22 -50C-22 -96 34 -96 32 -50C32 -28 8 -24 6 -6C4 8 -20 4 -20 -12H-10C-10 -2 -4 -2 -4 -10C-2 -30 22 -32 22 -50C22 -82 -12 -82 -12 -50Z']],
    leaf: [['g', 'M-40 0C-44 -40 -10 -72 40 -70C42 -22 8 8 -40 0Z'], ['c', 'M-48 8L30 -60L32 -58L-46 10Z']],
    moon: [['c', 'M14 -92A46 46 0 1 0 14 0A36 36 0 1 1 14 -92Z']],
    star: [['m', 'M0 -80L10 -50H42L16 -32L26 0L0 -20L-26 0L-16 -32L-42 -50H-10Z']],
    key: [['m', 'M-18 -80a18 18 0 1 0 .01 0ZM-6 -56H42V-46L34 -46V-36H26V-46H-6Z'], ['i', 'M-18 -70a7 7 0 1 0 .01 0Z']],
    door: [['n', 'M-28 -100H28V0H-28Z'], ['k', 'M-20 -92H20V-58H-20ZM-20 -50H20V-8H-20Z'], ['m', 'M14 -52h6v6h-6z']]
  };
  const SET_ART = {
    room: [],
    lab: [['l', 'M40 -112h700v9h-700zM55 -103h9v103h-9zM715 -103h9v103h-9z'], ['d', 'M90 -360h150v8h-150zM90 -270h150v8h-150zM92 -352h6v82h-6zM232 -352h6v82h-6z'], ['d', 'M110 -320h20v50h-20zM145 -335h15v65h-15zM175 -310h24v40h-24z'], ['d', 'M540 -350h170v120h-170zM548 -342v104h154v-104z'], ['l', 'M600 -112v-32h10v32z']],
    outside: [['d', 'M-700 -70C-500 -110 -350 -40 -200 -60C0 -140 120 -40 300 -80C500 -130 600 -50 900 -90C1100 -120 1250 -60 1400 -80V0H-700Z'], ['l', 'M60 -130h10v130h-10zM35 -200h60l-30 -70zM30 -130h70l-35 -90z'], ['d', 'M640 -300a42 42 0 1 0 .01 0Z', 'disc']],
    cabin: [['d', 'M-100 -340C200 -420 600 -420 900 -340V-326C600 -404 200 -404 -100 -326Z'], ['l', 'M60 -140h24v-90h14v90h60v14h-74v126h-14v-126h-10zM280 -140h24v-90h14v90h60v14h-74v126h-14v-126h-10zM500 -140h24v-90h14v90h60v14h-74v126h-14v-126h-10z'], ['d', 'M100 -290h46v62h-46zM320 -290h46v62h-46zM540 -290h46v62h-46z']],
    theater: [['d', 'M60 -360h680v170h-680zM72 -348v146h656v-146z'], ['l', 'M-100 -100h1000v40h-1000zM-100 -60h1000v8h-1000z'], ['d', 'M90 -130h60v30h-60zM210 -130h60v30h-60zM330 -130h60v30h-60zM450 -130h60v30h-60zM570 -130h60v30h-60zM690 -130h60v30h-60z']],
    street: [],
    blank: []
  };
  // Decoration is a variable: any of these can stand in any slot on the back wall. All are tints of the ground.
  const DECOR_ART = {
    table: [['l', 'M-88 -74H88V-64H-88ZM-78 -64H78V-22H-78Z'], ['d', 'M-26 -60h4v34h-4zM22 -60h4v34h-4z'], ['l', 'M-72 -22h7v22h-7zM65 -22h7v22h-7z'], ['d', 'M-50 -74h26l-3 -8h-20zM26 -74h12v-30h-12z']],
    lamp: [['l', 'M-3 -150H3V-6H-3ZM-20 -6H20V0H-20Z'], ['d', 'M-32 -150L-20 -194H20L32 -150Z']],
    plant: [['d', 'M-26 -62H26L18 0H-18Z'], ['l', 'M0 -60C-8 -100 -36 -112 -56 -112C-48 -86 -28 -66 0 -60ZM0 -60C8 -104 34 -122 58 -122C50 -92 28 -68 0 -60ZM0 -60C-12 -112 -6 -150 6 -178C22 -140 16 -94 0 -60ZM0 -60C-24 -78 -44 -82 -64 -74C-46 -56 -22 -52 0 -60ZM0 -60C22 -80 44 -86 66 -76C48 -56 22 -50 0 -60Z']],
    picture: [['l', 'M-46 -226H46V-138H-46ZM-38 -218V-146H38V-218Z'], ['d', 'M-28 -150L-8 -184L6 -164L16 -176L30 -150Z'], ['l', 'M-1 -238h2v12h-2z']],
    window: [['d', 'M-70 -320H70V-120H-70ZM-61 -311V-129H61V-311Z'], ['d', 'M-3 -311H3V-129H-3ZM-61 -224H61V-218H-61Z'], ['l', 'M-80 -120H80V-111H-80Z']],
    bookcase: [['l', 'M-74 -260H74V-252H-74ZM-74 -176H74V-170H-74ZM-74 -92H74V-86H-74ZM-74 -8H74V0H-74ZM-74 -260H-67V0H-74ZM67 -260H74V0H67Z'], ['d', 'M-60 -252h9v76h-9zM-48 -240h8v64h-8zM-36 -250h11v74h-11zM-20 -232h8v56h-8zM14 -246h10v70h-10zM28 -236h8v60h-8zM40 -250h12v74h-12zM-60 -158h12v66h-12zM-44 -168h8v76h-8zM-30 -150h10v58h-10zM6 -166h8v74h-8zM18 -158h12v66h-12zM36 -148h8v56h-8zM-58 -70h10v62h-10zM-44 -82h12v74h-12zM-26 -66h8v58h-8zM10 -78h11v70h-11zM26 -68h8v60h-8zM40 -80h10v72h-10z']],
    chair: [['l', 'M-22 -58H22V-50H-22ZM-22 -50H-15V0H-22ZM15 -50H22V0H15ZM15 -128H22V-52H15Z'], ['d', 'M0 -122H15V-112H0ZM0 -98H15V-88H0Z']],
    door: [['d', 'M-46 -220H46V0H-46ZM-38 -212V0H38V-212Z'], ['l', 'M-29 -202H29V-122H-29ZM-29 -108H29V-14H-29Z'], ['d', 'M24 -106a4 4 0 1 0 .01 0Z']],
    clock: [['l', 'M0 -222a32 32 0 1 0 .01 0Z'], ['d', 'M0 -214a24 24 0 1 0 .01 0Z'], ['l', 'M-1.5 -208h3v20h-3zM-1.5 -192h17v3h-17z']],
    radiator: [['l', 'M-60 -66h7v58h-7zM-46 -66h7v58h-7zM-32 -66h7v58h-7zM-18 -66h7v58h-7zM-4 -66h7v58h-7zM10 -66h7v58h-7zM24 -66h7v58h-7zM38 -66h7v58h-7zM52 -66h7v58h-7z'], ['d', 'M-62 -18H61V-14H-62ZM-62 -58H61V-54H-62Z'], ['l', 'M-56 -8h4v8h-4zM50 -8h4v8h-4z']]
  };
  Object.assign(DECOR_ART, {
    sofa: [['d', 'M-104 -74H-82V-14H-104ZM82 -74H104V-14H82Z'], ['l', 'M-84 -92H84V-48H-84ZM-80 -46H-4V-20H-80ZM4 -46H80V-20H4Z'], ['d', 'M-96 -20H96V-8H-96ZM-88 -8H-80V0H-88ZM80 -8H88V0H80Z']],
    tv: [['d', 'M-92 -140H92V-30H-92Z'], ['l', 'M-85 -133H85V-37H-85Z'], ['d', 'M-34 -30H34V-22H-34ZM-90 -22H90V-14H-90ZM-84 -14H-76V0H-84ZM76 -14H84V0H76Z']],
    fridge: [['l', 'M-46 -220H46V0H-46Z'], ['d', 'M-46 -150H46V-144H-46ZM-38 -190H-32V-162H-38ZM-38 -134H-32V-90H-38Z']],
    desk: [['l', 'M-100 -78H100V-68H-100ZM-92 -68H-82V0H-92ZM40 -68H92V0H40Z'], ['d', 'M-52 -152H40V-96H-52ZM-46 -146V-102H34V-146ZM-10 -96H-2V-78H-10ZM-30 -82H18V-78H-30Z', 1], ['d', 'M48 -56H84V-40H48ZM48 -32H84V-16H48Z']],
    coatstand: [['l', 'M-3 -220H3V-10H-3ZM-26 -10H26V0H-26ZM-22 -200L0 -214L22 -200L22 -194L0 -204L-22 -194Z'], ['d', 'M-28 -198C-32 -146 -24 -100 -18 -86H6C10 -120 10 -162 4 -202Z']],
    rug: []
  });
  const DECOR_X = { 'far-left': 90, left: 245, center: 400, right: 555, 'far-right': 710 };
  Object.assign(ART, window.SceneObjects.ART);
  const Paper = window.PaperKit = {};
  // The film's style (kit_style.js): its palette changes every colour here at the source, so people, sets and objects stay one family.
  const SS = window.SceneStyle;
  // A film that changes style has one drawing per style; each puts its own style back here when it draws.
  let STYLE = null, active = null;
  const col = (h, keep) => (SS && STYLE ? SS.colour(h, STYLE, keep) : h);
  // A spot palette's accent is its one red.
  const palOf = name => (PAL[name] || PAL.teal).map(h => col(h, 'grey')), accOf = name => (STYLE && STYLE.palette === 'spot' ? SS.KEEP : col(ACCENT[name] || ACCENT.teal));
  const hexMix = (a, b, t) => { const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // People are cut from tints of the ground itself, so the picture stays one family of colour and only props stand out.
  function peopleTones(ground) {
    const dark = parseInt(ground.slice(1, 3), 16) + parseInt(ground.slice(3, 5), 16) + parseInt(ground.slice(5, 7), 16) < 170;
    return dark ? [hexMix(ground, '#f3e7cc', .3), hexMix(ground, '#f3e7cc', .5), hexMix(ground, '#f3e7cc', .8)] : [hexMix(ground, '#06121a', .62), hexMix(ground, '#06121a', .3), hexMix(ground, '#f3e7cc', .52)];
  }
  // The floor: the same colour as the wall, read only from one back line and two side lines coming towards you.
  const BACK_Y = -46, FRONT_Y = 72, MID_X = 400;
  const scaleAt = K.scaleAt;
  const floorY = d => FRONT_Y + (BACK_Y - FRONT_Y) * d;
  const spreadAt = K.spreadAt;
  const proj = (x, y, d) => { const s = scaleAt(d); return [MID_X + (x * U - MID_X) * spreadAt(d), floorY(d) - y * U * s]; };
  const INDOOR = { room: 1, lab: 1, cabin: 1, theater: 1 };
  // What each look is made of. d, m and p are the dark, middle and pale tints of the ground.
  const LOOK = {
    suit: { legs: 'd', top: 'd', arms: 'd', hem: .2, inner: 'p', hair: 'short' },
    dress: { legs: 'd', top: 'm', arms: 'm', dress: .3, hair: 'bun' },
    sweater: { legs: 'm', top: 'd', arms: 'd', zig: true, hair: 'short' },
    shirt: { legs: 'd', top: 'm', arms: 'm', hem: .08, hair: 'bald', beard: true, glasses: true },
    skirt: { legs: 'd', top: 'd', arms: 'd', dress: .1, skirt: 'm', hair: 'long' },
    coat: { legs: 'd', top: 'p', arms: 'p', hem: .42, inner: 'd', hair: 'short', scarf: false }
  };
  const tone = t => 'fill:var(--p' + t + ')';
  Paper.proj = proj; Paper.ART = ART; Paper.DECOR_ART = DECOR_ART; Paper.TONE = TONE; Paper.ACCENT = ACCENT;
  // The whole colour family of one ground, for anything else that draws in this style.
  Paper.palette = name => { const p = palOf(name), t = peopleTones(p[0]); return { wall: p[0], line: p[1], lineD: p[2], lineX: hexMix(p[2], t[0], .4), lineP: hexMix(p[0], p[1], .62), pd: t[0], pm: t[1], pp: t[2], sheet: hexMix(p[0], '#f3e7cc', .78), mazeLine: hexMix(p[0], '#f3e7cc', .5), acc: accOf(name) }; };
  let made = 0;
  Paper.create = function (svg, tl, opts) {
    STYLE = opts && opts.style && SS && !SS.plain(opts.style) ? opts.style : null;
    const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); (parent || svg).appendChild(n); return n; };
    const S = STYLE, sid = 'sk' + (++made), inked = S && (S.line === 'ink' || S.line === 'fine' || S.line === 'pale'), shaded = S && S.shading !== 'flat', piece = S && (S.line === 'cut' || S.texture === 'rough');
    if (S) {
      // What the style needs, defined once: the shadow band's mask, the halftone dots, the cut edge, and the ink lines' rule.
      const defs = el('defs', {});
      if (shaded) {
        const hard = S.shading !== 'soft', g = el('linearGradient', { id: sid + '-g', gradientUnits: 'userSpaceOnUse', x1: -30, y1: -95, x2: 45, y2: -5 }, defs);
        (hard ? [[0, '#000'], [.52, '#000'], [.52, '#fff'], [1, '#fff']] : [[0, '#000'], [.3, '#000'], [1, '#fff']]).forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g));
        const m = el('mask', { id: sid + '-m', maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse', x: -600, y: -700, width: 1200, height: 1000 }, defs);
        el('rect', { x: -600, y: -700, width: 1200, height: 1000, fill: `url(#${sid}-g)` }, m);
        if (S.shading === 'halftone') { const pt = el('pattern', { id: sid + '-dots', patternUnits: 'userSpaceOnUse', width: 4.5, height: 4.5, patternTransform: 'rotate(45)' }, defs); el('circle', { cx: 2.25, cy: 2.25, r: 1.25, style: 'fill:var(--skInk)' }, pt); }
        if (S.shading === 'hatch') { const pt = el('pattern', { id: sid + '-dots', patternUnits: 'userSpaceOnUse', width: 4, height: 4, patternTransform: 'rotate(-40)' }, defs); el('rect', { x: 0, y: 0, width: 1.1, height: 4, style: 'fill:var(--skInk)' }, pt); }
      }
      if (piece) {
        const f = el('filter', { id: sid + '-p', x: '-25%', y: '-25%', width: '150%', height: '150%' }, defs);
        let src = 'SourceGraphic';
        if (S.texture === 'rough') { el('feTurbulence', { type: 'fractalNoise', baseFrequency: .05, numOctaves: 2, seed: 7, result: 'n' }, f); el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 3, xChannelSelector: 'R', yChannelSelector: 'G', result: 'r' }, f); src = 'r'; }
        if (S.line === 'cut') {
          el('feMorphology', { in: src, operator: 'dilate', radius: 1.7, result: 'e' }, f);
          el('feFlood', { style: 'flood-color:var(--skSheet)', result: 's' }, f); el('feComposite', { in: 's', in2: 'e', operator: 'in', result: 'b' }, f);
          el('feOffset', { in: 'e', dx: 2.2, dy: 2.8, result: 'o' }, f); el('feFlood', { 'flood-color': '#0a0e18', 'flood-opacity': .3, result: 'k' }, f); el('feComposite', { in: 'k', in2: 'o', operator: 'in', result: 'd' }, f);
          const mg = el('feMerge', {}, f); ['d', 'b', src].forEach(n => el('feMergeNode', { in: n }, mg));
        }
      }
      if (inked) {
        const css = el('style', {}, defs);
        css.textContent = `.${sid} .sk-ob path,.${sid} .sk-bk path{stroke:var(--skInk);stroke-width:var(--skW);stroke-linejoin:round;stroke-linecap:round;paint-order:stroke;vector-effect:non-scaling-stroke}.${sid} .sk-bk path{stroke-width:calc(var(--skW) * .7)}.${sid} .sk-sh path{stroke:none}.${sid} .sk-wd :is(path,rect,circle,ellipse,polygon)[fill]:not([fill="none"]):not([stroke]):not(.sk-no *):not(defs *){stroke:var(--skInk);stroke-width:var(--skW);stroke-linejoin:round;paint-order:stroke;vector-effect:non-scaling-stroke}`;
        svg.classList.add(sid); if (opts.front) opts.front.classList.add(sid);
      }
    }
    el('rect', { x: -2000, y: -1500, width: 4800, height: 2500, style: 'fill:var(--wall)' });
    const outsideFloor = el('rect', { x: -2000, y: BACK_Y, width: 4800, height: 900, style: 'fill:var(--lineD);opacity:.5' });
    // Everything on the back wall lives on one layer, which travels slower than the people when the camera moves.
    const backWrap = el('g', S ? Object.assign({ class: 'sk-bk' }, piece ? { filter: `url(#${sid}-p)` } : {}) : {}), setG = {}, skyUsed = tl.order.some(id => tl.ents[id].segs.some(g => { const st = g.f(g.t0); return st && st.sky; }));
    Object.keys(SET_ART).forEach(name => {
      const g = setG[name] = el('g', { opacity: 0, class: 'set', transform: `translate(${MID_X * .28} ${BACK_Y}) scale(.72)` }, backWrap);
      // The far-off sun or moon in the backdrop goes when the film puts its own things in the sky, so there is one sky.
      SET_ART[name].forEach(([t, d, role]) => { if (role === 'disc' && skyUsed) return; el('path', { d, style: t === 'l' ? 'fill:var(--line)' : 'fill:var(--lineD)' }, g); });
    });
    const decorG = el('g', { class: 'set', transform: `translate(${MID_X * .28} ${BACK_Y}) scale(.72)` }, backWrap);
    const OBJ = window.SceneObjects, decorTone = { P: 'var(--lineP)', M: 'var(--lineD)', D: 'var(--lineX)', A: 'var(--line)', i: 'var(--lineX)', c: 'var(--lineP)', s: 'var(--lineD)' };
    const decorOutG = el('g', { class: 'set', opacity: 0, transform: `translate(${MID_X * .28} ${BACK_Y}) scale(.72)` }, backWrap);
    [[tl.decor, decorG], [tl.decorOut, decorOutG]].forEach(([list, parentG]) => (list || []).slice(0, 8).forEach((item, i) => {
      const it = typeof item === 'string' ? { part: item } : (item || {}), x = DECOR_X[it.at] !== undefined ? DECOR_X[it.at] : [245, 555, 90, 710, 400][i % 5], art = DECOR_ART[it.part] && DECOR_ART[it.part].length ? DECOR_ART[it.part] : null;
      if (art) { const g = el('g', { transform: `translate(${x} 0)` }, parentG); art.forEach(([t, d]) => el('path', { d, style: t === 'l' ? 'fill:var(--line)' : 'fill:var(--lineD)' }, g)); return; }
      const a = ART[it.part], info = OBJ.INFO[it.part]; if (!a || !info) return;
      // Any object can stand on the back wall in softer tones, at the size the room is drawn to.
      const k = info[0] * (info[2] === 'out' ? .85 : 1.35), wallY = info[3] === 'wall' ? (OBJ.WALL_Y[it.part] !== undefined ? OBJ.WALL_Y[it.part] : -125) : 0, g = el('g', { transform: `translate(${x} ${wallY}) scale(${k})` }, parentG);
      a.forEach(([t, d]) => el('path', { d, style: 'fill:' + (decorTone[TONE[t] || t] || 'var(--lineD)') }, g));
    }));
    const room = el('g', { opacity: 0, class: 'set' });
    const bl = MID_X - 400 * spreadAt(1) - 6, br = MID_X + 400 * spreadAt(1) + 6;
    el('rect', { x: bl, y: BACK_Y - 5, width: br - bl, height: 7, style: 'fill:var(--line)' }, backWrap).setAttribute('class', 'backline');
    const sideL = el('polygon', { style: 'fill:var(--line)' }, room);
    const sideR = el('polygon', { style: 'fill:var(--line)' }, room);
    const setSides = (ox, oy, s, cx, cy) => { const P = (x, y) => [cx + ox + (x - cx) * s, cy + oy + (y - cy) * s], a = P(bl, BACK_Y + 2), c = P(br, BACK_Y + 2); sideL.setAttribute('points', `${a[0]},${a[1]} ${a[0] + 7 * s},${a[1]} ${bl - 190},300 ${bl - 200},300`); sideR.setAttribute('points', `${c[0]},${c[1]} ${c[0] - 7 * s},${c[1]} ${br + 190},300 ${br + 200},300`); };
    setSides(0, 0, 1, MID_X, -81);
    const shadowsG = el('g', {}), world = el('g', S ? { class: 'sk-ob' } : {}), backline = svg.querySelector('.backline');
    const people3d = opts && opts.people3d, frontSvg = opts && opts.front, worldF = frontSvg ? el('g', S ? { class: 'sk-ob' } : {}, frontSvg) : world;
    const items = {};
    const icon = (name, parent) => {
      const g = el('g', {}, parent), a = ART[name];
      const real = window.SceneObjects.TRUE_COLOR[name] || {};
      if (a) a.forEach(([t0, d]) => { const t = TONE[t0] || t0; el('path', { d, style: real[t] ? 'fill:' + col(real[t]) : t === 'A' ? 'fill:var(--acc)' : 'fill:var(--p' + t.toLowerCase() + ')' }, g); });
      // The shadow side: the same shapes again, dark or dotted, showing only away from the light (top left).
      if (a && shaded) { const dots = S.shading === 'halftone' || S.shading === 'hatch', sh = el('g', { class: 'sk-sh', mask: `url(#${sid}-m)`, style: dots ? 'opacity:.55' : S.shading === 'soft' ? 'opacity:.2' : 'opacity:.3' }, g); a.forEach(([, d]) => el('path', { d, style: dots ? `fill:url(#${sid}-dots)` : 'fill:var(--skInk)' }, sh)); }
      if (!a) { el('path', { d: 'M-46 -56H46V0H-46Z', fill: T.c }, g); const tx = el('text', { x: 0, y: -22, 'text-anchor': 'middle', 'font-size': 16, fill: T.i, 'font-weight': 600 }, g); tx.textContent = String(name).slice(0, 12); }
      return g;
    };
    // An idea is drawn on a card, so it reads as a picture of the idea, not a thing standing in the place: a sun on a card
    // in a kitchen is light, a clock on a card is a gap in time. The card is fitted round the picture's own outline.
    const ideaCard = (name, parent) => {
      const g = el('g', {}, parent), back = el('g', {}, g), pic = icon(name, g);
      let b = null; try { b = pic.getBBox(); } catch (err) { b = null; }
      if (!b || !(b.width > 0)) b = { x: -50, y: -100, width: 100, height: 100 };
      const side = Math.max(b.width, b.height) + 34, cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = side * .14;
      el('rect', { x: (cx - side / 2 + 7).toFixed(1), y: (cy - side / 2 + 8).toFixed(1), width: side.toFixed(1), height: side.toFixed(1), rx: r.toFixed(1), style: 'fill:var(--lineD);opacity:.35' }, back);
      el('rect', { x: (cx - side / 2).toFixed(1), y: (cy - side / 2).toFixed(1), width: side.toFixed(1), height: side.toFixed(1), rx: r.toFixed(1), style: 'fill:' + T.i + ';stroke:var(--sheet,' + T.c + ');stroke-width:5' }, back);
      return g;
    };
    tl.order.forEach(id => {
      const e = tl.ents[id];
      if (e.type === 'prop') {
        const g = el('g', piece ? { opacity: 0, filter: `url(#${sid}-p)` } : { opacity: 0 }, world), under = el('ellipse', { style: 'fill:var(--lineX);opacity:.45' }, g), holder = el('g', {}, g), icons = {};
        const idea = e.segs.some(sg => { const st = sg.f(sg.t0); return st && st.idea; });
        const add = name => { const ic = idea ? ideaCard(name, holder) : icon(name, holder); ic.setAttribute('opacity', 0); icons[name] = ic; };
        e.segs.forEach(sg => { const st = sg.f(sg.t0); if (st && st.icon && !icons[st.icon]) add(st.icon); if (st && st.fromIcon && !icons[st.fromIcon]) add(st.fromIcon); });
        items[id] = { g, under, holder, icons };
      } else if (e.type === 'person' && people3d) {
        items[id] = { real3d: true, shadow: el('ellipse', { style: 'fill:var(--lineX);opacity:.5' }, shadowsG) };
      } else if (e.type === 'person') {
        const g = el('g', {}, world), L = LOOK[e.look] || LOOK.suit;
        items[id] = {
          g, L,
          farArm: el('path', { style: tone(L.arms) }, g), legs: el('path', { style: tone(L.legs) }, g), shoes: el('path', { style: tone('d') }, g),
          skirt: el('path', { style: tone(L.skirt || L.top) }, g), top: el('path', { style: tone(L.top) }, g),
          inner: el('path', { style: tone(L.inner || L.top) }, g), zig: el('path', { fill: 'none', 'stroke-width': 2, style: 'stroke:var(--pp)' }, g),
          skin: el('path', { style: tone('p') }, g), hair: el('path', { style: tone('d') }, g), specs: el('path', { fill: 'none', 'stroke-width': 1.4, style: 'stroke:var(--pd)' }, g),
          nearArm: el('path', { style: tone(L.arms) }, g), hands: el('path', { style: tone('p') }, g)
        };
      } else if (e.type === 'bar') {
        const g = el('g', {}, world), base = el('rect', { x: -16, width: 32, fill: T.m }, g), side = el('rect', { x: 6, width: 10, fill: T.s, opacity: .45 }, g), t = el('text', { 'text-anchor': 'middle', y: 24, 'font-size': 20, 'font-weight': 700, fill: T.c }, g);
        items[id] = { g, base, side, t };
      } else if (e.type === 'arrow') {
        const g = el('g', {}, world), a = el('path', { d: 'M-5 0H5V52H18L0 78L-18 52H-5Z', fill: T.k }, g), t = el('text', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: T.c }, g);
        items[id] = { g, a, t };
      } else if (e.type === 'text') {
        const t = el('text', { 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: T.c, 'font-family': '"Avenir Next","Futura","Century Gothic","Helvetica Neue",-apple-system,sans-serif' }, world);
        items[id] = { t, g: t };
      }
    });
    const orient = a => { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], n = a[(i + 1) % a.length]; s += p[0] * n[1] - n[0] * p[1]; } return s < 0 ? a.slice().reverse() : a; };
    const dPoly = a => 'M' + orient(a).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
    const circ = (c, r, ry) => { const o = []; for (let i = 0; i < 18; i++) { const t = i / 18 * Math.PI * 2; o.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * (ry || r)]); } return dPoly(o); };
    const quad = (a, b, r1, r2) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; return dPoly([[a[0] + nx * r1, a[1] + ny * r1], [b[0] + nx * r2, b[1] + ny * r2], [b[0] - nx * r2, b[1] - ny * r2], [a[0] - nx * r1, a[1] - ny * r1]]); };
    const limb = (a, b, r1, r2) => quad(a, b, r1, r2) + circ(a, r1) + circ(b, r2);
    function drawPerson(it, s) {
      const sol = Rig.solve(s.pose), root = s.pose.root, d = root[2], k = scaleAt(d) * U, L = it.L;
      const J = sol.J.map(j => proj(j[0] + (j[2] - root[2]) * .32, j[1], d));
      const r = v => v * k;
      const nearR = sol.J[7][2] >= sol.J[4][2];
      // Sleeves and trousers are garments: wide, straight, with a flat hem. Only hands and heads are skin.
      const hemQ = (a, b, r1, r2) => quad(a, b, r1, r2) + circ(a, r1);
      const armPath = (sh, el2, ha) => limb(J[sh], J[el2], r(.056), r(.046)) + hemQ(J[el2], J[ha], r(.047), r(.036));
      it.farArm.setAttribute('d', nearR ? armPath(4, 5, 6) : armPath(7, 8, 9));
      it.nearArm.setAttribute('d', nearR ? armPath(7, 8, 9) : armPath(4, 5, 6));
      const trouser = L.dress && !L.skirtShort ? .052 : .072;
      const legPath = (hip, knee, ank) => limb(J[hip], J[knee], r(.09), r(trouser)) + hemQ(J[knee], J[ank], r(trouser), r(L.dress ? .036 : .058));
      it.legs.setAttribute('d', legPath(10, 11, 12) + legPath(14, 15, 16));
      const shoe = (a, t) => { const dx = t[0] - a[0], dy = t[1] - a[1], l = Math.hypot(dx, dy) || 1, vx = dx / l, vy = dy / l; let nx = -vy, ny = vx; if (ny < 0) { nx = -nx; ny = -ny; } const heel = [a[0] + nx * r(.062) - vx * r(.034), a[1] + ny * r(.062) - vy * r(.034)]; const tip = [t[0] + vx * r(.012), t[1] + vy * r(.012)]; return limb(heel, tip, r(.03), r(.024)) + circ(a, r(.042)); };
      it.shoes.setAttribute('d', shoe(J[12], J[13]) + shoe(J[16], J[17]));
      const ux = J[0][0] - J[1][0], uy = J[0][1] - J[1][1], ul = Math.hypot(ux, uy) || 1, dn = [ux / ul, uy / ul];
      const below = (q, m) => [q[0] + dn[0] * r(m), q[1] + dn[1] * r(m)];
      const fitted = L.dress ? .094 : .112, chest = L.dress ? .118 : .138;
      let top = limb(J[4], J[7], r(.056), r(.056));
      top += quad(below(J[1], -.08), below(J[1], .2), r(chest), r(fitted)) + quad(below(J[1], .2), below(J[0], .06), r(fitted), r(L.dress ? .112 : .118)) + circ(below(J[1], -.02), r(chest * .96));
      const kneeMid = [(J[11][0] + J[15][0]) / 2, (J[11][1] + J[15][1]) / 2], gap = Math.hypot(J[11][0] - J[15][0], J[11][1] - J[15][1]);
      if (L.hem) {
        // a jacket or coat hangs from the waist, and its hem follows the knees
        const reach = Math.min(1, L.hem / .44), hemAt = [J[0][0] + (kneeMid[0] - J[0][0]) * reach * .45, J[0][1] + (kneeMid[1] - J[0][1]) * reach + r(L.hem > .3 ? .08 : .02)];
        top += quad(below(J[0], -.02), hemAt, r(.122), r(.132) + gap * .2 * reach);
      }
      it.top.setAttribute('d', top);
      if (L.dress) {
        const hemAt = [J[0][0] + (kneeMid[0] - J[0][0]) * .5, kneeMid[1] + r(L.dress)];
        it.skirt.setAttribute('d', quad(below(J[0], -.05), hemAt, r(.108), r(.132) + gap * .46));
      }
      const fwX = sol.HF[0], frontOn = 1 - Math.min(1, Math.abs(fwX));
      const chestFront = [J[1][0] + fwX * r(.075), J[1][1]];
      if (L.inner) {
        const a = [chestFront[0], chestFront[1] - r(.1)], b = [chestFront[0] + dn[0] * r(.2), chestFront[1] + r(.15)];
        it.inner.setAttribute('d', quad(a, b, r(.024 + .016 * frontOn), r(.008 + .012 * frontOn)) + (L.scarf ? quad(a, [a[0] - fwX * r(.02), a[1] + r(.46)], r(.026), r(.024)) : ''));
      }
      if (L.zig) { const w = r(.075 + .05 * frontOn), y0 = J[1][1] + r(.04), c0 = chestFront[0] - fwX * r(.04); it.zig.setAttribute('d', `M${c0 - w} ${y0}l${w * .4} ${-r(.032)}l${w * .4} ${r(.032)}l${w * .4} ${-r(.032)}l${w * .4} ${r(.032)}l${w * .4} ${-r(.032)}`); }
      const H = J[3], up = [sol.HU[0] * k, -sol.HU[1] * k], fw = [sol.HF[0] * k, -sol.HF[1] * k], fl = Math.hypot(fw[0], fw[1]) / k;
      const at = (a, b) => [H[0] + fw[0] * a + up[0] * b, H[1] + fw[1] * a + up[1] * b];
      let skin = limb(J[2], H, r(.042), r(.038)) + circ(at(0, 0), r(.09), r(.112));
      if (fl > .55) skin += dPoly([at(.074, .022), at(.128, -.028), at(.074, -.044)]);
      it.skin.setAttribute('d', skin);
      const hdL = sol.hdL, hdR = sol.hdR;
      it.hands.setAttribute('d', limb(J[6], [J[6][0] + hdL[0] * r(.085), J[6][1] - hdL[1] * r(.085)], r(.032), r(.02)) + limb(J[9], [J[9][0] + hdR[0] * r(.085), J[9][1] - hdR[1] * r(.085)], r(.032), r(.02)));
      let hair = '';
      if (L.hair === 'short') hair = dPoly([at(-.095, -.02), at(-.093, .074), at(-.03, .125), at(.052, .118), at(.098, .054), at(.04, .07), at(-.03, .05), at(-.052, -.042)]);
      if (L.hair === 'bun') hair = dPoly([at(-.095, -.03), at(-.093, .074), at(-.03, .125), at(.052, .118), at(.095, .054), at(.02, .074), at(-.05, .03), at(-.06, -.05)]) + circ(at(-.08, .105), r(.055));
      if (L.hair === 'long') hair = dPoly([at(-.084, .106), at(.052, .125), at(.098, .054), at(.03, .074), at(-.02, .04), at(-.036, -.235), at(-.122, -.235), at(-.112, .02)]);
      if (L.hair === 'bald') hair = dPoly([at(-.092, -.045), at(-.097, .03), at(-.075, .06), at(-.062, .02), at(-.058, -.05)]);
      if (L.beard) hair += dPoly([at(-.022, -.02), at(.086, -.032), at(.096, -.095), at(.042, -.175), at(-.032, -.118)]);
      it.hair.setAttribute('d', hair);
      if (L.glasses) { const g0 = at(.052, .018), g1 = at(.09, .018); it.specs.setAttribute('d', `M${g0[0].toFixed(1)} ${g0[1].toFixed(1)}L${g1[0].toFixed(1)} ${g1[1].toFixed(1)}`); }
      return J;
    }
    const SHOW_ICON = (it, s) => {
      Object.keys(it.icons).forEach(k => { it.icons[k].setAttribute('opacity', k === s.icon ? 1 : 0); if (s.morph !== undefined && s.morph < 1) { if (k === s.icon) it.icons[k].setAttribute('opacity', s.morph); if (k === s.fromIcon) it.icons[k].setAttribute('opacity', 1 - s.morph); } });
    };
    // One large thing close to the camera at the edge of the frame. It moves fastest of all, and it costs nothing.
    let fgG = null;
    { const list = window.SceneObjects.FOREGROUND[tl.place]; if (list && frontSvg) { let h = 0; for (const c of String(tl.title || 'x')) h = (h * 31 + c.charCodeAt(0)) >>> 0; const name = list[h % list.length], a = ART[name]; if (a) { fgG = el('g', {}); const side = h % 2 ? -1 : 1, g = el('g', { transform: `translate(${MID_X + side * 560} ${FRONT_Y + 118}) scale(${(window.SceneObjects.INFO[name] ? window.SceneObjects.INFO[name][0] : 1) * 1.3})` }, fgG); a.forEach(([, d]) => el('path', { d, style: 'fill:var(--pd)' }, g)); frontSvg.appendChild(fgG); } } }
    // Each world shot is built once and plays over everything else while its beat lasts.
    // The world shots take the film's style too: its palette, its cut or rough edge and its shading pattern.
    const worldLook = S ? { style: S, piece: piece ? `url(#${sid}-p)` : null, dots: shaded && (S.shading === 'halftone' || S.shading === 'hatch') ? `url(#${sid}-dots)` : null } : null;
    const worldLayer = el('g', {}), worlds = tl.beats.map((b, i) => b.world && window.SceneWorlds ? window.SceneWorlds.shot(worldLayer, b.world, b.shot || {}, Paper.palette(b.ground), (tl.title || '') + i, worldLook) : null);
    let inWorld = null;
    // The defs stay shown: Chrome won't paint a pattern or filter from a hidden defs, and the world shots use the style's.
    const setWorld = on => { if (inWorld === on) return; inWorld = on; for (const n of svg.children) if (n !== worldLayer && n.tagName !== 'defs') n.style.display = on ? 'none' : ''; if (frontSvg) for (const n of frontSvg.children) n.style.display = on ? 'none' : ''; };
    let orderKey = '', lastGround = '';
    // The lead is the first person in the film: the one a spot palette dresses in its red.
    const mine = {}, lead = tl.order.find(id => tl.ents[id].type === 'person');
    const mount = () => { STYLE = S; if (active !== mine) { active = mine; lastGround = ''; } };
    return {
      draw(t, cam) {
        mount();
        if (cam) {
          // Layers move at different speeds, and the far wall grows less than the near floor when the camera goes in: that is what makes depth.
          const ox = (cam.x - MID_X) * .24, oy = (cam.y + 81) * .16, s = Math.pow(cam.w / 800, .34);
          backWrap.setAttribute('transform', `translate(${(cam.x + ox).toFixed(2)} ${(cam.y + oy).toFixed(2)}) scale(${s.toFixed(4)}) translate(${(-cam.x).toFixed(2)} ${(-cam.y).toFixed(2)})`);
          setSides(ox, oy, s, cam.x, cam.y);
          if (fgG) fgG.setAttribute('transform', `translate(${(-(cam.x - MID_X) * .32).toFixed(2)} ${(-(cam.y + 81) * .25).toFixed(2)})`);
        }
        let bi = 0; tl.beats.forEach((b, k) => { if (t >= b.t0) bi = k; });
        worlds.forEach((w, k) => { if (w && k !== bi) w.hide(); });
        const b = tl.beats[bi] || { ground: 'teal', set: 'room' }, p = palOf(b.ground);
        if (b.ground !== lastGround) {
          lastGround = b.ground;
          const tones = peopleTones(p[0]);
          for (const target of frontSvg ? [svg, frontSvg] : [svg]) { target.style.setProperty('--wall', p[0]); target.style.setProperty('--line', p[1]); target.style.setProperty('--lineD', p[2]); target.style.setProperty('--lineX', hexMix(p[2], tones[0], .4)); target.style.setProperty('--lineP', hexMix(p[0], p[1], .62)); target.style.setProperty('--acc', accOf(b.ground)); target.style.setProperty('--sheet', hexMix(p[0], '#f3e7cc', .78)); target.style.setProperty('--pd', tones[0]); target.style.setProperty('--pm', tones[1]); target.style.setProperty('--pp', tones[2]); }
          // The style's ink and cut edge, also on the box round the people, whose edge uses them.
          if (S) for (const target of [svg, frontSvg, svg.parentNode].filter(Boolean)) { target.style.setProperty('--skInk', SS.ink(p[0], S)); target.style.setProperty('--skSheet', SS.sheet(p[0])); }
        }
        if (inked) { const w = svg.clientWidth || 1000, k = (w / (S.line === 'ink' ? 270 : 420)).toFixed(2) + 'px'; if (svg.style.getPropertyValue('--skW') !== k) for (const target of [svg, frontSvg].filter(Boolean)) target.style.setProperty('--skW', k); }
        // The ground and the ink are set first, so a world shot has its ink even when the film opens on one.
        if (worlds[bi]) { setWorld(true); worlds[bi].update(t - b.t0, (b.t1 || tl.end) - b.t0); return { bi, people: [], ground: Paper.palette(b.ground).wall }; }
        setWorld(false);
        Object.keys(setG).forEach(k => setG[k].setAttribute('opacity', k === b.set ? 1 : 0));
        room.setAttribute('opacity', INDOOR[b.set] ? 1 : 0);
        const outsideNow = b.set === 'street' && tl.decorOut; decorG.setAttribute('opacity', (INDOOR[b.set] || b.set === 'street') && !outsideNow ? 1 : 0); decorOutG.setAttribute('opacity', outsideNow ? 1 : 0); backline.setAttribute('opacity', INDOOR[b.set] ? 1 : 0);
        outsideFloor.setAttribute('opacity', b.set === 'outside' || b.set === 'street' ? .5 : 0);
        const depths = [], peopleNow = [], spots = {}, holding = {};
        const heldAt = {}, putAt = {}; tl.order.forEach(id => { const e = tl.ents[id]; if (e.type !== 'prop') return; const s = tl.stateOf(e, t); if (s && s.held) { holding[s.held] = s.icon; if (s.heldAt !== undefined) heldAt[s.held] = s.heldAt; if (s.putAt !== undefined) putAt[s.held] = [s.putFrom, s.putAt]; } });
        // A held thing sets the arm and closes the fingers, whatever the rest of the body is doing, so people can walk with a drink.
        const heldPose = (who, pose, side) => { const icon = holding[who], h = window.SceneObjects.holdOf(icon), sd = h.both ? 'B' : side || 'R', out = Object.assign({}, pose, { armW: 1, armSide: sd, grip: sd }); let arm = h.arm;
          // Objects know how they're used: a drink gets a sip now and then, a phone gets looked at, and anything being shown is held out.
          if (pose.showing) arm = [64, 6, 24];
          else if (h.style === 'drink') { const k = (t + who.length * .7) % 4.2, sip = k < 1.1 ? Math.sin(k / 1.1 * Math.PI) : 0; arm = [arm[0] + 34 * sip, arm[1], arm[2] + 40 * sip]; out.hp = (out.hp || 0) - 9 * sip; }
          else if (icon === 'phone' || icon === 'laptop' || icon === 'book' || icon === 'document') out.hp = (out.hp || 0) + 16;
          if (h.both) { out.aR = h.armR || arm; out.aL = h.armL || arm; } else if (sd === 'R') out.aR = arm; else out.aL = arm;
          // Just picked up: the arm comes in from where the hand closed on it, and the fingers finish closing.
          if (heldAt[who] !== undefined && t - heldAt[who] < .5) { const u0 = Math.max(0, (t - heldAt[who]) / .5), u = u0 * u0 * (3 - 2 * u0), mixA = (a, b) => a.map((x, i) => x + ((b[i] || 0) - x) * u); out.aR = mixA(pose.aR, out.aR); out.aL = mixA(pose.aL, out.aL); out.gripAmt = .3 + .7 * u; }
          // Being put down: the arm leaves the thing's own hold for the reach to the spot, and the fingers start to open.
          if (putAt[who]) { const [a0, a1] = putAt[who], u0 = Math.max(0, Math.min(1, (t - a0) / (a1 - a0))), u = u0 * u0 * (3 - 2 * u0), mixA = (a, b) => a.map((x, i) => x + ((b[i] || 0) - x) * u); out.aR = mixA(out.aR, pose.aR); out.aL = mixA(out.aL, pose.aL); out.gripAmt = 1 - .7 * u; }
          return out; };
        tl.order.forEach(id => {
          const e = tl.ents[id], it = items[id], s = tl.stateOf(e, t);
          if (!it) return;
          if (!s) { if (it.g) it.g.setAttribute('opacity', 0); if (it.shadow) it.shadow.setAttribute('opacity', 0); return; }
          if (it.real3d) {
            const d = s.pose.root[2], fp = proj(s.pose.root[0], 0, d);
            const sPrev = tl.stateOf(e, Math.max(0, t - .1)), vel = sPrev ? (s.pose.root[0] - sPrev.pose.root[0]) * 10 : 0;
            peopleNow.push({ look: e.look, lead: id === lead, dress: K.dressAt(e, t), pose: holding[id] ? heldPose(id, s.pose, s.holdSide) : s.pose, x: fp[0], y: fp[1], order: d, scale: scaleAt(d) * U, vel }); { const k = scaleAt(d) * U; it.shadow.setAttribute('cx', fp[0].toFixed(1)); it.shadow.setAttribute('cy', fp[1].toFixed(1)); it.shadow.setAttribute('rx', (k * .34).toFixed(1)); it.shadow.setAttribute('ry', (k * .055).toFixed(1)); it.shadow.setAttribute('opacity', 1); }
          } else if (e.type === 'person') {
            it.g.setAttribute('opacity', 1); drawPerson(it, s); depths.push([id, s.pose.root[2]]);
          } else if (e.type === 'prop') {
            const d = s.d === undefined ? .35 : s.d;
            let q, x = s.x, y = s.y, dd = d;
            // One size per thing: on a table, on the floor or in a hand, only its distance from the camera changes how big it looks.
            const hold = s.held && tl.ents[s.held] ? window.SceneObjects.holdOf(s.icon) : null;
            let ox2 = 0, oy2 = 0, fl = s.flip || 1;
            if (hold) { const h = tl.handOf(tl.ents[s.held], t); const hs = tl.stateOf(tl.ents[s.held], t); if (h) { x = h.x; dd = hs.pose.root[2]; y = h.y; ox2 = -hold.grip[0]; oy2 = -hold.grip[1]; } }
            q = proj(x, y, dd);
            // A step in a diagram is a sign, not a thing in the room, so every step is drawn the same size.
            const sz = (s.sign ? .62 : s.idea ? window.SceneObjects.IDEA.pic : K.ICONS[s.icon] ? K.ICONS[s.icon][0] : .7) * s.size * (s.pop || 1) * scaleAt(dd);
            let rt = s.angle || 0, kk = sz * (s.morph !== undefined && s.morph < 1 ? 1 + .24 * Math.sin(Math.PI * s.morph) : 1);
            // With real bodies, a held thing goes in the real hand.
            if (s.held && opts && opts.people && tl.ents[s.held]) {
              const he = tl.ents[s.held], hs = tl.stateOf(he, t);
              if (hs) { const hd = hs.pose.root[2], ff = proj(hs.pose.root[0], 0, hd), who = { dress: he.dress, pose: heldPose(s.held, hs.pose, hs.holdSide), x: ff[0], y: ff[1], order: hd, scale: scaleAt(hd) * U }, h = hold, sd = hs.holdSide === 'L' ? 'l' : 'r', Rh = opts.people.jointAt(who, 'middle_01_' + (h.both ? 'r' : sd)), Lh = opts.people.jointAt(who, 'middle_01_l'), Sh = opts.people.jointAt(who, 'upperarm_' + sd), P2 = window.SceneObjects.placeHeld(h, Rh, Lh, kk * scaleAt(hd) / scaleAt(dd), ff[1], Sh); q = [P2.x, P2.y]; rt = P2.rot; kk = P2.k; ox2 = P2.ox; oy2 = P2.oy; fl = P2.flip; }
            }
            it.g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
            it.g.setAttribute('opacity', s.op === undefined ? 1 : s.op);
            it.holder.setAttribute('transform', `rotate(${rt.toFixed(1)}) scale(${(kk * fl).toFixed(3)} ${kk.toFixed(3)}) translate(${ox2} ${oy2})`);
            if (it.under) { const onFloor = !s.held && !(y > .02) && !s.idea && !(S && S.line === 'cut'); it.under.setAttribute('display', onFloor ? '' : 'none'); if (onFloor) { it.under.setAttribute('rx', (sz * 46).toFixed(1)); it.under.setAttribute('ry', (sz * 6).toFixed(1)); } }
            SHOW_ICON(it, s); depths.push([id, dd]); spots[id] = { x: q[0], d: dd, held: !!s.held };
          } else if (e.type === 'bar') {
            const h = s.value * 2.3, q = proj(s.x, 0, .3);
            it.g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
            it.base.setAttribute('y', -h); it.base.setAttribute('height', h); it.side.setAttribute('y', -h); it.side.setAttribute('height', h);
            it.t.textContent = s.label; it.t.setAttribute('y', -h - 10); depths.push([id, .3]); spots[id] = { x: q[0], d: .3 };
          } else if (e.type === 'arrow') {
            const rot = { down: 0, up: 180, left: 90, right: -90 }[s.dir] || 0, q = proj(s.x, s.y, .35);
            it.g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
            it.g.setAttribute('opacity', s.op); it.a.setAttribute('transform', `rotate(${rot}) scale(${s.size || 1})`);
            it.t.textContent = s.label; it.t.setAttribute('y', s.dir === 'down' ? -10 : s.dir === 'up' ? 24 : -22); depths.push([id, -.1]);
          } else if (e.type === 'text') {
            const q = proj(s.x, s.y, .35);
            it.t.textContent = s.text; it.t.setAttribute('x', q[0].toFixed(1)); it.t.setAttribute('y', q[1].toFixed(1)); it.t.setAttribute('opacity', s.op); depths.push([id, -.2]);
          }
        });
        // Further away is drawn first, so nearer people stand in front.
        depths.sort((a, c) => c[1] - a[1]);
        // Anything nearer than a person it overlaps goes on the layer in front of the people.
        const inFront = id => { const sp = spots[id]; if (!sp) return true; if (sp.held) return true; return peopleNow.some(pp => Math.abs(pp.x - sp.x) < pp.scale * .75 && pp.order > sp.d); };
        const placed = depths.map(x => [x[0], people3d ? inFront(x[0]) : false]);
        const key = placed.map(x => x[0] + (x[1] ? '+' : '')).join('|');
        if (key !== orderKey) { orderKey = key; placed.forEach(([id, front]) => { const g = items[id].g; if (g) (front ? worldF : world).appendChild(g); }); }
        return { bi, people: peopleNow, ground: p[0] };
      },
      labelsAt(t) {
        mount();
        { let bi = 0; tl.beats.forEach((b, k) => { if (t >= b.t0) bi = k; }); if (worlds[bi]) return []; }
        const out = [];
        tl.order.forEach(id => {
          const e = tl.ents[id];
          e.labels.forEach(l => {
            if (t < l.t0 || t > l.t1 + .2) return;
            const b = tl.beats[l.beat]; if (!b || t > b.t1 + 2.5) return;
            const s = tl.stateOf(e, t); if (!s) return;
            let q;
            if (e.type === 'person') { const sol = Rig.solve(s.pose); q = proj(sol.J[3][0], sol.J[3][1] + .28, s.pose.root[2]); }
            else if (s.held && tl.ents[s.held]) { const h = tl.handOf(tl.ents[s.held], t), hs = tl.stateOf(tl.ents[s.held], t); q = proj(h.x, h.y, hs.pose.root[2]); }
            else { const d = s.d === undefined ? .35 : s.d; q = proj(s.x, s.y + (s.sign ? .62 : s.idea ? window.SceneObjects.IDEA.card : K.ICONS[s.icon] ? K.ICONS[s.icon][0] : .6) * s.size * 1.1, d); }
            if (s.op !== undefined && s.op < .1) return;
            out.push({ x: q[0], y: q[1], text: l.text.slice(0, Math.floor((t - l.t0) * 34)), k: id + l.t0 });
          });
        });
        return out;
      }
    };
  };
})();
