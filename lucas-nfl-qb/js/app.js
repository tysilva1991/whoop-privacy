/* Starts everything, runs the clock, and handles pausing. */
{
  const { $, screen } = QB.ui, S = QB.sound;

  class App {
    constructor(carry) {
      const C = QB.Career; this.careers = { main: new C(false, carry && carry.save), easy: new C(true, carry && carry.easy) }; this.mode = C.mode(carry && carry.mode); this.career = this.careers[this.mode]; this.view = new QB.View($('field')); this.badge = null; this.off = false; this.at = 'title'; this.last = 0; this.timer = [];
      this.game = new QB.Game(this); this.view.fx.calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); this.applySettings();
      QB.ui.onpanel = on => this.view.lean(on); const fit = () => { const v = this.view, w = v.w, h = v.h, wide = v.wide; v.resize(); QB.ui.fits(); if (v.w === w && v.h === h) return; if (v.w !== w) this.game.touch.drop(); /* a finger's old place means nothing on the turned page */ v.lean(v.leaning); if (this.at === 'title' && (wide || v.wide)) this.title(); else if (this.off) v.draw(0, 0); /* paused: nothing else would draw it */ }; addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
      const away = () => {
        if (document.hidden || this.unseen) { if (!this.gone) this.gone = Date.now(); this.pauseKey(true); S.sleep(); this.push(); return; }
        this.last = 0; S.wake(); if (this.gone && Date.now() - this.gone > 8000 && this.view.stadium) { this.view.stadium.paint(); if (this.off) this.view.draw(0, 0); } this.gone = 0;
      };
      document.addEventListener('visibilitychange', away); if (window.IntersectionObserver) new IntersectionObserver(l => { const un = !l[l.length - 1].isIntersecting; if (un !== !!this.unseen) { this.unseen = un; away(); } }).observe($('field')); /* the page around the game can hide it without a word */
      addEventListener('pagehide', () => this.push());
      for (const t of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(t, () => { this.touched = true; S.unlock(); }, { capture: true, passive: true });
      $('pause').addEventListener('click', () => this.pauseKey()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
      for (const c of Object.values(this.careers)) { c.quiet = () => c !== this.career || this.at === 'title' || this.at === 'season'; c.onlink = () => this.refresh(); c.onswap = () => { if (c !== this.career) return; this.applySettings(); if (this.at === 'title') this.title(); else if (this.at === 'season') this.season(); }; }
      const f = $('fonts'), on = () => { f.media = 'all'; }; if (f) { if (f.sheet) on(); else f.addEventListener('load', on); } if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => QB.ui.fits()); /* the game does not wait for its lettering to arrive */
      this.offerShare(); this.loadBadge(() => { if (this.at === 'title' && !this.game.m) this.title(); });
      if (carry && carry.playing && this.career.d.games[carry.playing]) { this.resume(carry.playing); this.pauseKey(true); } else this.title();
      requestAnimationFrame(t => this.frame(t)); C.connect(Object.values(this.careers)).then(() => this.career.ready).then(() => this.refresh());
    }
    /* The game takes the whole screen, so the Share button lives in Settings. The page around the game says whether this person may share, and opens its own box. */
    async offerShare() {
      this.sharing = null; try {
        const ui = window.claude && window.claude.use ? await window.claude.use('ui') : null; if (!ui) return;
        this.shareBox = await ui.share({ change: s => { const seen = x => x && [x.action, x.label, x.disabled, x.description].join('|'), was = seen(this.sharing); this.sharing = s; if (was !== seen(s)) this.refresh(); } });
      } catch (e) { this.sharing = null; }
    }
    refresh() { if (this.at === 'settings' && this.redo) this.redo(); } /* something shown in Settings changed by itself */
    applySettings() { const d = this.career.d; S.set(d.sound, d.music); this.game.touch.side = d.stick; document.body.classList.toggle('lefty-ui', d.stick === 'right'); }
    after(ms, fn) { setTimeout(fn, ms); }
    push() { for (const c of Object.values(this.careers)) c.push(); }

    frame(t) {
      requestAnimationFrame(n => this.frame(n)); const ms = this.last ? t - this.last : 16; this.last = t; if (this.off || document.hidden) return;
      if ($('screen').classList.contains('full') && !$('screen').hidden) return; /* nothing of the field shows */
      if (ms < 200 && this.touched) this.view.pace(ms); /* before drawing, since it may resize the canvas; browsers hold embedded pages back until the first touch */ this.game.update(Math.min(ms / 1000, 0.05));
    }

    /* keep the game being played, so closing the page costs nothing */
    keep() { if (this.game.m) this.career.keep(this.game.m); }
    get playing() { return !!(this.game.m || this.game.camp) && this.at === 'game'; }
    pauseKey(quiet) { if (this.off) { if (!quiet) this.unpause(); return; } if (!this.playing) return; this.off = true; this.game.touch.drop(); S.crowd(0); S.music(null); if (!quiet) S.play('back'); this.paused(); }
    unpause() { this.off = false; this.last = 0; this.at = 'game'; S.play('tap'); S.crowd(0.4); const g = this.game; if (g.mode === 'huddle' || (g.mode === 'line' && !g.camp)) S.music('field'); if (g.mode === 'live') g.warp(1.2, 0.1); /* time to get the thumbs back */ screen(); }
  }
  Object.assign(App.prototype, QB.Screens);

  const start = carry => { QB.app = new App(carry && typeof carry === 'object' ? carry : null); };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => { const a = QB.app, m = a && a.game.m; return a ? { save: a.careers.main.d, easy: a.careers.easy.d, mode: a.mode, playing: m && (a.playing || a.at === 'paused') ? QB.Career.slot(m.s.kind) : '' } : {}; });
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
