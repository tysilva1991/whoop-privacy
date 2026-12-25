/* Teams, people, plays and tuning. Every club except Seattle, and every player except Lucas, is invented for this game. */
{
  const look = (helmet, jersey, trim, o = {}) => Object.assign({
    helmet, jersey, trim, stripe: trim, mark: 'drop', mask: '#c9d3db', yoke: helmet, cap: trim, num: '#ffffff', numEdge: helmet,
    pants: '#e6e9ec', socks: helmet, shoe: '#e9eef2', glove: trim, endzone: helmet, zoneText: trim
  }, o);

  /* Seattle's kits. Lucas picks one in the locker room. */
  const KITS = {
    navy: { name: 'Sound navy', look: look('#0b2545', '#143a6b', '#8be02a', { pants: '#b9c4cd', glove: '#8be02a' }) },
    green: { name: 'Electric moss', look: look('#0b2545', '#76c61f', '#0b2545', { stripe: '#8be02a', markColor: '#8be02a', yoke: '#5fa716', cap: '#0b2545', pants: '#14335c', num: '#ffffff', numEdge: '#0b2545', socks: '#76c61f', glove: '#e9eef2', zoneText: '#8be02a', endzone: '#0b2545' }) },
    grey: { name: 'Storm grey', look: look('#0b2545', '#8d9aa6', '#8be02a', { yoke: '#6f7d8a', pants: '#8d9aa6', numEdge: '#0b2545', socks: '#0b2545' }) },
    white: { name: 'Fog white', look: look('#0b2545', '#eef2f4', '#8be02a', { yoke: '#cfd8de', num: '#0b2545', numEdge: '#ffffff', pants: '#143a6b', cap: '#8be02a', socks: '#eef2f4', shoe: '#0b2545' }) }
  };

  const SEA = { id: 'SEA', city: 'SEATTLE', nick: 'SEAHAWKS', name: 'Seattle Seahawks', color: '#143a6b', look: KITS.navy.look };

  /* rush: pass rush. back: linebackers. cover: secondary. off: their offence. blitz / zone: how often they call it. */
  const TEAMS = [
    { id: 'POR', city: 'PORTLAND', nick: 'PADDLERS', color: '#1f9d94', rush: 3, back: 3, cover: 2, off: 3, blitz: 0.12, zone: 0.6, theme: 'drizzle', note: 'Friendly folks, soft zone. A good day to air it out.', look: look('#0f5f5a', '#1f9d94', '#ffb347', { mark: 'wing', pants: '#f2ead8' }) },
    { id: 'SF', city: 'SAN FRANCISCO', nick: 'FOGHORNS', color: '#d95d2a', rush: 4, back: 4, cover: 3, off: 4, blitz: 0.15, zone: 0.55, theme: 'fog', note: 'They disappear into the fog downfield. Trust the routes.', look: look('#5a6670', '#d95d2a', '#f3efe4', { mark: 'horn', pants: '#5a6670', socks: '#d95d2a', endzone: '#8f3512' }) },
    { id: 'ARI', city: 'ARIZONA', nick: 'SCORPIONS', color: '#b3262e', rush: 5, back: 4, cover: 4, off: 4, blitz: 0.3, zone: 0.3, theme: 'desert', note: 'The sting comes from the edges. Step up or slide.', look: look('#7d1620', '#c23a35', '#f1c27a', { mark: 'sting', pants: '#f1e2c6' }) },
    { id: 'CHI', city: 'CHICAGO', nick: 'GALES', color: '#6c3fa8', rush: 4, back: 6, cover: 5, off: 4, blitz: 0.18, zone: 0.45, theme: 'night', note: 'Fast linebackers. Short throws over the middle get crowded.', look: look('#3f2170', '#7a4cc0', '#bfe3ff', { mark: 'gust', pants: '#dfe5ee' }) },
    { id: 'DEN', city: 'DENVER', nick: 'YETIS', color: '#8fb8d8', rush: 6, back: 5, cover: 4, off: 5, blitz: 0.2, zone: 0.4, theme: 'snow', note: 'Big, slow and right at home in a blizzard.', look: look('#6b4bd0', '#9d86ea', '#ffffff', { mark: 'paw', pants: '#ffffff', num: '#ffffff', numEdge: '#3f2a8c', socks: '#6b4bd0', endzone: '#4b32a0' }) },
    { id: 'LA', city: 'LOS ANGELES', nick: 'STUNTMEN', color: '#e0a100', rush: 5, back: 5, cover: 7, off: 6, blitz: 0.15, zone: 0.35, theme: 'sunset', note: 'Their corners dive for everything. Lead your receivers away from them.', look: look('#1c1c22', '#e3a51a', '#1c1c22', { stripe: '#e3a51a', markColor: '#ffffff', mark: 'clap', cap: '#1c1c22', numEdge: '#1c1c22', pants: '#1c1c22', glove: '#f4f4f4', zoneText: '#ffd15c' }) },
    { id: 'DAL', city: 'DALLAS', nick: 'BIG RIGS', color: '#8b98a5', rush: 8, back: 5, cover: 4, off: 6, blitz: 0.16, zone: 0.45, theme: 'night', note: 'An eighteen-wheeler of a front three. Get rid of it early.', look: look('#c21f2f', '#aab5bf', '#c21f2f', { stripe: '#ffffff', mark: 'rig', markColor: '#ffffff', yoke: '#8b98a5', numEdge: '#7d1620', pants: '#c21f2f', cap: '#c21f2f', zoneText: '#ffffff' }) },
    { id: 'MIA', city: 'MIAMI', nick: 'FLAMINGOS', color: '#ef5f9b', rush: 6, back: 6, cover: 7, off: 7, blitz: 0.22, zone: 0.4, theme: 'storm', note: 'Fastest secondary in the league, and they hate the rain.', look: look('#d63f82', '#f27fb0', '#1bb5b0', { stripe: '#ffffff', mark: 'wing', markColor: '#ffffff', cap: '#1bb5b0', pants: '#ffffff', numEdge: '#a82560', endzone: '#b02d6a', zoneText: '#ffffff' }) },
    { id: 'DET', city: 'DETROIT', nick: 'GEARHEADS', color: '#e8661c', rush: 7, back: 7, cover: 6, off: 7, blitz: 0.28, zone: 0.35, theme: 'night', note: 'They bring extra men and never stop turning.', look: look('#2f343a', '#ef7a2b', '#d9dee2', { mark: 'cog', pants: '#2f343a', socks: '#ef7a2b' }) },
    { id: 'KC', city: 'KANSAS CITY', nick: 'PITMASTERS', color: '#8c2f1b', rush: 7, back: 8, cover: 7, off: 8, blitz: 0.2, zone: 0.4, theme: 'snow', note: 'Low and slow drives. Every possession matters.', look: look('#3a1d15', '#a63c22', '#ffb03b', { mark: 'flame', pants: '#f0ddc4' }) },
    { id: 'NY', city: 'NEW YORK', nick: 'TAXIS', color: '#f5c518', rush: 7, back: 7, cover: 8, off: 7, blitz: 0.42, zone: 0.2, theme: 'storm', note: 'They honk, then they blitz. Constantly.', look: look('#18181b', '#f3c61b', '#18181b', { stripe: '#f3c61b', markColor: '#f3c61b', mark: 'check', cap: '#18181b', yoke: '#d3a80a', numEdge: '#18181b', num: '#18181b', pants: '#18181b', glove: '#f4f4f4', socks: '#f3c61b', zoneText: '#f3c61b' }) },
    { id: 'GB', city: 'GREEN BAY', nick: 'FROSTBITE', color: '#39b58a', rush: 6, back: 7, cover: 6, off: 7, blitz: 0.15, zone: 0.6, theme: 'snow', note: 'Patient zones and frozen fingers.', look: look('#0f5b45', '#3fbf93', '#f2f7f5', { mark: 'flake', pants: '#f2f7f5' }) },
    { id: 'LV', city: 'LAS VEGAS', nick: 'HIGH ROLLERS', color: '#d8b24a', rush: 8, back: 8, cover: 8, off: 9, blitz: 0.34, zone: 0.3, theme: 'glow', note: 'They bet on everything and usually win.', look: look('#101014', '#e2dcca', '#c9971f', { mark: 'gem', num: '#101014', numEdge: '#e9cf86', pants: '#101014', yoke: '#c9971f', cap: '#101014', socks: '#c9971f', glove: '#101014' }) }
  ];
  const team = id => (id === 'SEA' ? SEA : TEAMS.find(t => t.id === id));

  const SKIN = ['#f1c9a5', '#dfa878', '#c68a5c', '#a56a43', '#7f4d2e', '#5c3621'];

  /* Lucas's huddle. slot: X and Z split wide, Y inside, B in the backfield. */
  const MATES = {
    X: { name: 'Espresso', num: 11, letter: 'E', color: '#ff9d3d', spd: 9.35, acc: 17, hands: 0.72, power: 0.06, bulk: 0.95, skin: SKIN[4], blurb: 'Fastest legs on the team. Give the deep ball some air.' },
    Z: { name: 'Skyline', num: 84, letter: 'S', color: '#56c7ff', spd: 8.7, acc: 15, hands: 0.88, power: 0.1, bulk: 1.02, skin: SKIN[2], blurb: 'Wins jump balls.' },
    Y: { name: 'Cedar', num: 88, letter: 'C', color: '#ffe14d', spd: 7.9, acc: 13, hands: 0.84, power: 0.24, bulk: 1.18, skin: SKIN[0], blurb: 'Tight end. Hard to bring down.' },
    B: { name: 'Tugboat', num: 32, letter: 'T', color: '#ff8fd0', spd: 8.5, acc: 16, hands: 0.72, power: 0.2, bulk: 1.12, skin: SKIN[3], blurb: 'Takes the handoffs and pushes the pile.' }
  };
  const LINE = [{ num: 72, skin: SKIN[1] }, { num: 60, skin: SKIN[5] }, { num: 75, skin: SKIN[2] }];

  /* The rest of Seattle's defense, by where they line up. Lucas is the one in the middle. */
  const GUARDS = { D0: 'Ferry', D1: 'Rainier', D2: 'Granite', W: 'Boulder', C1: 'Drizzle', C2: 'Monorail', F: 'Orca' };

  /* Routes are drawn for someone on the right side: +x is toward the nearer sideline, y is yards past the start. */
  const ROUTES = {
    go: { pts: [[0.8, 9], [1.2, 60]] },
    fade: { pts: [[3, 9], [4.6, 60]] },
    seam: { pts: [[-0.6, 10], [-1.4, 60]] },
    slant: { pts: [[0, 2.6], [-8, 8.6], [-22, 19]] },
    out: { pts: [[0, 8.6], [7, 9.2], [12, 9.2]] },
    dig: { pts: [[0, 12], [-16, 13], [-32, 13.6]] },
    post: { pts: [[0, 11.5], [-8.5, 30], [-11, 60]] },
    corner: { pts: [[0, 11], [8, 21], [13, 34]] },
    curl: { pts: [[0, 11.6], [-1.4, 9.8]], stop: true },
    hitch: { pts: [[0, 6.2], [-0.8, 5]], stop: true },
    comeback: { pts: [[0, 15.4], [3, 13]], stop: true },
    drag: { pts: [[-1, 2], [-13, 4.2], [-36, 5]] },
    over: { pts: [[-1, 6], [-14, 14], [-34, 19]] },
    flat: { pts: [[6, 5.4], [14, 8]] },
    wheel: { pts: [[7, 4.6], [10.4, 9], [11.6, 60]] },
    angle: { pts: [[5, 6], [-4, 12.4], [-16, 17]] },
    stay: { block: true },
    screen: { pts: [[7.4, -0.6]], stop: true, late: 0.55 }
  };

  /* Formations: [x, y] for the right-handed version; a play may be mirrored. */
  const FORMS = {
    spread: { X: [-12, -0.6], Z: [12, -1.2], Y: [6.4, -1.0], B: [2.7, -5.1] },
    trips: { X: [-12, -0.6], Z: [13, -1.2], Y: [7.6, -1.0], B: [-2.7, -5.1] },
    tight: { X: [-11, -0.6], Z: [11, -1.2], Y: [4.7, -0.8], B: [0, -7.6], under: true },
    empty: { X: [-13, -0.6], Z: [13, -1.2], Y: [7.2, -1.0], B: [-7, -1.0] },
    bunch: { X: [-12, -0.6], Z: [9.6, -1.4], Y: [6.4, -0.7], B: [-2.7, -5.1] }
  };

  const PLAYS = [
    { id: 'slants', name: 'Quick drizzle', kind: 'short', form: 'spread', r: { X: 'slant', Z: 'slant', Y: 'out', B: 'flat' }, tip: 'Throw it early, before they settle.' },
    { id: 'hitches', name: 'Coffee break', kind: 'short', form: 'spread', r: { X: 'hitch', Z: 'hitch', Y: 'seam', B: 'flat' }, tip: 'Everyone stops. Somebody will be alone.' },
    { id: 'mesh', name: 'Ferry crossing', kind: 'short', form: 'spread', r: { X: 'drag', Z: 'post', Y: 'drag', B: 'wheel' }, tip: 'Two boats pass in the middle. Beats man coverage.' },
    { id: 'angle', name: 'Pike Street', kind: 'short', form: 'trips', r: { X: 'curl', Z: 'out', Y: 'corner', B: 'angle' }, tip: 'Tugboat cuts back under the linebackers.' },
    { id: 'curls', name: 'Curl up', kind: 'medium', form: 'spread', r: { X: 'curl', Z: 'curl', Y: 'corner', B: 'flat' }, tip: 'Wait for the turn, then throw.' },
    { id: 'flood', name: 'High tide', kind: 'medium', form: 'trips', r: { X: 'dig', Z: 'go', Y: 'out', B: 'wheel' }, tip: 'Three heights on one side.' },
    { id: 'dagger', name: 'Dagger', kind: 'medium', form: 'spread', r: { X: 'dig', Z: 'comeback', Y: 'seam', B: 'flat' }, tip: 'Cedar clears the middle for Espresso.' },
    { id: 'levels', name: 'Hill climb', kind: 'medium', form: 'bunch', r: { X: 'post', Z: 'over', Y: 'drag', B: 'flat' }, tip: 'Crossers at two depths.' },
    { id: 'verts', name: 'All gas', kind: 'deep', form: 'empty', r: { X: 'go', Z: 'go', Y: 'seam', B: 'seam' }, tip: 'Four straight up the field. Hold on tight.' },
    { id: 'postwheel', name: 'Mountain is out', kind: 'deep', form: 'spread', r: { X: 'post', Z: 'dig', Y: 'corner', B: 'wheel' }, tip: 'Espresso takes the top off.' },
    { id: 'scissors', name: 'Needle threader', kind: 'deep', form: 'trips', r: { X: 'over', Z: 'post', Y: 'corner', B: 'flat' }, tip: 'Post and corner cross deep.' },
    { id: 'screen', name: 'Tugboat screen', kind: 'screen', form: 'spread', r: { X: 'go', Z: 'go', Y: 'seam', B: 'screen' }, screen: true, tip: 'Let the rush come, then dump it off.' },
    { id: 'inside', name: 'Tug the middle', kind: 'run', form: 'tight', run: { who: 'B', lane: 0.6 }, tip: 'Handoff. Hit the first gap you see.' },
    { id: 'sweep', name: 'Waterfront', kind: 'run', form: 'tight', run: { who: 'B', lane: 7.5, wide: true }, tip: 'Handoff to the edge. Race to the corner.' },
    { id: 'keeper', name: 'Lucas keeps it', kind: 'run', form: 'spread', run: { who: 'Q', lane: -1.4 }, tip: 'Your legs, your call.' },
    { id: 'reverse', name: 'Double shot', kind: 'run', form: 'spread', run: { who: 'X', lane: 9, wide: true }, tip: 'Espresso takes it on the way past.' },
    { id: 'hail', name: 'Hail Rainier', kind: 'deep', form: 'bunch', r: { X: 'go', Z: 'go', Y: 'seam', B: 'stay' }, special: true, tip: 'One throw, as high as the mountain.' }
  ];
  const play = id => PLAYS.find(p => p.id === id);

  /* How hard the league plays. Smaller react is quicker. slow: how far time slows while Lucas aims.
     wob: how much throws wander. grab: extra chance to hold a catch. arrow and posts: speed and width of the kicking game.
     screen: seconds longer that the line holds on a screen. chase: speed of a rusher nobody blocks. near: Rookie, how far time slows just before Lucas is hit.
     Easy mode adds: rest (nobody beats a block sooner than this), lock (how near a finger must be), blitz (how often), tug (Tugboat stays home to block one), tough (shrugs off a tackle),
     pips and window (more dodges, longer dodges), soft (takes the edge off their offense), start (where Seattle's drives begin), pace (speed of the clock on the field while Lucas looks).
     It also slides toward the values under `up` for somebody who keeps winning, and back again after a loss: see tune(). */
  const LEVELS = {
    easy: {
      name: 'Easy', kid: true, tug: true, screen: 0.7, react: 1.8, spd: 0.92, shed: 2.3, rest: 3.4, assist: 1, lock: 8, slow: 0.16, threat: 0.28, pick: 0.06, foe: 0.5, soft: 1.4, wob: 0.55, grab: 0.17, blitz: 0.35, tough: 0.1, pips: 1, window: 0.16, arrow: 0.55, posts: 4.8, start: 30, pace: 0.8,
      up: { react: 1.15, spd: 0.99, shed: 1.2, rest: 1.8, pick: 0.45, foe: 0.95, soft: -0.4, wob: 0.8, grab: 0.02, blitz: 0.9, tough: 0, window: 0.06, arrow: 0.7, posts: 4.1, start: 25, pace: 0.92 }
    },
    rookie: { name: 'Rookie', react: 1.4, spd: 0.94, shed: 1.35, assist: 0.82, slow: 0.26, near: 0.4, threat: 0.4, window: 0.06, blitz: 0.75, chase: 0.9, screen: 0.5, pick: 0.6, foe: 0.8, wob: 0.72, grab: 0.06, arrow: 0.8, posts: 3.7, blurb: 'Strong aim help, slower rush.' },
    pro: { name: 'Pro', react: 1, spd: 1, shed: 1, assist: 0.55, slow: 0.36, threat: 0.62, screen: 0.4, pick: 1, foe: 1, wob: 1, grab: 0, arrow: 1, posts: 3.15, blurb: 'A fair fight.' },
    legend: { name: 'Legend', react: 0.74, spd: 1.045, shed: 0.8, assist: 0.22, slow: 0.52, threat: 0.85, screen: 0.3, pick: 1.25, foe: 1.18, wob: 1, grab: 0, arrow: 1.18, posts: 3.15, blurb: 'Little help. They read your eyes.' }
  };
  /* A level's numbers, moved a share t (0 to 1) of the way toward its `up` values. */
  const slide = (lv, t = 0) => { if (!lv.up || !(t > 0)) return lv; const o = Object.assign({}, lv), k = Math.min(1, t); for (const n in lv.up) o[n] += (lv.up[n] - lv[n]) * k; return o; };
  const tune = (level, t) => slide(LEVELS[level] || LEVELS.pro, t);

  /* Locker room upgrades: five steps each. */
  const SKILLS = [
    { id: 'arm', name: 'Arm', who: 'Lucas', text: 'Throw farther and faster' },
    { id: 'touch', name: 'Touch', who: 'Lucas', text: 'Tighter throws, even on the run' },
    { id: 'wheels', name: 'Wheels', who: 'Lucas', text: 'Quicker feet and more dodges' },
    { id: 'vision', name: 'Vision', who: 'Lucas', text: 'More slow motion, blitz warnings' },
    { id: 'line', name: 'Line', who: 'Team', text: 'The pocket holds longer' },
    { id: 'hands', name: 'Hands', who: 'Team', text: 'Receivers win more battles' },
    { id: 'defense', name: 'Defense', who: 'Team', text: 'Opponents score less' }
  ];
  const COST = [2, 3, 4, 6, 8];

  /* Season one. Later seasons shuffle the same league. H: home in Seattle, A: away, N: neutral. */
  const SCHEDULE = [['POR', 'H'], ['SF', 'A'], ['ARI', 'H'], ['CHI', 'A'], ['DEN', 'A'], ['LA', 'H'], ['DAL', 'A'], ['MIA', 'H']];
  const PLAYOFFS = [['DET', 'H', 'Wild card'], ['KC', 'A', 'Conference final'], ['LV', 'N', 'The big one']];

  const WORDS = {
    td: ['TOUCHDOWN!'], own: ['LUCAS SCORES!', 'LUCAS WALKS IN!'],
    big: ['WHAT A THROW!', 'BOMBS AWAY!', 'CHUNK PLAY!', 'DOWNTOWN!'],
    good: ['DIALED IN', 'NICE BALL', 'MOVE THE CHAINS', 'ON THE MONEY'],
    first: ['FIRST DOWN!'],
    miss: ['JUST MISSED', 'NOBODY HOME', 'INCOMPLETE'],
    drop: ['OFF THE HANDS', 'COULDN\'T HOLD IT'],
    bat: ['BROKEN UP', 'BATTED DOWN', 'SWATTED'],
    pick: ['PICKED OFF', 'INTERCEPTED'],
    sack: ['SACKED', 'POCKET COLLAPSED', 'DOWN GOES LUCAS'],
    dodge: ['WHOOSH!', 'MISSED!', 'TOO SLOW!', 'SEE YA!'],
    perfect: ['PERFECT DODGE!', 'BROKEN ANKLES!', 'UNTOUCHABLE!'],
    truck: ['RAN OVER!', 'STILL UP!', 'NOT TODAY!']
  };

  /* what we shout when Seattle's defense does something */
  const STOPS = {
    mySack: ['YOU GOT THE SACK!', 'SACK ATTACK!', 'WHAT A SACK!'], sack: ['SACKED!', 'DOWN GOES THEIR QB!'], stuff: ['STUFFED!', 'NOWHERE TO GO!', 'STOPPED COLD!'],
    hit: ['BIG HIT!', 'WHAT A TACKLE!', 'PERFECT TACKLE!'], swat: ['SWATTED AWAY!', 'YOU KNOCKED IT DOWN!', 'NO CATCH FOR YOU!'], bat: ['BROKEN UP!', 'KNOCKED DOWN!'], pick: ['INTERCEPTION!', 'PICKED OFF!']
  };

  const BOOTH = {
    td: ['Seattle is on its feet!', 'They will replay that one all week.', 'The whole bench is dancing.', 'Somebody check on the end zone paint.'],
    bomb: ['That ball had frequent flyer miles.', 'You could hear that one land in Tacoma.', 'Hung up there like a seagull.', 'Lucas saw it the whole way.'],
    short: ['Take what they give you.', 'Easy money.', 'Quick and clean.', 'Keep stacking those.'],
    run: ['Tugboat pushing water.', 'North and south.', 'The line leaned on them there.'],
    scramble: ['Lucas took off!', 'The pocket was more of a suggestion.', 'Nobody told Lucas quarterbacks slide.'],
    sack: ['Held it a beat too long.', 'The rush got home.', 'Shake it off, next play.'],
    pick: ['Wrong shirt.', 'They were sitting on that one.', 'Short memory, Lucas.'],
    miss: ['Thread that a yard left and it is six.', 'Throw it away and live to fight.', 'The timing was a hair off.'],
    third: ['Third down. Here is the season in one snap.', 'Got to have it.', 'The noise is ridiculous.'],
    stop: ['The defense gets off the field!', 'Three and out. Hydrate, Lucas.', 'Ball is coming back your way.'],
    foeScore: ['They answer. Your turn.', 'No panic. Plenty of throws left.', 'Time to go get it back.']
  };

  Object.assign(QB, { KITS, SEA, TEAMS, team, SKIN, MATES, LINE, GUARDS, ROUTES, FORMS, PLAYS, play, LEVELS, slide, tune, SKILLS, COST, SCHEDULE, PLAYOFFS, WORDS, STOPS, BOOTH });
}
