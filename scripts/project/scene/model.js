// Konunun tek modeli: deney düzeneği (cam kap, kapak, termometre, manometre) ve tanecik merceği.
// Üç bölüm de bu modeli kullanır. Düzeneğin durumu dört değişkendir: { kap, sivi, T, ml }.
// Kural motoru yalnızca buradan çağrılır (check, nextMove): oyun, gösterimler, ipucu ve sınamalar aynı işlevleri kullanır.
import * as T from '../vendor/three.bundle.min.js';
import * as tw from '../core/tween.js';
import { makeLabel } from './stage.js';
import { LIQ, P_MAX, START, dhOf, energyOf, pOf, pState } from '../data/buhar.js';
import { check as ruleCheck, nextMove as ruleNext } from './kurallar.js';
import { ARM, OFF_X, createApparatus } from './duzenek.js';
import { createLens } from './mercek.js';
import { PALETTES } from './palette.js';

/** Kamera görüşleri: açılış (sıranın tamamı) ve çalışma (düzenek yakından). */
export const VIEW = {
  hero: { dir: [0.1998, 0.286, 0.9371], target: [0, 0.21, 0], box: [8.8, 8.4, 0] },
  // düzenek serbest alanın solunda durur; sağ yan tanecik merceğine kalır
  // (kutunun altındaki pay, sıranın ön kenarına gelen altyazı içindir)
  near: { dir: [0.1855, 0.2348, 0.9541], target: [1.2, 1.5, 0], box: [7.2, 5.3, 0] },
};
/** Canlandırma süreleri (saniye). */
const DUR = { lid: 1.5, eq: 2.4, release: 0.8, T: 1.6, ml: 1.1, drain: 0.6, fill: 0.7 };

export function createModel(stage, { env, assets, theme = 'dark', host }) {
  // sahne: paketteki 28 derecelik görüş, tam tur dönebilen kamera; stage.js'in kendi ışıkları kapalıdır
  stage.camera.fov = 28;
  stage.camera.near = 0.08;
  stage.camera.far = 120;
  stage.camera.updateProjectionMatrix();
  stage.key.castShadow = false;
  // sahne ağırdır (camın ışın hesabı): kare hızı düşerse çözünürlük 0,8'e kadar inebilir
  stage.quality.prMin = Math.min(stage.quality.prMin, 0.8);
  const c = stage.controls;
  c.minAzimuthAngle = -Infinity;
  c.maxAzimuthAngle = Infinity;
  c.minPolarAngle = 0.42;
  c.maxPolarAngle = 1.5;

  const A = createApparatus(T, assets, { cheap: !!stage.quality.cheap });
  stage.scene.add(A.root);
  const lens = createLens(stage, host, theme, assets);

  // ---------- göstergelerin etiketleri ----------
  const lblT = makeLabel('', 'tip rd');
  lblT.center.set(0.5, 1);
  const lblP = makeLabel('', 'tip rd p');
  lblP.center.set(0.5, 1);
  const lblN = makeLabel('', 'tip nm');
  lblN.center.set(0.5, 0);
  stage.scene.add(lblT, lblP, lblN);
  const labels = { T: true, P: true, N: true, pText: null };
  let sivi = START.sivi;
  let shown = { ...START }; // sahnede görünen (ya da görünmek üzere olan) durum
  let valid = { ...START }; // son geçerli durum (kurala aykırı deneme bunun üstüne gösterilir)
  let flashT = 0;
  let alertOn = false;
  let themeName = theme;
  const v3 = new T.Vector3();
  const fmtP = (p) => `${Math.round(p)}`;

  /** Manometredeki farktan okunan basınç (mmHg). */
  const readP = () => P_MAX * Math.pow(Math.max(0, A.pose.dh) / 1.06, 2);

  function paintLabels() {
    const p = A.pose;
    lblT.visible = labels.T;
    lblP.visible = labels.P && p.man > 0.5;
    lblN.visible = labels.N;
    if (lblT.visible) {
      lblT.element.innerHTML = `<b>${Math.round(p.T)}</b> °C`;
      A.thermoTop(lblT.position);
      lblT.position.y += 0.06;
    }
    if (lblP.visible) {
      const txt = labels.pText !== null ? labels.pText : p.lid > 0.02 && p.dh < 0.012 ? 'Fark yok' : `<i>Δh</i> <b>${fmtP(readP())}</b> mmHg`;
      if (lblP.element.dataset.t !== txt) {
        lblP.element.dataset.t = txt;
        lblP.element.innerHTML = txt;
      }
      A.gaugePoint(lblP.position);
    }
    if (lblN.visible) {
      const L = LIQ[sivi];
      const txt = p.ml > 0.5 ? `<b>${L.ad}</b> <span>${L.formul}</span> · ${Math.round(p.ml / 5) * 5} mL` : 'Kap boş';
      if (lblN.element.dataset.t !== txt) {
        lblN.element.dataset.t = txt;
        lblN.element.innerHTML = txt;
      }
      A.namePoint(lblN.position);
    }
  }

  /** Bir durumun düzenekteki karşılığı (duruş). */
  const poseOf = (s) => {
    const closed = s.kap === 'kapali';
    const p = closed ? pOf(s.sivi, s.T) : 0;
    return { ml: s.ml, T: s.T, dh: dhOf(p), lid: closed ? 0 : 1, man: 1, beads: closed ? 0.25 + 0.75 * energyOf(p) : 0, mark: closed ? 1 : 0 };
  };

  /** Durumu anında gösterir. */
  function setState(s, { lensSnap = true } = {}) {
    tw.clearScope('model');
    tw.kill(A.pose);
    shown = { ...s };
    valid = { ...s };
    sivi = s.sivi;
    A.set(poseOf(s));
    syncLens(true);
    if (lensSnap) lens.snap();
    paintLabels();
  }

  /**
   * Görünen durumdan verilen duruma canlandırarak geçer. Dönen: geçişin süresi (saniye).
   * Kapak kapanınca fark dengeye doğru büyür; kapak açılınca hemen sıfırlanır. Sıvı değişince kap boşalır ve yeniden dolar.
   */
  function go(to, { instant = false } = {}) {
    if (instant || tw.isQuick()) {
      setStateKeepValid(to);
      return 0;
    }
    tw.clearScope('model');
    const from = shown;
    shown = { ...to };
    const target = poseOf(to);
    const P = A.pose;
    const upd = () => A.apply();
    let t = 0;
    const tween = (props, dur, delay = 0, ease = tw.ease.cubicInOut) => tw.to(P, props, { dur, delay, ease, scope: 'model', onUpdate: upd });
    P.man = 1;
    if (from.sivi !== to.sivi) {
      // kap boşalır, yeni sıvıyla dolar; sonra denge yeniden kurulur
      tween({ ml: 0, dh: 0, beads: 0 }, DUR.drain, 0, tw.ease.quadIn);
      tw.after(DUR.drain + 0.02, () => {
        sivi = to.sivi;
        syncLens(true);
        lens.snap();
      }, 'model');
      tween({ ml: target.ml }, DUR.fill, DUR.drain + 0.05, tw.ease.quadOut);
      t = DUR.drain + DUR.fill + 0.1;
      if (from.T !== to.T) tween({ T: target.T }, DUR.T, 0);
      if (to.kap !== from.kap) tween({ lid: target.lid }, DUR.lid, 0);
      tween({ dh: target.dh, beads: target.beads, mark: target.mark }, DUR.eq, t, tw.ease.quadOut);
      return t + (target.dh > 0 ? DUR.eq : 0.2);
    }
    if (from.kap !== to.kap) {
      if (to.kap === 'kapali') {
        tween({ lid: 0 }, DUR.lid);
        tween({ mark: 1 }, 0.4, DUR.lid);
        tween({ dh: target.dh, beads: target.beads }, DUR.eq, DUR.lid + 0.1, tw.ease.quadOut);
        t = DUR.lid + 0.1 + DUR.eq;
      } else {
        tween({ dh: 0, beads: 0 }, DUR.release, 0, tw.ease.quadOut);
        tween({ mark: 0 }, 0.3, DUR.release);
        tween({ lid: 1 }, DUR.lid, 0.15);
        t = DUR.lid + 0.15;
      }
    }
    if (from.T !== to.T) {
      tween({ T: target.T }, DUR.T, t ? 0 : 0);
      if (to.kap === 'kapali' && from.kap === to.kap) tween({ dh: target.dh, beads: target.beads }, DUR.eq * 0.85, 0.25, tw.ease.quadInOut);
      t = Math.max(t, to.kap === 'kapali' ? 0.25 + DUR.eq * 0.85 : DUR.T);
    }
    if (from.ml !== to.ml) {
      tween({ ml: target.ml }, DUR.ml);
      t = Math.max(t, DUR.ml);
    }
    return t;
  }
  function setStateKeepValid(s) {
    tw.clearScope('model');
    tw.kill(A.pose);
    shown = { ...s };
    sivi = s.sivi;
    A.set(poseOf(s));
    syncLens(true);
    lens.snap();
    paintLabels();
  }

  // ---------- mercek ----------
  let lensMode = null; // null: duruştan okunur
  let lensEvap = false; // sıvı buharlaşarak mı azalıyor (Öğren, açık kap)
  function syncLens(force = false) {
    const p = A.pose;
    const mode = lensMode || (p.lid < 0.3 ? 'kapali' : 'acik');
    const eq = dhOf(pOf(sivi, p.T));
    const frac = mode === 'kapali' && eq > 0.001 ? Math.min(1.15, p.dh / eq) : 0;
    lens.set({ sivi, T: p.T, mode, frac, ml: p.ml, lid: p.lid, evap: lensEvap });
    if (force) lens.setTexts({ ad: `${LIQ[sivi].ad} tanecikleri <span>${LIQ[sivi].formul}</span>` });
  }
  const anchorOf = (v) => A.surfacePoint(v);

  // ---------- dokunma: parçanın adı ----------
  const D = {
    group: A.root,
    apparatus: A,
    lens,
    VIEW,
    onTap: null,
    get state() {
      return valid;
    },
    get shown() {
      return shown;
    },
    get sivi() {
      return sivi;
    },
    pose: A.pose,
    readP,
    // ---------- kural motoru (tek giriş) ----------
    /** Kartın, verilen görevde son geçerli duruma uygulanıp uygulanamayacağı. */
    check: (task, card) => ruleCheck(task, valid, card),
    nextMove: (task) => ruleNext(task, valid),
    /** Kabul edilen hamle: durum değişir, düzenek canlandırılır. Dönen: canlandırmanın süresi. */
    accept(to, opts) {
      valid = { ...to };
      return go(to, opts);
    },
    /** Kurala aykırı hamle: sonucu düzenekte gösterilir (geçerli durum değişmez). Dönen: süre. */
    tryWrong(to) {
      return go(to);
    },
    /** Gösterilen aykırı durumdan son geçerli duruma döner. */
    returnWrong(opts) {
      return go(valid, opts);
    },
    setState,
    go,
    // ---------- Öğren: zaman çizelgesinin verdiği kare ----------
    /**
     * f: { ml, T, dh, lid, man, beads, mark, sivi, mode ('acik' | 'kapali'), lens (bool), pText }.
     * jump: zaman atladıysa (sarma, bölüm değişimi) tanecik görünümü yeni ana göre yeniden kurulur.
     */
    frame(f, jump = false) {
      tw.clearScope('model');
      const changed = f.sivi && f.sivi !== sivi;
      if (f.sivi) sivi = f.sivi;
      lensMode = f.mode || null;
      lensEvap = !!f.evap;
      A.set({ ml: f.ml, T: f.T, dh: f.dh, lid: f.lid, man: f.man, beads: f.beads, mark: f.mark });
      labels.pText = f.pText === undefined ? null : f.pText;
      shown = { kap: f.lid < 0.5 ? 'kapali' : 'acik', sivi, T: f.T, ml: f.ml };
      valid = { ...shown };
      syncLens(changed || jump);
      if (jump || changed) lens.snap();
    },
    /** Öğren'den çıkarken mercek yeniden duruştan okunur. */
    freeLens() {
      lensMode = null;
      lensEvap = false;
      labels.pText = null;
    },
    setLabels(o) {
      Object.assign(labels, o);
      paintLabels();
    },
    /** Tanecik merceği açık mı. */
    setLens(on, instant = false) {
      lens.setOpen(on, anchorOf, instant);
      if (on) syncLens(true);
    },
    /** Manometre etiketinde kısa vurgu: 'ok' | 'no'. */
    flash(kind) {
      lblP.element.classList.remove('ok', 'no');
      void lblP.element.offsetWidth;
      lblP.element.classList.add(kind);
      flashT = 1.2;
    },
    /** Kural ihlali: zemindeki ışık kızarır. */
    setAlert(on) {
      alertOn = !!on;
    },
    setTheme(name) {
      themeName = name;
      A.setTheme(PALETTES[name].optik);
      lens.setTheme(name);
    },
    /** Her karede. dt: canlandırma süresi; flow: tanecik görünümünün ilerleme hızı (oynatıcı durmuşsa 0). */
    update(dt, flow = 1) {
      A.onCamera(stage.camera);
      const p = A.pose;
      if (flashT > 0) {
        flashT -= dt;
        if (flashT <= 0) lblP.element.classList.remove('ok', 'no');
      }
      syncLens();
      paintLabels();
      lens.update(dt * flow, dt);
      // merceğin altında kalan etiket gizlenir (mercek tuvalde, etiketler onun üstünde çizilir)
      if (lens.isOpen()) {
        const b = lens.box();
        const vw = stage.view;
        for (const l of [lblT, lblP, lblN]) {
          if (!l.visible) continue;
          // ekran yeri kameradan hesaplanır (her karede sayfa ölçümü yapılmaz)
          v3.copy(l.position).project(stage.camera);
          const x = ((v3.x + 1) / 2) * vw.W;
          const y = ((1 - v3.y) / 2) * vw.H;
          if (Math.hypot(x - b.cx, y - b.cy) < b.r + 26) l.visible = false;
        }
      }
      env.setMode({ lid: p.lid < 0.02, man: p.man > 0.5, caustic: p.ml > 2 ? 0.42 : 0.2 });
      env.setEnergy(energyOf(readP()), alertOn);
    },
    /** Ekran okuyucu ve sınama için durumun düz yazısı. */
    describe() {
      const s = valid;
      return `${LIQ[s.sivi].ad}, ${s.ml} mL, ${s.T} °C, kap ${s.kap === 'kapali' ? 'kapalı' : 'açık'}, ${Math.round(pState(s))} mmHg`;
    },
  };
  // parçalara dokununca adı sorulur (bölümler karşılar)
  const tap = (name) => () => D.onTap && D.onTap(name);
  stage.pick(A.parts.cup, tap('kap'));
  stage.pick(A.parts.thermo, tap('termometre'));
  stage.pick(A.parts.man, tap('manometre'), { when: () => A.pose.man > 0.5 });
  stage.pick(A.parts.lid, tap('kapak'));
  // kısa notların bağlandığı noktalar: göstergelerin etiketlerinin üstünde dururlar
  D.anchors = {
    kap: (v) => v.set(OFF_X - 0.3, 2.56, 0),
    termometre: (v) => {
      A.thermoTop(v);
      v.y += 0.5;
      return v;
    },
    manometre: (v) => {
      A.gaugePoint(v);
      v.y += 0.44;
      return v;
    },
    kapak: (v) => A.lidPoint(v),
  };

  D.setTheme(theme);
  setState(START);
  return D;
}
