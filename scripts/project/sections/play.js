// Uygula: deney defteri. Öğrenci raftaki kartlardan birini seçer; kart düzeneğe uygulanır (tek temel hamle).
// On görev vardır: her görev bir amaç ve çoğunda bir bağımsız değişken verir (hipotezi sınamak için yalnızca o değişken
// değiştirilir; ötekiler kontrol değişkenidir). Kurala uymayan hamle düzenekte gösterilir, nedeni yazılır ve geri alınır.
// Panelin özet satırında görev, adımlayıcı ve raf vardır; ayrıntılar (ölçüm tablosu, grafik, karne) panel büyütülünce görünür.
// Adadaki menüden hazır bir örnek durum açılabilir; ilerleme bundan etkilenmez.
import * as tw from '../core/tween.js';
import { sfx, haptic } from '../core/audio.js';
import { CARD_KEYS, LIQ, START, TASKS, TOTAL, pState } from '../data/buhar.js';
import { GOREV, KARTLAR, ORNEK, PARCA, PLAY, RULES, RULE_KEYS } from '../data/content.js';
import { replay } from '../scene/kurallar.js';
import * as K from '../ui/kit.js';
import { buildChart, camOf, caption, clearCaptions, dizHtml, sync } from './common.js';

/** Süreler ve eşikler (Standart Ek B). */
const T = {
  wrongHold: 2.8, // kurala aykırı durumun düzenekte kalma süresi
  finish: 1.0, // bitiş kutlaması: son hamleden sonra
  streak: 2, // art arda hata sayısı (ipucu için)
};
const ICON = { isit: 'up', sogut: 'down', ekle: 'plus', azalt: 'minus', su: 'drop', etanol: 'drop', aseton: 'drop' };

export function buildPlay(app) {
  const { D, H } = app;
  const st = { hint: null, busy: false, finished: false, streak: 0 };
  let ui = null;
  let active = false;
  const hist = () => app.state.hist;
  const ti = () => hist().length;
  const task = () => TASKS[ti()] || null;
  const allDone = () => ti() >= TOTAL;
  const peeking = () => app.state.peek !== null && app.state.peek !== undefined;
  const usable = () => active && !st.busy && !peeking();
  const stateNow = () => replay(hist());

  // ---------- özet satırı: görevin simgesi, adı ve durum, adımlayıcı; altında raf ----------
  const tile = K.h('div', 'el-tile task');
  const name = K.h('b', 'pk-name');
  const status = K.h('span', 'pk-status'); // son geri bildirim: sayfa küçükken görünür
  const where = K.h('span', 'pk-place'); // görevin sırası: sayfa açıkken görünür
  const txt = K.h('div', 'pk-txt');
  txt.append(name, status, where);
  const step = K.stepper({ onMinus: () => undo(), onPlus: () => autoStep(), minusLabel: 'Son hamleyi geri al', plusLabel: 'Görevi yerine getiren kartı uygula' });
  const peekRow = K.h('div', 'pk-row');
  peekRow.append(tile, txt, step.el);
  const raf = K.h('div', 'raf cards');
  raf.setAttribute('role', 'toolbar');
  raf.setAttribute('aria-label', 'Kart rafı');
  const backBtn = K.button({ label: PLAY.don, kind: 'prominent', id: 'c-don', on: () => leavePeek() });
  backBtn.hidden = true;
  const peek = K.h('div', 'pk-play');
  peek.append(peekRow, raf, backBtn);

  // ---------- ayrıntılar ----------
  const taskBox = K.h('div', 'task-box');
  const note = K.callout();
  note.el.removeAttribute('aria-live'); // oyunda geri bildirim tek bir canlı bölgeden okunur (ui.announce)
  const logHead = K.heading(PLAY.defter.baslik);
  const log = K.h('div', 'group log-box');
  const chart = buildChart();
  const karne = K.h('div', 'karne');
  karne.hidden = true;
  const toQuiz = K.button({ label: 'Teste geç', kind: 'prominent', id: 'c-teste', on: () => app.go('test') });
  const lensRow = K.switchRow({ label: PLAY.mercek, value: true, id: 'sw-mercek', on: (v) => app.lensCtl.setUser(v) });
  const lensSw = lensRow.querySelector('.sw');
  const switches = K.group(lensRow);

  // ---------- raf: sekiz kart (bir kez kurulur) ----------
  const chips = {};
  for (const c of CARD_KEYS) {
    const b = K.h('button', `chip card c-${c}`);
    b.type = 'button';
    b.dataset.v = c;
    chips[c] = b;
    raf.appendChild(b);
  }
  function drawRaf() {
    const s = D.state;
    let tab = null;
    for (const c of CARD_KEYS) {
      const b = chips[c];
      const k = KARTLAR[c](s);
      const glyph = c === 'kapak' ? (s.kap === 'acik' ? 'lidOn' : 'lidOff') : ICON[c];
      const html = `${K.icon(glyph)}<span>${k.ad}</span><small>${k.alt}</small>`;
      if (b.dataset.h !== html) {
        b.dataset.h = html;
        b.innerHTML = html;
        b.setAttribute('aria-label', `${k.ad}: ${k.alt}`);
      }
      b.classList.toggle('hint', st.hint === c);
      b.classList.toggle('cur', c === s.sivi);
      b.disabled = !usable() || allDone();
      b.tabIndex = -1;
      if (!tab || st.hint === c) tab = b;
    }
    if (tab) tab.tabIndex = 0;
  }

  // ---------- göstergeler ----------
  function drawLog() {
    const h = hist();
    if (!h.length) {
      log.replaceChildren(K.h('p', 'log-empty', PLAY.defter.bos));
      return;
    }
    const rows = [];
    let s = { ...START };
    for (let i = 0; i < h.length; i++) {
      s = replay(h.slice(0, i + 1));
      const p = Math.round(pState(s));
      rows.push(`<tr><td>${i + 1}</td><td>${LIQ[s.sivi].ad}</td><td>${s.T}</td><td>${s.ml}</td><td>${s.kap === 'kapali' ? 'Kapalı' : 'Açık'}</td><td><b>${s.kap === 'kapali' ? p : '–'}</b></td></tr>`);
    }
    const t = K.h('table', 'log');
    t.innerHTML = `<thead><tr>${PLAY.defter.sut.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>`;
    log.replaceChildren(t);
  }
  function readouts() {
    const i = Math.min(ti(), TOTAL - 1);
    const tk = TASKS[i];
    const g = GOREV[i];
    const done = allDone();
    tile.innerHTML = K.icon(done ? 'check' : tk.degisken === 'T' ? 'sicaklik' : tk.degisken === 'sivi' ? 'tur' : tk.degisken === 'ml' ? 'denge' : tk.degisken === 'kap' ? 'buhar' : 'plus');
    if (peeking()) {
      const ex = ORNEK.find((e) => e.id === app.state.peek);
      name.textContent = ex ? ex.ad : '';
      where.textContent = 'Örnek durum';
    } else {
      name.textContent = done ? PLAY.bitti(TOTAL).title : g.ad;
      where.textContent = done ? `${TOTAL} / ${TOTAL} görev` : `${PLAY.gorev(i, TOTAL)}`;
    }
    taskBox.innerHTML = done
      ? `<span class="tb-n">${TOTAL} / ${TOTAL}</span><h2>${PLAY.bitti(TOTAL).title}</h2><p>${PLAY.bitti(TOTAL).text}</p>`
      : `<span class="tb-n">${PLAY.gorev(i, TOTAL)}</span><h2>${g.ad}</h2><p>${g.text}</p><small>${PLAY.degisken(tk)}</small>`;
    step.minus.disabled = st.busy || peeking() || !hist().length;
    step.plus.disabled = st.busy || done || peeking();
    raf.hidden = peeking();
    backBtn.hidden = !peeking();
    drawRaf();
    drawLog();
    chart.update(peeking() ? D.shown : D.state);
  }
  function refresh(blink = [], lights = null) {
    sync(app, { blink, lights, state: peeking() ? D.shown : D.state });
    readouts();
  }
  /** Geri bildirim: özet satırı, ayrıntı kutusu ve (kural ihlalinde) sahnedeki uyarı. */
  function say(m, hold = 0, where = '') {
    if (!m) return;
    note.set(m);
    status.innerHTML = m.kind === 'ok' ? m.text : m.title;
    status.dataset.kind = m.kind;
    H.alert(m.kind === 'no' ? m : null, hold, where);
    if (ui) ui.announce(`${m.title}. ${m.text}`.replace(/<[^>]+>/g, ''));
  }

  /** Düzeneği kayıtlı hamlelerle anında kurar (geri alma, bölüme dönüş). */
  function load() {
    tw.clearScope('play');
    clearCaptions();
    st.busy = false;
    if (peeking()) {
      const ex = ORNEK.find((e) => e.id === app.state.peek);
      D.setState(stateNow());
      if (ex) D.go(ex.s, { instant: true });
    } else D.setState(stateNow());
    refresh();
  }

  // Dar ekranda oyun alanını büyütmek için sayfa ilk hamlede kendiliğinden küçülür.
  function makeRoom() {
    if (ui && !ui.isSide() && ui.getDetent() !== 'compact') ui.detent('compact');
  }

  /** İki hatadan sonra: görevi yerine getiren kart rafta işaretlenir. */
  function showHint() {
    const c = D.nextMove(task());
    if (!c) return;
    st.hint = c;
    drawRaf();
    const b = chips[c];
    if (b.scrollIntoView && raf.scrollWidth > raf.clientWidth + 2) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: tw.isQuick() ? 'auto' : 'smooth' });
    sfx.play('ipucu');
    say(PLAY.ipucu);
  }

  function showKarne(on) {
    karne.hidden = !on;
    if (ui) ui.foot(on || allDone() ? toQuiz : null);
    if (!on) return;
    const e = app.state.errs;
    const total = RULE_KEYS.reduce((a, k) => a + e[k], 0);
    const g = K.group(
      ...RULE_KEYS.map((k) => {
        const r = K.row(RULES[k].ad, e[k] ? `${e[k]} hata` : 'Hatasız');
        r.el.classList.toggle('on', !e[k]);
        return r.el;
      }),
    );
    karne.replaceChildren(K.heading('Karne'), g, K.footnote(total ? 'Hata yaptığın fikri Öğren bölümünde yeniden izleyebilirsin.' : 'Tek bir kuralı bile çiğnemedin.'));
  }

  function finish() {
    ui && ui.celebrate();
    sfx.play('kutlama');
    st.finished = true;
    say(PLAY.bitti(TOTAL));
    showKarne(true);
    if (ui && !ui.isSide()) ui.detent('medium');
  }

  /** Kabul edilen hamle: durum değişir, düzenek canlanır, ölçüm deftere yazılır. */
  function accept(card, res) {
    const tk = task();
    st.busy = true;
    st.streak = 0;
    st.hint = null;
    hist().push(card);
    const dur = D.accept(res.to);
    sfx.play('etiket', Math.min(2, ti() % 3), false);
    haptic(8);
    say(PLAY.dogru(tk, card, res));
    refresh([res.fikir], { [res.fikir]: 'ok' });
    tw.after(Math.max(0.35, dur), () => {
      st.busy = false;
      sfx.play('dogru');
      D.flash('ok');
      readouts();
      if (allDone()) tw.after(T.finish, finish, 'play');
    }, 'play');
    app.save();
  }

  /** Kurala aykırı hamle: sonucu düzenekte görünür, nedeni yazılır, sonra geri alınır. Göstergeler son geçerli durumda kalır. */
  function reject(card, res) {
    const tk = task();
    st.busy = true;
    const valid = dizHtml(D);
    const dur = D.tryWrong(res.to);
    const lights = {};
    res.viol.forEach((k) => {
      lights[k] = 'bad';
      app.state.errs[k]++;
    });
    H.lights(lights, res.viol);
    H.setDiz(valid, true);
    D.setAlert(true);
    sfx.play('yanlis');
    haptic([16, 60, 16]);
    say(PLAY.aykiri(tk, card, res), 0, 'up');
    tw.after(Math.max(0.2, dur * 0.6), () => D.flash('no'), 'play');
    readouts();
    st.streak++;
    tw.after(Math.max(T.wrongHold, dur + 1.2), () => {
      sfx.play('geri');
      const back = D.returnWrong();
      tw.after(Math.max(0.3, back), () => {
        st.busy = false;
        H.alert(null);
        refresh();
        if (st.streak >= T.streak) showHint();
      }, 'play');
    }, 'play');
    app.save();
  }

  /** Kartı düzeneğe uygulamayı dener: görevi yerine getiriyorsa kalır, kurala uymuyorsa açıklamayla geri alınır. */
  function play(card) {
    if (!active || peeking()) return false;
    if (st.busy) {
      say(PLAY.bekle);
      return false;
    }
    const tk = task();
    if (!tk) {
      say(PLAY.dolu('bitti'));
      return false;
    }
    const res = D.check(tk, card);
    if (res.full) {
      sfx.play('dolu');
      say(PLAY.dolu(res.full));
      return false;
    }
    makeRoom();
    if (res.ok) {
      accept(card, res);
      return true;
    }
    reject(card, res);
    return false;
  }

  function undo() {
    if (st.busy || peeking() || !hist().length) return;
    hist().pop();
    tw.clearScope('play');
    Object.assign(st, { finished: false, streak: 0, hint: null });
    load();
    sfx.play('gerial');
    say(PLAY.geri(ti()));
    showKarne(false);
    app.save();
  }

  /** Görevi yerine getiren kartı uygular (adımlayıcının + düğmesi). */
  function autoStep() {
    if (st.busy || allDone() || peeking()) return;
    const c = D.nextMove(task());
    if (c) play(c);
  }

  /** Sahneye hazır bir örnek durum getirir (adadaki menüden). İlerleme değişmez. */
  function showExample(id) {
    const ex = ORNEK.find((e) => e.id === id);
    if (!ex || st.busy) return false;
    tw.clearScope('play');
    app.state.peek = id;
    Object.assign(st, { streak: 0, hint: null });
    D.go(ex.s);
    sfx.play('gecis');
    say(PLAY.ornek(`${ex.ad} · ${ex.alt}`));
    showKarne(false);
    refresh();
    app.save();
    return true;
  }
  function leavePeek() {
    if (st.busy) return;
    app.state.peek = null;
    D.go(stateNow());
    sfx.play('gecis');
    showKarne(st.finished && allDone());
    say(allDone() ? PLAY.bitti(TOTAL) : hist().length ? PLAY.surdur : PLAY.basla);
    refresh();
    app.save();
  }

  function reset(quiet = false) {
    tw.clearScope('play');
    app.state.hist = [];
    app.state.peek = null;
    app.state.errs = Object.fromEntries(RULE_KEYS.map((k) => [k, 0]));
    Object.assign(st, { busy: false, finished: false, streak: 0, hint: null });
    H.alert(null);
    if (active) {
      load();
      showKarne(false);
      if (!quiet) say(PLAY.basla);
    }
    app.save();
  }

  // ---------- raf: dokunma ve klavye (raf bir kez kurulur; yalnızca bu bölüm açıkken etkindir) ----------
  raf.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || b.disabled) return;
    sfx.play('sec');
    play(b.dataset.v);
  });
  raf.addEventListener('keydown', (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const list = [...raf.querySelectorAll('.chip')].filter((b) => !b.hidden && !b.disabled);
    if (!list.length) return;
    let i = list.indexOf(document.activeElement);
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = list.length - 1;
    else if (keys[e.key]) i = (i + keys[e.key] + list.length) % list.length;
    else return;
    e.preventDefault();
    e.stopPropagation();
    for (const b of list) b.tabIndex = -1;
    list[i].tabIndex = 0;
    list[i].focus();
  });

  if (window.__TEST__) {
    app._play = play;
    app._undo = undo;
    app._auto = autoStep;
    app._example = showExample;
    app._leave = leavePeek;
    app._busy = () => st.busy;
  }

  return {
    reset,
    detent: 'compact',
    steps: [
      {
        title: 'Uygula',
        cam: camOf('near'),
        enter(u) {
          ui = u;
          active = true;
          for (const k of RULE_KEYS) H.lock(k, false);
          app.lensCtl.set({ avail: true, want: true }, true);
          lensSw.setAttribute('aria-checked', String(app.lensCtl.user));
          H.nav({
            items: () => ORNEK.map((e) => ({ id: e.id, glyph: `<span class="cm-g">${K.icon(e.s.kap === 'acik' ? 'buhar' : e.s.T > 25 ? 'sicaklik' : e.s.sivi !== 'su' ? 'tur' : 'denge')}</span>`, title: e.ad, sub: e.alt })),
            pick: (id) => showExample(id),
            cur: () => app.state.peek,
          });
          ui.head({ caption: PLAY.baslik });
          ui.peek(peek);
          ui.body(taskBox, note.el, karne, logHead, log, K.heading('Grafik'), chart.el, chart.cap, switches);
          load();
          const done = allDone();
          st.finished = done;
          showKarne(done && !peeking());
          say(done ? PLAY.bitti(TOTAL) : hist().length ? PLAY.surdur : PLAY.basla);
        },
        exit() {
          active = false;
          tw.clearScope('play');
          st.busy = false;
          H.alert(null);
          // yarıda kalan aykırı gösterim varsa düzenek son geçerli duruma döner
          D.setState(stateNow());
          ui = null;
        },
        tap(part) {
          caption(app, part, PARCA[part] || '', 2.6);
        },
        update() {
          // mercek, köşesindeki düğmeyle de açılıp kapanır: anahtar onu izler
          const on = String(app.lensCtl.user);
          if (lensSw.getAttribute('aria-checked') !== on) lensSw.setAttribute('aria-checked', on);
        },
      },
    ],
  };
}
