/* The rules of a game: downs, clock, scoring and the other team's drives. No drawing.
   Everything lives in one plain object, `s`, so a game can be saved between plays. */
{
  const { clamp, Rng } = QB;
  const LENGTH = { short: 60, normal: 90, long: 140 };
  const ORD = ['', '1st', '2nd', '3rd', '4th'], yards = n => `${n} ${n === 1 ? 'yard' : 'yards'}`;
  const stats = () => ({ plays: 0, att: 0, cmp: 0, yds: 0, td: 0, int: 0, sacks: 0, long: 0, rushes: 0, rush: 0, rushTd: 0, teamRush: 0, teamTd: 0, first: 0, thirds: 0, third: 0, dodges: 0, perfects: 0, fg: 0, fgTry: 0, two: 0, bomb: 0, tkl: 0, to: { X: 0, Z: 0, Y: 0, B: 0 } });

  /* Small targets for each game. Every one met is worth an upgrade point. `kid` is the wording in Easy mode; goals without it are not used there. */
  const GOALS = [
    { id: 'td2', text: 'Throw 2 touchdowns', kid: 'Throw 2 touchdowns', ok: (t) => t.td >= 2, prog: (t) => [t.td, 2] },
    { id: 'td3', text: 'Throw 3 touchdowns', ok: (t) => t.td >= 3, prog: (t) => [t.td, 3], hard: 1 },
    { id: 'clean', text: 'No interceptions', ok: (t) => t.int === 0 && t.att >= 5, late: 1 },
    { id: 'y150', text: 'Throw for 150 yards', kid: 'Throw for 150 yards', ok: (t) => t.yds >= 150, prog: (t) => [t.yds, 150] },
    { id: 'y250', text: 'Throw for 250 yards', ok: (t) => t.yds >= 250, prog: (t) => [t.yds, 250], hard: 1 },
    { id: 'bomb', text: 'Complete a 40-yard play', kid: 'Make one 40-yard play', ok: (t) => t.long >= 40, prog: (t) => [Math.min(t.long, 40), 40] },
    { id: 'perf', text: 'Land 3 perfect dodges', ok: (t) => t.perfects >= 3, prog: (t) => [t.perfects, 3] },
    { id: 'dodge', kid: 'Dodge 3 tacklers', ok: (t) => t.dodges >= 3, prog: (t) => [t.dodges, 3] },
    { id: 'legs', text: 'Run for 25 yards as Lucas', kid: 'Run 25 yards as Lucas', ok: (t) => t.rush >= 25, prog: (t) => [Math.max(0, t.rush), 25] },
    { id: 'third', text: 'Convert a third down', ok: (t) => t.third >= 1, prog: (t) => [Math.min(t.third, 1), 1] },
    { id: 'share', text: 'Complete a pass to all four targets', kid: 'Get a catch to all 4 teammates', ok: (t) => Object.values(t.to).every(n => n > 0), prog: (t) => [Object.values(t.to).filter(n => n > 0).length, 4] },
    { id: 'catch', kid: 'Make 8 catches', ok: (t) => t.cmp >= 8, prog: (t) => [t.cmp, 8] },
    { id: 'upright', text: 'Take one sack at most', ok: (t) => t.sacks <= 1, late: 1 },
    { id: 'fg', text: 'Kick a field goal', kid: 'Kick a field goal', ok: (t) => t.fg >= 1, prog: (t) => [t.fg, 1] },
    { id: 'hold', text: 'Hold them to 14 points', kid: 'Keep them to 14 points or less', ok: (t, s) => s.them <= 14, late: 1 },
    { id: 'quick', text: 'Score on the first drive', kid: 'Score the first time you have the ball', ok: (t, s) => !!s.fast, prog: (t, s) => [s.fast ? 1 : 0, 1] }
  ];
  const goal = id => GOALS.find(g => g.id === id);

  class Match {
    constructor(s) { this.s = s; this.rng = new Rng((s.seed + s.turn * 7919) >>> 0 || 1); }

    /* o: foe, place (H, A or N), kind (season, playoff, quick, drill), label, level, form (see tune), skill, len, bump, theme, seed */
    static make(o) {
      const rng = new Rng(o.seed || 1), foe = QB.team(o.foe), len = LENGTH[o.len || 'normal'], lv = QB.tune(o.level || 'pro', o.form), at = Math.round(lv.start || 25);
      const s = {
        v: 1, seed: o.seed || 1, turn: 0, foe: o.foe, place: o.place || 'H', kind: o.kind || 'season', label: o.label || '', level: o.level || 'pro', form: o.form || 0, skill: Object.assign({}, o.skill), bump: o.bump || 0,
        theme: o.theme || (o.place === 'A' ? foe.theme : rng.weighted([['sunset', 3], ['drizzle', 3], ['night', 2], ['storm', 1]])),
        len, q: 1, clock: len, us: 0, them: 0, line: [[0, 0, 0, 0], [0, 0, 0, 0]], step: 'play', poss: 'us', spot: at, down: 1, first: at + 10, drive: { from: at, n: 0, t: 0 }, d: null, log: [], heat: 0, ot: 0, otDone: 0,
        stats: stats(), goals: [], expired: false, brk: null, after: null, last: null, round: o.round || 0
      };
      if (s.kind === 'season' || s.kind === 'playoff') {
        const pool = rng.shuffle(GOALS.filter(g => (lv.kid ? g.kid : g.text && (!g.hard || s.level !== 'rookie')))), pick = [];
        for (const g of pool) { if (pick.length === 3) break; if (g.id[0] === 't' && g.id[1] === 'd' && pick.some(p => p.startsWith('td'))) continue; if (g.id[0] === 'y' && pick.some(p => p[0] === 'y')) continue; pick.push(g.id); }
        s.goals = pick;
      }
      const m = new Match(s);
      if (s.kind === 'drill') m.setDrill(rng);
      m.offer();
      return m;
    }

    /* Two-minute drill: one drive to win it. Each round is a little meaner. */
    setDrill(rng) {
      const s = this.s, n = s.round;
      const kick = n % 3 === 2, spot = clamp(38 - n * 2, 12, 38);
      s.q = 4; s.clock = clamp(70 - n * 2.5, 38, 70); s.spot = spot; s.first = spot + 10; s.drive = { from: spot, n: 0, t: 0 };
      s.them = rng.pick([20, 23, 24, 27]); s.us = s.them - (kick ? rng.pick([1, 2]) : rng.pick([4, 5, 5])); /* 6 would only tie it */
      s.theme = rng.pick(['sunset', 'drizzle', 'night', 'storm', 'snow', 'fog']);
    }

    get foe() { return QB.team(this.s.foe); }
    /* the rival's ratings, nudged up in later seasons */
    ratings() { const f = this.foe, b = this.s.bump; return { rush: Math.min(10, f.rush + b), back: Math.min(10, f.back + b), cover: Math.min(10, f.cover + b), off: Math.min(10, f.off + b), blitz: f.blitz, zone: f.zone }; }
    /* Easy mode follows the score as well: a big lead makes the rivals try harder, falling behind makes them ease off */
    get form() { const s = this.s; return clamp((s.form || 0) + clamp((s.us - s.them) / 40, -0.35, 0.35), 0, 1); }
    get lv() { return QB.tune(this.s.level, this.form); }
    get start() { return Math.round(this.lv.start || 25); } /* where a drive begins after a kickoff */
    get deficit() { return this.s.them - this.s.us; }
    get late() { const s = this.s; return !s.ot && (s.q === 4 || s.q === 2) && s.clock <= Math.min(45, s.len * 0.5); }

    toGo() { const s = this.s; return Math.max(1, Math.round(s.first - s.spot)); }
    downText() { const s = this.s; return s.step === 'two' ? 'Two-point try' : `${ORD[Math.min(4, s.down)]} & ${s.first >= 100 ? 'goal' : this.toGo()}`; }
    /* Easy mode says the same thing without the jargon */
    get tryText() { const s = this.s; return s.step === 'two' ? 'For 2 points' : `Try ${Math.min(4, s.down)} of 4`; }
    get goText() { const s = this.s, n = s.step === 'two' ? 2 : this.toGo(); return `${n} ${n === 1 ? 'yard' : 'yards'} to ${s.first >= 100 || s.step === 'two' ? 'score' : 'go'}`; }
    static spotText(y, foe) { const n = Math.round(y); return n === 50 ? 'Midfield' : n < 50 ? `Own ${n}` : `${foe ? foe + ' ' : ''}${100 - n}`; }
    /* the same for a ball that is so many yards from the rivals' own goal line */
    static foeSpot(y, foe) { const n = Math.round(y); return n === 50 ? 'Midfield' : n < 50 ? `${foe} ${n}` : `Seattle ${100 - n}`; }
    clockText() { const s = this.s; if (s.ot) return s.ot > 1 ? `OT ${s.ot}` : 'OT'; const c = Math.ceil(s.clock - 0.001); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; }
    quarterText() { const s = this.s; return s.ot ? 'Overtime' : ORD[s.q]; }

    /* ---- what Lucas can call right now ---- */
    offer() {
      const s = this.s, r = this.rng, go = this.toGo(), left = 100 - s.spot, all = QB.PLAYS.filter(p => !p.special);
      const want = s.step === 'two' || left <= 6 ? { short: 3, medium: 1, run: 3, screen: 0.4, deep: 0 } : go <= 3 ? { short: 3, run: 3, medium: 1.5, screen: 1, deep: 0.8 } : go >= 9 && s.down > 1 ? { medium: 3, deep: 2.5, short: 1, screen: 1.4, run: 0.4 } : { short: 2, medium: 2.4, deep: 1.4, run: 1.8, screen: 0.9 };
      const out = [], kinds = {}; let guard = 0;
      while (out.length < 3 && guard++ < 99) {
        const p = r.weighted(all.map(q => [q, out.includes(q.id) ? 0 : want[q.kind] * (s.recent && s.recent.includes(q.id) ? 0.35 : 1) / (1 + (kinds[q.kind] || 0) * 3)]));
        if (out.includes(p.id)) continue; out.push(p.id); kinds[p.kind] = (kinds[p.kind] || 0) + 1;
      }
      const o = { fg: null, punt: false, kneel: false };
      if (s.step === 'play') {
        const kick = Math.round(left + 17);
        if (s.kind === 'drill') { if (this.deficit <= 2 && kick <= 58) o.fg = kick; } else {
          if (kick <= 58 && (s.down === 4 || (this.late && s.clock < 14) || s.ot)) o.fg = kick;
          if (s.down === 4 && !s.ot && left > 32) o.punt = true;
          if (!s.ot && s.q === 4 && s.us > s.them && s.clock <= (5 - s.down) * 13) o.kneel = true;
        }
        if (!s.ot && (s.q === 2 || s.q === 4) && s.clock < 12 && left > 25 && left < 78) out[2] = 'hail';
      }
      s.offers = out; s.opts = o;
      return out;
    }

    /* Easy mode: the call a friendly coach would make, and why */
    advice() {
      const s = this.s, o = s.opts || {}, go = this.toGo(), left = 100 - s.spot, lead = s.us - s.them, hurry = !s.ot && s.q === 4 && lead < 0 && s.clock < 40;
      const kinds = s.step === 'two' || left <= 6 || go <= 3 ? ['short', 'run', 'medium', 'screen', 'deep'] : go <= 7 ? ['short', 'medium', 'screen', 'run', 'deep'] : ['medium', 'short', 'deep', 'screen', 'run'];
      const id = s.offers.includes('hail') ? 'hail' : kinds.map(k => s.offers.find(i => QB.play(i).kind === k)).find(Boolean), tip = (what, line) => ({ what, id: what ? null : id, line });
      if (o.kneel) return tip('kneel', 'You are winning! Kneel and let the time run out.');
      if (s.step !== 'play' || s.down < 4) return tip(null, '');
      if (o.fg && o.fg <= 48 && !(hurry && lead < -3)) return tip('fg', 'You are close. Kick it for 3 points!');
      if (o.punt && go > 3 && !hurry) return tip('punt', 'Too far to go. Kick it far away.');
      return tip(null, go <= 3 ? `Only ${go} to go. Go for it!` : 'Go for it!');
    }

    /* the defensive call the rival will show for this snap */
    defense(call) {
      const s = this.s, f = this.ratings(), k = this.lv.blitz;
      return QB.Play.pickDefense(this.rng, { blitz: k === undefined ? f.blitz : f.blitz * k - 0.04, zone: f.zone }, s.down, this.toGo(), 100 - this.los(), call.id === 'hail' || (s.clock < 10 && !s.ot && (s.q === 2 || s.q === 4) && 100 - s.spot > 30));
    }
    los() { return this.s.step === 'two' ? 98 : this.s.spot; }

    /* ---- after a snap ---- */
    apply(r, call) {
      const s = this.s, t = s.stats, out = { r, tone: 'even', title: '', sub: '' };
      s.turn++; s.recent = [call.id].concat(s.recent || []).slice(0, 3);
      if (s.step === 'two') {
        t.plays++; t.dodges += r.dodges; t.perfects += r.perfects;
        if (r.td) { t.two++; this.score('us', 2); Object.assign(out, { tone: 'good', title: 'TWO MORE', sub: 'The try is good.' }); } else Object.assign(out, { tone: 'bad', title: 'NO GOOD', sub: 'The try comes up short.' });
        this.afterTry(); return this.done(out);
      }
      /* whole yards, and always on the right side of the marker, so the gain that is shown matches the next down */
      const from = Math.round(s.spot), mark = Math.max(Math.round(s.first), from + 1), to = Math.round(r.spot), at = r.td || r.turnover || r.safety || r.kind === 'inc' ? to : clamp(r.first ? Math.max(to, mark) : Math.min(to, mark - 1), 1, 99), third = s.down === 3, y = at - from;
      t.plays++; s.drive.n++; s.drive.t += r.time; t.dodges += r.dodges; t.perfects += r.perfects; if (r.save) t.tkl++;
      if (r.type === 'pass') {
        t.att++;
        if (r.kind === 'int') t.int++; else if (r.kind !== 'inc') {
          t.cmp++; t.yds += y; t.long = Math.max(t.long, y); if (r.catcher) t.to[r.catcher]++; if (r.air >= 25) t.bomb++; if (r.td) t.td++;
        }
      } else if (r.type === 'sack') t.sacks++;
      else if (r.runner === 'Q') { t.rushes++; t.rush += y; t.long = Math.max(t.long, y); if (r.td) t.rushTd++; } else { t.teamRush += y; t.long = Math.max(t.long, y); if (r.td) t.teamTd++; }
      if (third) { t.thirds++; if (r.first || r.td) t.third++; }
      out.yards = y;

      /* the crowd builds */
      const heat = r.td ? 0.34 : r.kind === 'inc' ? -0.06 : r.kind === 'int' ? -0.6 : r.type === 'sack' ? -0.12 : clamp(y * 0.013, 0, 0.3) + (r.first ? 0.09 : 0);
      s.heat = clamp(s.heat + heat + r.perfects * 0.12 + (r.dodges - r.perfects) * 0.04, 0, 1);

      let ended = this.elapse(r.time * (s.len / 90 > 1.2 ? 1.15 : 1));
      if (r.td) {
        this.score('us', 6); this.logDrive('us', 'TD'); if (s.log.filter(l => l.who === 'us').length === 1) s.fast = true;
        Object.assign(out, { tone: 'td', title: 'TOUCHDOWN', sub: yards(y) });
        s.expired = ended;
        if (s.kind === 'drill' || (s.ot && s.otDone === 1 && s.us > s.them) || (ended && s.q === 4 && (s.us > s.them || s.us + 2 < s.them))) this.finish(); else { s.step = 'try'; }
        return this.done(out);
      }
      if (r.safety) {
        this.score('them', 2); this.logDrive('us', 'Safety'); Object.assign(out, { tone: 'bad', title: 'SAFETY', sub: 'Two points for them, and they get the ball.' });
        this.giveBall(clamp(38 + this.rng.int(-4, 4), 5, 60), ended); return this.done(out);
      }
      if (r.turnover) {
        this.logDrive('us', 'Interception');
        if (r.six) {
          this.score('them', 6); this.score('them', 1); Object.assign(out, { tone: 'bad', title: 'TAKEN BACK', sub: 'They ran it all the way in.' });
          if (s.kind === 'drill' || (ended && s.q === 4)) { if (s.kind === 'drill' || s.us !== s.them) this.finish(); else this.period(); return this.done(out); }
          if (s.ot) { this.otTurn(); return this.done(out); }
          this.takeBall(this.start, ended); return this.done(out);
        }
        Object.assign(out, { tone: 'bad', title: 'INTERCEPTED', sub: r.save ? 'Lucas made the tackle.' : 'They take over.' });
        this.giveBall(clamp(100 - r.spot, 1, 99), ended); return this.done(out);
      }
      /* still our ball */
      s.spot = clamp(r.kind === 'inc' ? from : at, 1, 99); s.first = mark;
      if (r.first) {
        t.first++; s.down = 1; s.first = Math.min(100, s.spot + 10);
        Object.assign(out, { tone: 'good', title: 'FIRST DOWN', sub: yards(y) });
      } else {
        s.down++;
        out.sub = r.kind === 'inc' ? 'Incomplete' : y === 0 ? 'No gain' : y > 0 ? `Gain of ${y}` : `Loss of ${-y}`; out.tone = r.type === 'sack' || y < 0 ? 'bad' : r.kind === 'inc' ? 'miss' : 'even';
        if (s.down > 4) {
          this.logDrive('us', 'Downs'); Object.assign(out, { tone: 'bad', title: 'TURNOVER ON DOWNS', sub: 'They take over.' });
          this.giveBall(clamp(100 - s.spot, 1, 99), ended); return this.done(out);
        }
      }
      if (!ended && !r.stop) ended = this.elapse(this.runoff('us'));
      if (ended) this.period();
      return this.done(out);
    }
    done(out) { this.offer(); out.step = this.s.step; this.s.last = out.title || out.sub; return out; }

    /* seconds that tick off between snaps when the clock keeps moving */
    runoff(who) {
      const s = this.s, lead = who === 'us' ? s.us - s.them : s.them - s.us, base = s.len / 90 * (this.lv.kid ? 0.7 : 1); /* more plays in the same short game */
      if (this.late && lead <= 0) return 3.5;
      if (this.late && s.q === 2) return 4;
      if (s.q === 4 && lead > 0 && s.clock < s.len * 0.75) return 12.5 * base;
      return 8.5 * base;
    }
    elapse(sec) { const s = this.s; if (s.ot) return false; s.clock = Math.max(0, s.clock - sec); return s.clock <= 0.05; }

    score(who, n) { const s = this.s, i = who === 'us' ? 0 : 1; s[who] += n; const k = s.ot ? 4 : s.q - 1; s.line[i][k] = (s.line[i][k] || 0) + n; }
    logDrive(who, how, yards) {
      const s = this.s;
      if (who === 'us') s.log.push({ who, how, n: s.drive.n, y: Math.round((how === 'TD' ? 100 : s.spot) - s.drive.from), q: s.ot ? 5 : s.q }); else s.log.push({ who, how, n: s.d.plays.length, y: Math.round(yards === undefined ? s.d.spot - s.d.from : yards), q: s.ot ? 5 : s.q });
    }

    /* ---- kicks and tries ---- */
    kick(good) { /* field goal */
      const s = this.s, d = Math.round(100 - s.spot + 17), t = s.stats, out = { kick: d }; s.turn++;
      t.fgTry++; const ended = this.elapse(4);
      if (good) {
        t.fg++; this.score('us', 3); this.logDrive('us', 'FG'); if (s.log.filter(l => l.who === 'us').length === 1) s.fast = true;
        Object.assign(out, { tone: 'good', title: 'IT\'S GOOD', sub: `${d} yards` });
        if (s.kind === 'drill') this.finish(); else if (s.ot) this.otTurn(); else if (ended && s.q === 4 && s.us !== s.them) this.finish(); else this.kickoff(ended);
      } else {
        this.logDrive('us', 'Missed FG'); Object.assign(out, { tone: 'bad', title: 'NO GOOD', sub: `${d} yards` });
        if (s.kind === 'drill') this.finish(); else this.giveBall(clamp(100 - s.spot + 7, 20, 60), ended);
      }
      return this.done(out);
    }
    extra(good) {
      const s = this.s, out = {}; s.turn++;
      if (good) { this.score('us', 1); Object.assign(out, { tone: 'good', title: 'EXTRA POINT', sub: 'Right down the middle.' }); } else Object.assign(out, { tone: 'bad', title: 'WIDE', sub: 'The extra point is no good.' });
      this.afterTry(); return this.done(out);
    }
    goForTwo() { this.s.step = 'two'; this.offer(); }
    afterTry() { const s = this.s, ended = s.expired; s.expired = false; if (s.ot) this.otTurn(); else this.kickoff(ended); }

    kickoff(ended) {
      const s = this.s;
      if (ended) { this.period(true); return; }
      if (!this.lv.kid && s.q === 4 && s.clock < 40 && s.us < s.them && s.us + 8 >= s.them) { s.step = 'onside'; return; }
      this.giveBall(this.rng.chance(0.6) ? 25 : clamp(Math.round(24 + this.rng.gauss() * 6), 12, 44), false, true);
    }
    onside(got) {
      const s = this.s, out = {}; s.turn++; const ended = this.elapse(3);
      if (got) { this.takeBall(47, ended); Object.assign(out, { tone: 'good', title: 'SEATTLE HAS IT', sub: 'The onside kick works!' }); } else { this.giveBall(52, ended); Object.assign(out, { tone: 'bad', title: 'THEY FALL ON IT', sub: 'So much for the onside kick.' }); }
      return this.done(out);
    }
    punt() {
      const s = this.s, r = this.rng; s.turn++;
      const d = Math.round(clamp(42 + r.gauss() * 5, 30, 56)); let at = 100 - (s.spot + d); if (at <= 0) at = r.chance(0.45) ? r.int(3, 11) : 20;
      const back = at === 20 ? 0 : r.chance(0.5) ? 0 : r.int(1, 9); const spot = clamp(at + back, 2, 60);
      this.logDrive('us', 'Punt'); const ended = this.elapse(5); this.giveBall(spot, ended);
      return this.done({ tone: 'even', title: 'PUNT', sub: `${d} yards. They start at ${spot === 50 ? 'midfield' : spot > 50 ? `our ${100 - spot}` : `their ${spot}`}.` });
    }
    kneel() { const s = this.s; s.turn++; s.spot = Math.max(1, s.spot - 1); s.down++; const ended = this.elapse(13); if (ended) this.period(); else if (s.down > 4) this.giveBall(clamp(100 - s.spot, 1, 99), false); return this.done({ tone: 'even', title: 'KNEEL', sub: 'Tick, tick, tick.' }); }

    /* ---- changing ends ---- */
    takeBall(spot, ended) { /* ours */
      const s = this.s; s.poss = 'us'; s.d = null; s.spot = clamp(Math.round(spot), 1, 99); s.down = 1; s.first = Math.min(100, s.spot + 10); s.drive = { from: s.spot, n: 0, t: 0 }; s.step = 'play';
      if (ended) this.period();
    }
    giveBall(spot, ended, kicked) { /* theirs: spot counts from their own goal line */
      const s = this.s;
      if (s.kind === 'drill') { this.finish(); return; }
      if (s.ot) { this.otTurn(); return; }
      s.poss = 'them'; s.d = { spot: Math.round(spot), from: Math.round(spot), down: 1, first: Math.min(100, Math.round(spot) + 10), plays: [], kicked: !!kicked }; s.step = 'foe';
      if (ended) this.period();
    }

    /* the clock ran out on a quarter */
    period(scored) {
      const s = this.s;
      if (s.step === 'final') return;
      if (s.q === 1 || s.q === 3) {
        if (scored) this.giveBall(25, false, true);
        s.after = s.step; s.brk = s.q; s.q++; s.clock = s.len; s.step = 'break'; return;
      }
      if (s.q === 2) { s.q = 3; s.clock = s.len; s.brk = 2; this.giveBall(25, false, true); s.after = 'foe'; s.step = 'break'; return; }
      if (s.us !== s.them) { this.finish(); return; }
      s.ot = 1; s.otDone = 0; s.brk = 4; s.step = 'break'; s.after = 'ot';
    }
    resume() { /* leave the break card */
      const s = this.s; if (s.step !== 'break') return;
      if (s.after === 'ot') this.otStart(); else s.step = s.after;
      s.after = null; this.offer();
    }
    /* Overtime: one possession each from the 25. They go first in odd rounds. */
    otStart() { const s = this.s; if (s.ot % 2 ? s.otDone === 0 : s.otDone === 1) this.otFoe(); else { s.poss = 'us'; s.d = null; s.spot = 75; s.down = 1; s.first = 85; s.drive = { from: 75, n: 0, t: 0 }; s.step = 'play'; } }
    otFoe() { const s = this.s; s.poss = 'them'; s.d = { spot: 75, from: 75, down: 1, first: 85, plays: [] }; s.step = 'foe'; }
    otTurn() {
      const s = this.s; s.otDone++;
      if (s.otDone >= 2) { if (s.us !== s.them) { this.finish(); return; } s.ot++; s.otDone = 0; s.brk = 5; s.after = 'ot'; s.step = 'break'; return; }
      this.otStart();
    }
    finish() { this.s.step = 'final'; }

    /* ---- the other team's drive, one snap at a time ---- */
    /* how much better they are than Seattle's defense, about 1 to 9 */
    get edge() { const s = this.s, lv = this.lv; return this.ratings().off * 0.8 * lv.foe + 1.5 - (lv.soft || 0) - (s.skill.defense || 0) * 0.95 - (s.place === 'H' ? 0.35 : -0.35); }
    /* Kneel, field goal, punt, or an ordinary snap? Decided once for each snap. played: somebody is out there to stop it. */
    foePlan(played) {
      const s = this.s, d = s.d; if (d.plan) return d.plan; const need = s.us - s.them, kick = 100 - d.spot + 17, last = !s.ot && s.clock < 9 && (s.q === 2 || s.q === 4), go = Math.max(1, d.first - d.spot);
      const fg = kick <= 55 && ((d.down === 4 && !(need > 3 && (this.late || s.ot))) || (last && (s.q === 2 || (need >= 0 && need <= 3))) || (s.ot && s.otDone === 1 && need >= 0 && need < 3 && (!played || d.down > 2))); /* with the game on the line they try for something better twice, so whoever plays defense gets a chance */
      return d.plan = !s.ot && s.q === 4 && need < 0 && s.clock <= (4 - d.down) * 9 ? 'kneel' : fg ? 'fg' : d.down === 4 && !(s.ot || (this.late && s.q === 4 && need > 0) || (go <= 2 && d.spot > 52 && this.rng.chance(0.4))) ? 'punt' : 'snap';
    }
    get foeHurry() { const s = this.s; return !s.ot && this.late && (s.us >= s.them || s.q === 2); }
    get foePass() { const s = this.s, d = s.d, go = Math.max(1, d.first - d.spot); return this.foeHurry ? 0.88 : s.us < s.them && s.q === 4 ? 0.35 : go > 7 ? 0.7 : go <= 2 ? 0.35 : 0.55; }
    /* What they run when Lucas is out there to stop it: everything js/defense.js needs to know. */
    foeCall(lesson = 0) {
      const s = this.s, d = s.d, r = this.rng, go = Math.max(1, d.first - d.spot), left = 100 - d.spot, pass = r.chance(this.foePass), hail = !s.ot && (s.q === 2 || s.q === 4) && s.clock < 6 && left > 30;
      const want = !pass ? { run: 1 } : left <= 6 || go <= 3 ? { short: 3, medium: 1, screen: 0.4 } : go >= 9 && d.down > 1 ? { medium: 3, short: 1.4, deep: 1.6, screen: 0.8 } : { short: 2.6, medium: 2.4, deep: 0.9, screen: 0.7 };
      const call = lesson ? QB.play(['inside', 'sweep', 'hitches'][lesson - 1]) : hail ? QB.play('hail') : r.weighted(QB.PLAYS.filter(p => !p.special && want[p.kind]).map(p => [p, want[p.kind] * (d.ran && d.ran.includes(p.id) ? 0.3 : 1)])); d.ran = [call.id].concat(d.ran || []).slice(0, 4);
      return { los: d.spot, first: d.first, call, flip: r.chance(0.5), def: lesson ? 'man' : QB.Play.pickDefense(r, { blitz: 0.13, zone: 0.4 }, d.down, go, left, hail), level: s.level, form: this.form, edge: this.edge, stop: s.skill.defense || 0, wise: d.wise || 0, lesson };
    }
    /* One snap. noise 0..1 comes from the crowd. r is the result of a snap that was played on the field; without one, chance decides. */
    foeSnap(noise = 0, res = null) {
      const plan = this.foePlan(), s = this.s, d = s.d, r = this.rng, lv = this.lv; d.plan = null; d.live = 0; s.turn++; /* live: a snap being played right now, see guard.js */
      const edge = this.edge - noise * 1.5, kick = 100 - d.spot + 17;
      const p = { down: d.down, toGo: Math.max(1, d.first - d.spot), from: d.spot, y: 0, kind: 'run', text: '', end: null, big: false };
      const end = (how, text, tone) => { p.end = how; if (text) p.text = text; p.tone = tone; };
      const nick = this.foe.nick.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

      /* run out the clock when it is won */
      if (plan === 'kneel') { p.kind = 'kneel'; p.text = 'They kneel on it.'; const e = this.elapse(12); d.plays.push(p); d.down++; if (e) { this.logDrive('them', 'End'); this.period(); p.end = 'time'; } p.step = s.step; return p; }
      if (plan === 'fg') {
        p.kind = 'fg'; const good = r.chance(clamp(1.05 - (kick - 20) * 0.0125 - noise * 0.08, 0.3, 0.98)), e = this.elapse(4);
        if (good) { this.score('them', 3); end('FG', `${kick}-yard field goal is good.`, 'bad'); } else end('Missed FG', `${kick}-yard field goal, no good!`, 'good');
        d.plays.push(p); this.logDrive('them', p.end); this.foeDone(p, good ? this.start : clamp(100 - d.spot + 7, 20, 60), e); return p;
      }
      if (plan === 'punt') {
        p.kind = 'punt'; const net = Math.round(clamp(41 + r.gauss() * 5, 28, 52)); let at = 100 - (d.spot + net); if (at <= 0) at = 20; end('Punt', `${nick} punt it away.`, 'good');
        const e = this.elapse(5); d.plays.push(p); this.logDrive('them', 'Punt'); this.foeDone(p, clamp(at + r.int(0, 8), 5, 60), e); return p;
      }

      /* an ordinary snap */
      let stop = false, time = lv.kid ? 3.5 : 5;
      if (res) { stop = this.foePlayed(p, res, end); time = clamp(res.time || 3, 2, 9); } else if (r.chance(this.foePass)) {
        p.kind = 'pass';
        const sack = clamp(0.075 - edge * 0.006 + noise * 0.06, 0.02, 0.3), int = clamp(0.036 - edge * 0.003 + noise * 0.035, 0.01, 0.2), comp = clamp(0.6 + edge * 0.018 - noise * 0.1, 0.3, 0.82);
        if (r.chance(sack)) { p.kind = 'sack'; p.y = -r.int(4, 9); p.text = 'Sacked!'; p.tone = 'good'; } else if (r.chance(int)) { p.kind = 'int'; end('Interception', 'Picked off by Seattle!', 'good'); } else if (r.chance(comp)) {
          p.y = Math.round(3 + edge * 0.45 - Math.log(1 - r.next()) * (5.2 + edge * 0.3)); if (r.chance(clamp(0.07 + edge * 0.011, 0.02, 0.2))) p.y += r.int(12, 32); p.y = Math.max(-2, p.y);
          p.text = p.y >= 25 ? 'Deep strike' : p.y >= 12 ? 'Over the middle' : p.y <= 3 ? 'Dumped off' : r.pick(['Quick out', 'Caught on the run', 'Slant for a gain', 'Finds the tight end']);
        } else { p.text = r.pick(['Incomplete.', 'Thrown away.', 'Broken up by Seattle.', 'Overthrown.']); p.kind = 'inc'; stop = true; p.tone = 'good'; }
      } else {
        p.y = Math.round(3.4 + edge * 0.4 + r.gauss() * 3.4); if (r.chance(clamp(0.05 + edge * 0.009, 0.01, 0.15))) p.y += r.int(9, 28); p.y = Math.max(-5, p.y);
        if (r.chance(clamp(0.014 - edge * 0.001 + noise * 0.02, 0.004, 0.08))) { p.kind = 'fumble'; p.y = Math.min(p.y, 99 - d.spot); end('Fumble', 'Fumble! Seattle falls on it.', 'good'); } else p.text = p.y >= 12 ? 'Breaks loose' : p.y <= 0 ? 'Stuffed' : r.pick(['Up the middle', 'Off tackle', 'Around the end']);
      }
      if (p.y >= 18) p.big = true;
      d.spot += p.y; let e = this.elapse(time);
      if (p.six) { /* taken all the way back: six for Seattle, and the try comes next */
        this.score('us', 6); d.plays.push(p); this.logDrive('them', p.end); s.poss = 'us'; s.d = null; s.expired = e; p.at = 100;
        if ((s.ot && (s.otDone === 1 || s.us > s.them)) || (e && s.q === 4 && (s.us > s.them || s.us + 2 < s.them))) this.finish(); else s.step = 'try';
        this.offer(); p.step = s.step; return p;
      }
      if (d.spot >= 100) {
        p.y -= d.spot - 100; d.spot = 100; this.score('them', 6); end('TD', `${p.text}, and in for a touchdown.`, 'bad');
        const after = s.them - s.us, two = s.ot > 2 || (s.q === 4 && [-2, 1, 5].includes(after)), good = r.chance(two ? 0.46 : 0.95); if (good) this.score('them', two ? 2 : 1); p.extra = two ? (good ? 'Two-point try is good.' : 'Two-point try fails.') : good ? '' : 'They missed the extra point!';
        d.plays.push(p); this.logDrive('them', 'TD'); this.foeDone(p, 25, e, true); return p;
      }
      if (d.spot <= 0) { d.spot = 0; this.score('us', 2); end('Safety', 'Caught in the end zone. Safety!', 'good'); d.plays.push(p); this.logDrive('them', 'Safety'); this.foeDone(p, 38, e); return p; }
      if (p.end) {
        let at = 100 - d.spot; if (p.kind === 'int' && p.back === undefined) { const deep = r.int(4, 14), run = r.int(0, 12); at = at - deep <= 0 ? 20 : at - deep + run; } /* caught in our own end zone: a touchback */
        d.plays.push(p); this.logDrive('them', p.end); this.foeDone(p, p.back !== undefined ? p.back : clamp(at, 3, 97), e); return p;
      }
      if (d.spot >= d.first) { d.down = 1; d.first = Math.min(100, d.spot + 10); p.gained = true; } else d.down++;
      if (!e && !stop && d.down <= 4) e = this.elapse(this.runoff('them') + (res ? Math.max(0, (lv.kid ? 3.5 : 5) - time) : 0)); /* a snap that was over early does not make the game longer */
      d.plays.push(p);
      if (d.down > 4) { p.end = 'Downs'; p.tone = 'good'; p.text += `${/[.!]$/.test(p.text) ? '' : '.'} Stopped on fourth down!`; this.logDrive('them', 'Downs'); this.foeDone(p, clamp(100 - d.spot, 1, 99), e); return p; }
      if (e) { p.time = true; if (s.q === 2 || s.q === 4) { this.logDrive('them', 'End'); p.end = 'time'; } this.period(); }
      p.step = s.step; return p;
    }
    /* Turn a snap that was played on the field into the same kind of note. Returns whether the clock stops. */
    foePlayed(p, res, end) {
      const s = this.s, d = s.d, t = s.stats, count = (k, n = 1) => { t[k] = (t[k] || 0) + n; }; let at = Math.round(res.spot);
      if (!this.lv.kid && res.type !== 'run') d.wise = clamp((d.wise || 0) + (res.rushed ? 1 : -1), 0, 3); /* they learn when Lucas comes every time */
      count('dPlays'); if (res.mine) count(res.kind === 'inc' ? 'dSwat' : res.kind === 'int' ? 'dOwnInt' : 'dTkl'); if (res.mine && res.type === 'sack') count('dSack'); /* a sack is a tackle too */
      if (res.kind === 'inc') { p.kind = 'inc'; p.tone = 'good'; p.text = res.why === 'bat' ? 'Knocked down by Seattle.' : res.why === 'away' ? 'Thrown away.' : 'Incomplete.'; return true; }
      if (res.kind === 'int') {
        p.kind = 'int'; end('Interception', 'Picked off by Seattle!', 'good'); p.back = res.touchback ? 20 : clamp(Math.round(100 - res.spot), 1, 99); if (res.six) { p.six = true; p.text = 'Picked off and taken all the way back!'; } return true;
      }
      if (res.first) at = Math.max(at, d.first); else if (!res.td) at = Math.min(at, d.first - 1); at = res.td ? 100 : Math.min(at, 99); if (res.safety) at = 0; else at = Math.max(at, 1); p.y = at - d.spot;
      if (res.type === 'sack') { p.kind = 'sack'; p.tone = 'good'; p.text = 'Sacked!'; } else p.kind = res.type === 'pass' ? 'pass' : 'run';
      if (res.fumble) { p.was = p.kind; p.kind = 'fumble'; end('Fumble', 'Fumble! Seattle falls on it.', 'good'); p.back = clamp(100 - at, 1, 99); } else if (p.kind !== 'sack') p.text = p.kind === 'pass' ? (p.y >= 25 ? 'Deep strike' : p.y >= 12 ? 'Over the middle' : p.y <= 0 ? 'Caught and stopped' : 'Caught') : p.y >= 12 ? 'Breaks loose' : p.y <= 0 ? 'Stuffed' : 'Up the middle';
      return !!res.stop;
    }
    /* Easy mode: the same play without the jargon */
    static plainPlay(p) {
      const y = p.y, end = { TD: 'Touchdown for them.', FG: 'They kick a field goal. 3 points.', 'Missed FG': 'They missed the kick!', Punt: 'They kick it away.', Interception: 'Seattle catches it!', Fumble: 'They dropped it! Our ball!', Safety: 'Tackled in their end zone! 2 points for us!', Downs: 'Out of tries! Our ball!' }[p.end];
      return end || (p.kind === 'kneel' ? 'They let the time run out.' : p.kind === 'sack' ? 'Seattle tackles their quarterback!' : p.kind === 'inc' ? 'They missed the catch.' : p.kind === 'pass' ? (y >= 12 ? 'A long catch' : y > 0 ? 'A short catch' : 'Caught, but stopped') : y >= 12 ? 'A long run' : y > 0 ? 'A short run' : 'Stopped!');
    }
    foeDone(p, spot, ended, kicked) {
      const s = this.s; p.at = spot;
      if (s.ot) { if (s.otDone === 1 && s.them > s.us) this.finish(); else this.otTurn(); } else if (ended && s.q === 4 && s.us !== s.them) this.finish(); else { const at = this.start; this.takeBall(kicked && this.rng.chance(0.4) ? clamp(Math.round(at + this.rng.gauss() * 6), at - 11, at + 21) : kicked ? at : this.lv.kid ? Math.max(20, spot) : spot, ended); }
      this.offer(); p.step = s.step;
    }

    /* Easy mode: what just happened, in words that need no rule book */
    plain(out, r) {
      const y = out.yards, n = Math.abs(y), yd = `${n} ${n === 1 ? 'yard' : 'yards'}`, W = {
        'FIRST DOWN': ['FIRST DOWN!', `${yd}! You get 4 new tries.`], 'TURNOVER ON DOWNS': ['OUT OF TRIES', 'Now they get the ball.'], INTERCEPTED: ['INTERCEPTED', r && r.save ? 'They caught it, but Lucas made the tackle!' : 'The other team caught it.'], 'TAKEN BACK': ['THEY SCORED', 'They caught it and ran it all the way.'],
        SAFETY: ['SAFETY', 'Tackled in your own end zone. 2 points for them.'], 'NO GOOD': ['MISSED', out.kick ? 'Now they get the ball.' : 'No extra points this time.'], 'IT\'S GOOD': ['IT\'S GOOD!', '3 points!'], 'EXTRA POINT': ['EXTRA POINT!', 'That makes 7.'], WIDE: ['MISSED', 'No extra point this time.'], 'TWO MORE': ['2 MORE POINTS!', ''],
        PUNT: ['BIG KICK', 'They have a long way to go.'], KNEEL: ['KNEEL', 'The clock keeps running.']
      }[out.title];
      if (W) { out.title = W[0]; out.sub = W[1]; } else if (r && !r.td) out.sub = r.kind === 'inc' ? 'No catch. Same spot, next try.' : r.type === 'sack' ? `${yd} back. Throw a little sooner.` : y > 0 ? `${yd} closer!` : y < 0 ? `${yd} back.` : 'Stopped right there.';
      return out;
    }

    /* ---- the wrap-up ---- */
    get won() { return this.s.us > this.s.them; }
    static rating(t) { /* the usual passer rating, 0 to 158.3 */
      if (!t.att) return 0; const c = v => clamp(v, 0, 2.375);
      return Math.round((c((t.cmp / t.att - 0.3) * 5) + c((t.yds / t.att - 3) * 0.25) + c(t.td / t.att * 20) + c(2.375 - t.int / t.att * 25)) / 6 * 1000) / 10;
    }
    grades() { const s = this.s; return s.goals.filter(goal).map(id => { const g = goal(id); return { id, text: this.lv.kid ? g.kid || g.text : g.text, ok: g.ok(s.stats, s), prog: g.prog ? g.prog(s.stats, s) : null, late: !!g.late }; }); }
    reward() { const g = this.grades().filter(x => x.ok).length, won = this.won; return { win: won ? 3 : 1, goals: g, total: (won ? 3 : 1) + g }; }
  }

  Object.assign(QB, { Match, GOALS, matchStats: stats });
}
