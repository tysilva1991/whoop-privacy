/* Defense as you play it: the rivals' drive snap by snap, with the camera, sounds, words and first lessons for each moment.
   What happens on the field is in defense.js, and the rules are in match.js. */
{
  const { clamp, lerp, smooth } = QB, { hud, say, $ } = QB.ui, S = QB.sound, { GO, WARN, HOT } = QB.TONE;
  const pick = l => l[Math.floor(Math.random() * l.length)];
  const LESSONS = 3; /* this many stops come with a coach: two runs, then a pass */

  Object.assign(QB.Game.prototype, {
    /* The other team has the ball: play it or watch it. */
    defend() {
      const d = this.m.s.d; if (!this.d.guard || d.skip) { this.drive(d.skip); return; }
      if (d.live || this.m.foePlan(true) !== 'snap') { this.foeKick(); return; } /* live: this snap was left half way, so chance settles it, once */
      try { this.stand(); } catch (e) { console.error(e); d.live = 1; this.app.keep(); this.P = this.v.play = null; this.foeKick(); } /* whatever goes wrong, the season goes on */
    },
    skipDrive() { const s = this.m.s; if (s.step === 'foe') s.d.skip = true; /* until they give it up, even if the quarter ends first */ this.flow(); },

    /* ---- one snap ---- */
    stand() {
      const m = this.m, s = m.s, d = s.d, v = this.v, kid = this.kid, start = !d.plays.length, on = v.play && v.play.turned, lesson = this.lesson = this.d.stops < LESSONS && d.plays.length < 5 ? this.d.stops + 1 : 0; /* after five snaps the coach takes a rest until their next drive */ this.mode = 'live'; this.set = this.stall = 0; this.steered = this.hiked = false; S.music(null); S.crowd(this.home ? 0.7 : 0.45); v.hype = 0.6;
      const P = this.P = new QB.Stand(Object.assign(m.foeCall(lesson), { num: this.d.num, legs: s.skill.wheels, wet: v.stadium.T.wet || 0 })); v.dress(P, this.us.look, this.foe.look, this.d, this.app.badge);
      v.marks = true; v.dim = 0; v.fieldMarks = { los: 100 - P.los, first: P.first < 100 ? 100 - P.first : undefined }; const seen = { tx: 0, ty: 100 - P.los - 1, scale: 14.8, pitch: 0.88, at: 0.42, f: 700, yaw: 0, tz: 0, mid: 0.5 }; if (on) v.look(seen, 7); else { v.cut(Object.assign({}, seen, { scale: 12.5, pitch: 0.72 })); v.look(seen, 3); }
      this.touch.keep(); this.wait = start ? 1.8 : kid ? 1.3 : 1.05; this.limit = lesson ? 14 : this.wait + (kid ? 2.2 : 1.4); /* the ball is snapped once a thumb is down, or after a while without one */
      if (lesson && !this.touch.stick) S.crowd(0.6); /* the coach is talking, right where the big word would be */ else if (start) v.fx.say('DEFENSE!', { sx: v.mx, sy: v.h * 0.2, size: 46 * Math.min(1.25, v.u), fill: GO, still: true, d: 1.3 }); else if (d.down >= 3) { const last = d.down === 4; v.fx.say(kid ? (last ? 'THEIR LAST TRY!' : 'ONE MORE STOP!') : last ? 'FOURTH DOWN!' : 'THIRD DOWN!', { sx: v.mx, sy: v.h * 0.2, size: 34 * Math.min(1.25, v.u), fill: WARN, still: true, d: 0.95 }); S.crowd(this.home ? 1 : 0.6); v.hype = 0.9; }
    },
    /* A kick or a kneel needs no defending: say what happened and move on. So does a snap that was left half way. */
    foeKick() { const late = this.m.s.d.live, p = this.m.foeSnap(0); this.app.keep(); this.mode = 'after'; if (!this.v.play) this.sideline(); else this.v.marks = false; S.play(p.kind === 'kneel' ? 'card' : p.kind === 'fg' || p.kind === 'punt' ? 'boot' : 'hit'); this.guardWords(p, null, late); },

    /* when to snap, how fast time runs, and the coach for the first few stops */
    guardPace(P, real) {
      if (P.over) return 1; const lv = P.lv, T = this.touch, lesson = this.lesson; let to = P.tempo, t = ''; const still = k => (this.stall < 6 ? k : to); this.v.teach = !!lesson; this.stall += real; /* hold time for a lesson, but not for ever */
      if (P.phase === 'pre') {
        const thumb = !!T.stick || Object.values(T.keys).some(Boolean); this.set += real;
        if (!this.hiked && this.set > this.wait && (thumb || this.set > this.limit)) { this.hiked = true; S.play('hut'); this.after(0.28, () => { if (this.P !== P) return; this.m.s.d.live = 1; this.app.keep(); P.snap(); }); } else if (lesson && !this.hiked && !thumb) t = lesson === 1 ? 'Defense time! Put your thumb down.' : 'Thumb down when you are ready.';
      } else if (P.phase === 'ret') { if (lesson) t = P.threat && P.pips > 0 ? 'Tap to dodge!' : 'You have the ball! Run!'; } else {
        const h = P.holder, w = P.pad; if (w.on && (!lesson || !h || w.x * (P.me.x - h.x) + w.y * (P.me.y - h.y) > 0)) this.steered = true; /* toward the ball, that is */
        if (!lesson) { if (lv.kid && !this.steered && P.t > 1.3) t = 'Slide your thumb to chase the ring.'; } else if (P.phase === 'air') {
          if (P.tapped) t = ''; else if (P.prime) { t = P.gold ? 'Tap now to catch it!' : 'Tap now to knock it down!'; to = still(0.015); } else t = P.near ? 'Wait for green...' : 'Get to the circle!';
        } else if (P.me.lunge) t = ''; /* the tap worked: let it land */ else if (P.ring) { if (P.ring.hot) { t = 'Green! Tap now to tackle!'; to = still(0.015); } else t = 'Wait for green...'; } else if (P.phase === 'live' && !P.call.run) {
          if (P.eye) { t = 'Here comes a pass! Go to the dots!'; to = still(0.25); } else if (P.pending) t = this.nudged || ''; else if (P.t > 0.3) t = 'Wait for the dots...';
        } else if (!this.steered && P.t > 0.45) { t = 'Slide your thumb toward the ring!'; to = still(0.03); } else if (P.t > 0.45) t = 'Chase the ring!';
      }
      if (t !== this.nudged) { this.nudged = t; this.stall = 0; say('coach', t); $('coach').classList.toggle('low', this.v.wide && this.v.h <= 520); } return to; /* low: on a phone held sideways the players are up there */
    },

    /* The camera looks up the field from behind the defense. In here everything is in the stadium's yards, half a turn from the play's own. */
    guardFilm(P) {
      const v = this.v, b = P.ball, q = P.qb, me = P.me, tall = clamp(v.h / v.w / 1.75, 0.8, 1.15); let o, k = 4.6; const X = x => -x, Y = y => 100 - y;
      if (P.phase === 'pre') return;
      if (P.phase === 'live' && P.over) { const d = P.carrier || q; o = { tx: clamp(X(d.x) * 0.8, -14, 14), ty: Y(d.y), scale: 21, pitch: 0.72, at: 0.6, f: 740 }; k = 2.6; } else if (P.phase === 'live') { const c = P.quarry || q, far = Math.abs(me.y - c.y); o = { tx: clamp(X(lerp(c.x, me.x, 0.5)) * 0.7, -10, 10), ty: Y(lerp(c.y, me.y, 0.5)), scale: clamp(17.5 - far * 0.22, 13.5, 16.5), pitch: 0.9, at: 0.49, f: 760 }; k = 3.6; } else if (P.phase === 'air') {
        const e = smooth(b.t / b.T); o = { tx: lerp(X(q.x) * 0.6, clamp(X(b.x1) * 0.76, -12, 12), e), ty: Y(lerp(lerp(q.y, me.y, 0.5), b.y1, e)), scale: lerp(14.6, 17.5, e), pitch: 0.92, at: lerp(0.49, 0.55, e), f: 760 }; k = 6;
      } else if (P.phase === 'ret') { const c = P.carrier; o = { tx: clamp(X(c.x) * 0.78 - c.vx * 0.12, -14, 14), ty: Y(c.y) + 2, scale: P.over ? 21 : 16.5, pitch: P.over ? 0.72 : 0.88, at: 0.7, f: 740 }; } else {
        const c = P.carrier, far = Math.abs(me.y - c.y); o = { tx: clamp(X(lerp(c.x, me.x, 0.35)) * 0.8 - c.vx * 0.1, -14, 14), ty: Y(lerp(c.y, me.y, 0.4)), scale: P.over ? 21 : clamp((19 - far * 0.35) * tall, 13, 17.5), pitch: P.over ? 0.72 : 0.9, at: P.over ? 0.6 : 0.5, f: 740 }; if (P.over) k = 2.6;
      }
      if (!P.over && P.phase !== 'ret') { /* never lose sight of Lucas, or of where the pass comes down */ 
        const wide = v.w / Math.max(1, v.u), eye = P.phase === 'live' && (P.lv.kid || this.lesson) && P.eye, spot = P.phase === 'air' ? b.x1 : eye ? eye.x : null; if (spot !== null) { o.scale = clamp(wide / (Math.abs(me.x - spot) + 7), 10, o.scale); if (eye) k = 6; } /* far enough back to see both */
        const half = Math.max(3, wide / o.scale * 0.42 - 1.6), hold = x => { o.tx = clamp(o.tx, X(x) - half, X(x) + half); }; if (eye) hold(eye.x); hold(me.x); if (P.phase === 'air') hold(b.x1); else if (P.phase === 'run') hold(P.carrier.x);
      }
      v.look(o, k);
    },

    /* ---- what just happened, from the other side of the ball ---- */
    hearGuard(P) {
      const v = this.v, fx = v.fx, W = QB.STOPS, T = v.stadium.T, grass = T.snow ? '#f4fafc' : QB.shade(T.turf[1], -0.2), buzz = p => QB.buzz(p, this.d.buzz), ev = P.events.splice(0);
      const shout = (list, p, o = {}) => fx.say(pick(list), Object.assign({ x: p.x, y: p.y, z: 4.4, size: 24 * v.u }, o));
      for (const e of ev) {
        const p = e.p;
        switch (e.type) {
          case 'snap': S.play('snap'); S.crowd(this.home ? 0.85 : 0.6); break;
          case 'bump': if (Math.random() < 0.5) S.play('bump'); fx.dust(e.x, e.y, 2, 'rgba(230,236,220,.35)', 1.2); break;
          case 'handoff': S.play('card'); break;
          case 'scramble': shout(['QB ON THE RUN!'], P.qb, { fill: WARN }); break;
          case 'throw': S.play('throw'); break;
          case 'swap': this.touch.recenter(); S.play('tick'); fx.ring(p.x, p.y, GO, 3.6, 0.45); buzz(8); break; /* the new one runs to the ball by himself until the thumb moves */
          case 'pump': shout(['COVERED!'], p, { fill: GO, size: 17 * v.u, d: 0.7 }); break;
          case 'lunge': if (e.mine) S.play('whoosh'); break;
          case 'jump': S.play('whoosh'); if (e.grade === 2) fx.sparks(p.x, p.y, 3, 8, GO, 6); break;
          case 'catch': S.play('catch'); fx.ring(e.x, e.y, '#ffffff', 2.2, 0.35); fx.dust(e.x, e.y, 5); if (e.d > 22) S.groan(0.35); break;
          case 'whiff': S.play('hit', { v: 0.32 }); fx.turf(p.x, p.y, 6, grass, 3.4); if (e.mine && !e.gone) shout(this.kid ? ['MISSED!'] : ['TOO SOON!'], p, { size: 17 * v.u, fill: '#dfe8ee', d: 0.7 }); break;
          case 'slip': S.play('truck'); fx.turf(e.x, e.y, 9, grass, 5); v.jolt(0.3); if (e.mine) { shout(['SLIPPED AWAY!', 'BROKE FREE!'], p, { fill: WARN, size: 20 * v.u }); buzz(16); } break;
          case 'dodge': shout(QB.WORDS.dodge, p, { size: 21 * v.u }); fx.turf(e.d.x, e.d.y, 7, grass); this.warp(0.12, 0.45); buzz(10); break;
          case 'perfect': S.play('perfect'); shout(QB.WORDS.perfect, p, { fill: GO, size: 25 * v.u }); this.warp(0.24, 0.35); fx.ring(p.x, p.y, GO, 3.6, 0.45); fx.sparks(p.x, p.y, 1.4, 12, GO, 7); buzz([12, 30, 12]); break;
          case 'move': S.play('whoosh'); break;
          case 'gassed': fx.say('NO DODGES LEFT', { x: p.x, y: p.y, z: 4.2, size: 15 * v.u, fill: '#dfe8ee', d: 0.7 }); break;
          case 'tackle': {
            const how = e.down ? null : P.how, big = how && how.sure, sack = e.sack, f = clamp((e.force || 6) / 13, 0.35, 1); S.play(sack ? 'truck' : 'hit', { v: 0.55 + f * 0.45 }); v.jolt(sack ? 0.85 : 0.28 + f * (big ? 0.5 : 0.25)); this.freeze(sack ? 0.12 : big ? 0.08 : 0.04); fx.turf(e.x, e.y, sack ? 16 : 10, grass, sack ? 7 : 5); fx.dust(e.x, e.y, 7);
            if (sack) { fx.ring(e.x, e.y, GO, 4.2, 0.5); S.swell(0.7, 2.2); S.crowd(1.15); v.hype = 1.2; this.warp(0.45, 0.3); } else if (big) { S.play('perfect'); fx.sparks(e.x, e.y, 1.6, 14, GO, 8); fx.ring(e.x, e.y, GO, 3.8, 0.45); if (e.y - P.los < 4) this.warp(0.22, 0.35); } buzz(sack ? [40, 30, 90] : big ? 35 : 20); break;
          }
          case 'bat': S.play('bat'); fx.sparks(e.x, e.y, e.z || 2, 8, P.swatted ? GO : '#ffffff', 6); S.swell(0.3, 1); if (P.swatted) buzz(20); break;
          case 'drop': S.play('bat'); break;
          case 'pick': this.touch.recenter(); /* he runs up the field by himself until the thumb moves */ S.play('catch'); S.play('perfect'); S.swell(0.9, 2.6); S.crowd(1.3); v.hype = 1.2; fx.ring(p.x, p.y, '#ffd84d', 4.2, 0.5); fx.sparks(p.x, p.y, 2, 16, '#ffd84d', 8); if (!P.over) shout(['GOT IT! RUN!'], p, { fill: '#ffd84d', size: 30 * v.u, d: 1.2 }); this.freeze(0.1); this.warp(0.6, 0.25); buzz([30, 30, 60]); break;
          case 'loose': S.play('truck'); S.play('first'); shout(['BALL IS OUT!'], p, { fill: GO, size: 28 * v.u, d: 1.2 }); this.warp(0.5, 0.35); S.swell(0.7, 1.8); buzz([40, 40, 80]); break;
          case 'bounce': S.play('bounce'); fx.dust(e.x, e.y, 3, 'rgba(230,236,220,.4)', 1); break;
          case 'over': this.whistleGuard(P, e.result); break;
        }
      }
    },
    whistleGuard(P, r) {
      const m = this.m, p = m.foeSnap(0, r); this.mode = 'after'; if (r.mine && this.d.stops < 99) this.d.stops++; /* a stop by the player's own hand */ this.app.keep(); say('coach'); this.nudged = '';
      if (p.six) { this.after(0.5, () => this.celebrate(P, { yards: Math.round(P.pickY) })); S.play('td'); this.v.hype = 1.2; S.crowd(1.2); QB.buzz([40, 40, 40, 40, 120], this.d.buzz); return; }
      this.after(0.12, () => S.play('whistle', { two: r.kind === 'inc' })); this.guardWords(p, r);
    },
    /* the big word, the small print under it, and then the next snap or our turn */
    guardWords(p, r, late) {
      const m = this.m, s = m.s, v = this.v, W = QB.STOPS, kid = this.kid, n = Math.abs(p.y), yd = `${n} ${n === 1 ? 'yard' : 'yards'}`, mine = !!(r && r.mine), who = r && r.kind === 'int' && !mine && this.P.thief ? this.P.thief.name : '';
      const E = {
        TD: ['THEY SCORE', HOT], FG: [kid ? 'ONLY 3!' : 'THREE FOR THEM', kid ? '#ffffff' : HOT], Punt: [kid ? 'WE STOPPED THEM!' : 'DEFENSE HOLDS!', GO], Interception: ['INTERCEPTION!', GO], Fumble: ['FUMBLE! OUR BALL!', GO], Downs: [kid ? 'WE STOPPED THEM!' : 'TURNOVER ON DOWNS!', GO], 'Missed FG': ['NO GOOD!', GO], Safety: ['SAFETY! +2', GO], time: ['TIME RUNS OUT', '#ffffff']
      }[p.end];
      const [title, fill] = E || (p.kind === 'sack' ? [pick(mine ? W.mySack : W.sack), GO] : p.kind === 'inc' ? [r && r.why === 'bat' ? pick(mine ? W.swat : W.bat) : 'NO CATCH', GO] : p.gained ? [p.big ? 'BIG PLAY' : kid ? '' : 'FIRST DOWN', '#ffffff'] : p.y <= 0 && p.kind !== 'kneel' ? [pick(W.stuff), GO] : mine && r.sure && (kid || p.y <= 4) ? [pick(W.hit), GO] : ['', '#ffffff']);
      const gain = kid ? (p.kind === 'inc' ? 'They missed the catch.' : p.y > 0 ? `They got ${yd}.` : p.y < 0 ? `They lost ${yd}!` : 'They got nothing!') : p.kind === 'inc' ? 'Incomplete' : p.y > 0 ? `Gain of ${n}` : p.y < 0 ? `Loss of ${n}` : 'No gain', us = s.step === 'play' ? (kid ? 'Now it is your turn!' : `Seattle ball at ${QB.Match.spotText(s.spot, m.foe.id)}`) : '';
      let sub = !p.end ? gain : p.end === 'Punt' ? (kid ? 'They kick it away.' : p.text) : p.end === 'FG' || p.end === 'Missed FG' ? (kid ? QB.Match.plainPlay(p) : p.text) : p.end === 'TD' ? p.extra || (kid ? 'They made it to the end zone.' : gain) : p.end === 'Interception' ? (who ? `${who} caught it!` : mine ? 'You caught it!' : '') : p.end === 'Safety' ? 'Tackled in their own end zone!' : p.end === 'Downs' ? (kid ? 'They ran out of tries.' : gain) : p.end === 'time' ? '' : gain, more = p.end && p.end !== 'time' ? us : '';
      if (p.kind === 'kneel') sub = kid ? 'They let the time run out.' : p.text; if (!sub) { sub = more; more = ''; } if (late && !more) more = kid ? 'That play finished while you were away.' : 'That snap finished while you were away.';
      const good = p.tone === 'good' || fill === GO; this.after(r ? 0.32 : 0.05, () => { hud.set(m); if (title) v.fx.say(title, { sx: v.mx, sy: v.h * 0.2, size: (p.end ? 44 : 36) * Math.min(1.25, v.u), fill, still: true, d: p.end ? 1.9 : 1.15, lane: 2 }); say('note', sub, more); $('note').classList.add('low'); if (p.end === 'TD' || p.end === 'FG') { S.play('bad'); S.groan(0.5); } else if (p.end && p.end !== 'time') { S.play('first'); S.swell(0.6, 1.8); } else if (good) S.swell(0.35, 1.2); else if (p.big) S.groan(0.4); });
      v.hype = good ? 1 : 0.35; S.crowd(good ? 0.95 : 0.35);
      const go = () => { this.flow(); return true; }; this.after(p.end ? 1 : kid ? 0.75 : 0.5, () => { this.tapAny = go; }); this.after(p.end ? 2.7 : title ? 1.6 : kid ? 1.5 : 1.25, go);
    }
  });
}
