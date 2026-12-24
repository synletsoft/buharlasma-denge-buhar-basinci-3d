// Öğren: anlatımlı dört bölüm. Durum adası bir oynatıcıdır: uygulama ilk bölümle (Açık kap) açılır ve anlatım
// kendiliğinden başlar; öteki bölümler bölüm menüsünden seçilir ya da sırayla gelir. Düzenek ve tanecik görünümü
// anlatımın zamanına göre canlanır. Oynatıcı yalnızca bu akışı yönetir (oynat / durdur, 5 saniye geri ve ileri,
// zaman çubuğu, hız); kamera ve tanecik görünümü her an serbestçe döndürülebilir.
// İlk iki bölüm özgün uygulamadaki iki videodur (aynı cümleler, aynı zamanlar): biri bitince öteki başlar.
// Her bölümün bir sorusu vardır; doğru yanıt o bölümün fikrini (rozetini) açar.
//
// Düzeneğin duruşu zamanın saf bir işlevidir (frameOf): ileri ya da geri sarmak, o anın duruşunu hesaplamaktır.
import { sfx } from '../core/audio.js';
import * as anlatim from '../core/anlatim.js';
import * as tw from '../core/tween.js';
import { dhOf, energyOf, pOf, pShown } from '../data/buhar.js';
import { DISCOVER, PARTS, RULES, RULE_KEYS, UI } from '../data/content.js';
import * as K from '../ui/kit.js';
import { buildChart, camOf, caption, clearCaptions, dropCaption, followCaptions, mix, subtitle } from './common.js';

const ramp = (t, a, b) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const RATES = [1, 1.25, 1.5, 0.75];
const SKIP = 5;
/** Bölüm bitince sıradakine geçmeden önceki bekleme (saniye). */
const NEXT_WAIT = 2.4;
/** Açılışta kameranın sıranın tamamından düzeneğe yaklaşmaya başladığı an (bölümün saniyesi). */
const OPEN_AT = 0.35;
/** Oyun görünür mü (Synlet açılışı bitti mi). */
const shown = () => document.documentElement.classList.contains('oyunda');
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

// ---------- düzeneğin her andaki duruşu ----------
const beadsOf = (p, frac = 1) => (0.25 + 0.75 * energyOf(p)) * frac;
/** Kapalı kapta suyun 25 °C'taki dengesi. */
const EQ = { su: dhOf(pOf('su', 25)), etanol: dhOf(pOf('etanol', 25)), aseton: dhOf(pOf('aseton', 25)) };

const FRAMES = {
  /** Açık kap: tanecikler kabı terk eder, sıvı soğur ve azalır. */
  acik(t) {
    return {
      sivi: 'su',
      mode: 'acik',
      evap: true,
      lid: 1,
      man: 0,
      T: 25 - 3 * ramp(t, 24, 34),
      ml: 300 * (1 - ramp(t, 36, 57)),
      dh: 0,
      beads: 0,
      mark: 0,
      lens: t >= 4.5 && t < 59.5,
    };
  },
  /** Kapalı kap: kapak kapanır, buhar birikir, denge kurulur. */
  kapali(t) {
    const lid = 1 - ramp(t, 0.2, 1.9);
    let frac = t < 2 ? 0 : 1 - Math.exp(-(t - 2) / 4.6);
    frac = Math.min(1, frac + ramp(t, 18, 20.5) * (1 - frac));
    const p = pShown('su', 25);
    return {
      sivi: 'su',
      lid,
      man: 1,
      T: 25,
      ml: 200,
      dh: EQ.su * frac,
      beads: beadsOf(pOf('su', 25), frac),
      mark: ramp(t, 3, 4),
      lens: t >= 1.6 && t < 31.6,
      // manometredeki etiket özgün videodaki gibi: önce "Yükseklik", denge kurulunca "Denge buhar basıncı"
      pText: t >= 26.2 ? `Denge buhar basıncı <b>${p}</b> mmHg` : t >= 3 ? `Yükseklik <b>${Math.round(pOf('su', 25) * frac * frac)}</b> mmHg` : null,
    };
  },
  /** Sıcaklık: aynı su 25 °C'tan 45 °C'a ısınır; fark büyür. */
  sicaklik(t) {
    const T = 25 + 20 * ramp(t, 15.6, 19.8);
    const lag = 25 + 20 * ramp(t, 16.2, 20.8);
    const p = pOf('su', lag);
    return { sivi: 'su', lid: 0, man: 1, T, ml: 200, dh: dhOf(p), beads: beadsOf(p), mark: 1, lens: t >= 1 && t < 34.8 };
  },
  /** Sıvının türü: su, etanol ve aseton sırayla; sonunda miktar değişir, fark değişmez. */
  tur(t) {
    // sıvı değişimi: kap boşalır (0,5 s), yeni sıvıyla dolar (0,55 s), denge kurulur (1,5 s)
    const swaps = [
      [19.4, 'su', 'etanol'],
      [22.6, 'etanol', 'aseton'],
    ];
    let sivi = 'su';
    let ml = 200;
    let dh = EQ.su;
    for (const [at, from, to] of swaps) {
      if (t < at) break;
      const drain = lin(t, at, at + 0.5);
      const fill = ramp(t, at + 0.55, at + 1.1);
      const eq = ramp(t, at + 1.1, at + 2.6);
      sivi = t < at + 0.52 ? from : to;
      ml = t < at + 0.52 ? 200 * (1 - drain) : 200 * fill;
      dh = t < at + 0.52 ? EQ[from] * (1 - drain) : EQ[to] * eq;
    }
    // miktar: 200 → 300 → 100 mL; fark aynı kalır
    if (t >= 32.8) ml = 200 + 100 * ramp(t, 32.8, 34.2) - 200 * ramp(t, 35, 36.6);
    const p = pOf(sivi, 25) * Math.pow(dh / Math.max(0.001, EQ[sivi]), 2);
    return { sivi, lid: 0, man: 1, T: 25, ml, dh, beads: beadsOf(p), mark: 1, lens: t >= 1 && t < 37.8 };
  },
};
/** Bir bölümün t anındaki duruşu. */
export const frameOf = (id, t) => FRAMES[id](t);

export function buildDiscover(app) {
  const { D, H, stage } = app;
  const total = PARTS.length + 1;
  const near = camOf('near');
  const lockBadges = (all = false) => {
    for (const k of RULE_KEYS) H.lock(k, !all && !app.state.found[k]);
    H.lights(Object.fromEntries(RULE_KEYS.map((k) => [k, app.state.found[k] ? 'ok' : 'idle'])));
  };
  const partItems = () =>
    PARTS.map((p) => ({
      id: p.id,
      glyph: `<span class="cm-g">${K.icon(p.fikir)}</span>`,
      title: p.ad,
      sub: `${p.alt} · ${clockText(p.sure)}`,
    }));
  const partIndex = (id) => PARTS.findIndex((p) => p.id === id);
  const goPart = (id) => app.go('ogren', partIndex(id));

  // ---------- oynatıcı ----------
  // armed: anlatım kullanıcının ilk dokunuşunu bekliyor · auto: oyun görünür olunca kendiliğinden başlayacak ·
  // opening: açılış görüşü (sıranın tamamı) sürüyor · from: çalmanın başladığı an · holds: art arda bekletme sayısı
  const pl = { part: null, t: 0, playing: false, rate: 1, ended: false, last: -1, notes: new Map(), key: -2, wait: null, onTick: null, lensWant: null, armed: false, auto: false, opening: false, from: 0, holds: 0 };
  const refresh = () => H.playing(pl.playing);
  const cancelNext = () => {
    if (pl.wait) tw.cancel(pl.wait);
    pl.wait = null;
  };
  /** Zamanı uygular: düzeneğin duruşu, tanecik görünümü, notlar, altyazı, sayaç. */
  function render(jump = false) {
    const p = pl.part;
    if (!p) return;
    const f = frameOf(p.id, pl.t);
    D.frame(f, jump);
    app.lensCtl.set({ avail: true, want: f.lens }, jump && pl.lensWant === null);
    pl.lensWant = f.lens;
    // sahnedeki notlar: zaman aralığına göre belirir ve kalkar
    for (const n of p.not) {
      const on = pl.t >= n.t0 && pl.t < n.t1;
      const have = pl.notes.get(n);
      if (on && !have) pl.notes.set(n, caption(app, n.yer, n.text, 0));
      else if (!on && have) {
        dropCaption(have);
        pl.notes.delete(n);
      }
    }
    followCaptions();
    // altyazı ve paneldeki cümle (anlatım ilk dokunuşu beklerken altyazıda bunun notu durur)
    let cur = -1;
    for (let i = 0; i < p.cumle.length; i++) if (pl.t >= p.cumle[i].at && pl.t < p.cumle[i].at + p.cumle[i].sure + 0.7) cur = i;
    const key = pl.armed ? -3 : cur;
    if (key !== pl.key) {
      pl.key = key;
      if (pl.armed) subtitle(DISCOVER.dokun);
      else if (cur >= 0) subtitle(p.cumle[cur].text);
      else if (!pl.wait) subtitle('');
    }
    H.time(pl.t);
    if (pl.onTick) pl.onTick(cur);
  }
  function setPlaying(on) {
    if (on && pl.ended) {
      // bölüm bitmişken oynat: baştan
      pl.t = 0;
      pl.ended = false;
      render(true);
    }
    const waited = pl.armed;
    pl.armed = false;
    pl.auto = false;
    pl.playing = !!on;
    if (on) pl.from = pl.t;
    else anlatim.sync(pl.part ? pl.part.id : '', pl.t, false);
    if (waited) render(false); // bekleme notu kalkar
    refresh();
  }
  /**
   * Tarayıcı, kullanıcı sayfaya dokunmadan sesi başlatmıyorsa anlatım sessizce akıp gitmez: başladığı yerde bekler,
   * altyazıda bunun notu durur. Sahneye ilk dokunuşta (ya da oynat düğmesiyle) sesiyle birlikte başlar.
   */
  function hold() {
    pl.playing = false;
    pl.armed = true;
    pl.t = pl.from;
    anlatim.sync(pl.part.id, pl.t, false);
    render(true);
    refresh();
  }
  /** Açılış görüşü biter: kamera düzeneğe yaklaşır. */
  function closeIn(instant = false) {
    if (!pl.opening) return;
    pl.opening = false;
    stage.sway = 0;
    stage.resetSway();
    stage.fly(near, instant);
  }
  function seek(t, scrubbing = false) {
    if (!pl.part) return;
    cancelNext();
    pl.t = Math.max(0, Math.min(pl.part.sure, t));
    pl.ended = pl.t >= pl.part.sure - 0.001;
    if (pl.ended) pl.playing = false;
    pl.scrub = scrubbing;
    render(true);
    refresh();
  }
  const skip = (dir) => {
    if (!pl.part) return;
    sfx.play('click');
    seek(pl.t + dir * SKIP);
  };
  const toggle = () => {
    if (!pl.part) return;
    sfx.play('click');
    cancelNext();
    setPlaying(!pl.playing);
  };
  function nextRate() {
    pl.rate = RATES[(RATES.indexOf(pl.rate) + 1) % RATES.length];
    H.rate(pl.rate);
  }
  /** Bölüm bitti: sıradaki bölüm varsa kısa bir beklemeden sonra kendiliğinden başlar. */
  function finish() {
    pl.playing = false;
    pl.ended = true;
    refresh();
    const i = PARTS.indexOf(pl.part);
    const next = PARTS[i + 1];
    if (pl.onEnd) pl.onEnd();
    if (!next) {
      subtitle('');
      return;
    }
    subtitle(DISCOVER.siradaki(next.ad));
    pl.wait = tw.after(NEXT_WAIT, () => {
      pl.wait = null;
      app.go('ogren', i + 1);
    }, 'step');
  }
  function tick(dt) {
    const p = pl.part;
    if (!p) return;
    // açılışta bölüm, oyun görünür olunca kendiliğinden başlar (Synlet açılışı sürerken başlamaz)
    if (pl.auto && shown()) setPlaying(true);
    if (pl.playing && !pl.scrub && !H.isScrubbing()) {
      const prev = pl.t;
      pl.t = Math.min(p.sure, pl.t + dt * pl.rate);
      // ses çalıyorsa canlandırma sesin zamanına hizalanır
      const at = anlatim.sync(p.id, pl.t, true, pl.rate);
      if (at !== null) pl.holds = 0;
      else if (anlatim.blocked() && pl.holds < 3) {
        // tarayıcı sesi dokunuşsuz başlatmıyor: anlatım ilk dokunuşu bekler (üç denemeden sonra altyazıyla sürer)
        pl.holds++;
        hold();
        return;
      }
      if (pl.opening && pl.t >= OPEN_AT) closeIn();
      // (yavaş cihazda kare süresi uzar; canlandırma sesin gerisinde kalmasın diye fark hızla kapatılır)
      if (at !== null && Math.abs(at - pl.t) < 0.4) pl.t += (at - pl.t) * 0.6;
      render(Math.abs(pl.t - prev) > 0.6);
      if (pl.t >= p.sure - 0.0005) finish();
    } else {
      anlatim.sync(p.id, pl.t, false);
      followCaptions();
    }
    if (!H.isScrubbing()) pl.scrub = false;
  }
  /** Tanecik görünümünün akış hızı: oynatıcı durmuşsa tanecikler de durur. */
  const flow = () => (pl.part ? (pl.playing ? pl.rate : 0) : 1);

  function startPart(p, autoplay = true) {
    cancelNext();
    closeIn();
    pl.part = p;
    pl.t = 0;
    pl.from = 0;
    pl.ended = false;
    pl.armed = false;
    pl.auto = false;
    pl.key = -2;
    pl.lensWant = null;
    pl.notes.clear();
    pl.playing = false;
    H.bar({ dur: p.sure, seek, rate: nextRate, labels: { cubuk: DISCOVER.cubuk, hiz: DISCOVER.hiz } });
    H.rate(pl.rate);
    render(true);
    if (autoplay) setPlaying(true);
    else refresh();
  }
  function stopPlayer() {
    cancelNext();
    closeIn();
    anlatim.stop();
    pl.part = null;
    pl.playing = false;
    pl.armed = false;
    pl.auto = false;
    pl.onTick = null;
    pl.onEnd = null;
    pl.notes.clear();
    clearCaptions();
    subtitle('');
    H.bar(null);
  }

  // klavye: boşluk oynatır / durdurur (oklar app.js üzerinden 5 saniye sarar)
  window.addEventListener('keydown', (e) => {
    if (!pl.part || e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('button, input, textarea, select, a, [role="menu"], [role="dialog"]')) return;
    e.preventDefault();
    toggle();
  });
  // Anlatım ilk dokunuşu bekliyorsa: sahneye (ya da panelin boş bir yerine) dokunmak onu başlatır.
  // Düğmeler ve menüler kendi işini yapar (oynat düğmesi zaten başlatır).
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!pl.armed || !pl.part) return;
      const t = e.target;
      if (t && t.closest && t.closest('button, a, input, select, textarea, [role="menu"], [role="dialog"], [role="tablist"], #island, #topbar')) return;
      setPlaying(true);
    },
    true,
  );
  app.director = {
    step: (dir) => skip(dir),
    toggle,
    hide: stopPlayer,
    flow,
    /**
     * Uygulama ilk bölümle açılırken: oyun görünene ve anlatım başlayana dek sıranın tamamı görünür (açılış görüşü),
     * anlatım başlayınca kamera düzeneğe yaklaşır.
     */
    open() {
      if (pl.part !== PARTS[0] || shown()) return;
      pl.opening = true;
      stage.fly(camOf('hero'), true);
      stage.sway = 0.1;
    },
  };

  const navOptions = (withPlayer) => ({
    ...(withPlayer ? { prev: () => skip(-1), next: () => skip(1), play: toggle, playing: () => pl.playing, canPrev: true, canNext: true, labels: [DISCOVER.geri, DISCOVER.ileri] } : {}),
    items: partItems,
    pick: goPart,
    cur: () => (pl.part ? pl.part.id : null),
    pickLabel: DISCOVER.sec,
  });
  const title = (text, hero = false) => K.h('h1', hero ? 'title hero' : 'title', text);

  // ---------- anlatımlı bölüm ----------
  function partStep(p, n) {
    const q = p.soru;
    let ui = null;
    let opts = null;
    let shuffled = null;
    let note = null;
    let cont = null;
    let lines = [];
    const isLast = n === PARTS.length;

    const reveal = () => requestAnimationFrame(() => note.el.scrollIntoView({ block: 'nearest', behavior: tw.isQuick() ? 'auto' : 'smooth' }));
    function showAnswered(m, kind = 'ok', scroll = true) {
      opts.mark(shuffled.a, 'ok');
      opts.lock();
      note.set({ kind, title: m.title, text: m.text });
      cont.className = 'btn prominent';
      if (scroll) reveal();
    }
    function unlock() {
      app.state.found[p.fikir] = true;
      app.save();
      sfx.play('kilit');
      H.lock(p.fikir, false, true);
      H.lights({ [p.fikir]: 'ok' }, [p.fikir]);
    }
    function answer(i) {
      if (app.state.found[p.fikir]) return;
      if (i === shuffled.a) {
        showAnswered(q.ok);
        unlock();
        return;
      }
      opts.mark(i, 'no');
      sfx.play('yanlis');
      if (q.tahmin) {
        // tahmin sorusu: yanlış tahminde de deneme sonucu gösterir, fikir açılır
        showAnswered(q.no, 'no');
        unlock();
      } else {
        note.set({ kind: 'no', ...q.no });
        reveal();
      }
    }

    return {
      title: p.baslik,
      cam: near,
      enter(u) {
        ui = u;
        lockBadges();
        D.setLabels({ T: true, P: true, N: true });
        H.setDiz(`<span class="is-pair"><b>${p.ad}</b></span><span class="is-cf">${n} / ${PARTS.length}</span>`);
        H.nav(navOptions(true));
        // panel: anlatımın metni (cümleye dokununca oraya gidilir) ve bölümün sorusu
        const list = K.h('div', 'group tr-box');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', DISCOVER.metin);
        lines = p.cumle.map((c) => {
          const b = K.h('button', 'tr-i', `<span>${c.text}</span>`);
          b.type = 'button';
          b.addEventListener('click', () => {
            sfx.play('click');
            seek(c.at);
            setPlaying(true);
          });
          list.appendChild(b);
          return b;
        });
        shuffled = mix(q.opts, q.a);
        opts = K.options(shuffled.items, answer);
        note = K.callout();
        cont = K.button({ label: isLast ? DISCOVER.ozete : UI.devam, kind: 'tinted', id: 'c-devam', on: () => app.next() });
        const qEl = K.h('p', 'q', q.q);
        // seslendirme notu: ses yoksa ya da kapalıysa görünür; ses sonradan gelirse kendiliğinden kalkar
        const voiceText = () => (!anlatim.has(p.id) ? DISCOVER.sesYok : sfx.muted ? DISCOVER.sessiz : '');
        const voice = K.footnote(voiceText(), 'tr-note');
        voice.hidden = !voice.textContent;
        const trHead = K.heading(DISCOVER.metin);
        // soru üsttedir: öğrenci yanıtı anlatımı izlerken arar (tahmin sorularında izlemeden önce seçer)
        const blocks = [qEl, opts.el, note.el, trHead, list, voice];
        ui.head({ caption: 'Öğren', accessory: K.dots(total, n - 1), onBack: n > 1 ? () => app.prev() : null });
        // dar ekranda altyazı panelin üst satırındadır (cümle yokken bölümün adı)
        const pk = K.h('p', 'pk-sub idle', p.baslik);
        pk.dataset.bos = p.baslik;
        pk.setAttribute('aria-hidden', 'true');
        ui.peek(pk);
        ui.body(title(p.baslik), ...blocks);
        ui.foot(cont);
        if (app.state.found[p.fikir]) showAnswered(q.ok, 'ok', false);
        pl.onTick = (cur) => {
          lines.forEach((b, i) => {
            const on = i === cur;
            if (b.classList.contains('on') !== on) {
              b.classList.toggle('on', on);
              if (on) b.setAttribute('aria-current', 'true');
              else b.removeAttribute('aria-current');
              // etkin cümle panelde görünür kalır (öğrenci başka yere kaydırmadıysa)
              if (on && !tw.isQuick() && !u.sheet.matches(':hover')) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
            b.classList.toggle('past', cur >= 0 ? i < cur : pl.t > p.cumle[i].at);
          });
          const vt = voiceText();
          if (voice.textContent !== vt) {
            voice.textContent = vt;
            voice.hidden = !vt;
          }
        };
        pl.onEnd = () => {
          if (isLast) cont.className = 'btn prominent';
        };
        // oyun henüz görünmüyorsa (Synlet açılışı) bölüm hazır bekler, görününce kendiliğinden başlar
        const live = shown();
        startPart(p, live);
        pl.auto = !live;
      },
      exit() {
        stopPlayer();
        ui = null;
      },
      update(dt) {
        tick(dt);
      },
    };
  }

  // ---------- özet ----------
  const ozet = {
    title: DISCOVER.ozet.title,
    cam: near,
    enter(ui) {
      const c = DISCOVER.ozet;
      stopPlayer();
      lockBadges();
      const s = { kap: 'kapali', sivi: 'su', T: 25, ml: 200 };
      D.setState(s);
      D.setLabels({ T: true, P: true, N: true });
      app.lensCtl.set({ avail: true, want: true }, true);
      H.setDiz(`<span class="is-pair"><b>Özet</b></span>`);
      H.nav(navOptions(false));
      const tabs = c.card;
      const keys = [...Object.keys(tabs), 'tablo'];
      const chart = buildChart();
      chart.update(s);
      const box = K.h('div', 'tabbox');
      const show = (k) => {
        box.replaceChildren();
        if (k === 'tablo') {
          box.append(chart.el, chart.cap);
          return;
        }
        const g = K.h('div', 'group text');
        for (const it of tabs[k].items) g.appendChild(K.h('div', 'row', `<span class="k">${it}</span>`));
        box.appendChild(g);
      };
      const seg = K.segmented(
        keys.map((k) => ({ v: k, label: k === 'tablo' ? 'Tablo' : tabs[k].title })),
        {
          value: keys[0],
          label: 'Özet',
          cls: 'inline',
          on: (k) => {
            seg.set(k);
            show(k);
          },
        },
      );
      show(keys[0]);
      const missing = RULE_KEYS.filter((k) => !app.state.found[k]);
      const hint = missing.length ? K.footnote(`Açılmamış fikir: ${missing.map((k) => RULES[k].ad).join(', ')}. Bölümün sorusunu yanıtlayınca açılır.`) : null;
      ui.head({ caption: 'Öğren', accessory: K.dots(total, total - 1), onBack: () => app.prev() });
      ui.peek(K.h('p', 'pk-title', c.title), { compactOnly: true });
      ui.body(title(c.title), K.h('div', 'prose', c.text), seg.el, box, hint);
      ui.foot(K.button({ label: UI.oyna, kind: 'prominent', id: 'c-oyna', on: () => app.go('uygula') }));
      requestAnimationFrame(() => seg.place());
    },
    exit() {},
    update() {},
  };

  if (window.__TEST__) {
    app._player = { pl, seek, setPlaying, skip, toggle, frameOf };
  }

  return {
    // küçük telefonda sahneye yer açılır: panel küçük açılır (soru, panel büyütülünce görünür)
    get detent() {
      return !app.ui.isSide() && window.innerHeight < 720 ? 'compact' : 'medium';
    },
    steps: [...PARTS.map((p, i) => partStep(p, i + 1)), ozet],
  };
}
