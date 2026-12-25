/* Lucas's career: the season calendar, upgrades, records, and keeping it all safe between visits.
   There are two careers, the regular one and Easy mode, and they never touch each other.
   Each is saved on the phone, and in the page's private database when there is one.
   A picture loaded for the helmet is only ever kept on the phone. */
{
  const { clamp, Rng } = QB;
  const KEY = 'lucas-nfl-qb', EASY = 'lucas-nfl-qb-easy', PIC = 'lucas-nfl-qb-picture', MODE = 'lucas-nfl-qb-mode', PAUSE = 4000;

  /* n counts saves, so of two copies the one played more is easy to tell */
  const fresh = kid => ({
    v: 1, n: 0, at: 0, num: 7, skin: 2, lefty: false, visor: 'clear', kit: kid ? 'green' : 'navy', level: kid ? 'easy' : 'rookie', len: kid ? 'short' : 'normal', stick: 'left', aim: 'drag', sound: true, music: true, buzz: true,
    points: 0, spent: 0, skill: { arm: 0, touch: 0, wheels: 0, vision: 0, line: 0, hands: 0, defense: 0 }, season: null, games: { season: null, quick: null, drill: null }, titles: 0, streak: 0, form: kid ? 0.25 : 0, drill: 0, drillRun: 0, taught: false, usePic: true,
    guard: true, stops: 0, /* play defense or watch it, and how many stops so far: the first few come with a coach */
    led: 0, ruled: false, /* handoffs explained so far, and whether the one big rule has been shown */
    totals: { games: 0, wins: 0, att: 0, cmp: 0, yds: 0, td: 0, int: 0, rush: 0, rushTd: 0, perfects: 0, dTkl: 0, dSack: 0, dOwnInt: 0 },
    best: { yds: 0, td: 0, long: 0, rating: 0, streak: 0, points: 0 }
  });

  /* A season game, a quick game and a drill can each be left unfinished without touching the others. */
  const slot = kind => (kind === 'drill' || kind === 'quick' ? kind : 'season');
  const STEPS = ['play', 'two', 'try', 'onside', 'foe', 'break', 'final'];
  const kidLevel = l => !!(QB.LEVELS[l] && QB.LEVELS[l].kid);
  const sound = (m, k, kid) => !!(m && m.v === 1 && slot(m.kind) === k && QB.team(m.foe) && m.stats && Array.isArray(m.line) && Array.isArray(m.goals) && Array.isArray(m.offers) && STEPS.includes(m.step) && QB.LEVELS[m.level] && kidLevel(m.level) === kid && ['us', 'them', 'q', 'clock', 'down', 'spot', 'first'].every(n => Number.isFinite(m[n])));
  const calendar = s => {
    if (![s.slate, s.results, s.playoffs].every(Array.isArray) || !s.slate.concat(s.playoffs).every(g => g && QB.team(g[0]))) return false; const n = s.results.length, a = s.slate.length, b = a + s.playoffs.length;
    return s.n > 0 && a > 0 && b > a && (s.stage === 'season' ? n < a : s.stage === 'playoff' ? n >= a && n < b : ['missed', 'out', 'champion'].includes(s.stage) && n >= a && n <= b);
  };

  /* Take whatever was stored, keep what makes sense, fill in the rest. Old saves keep working. */
  function tidy(raw, kid) {
    const d = fresh(kid); if (!raw || typeof raw !== 'object') return d;
    for (const k in d) {
      const a = d[k], b = raw[k]; if (b === undefined || b === null) continue;
      if (a && typeof a === 'object') { if (typeof b === 'object') for (const j in a) if (typeof b[j] === typeof a[j] && b[j] === b[j]) a[j] = b[j]; } else if (a === null || typeof a === typeof b) d[k] = b;
    }
    d.n = Math.max(0, Math.round(d.n) || 0); d.form = clamp(+d.form || 0, 0, 1); d.num = clamp(Math.round(d.num) || 0, 0, 99); d.skin = clamp(Math.round(d.skin) || 0, 0, QB.SKIN.length - 1);
    if (!QB.KITS[d.kit]) d.kit = 'navy'; if (kid) d.level = 'easy'; else if (!QB.LEVELS[d.level] || kidLevel(d.level)) d.level = 'pro'; if (!['short', 'normal', 'long'].includes(d.len)) d.len = 'normal';
    for (const k in d.skill) d.skill[k] = clamp(Math.round(d.skill[k]) || 0, 0, QB.COST.length);
    if (d.season && !calendar(d.season)) d.season = null;
    for (const k in d.games) if (!sound(d.games[k], k, kid)) d.games[k] = null;
    return d;
  }

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    drop(k) { try { localStorage.removeItem(k); } catch (e) { /* private browsing */ } }
  };
  let picture = store.get(PIC);

  /* Is copy a further along than copy b? Clocks differ between phones, so the count of saves decides first. */
  const ahead = (a, b) => !!a && ((a.n || 0) !== (b.n || 0) ? (a.n || 0) > (b.n || 0) : (a.at || 0) > (b.at || 0));
  const FATAL = ['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error'];

  class Career {
    constructor(kid, carry) {
      this.kid = !!kid; this.key = kid ? EASY : KEY; let raw = null; try { raw = JSON.parse(store.get(this.key) || 'null'); } catch (e) { raw = null; }
      if (carry && (!raw || ahead(carry, raw))) raw = carry;
      this.d = tidy(raw, this.kid); this.ref = null; this.far = null; this.known = false; this.busy = false; this.timer = 0; this.wait = PAUSE; this.quiet = null; this.onswap = null;
      this.ready = new Promise(ok => { this.found = ok; }); /* settled once it is certain whether an older save exists somewhere */
      if (!this.d.season) this.newSeason(1);
    }

    /* call after anything worth keeping */
    save(now) { const d = this.d; d.n++; d.at = Date.now(); store.set(this.key, JSON.stringify(d)); if (now) this.push(); else this.later(); }

    /* ---- the page's own database follows the player from phone to phone. The game works the same without it. ---- */
    attach(ref, tries = 0) {
      this.ref = ref;
      ref.onSnapshot(s => {
        tries = 0; if (s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites)) return; /* only a confirmed answer counts */
        let far = null; if (s.exists) { try { far = JSON.parse(s.data().json); } catch (e) { far = null; } } this.far = far && typeof far === 'object' ? far : null; this.known = true; this.settle();
      }, e => { this.found(); if ((e && FATAL.includes(e.code)) || tries > 4) { this.alone(); return; } setTimeout(() => { if (this.ref === ref) this.attach(ref, tries + 1); }, (2 ** tries) * 2500 + Math.random() * 1500); }); /* the line dropped: listen again a little later */
    }
    alone() { this.ref = null; this.found(); }
    /* Compare the two copies and keep the one played more. Never swaps in the middle of a game: the title screen asks again. */
    settle(silent) {
      if (!this.known) return false; if (!ahead(this.far, this.d)) { this.found(); this.later(); return false; }
      if (!silent && this.quiet && !this.quiet()) { this.found(); return false; }
      this.d = tidy(this.far, this.kid); if (!this.d.season) this.newSeason(1); store.set(this.key, JSON.stringify(this.d)); this.found(); if (!silent && this.onswap) this.onswap(); return true;
    }
    get online() { return !!this.ref && this.known && this.may !== false; } /* saved with the person's account, not only here. Most guests may not save. */
    get behind() { const f = this.far; return this.d.n > 0 && (!f || ahead(this.d, f)); } /* the database still needs this copy */
    later(ms = PAUSE) { if (!this.timer && this.ref) this.timer = setTimeout(() => { this.timer = 0; this.push(); }, ms); }
    async push() {
      if (!this.ref || !this.known || this.busy || !this.behind) return;
      clearTimeout(this.timer); this.timer = 0; this.busy = true; const { n, at } = this.d; let again = 0;
      try { await this.ref.set({ json: JSON.stringify(this.d), n, at }); if (!ahead(this.far, { n, at })) this.far = Object.assign({}, this.far, { n, at }); this.wait = PAUSE; } catch (e) { if (e && FATAL.includes(e.code)) { this.ref = null; if (this.onlink) this.onlink(); } else again = this.wait = Math.min(60000, this.wait * 2); /* the phone still has it */ }
      this.busy = false; if (again) this.later(again); else if (this.behind) this.later();
    }

    get picture() { return picture; }
    setPicture(url) { picture = url; if (url) return store.set(PIC, url); store.drop(PIC); return true; }

    /* ---- the calendar ---- */
    newSeason(n) {
      const seed = 100 + n * 977, r = new Rng(seed); let slate, playoffs;
      if (n === 1) { slate = QB.SCHEDULE.map(g => g.slice()); playoffs = QB.PLAYOFFS.map(g => g.slice()); } else {
        const ids = QB.TEAMS.map(t => t.id), top = r.shuffle(ids.slice(5)).slice(0, 3), rest = r.shuffle(ids.filter(i => !top.includes(i))).slice(0, 8), sum = i => { const t = QB.team(i); return t.rush + t.back + t.cover + t.off; };
        top.sort((a, b) => sum(a) - sum(b)); rest.sort((a, b) => sum(a) - sum(b) + r.range(-7, 7)); const first = r.chance(0.5);
        slate = rest.map((id, i) => [id, (i % 2 === 0) === first ? 'H' : 'A']); playoffs = [[top[0], 'H', 'Wild card'], [top[1], r.chance(0.5) ? 'H' : 'A', 'Conference final'], [top[2], 'N', 'The big one']];
      }
      this.d.season = { n, seed, slate, playoffs, results: [], stage: 'season' }; this.d.games.season = null;
    }
    get season() { return this.d.season; }
    record() { const r = this.season.results.filter(g => !g.po); return { w: r.filter(g => g.won).length, l: r.filter(g => !g.won).length }; }
    get need() { return this.kid ? 4 : 5; } /* wins for a playoff place */
    get alive() { const { w, l } = this.record(); return this.season.stage !== 'season' || w + (this.season.slate.length - w - l) >= this.need; }

    /* the next game on the calendar, or null when the season is done */
    next() {
      const s = this.season;
      if (s.stage === 'season') { const i = s.results.length, g = s.slate[i]; return { foe: g[0], place: g[1], label: `Week ${i + 1}`, kind: 'season', i }; }
      if (s.stage === 'playoff') { const i = s.results.length - s.slate.length, g = s.playoffs[i]; return { foe: g[0], place: g[1], label: g[2], kind: 'playoff', i }; }
      return null;
    }

    /* put away the game being played, exactly as it stands */
    keep(m) { this.d.games[slot(m.s.kind)] = JSON.parse(JSON.stringify(m.s)); this.save(); }

    /* file a finished game; returns what changed so the last screen can show it */
    finish(m) {
      const d = this.d, s = m.s, t = s.stats, out = { won: m.won, reward: null, news: [], stage: null }, rating = QB.Match.rating(t);
      d.games[slot(s.kind)] = null;
      if (s.kind === 'drill') {
        if (m.won) { d.drillRun++; if (d.drillRun > d.drill) { d.drill = d.drillRun; out.record = true; } if (d.drillRun % 3 === 0) { d.points++; out.points = 1; } } else d.drillRun = 0;
        out.run = d.drillRun; this.addStats(t); this.save(true); return out;
      }
      this.addStats(t); d.totals.games++; if (this.kid) { const by = s.us - s.them; d.form = clamp(d.form + (!m.won ? -0.3 : by > 13 ? 0.15 : by > 6 ? 0.08 : 0.03), 0, 1); } /* the next game suits how this one went */
      const b = d.best, mark = (k, v, text) => { if (v > b[k]) { if (b[k] > 0) out.news.push(text); b[k] = v; } };
      if (m.won) { d.totals.wins++; d.streak++; } else d.streak = 0;
      mark('yds', t.yds, `Most passing yards: ${t.yds}`); mark('td', t.td, `Most passing touchdowns: ${t.td}`); mark('long', t.long, `Longest play: ${t.long} yards`); mark('points', s.us, `Most points: ${s.us}`); if (t.att >= 5) mark('rating', rating, `Best passer rating: ${rating}`); mark('streak', d.streak, `Longest win streak: ${d.streak}`);
      if (s.kind === 'season' || s.kind === 'playoff') {
        out.reward = m.reward(); d.points += out.reward.total;
        const se = this.season; se.results.push({ foe: s.foe, place: s.place, us: s.us, them: s.them, won: m.won, po: s.kind === 'playoff' });
        if (se.stage === 'season' && se.results.length >= se.slate.length) { se.stage = this.record().w >= this.need ? 'playoff' : 'missed'; out.stage = se.stage; } else if (s.kind === 'playoff') {
          if (!m.won) { se.stage = 'out'; out.stage = 'out'; } else if (se.results.length >= se.slate.length + se.playoffs.length) { se.stage = 'champion'; out.stage = 'champion'; d.titles++; d.points += 5; } else out.stage = 'advance';
        }
      }
      this.save(true); return out;
    }
    /* Easy mode: a lost game can be played over. The loss comes off the calendar, the points stay. */
    replay() { const s = this.season, r = s.results[s.results.length - 1]; if (!this.kid || !r || r.won) return false; s.results.pop(); s.stage = r.po ? 'playoff' : 'season'; this.save(); return true; }
    addStats(t) { const a = this.d.totals; for (const k of ['att', 'cmp', 'yds', 'td', 'int', 'rush', 'rushTd', 'perfects', 'dTkl', 'dSack', 'dOwnInt']) a[k] += t[k] || 0; }

    /* ---- the locker room ---- */
    cost(id) { const n = this.d.skill[id]; return n >= QB.COST.length ? null : QB.COST[n]; }
    buy(id) { const c = this.cost(id); if (c === null || this.d.points < c) return false; this.d.points -= c; this.d.spent += c; this.d.skill[id]++; this.save(); return true; }
    reset() { const keep = {}; for (const k of ['num', 'skin', 'lefty', 'visor', 'kit', 'level', 'len', 'stick', 'aim', 'sound', 'music', 'buzz', 'taught', 'usePic', 'guard', 'stops']) keep[k] = this.d[k]; const n = this.d.n; this.d = Object.assign(fresh(this.kid), keep, { n }); this.newSeason(1); this.save(true); }
  }
  Career.slot = slot;
  Career.mode = v => { if (v) { store.set(MODE, v); return v; } return store.get(MODE) === 'easy' ? 'easy' : 'main'; }; /* which one this phone played last */
  /* one connection serves both careers */
  Career.connect = async careers => {
    try {
      const use = window.claude && window.claude.use, [db, user] = use ? await Promise.all([window.claude.use('db'), window.claude.use('user')]) : [], id = db && user ? await user.id() : null;
      for (const c of careers) if (id) c.attach(db.doc(`data/users/${id}/${c.kid ? 'easy' : 'save'}`)); else c.alone();
      if (id && user.can) { const may = await user.can('data.write').catch(() => null); for (const c of careers) c.may = may; }
    } catch (e) { for (const c of careers) if (!c.ref) c.alone(); }
  };
  QB.Career = Career;
}
