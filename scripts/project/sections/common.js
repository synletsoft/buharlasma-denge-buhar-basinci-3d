// Bölümlerin ortak yardımcıları: kamera görüşleri, durum adasının içeriği, sahne içi kısa notlar, altyazı,
// tanecik merceğinin düğmesi, basınç tablosu ve grafiği.
import * as tw from '../core/tween.js';
import { sfx } from '../core/audio.js';
import { makeLabel, removeDeep } from '../scene/stage.js';
import { VIEW } from '../scene/model.js';
import { LIQ, LIQ_KEYS, P_MAX, TEMPS, pShown, pState } from '../data/buhar.js';
import { MERCEK, RULE_KEYS, TABLO } from '../data/content.js';
import * as K from '../ui/kit.js';

/** Kamera görüşleri: 'hero' sıranın tamamı (açılış), 'near' düzenek yakından. */
export const camOf = (key = 'near') => VIEW[key];

/** Durum adasının içeriği: düzeneğin durumu ve manometrenin gösterdiği değer. */
export function dizHtml(D, s = D.state) {
  const p = Math.round(pState(s));
  const right = s.kap === 'kapali' ? `${p} mmHg` : 'Kap açık';
  return `<span class="is-pair"><b>${LIQ[s.sivi].ad}</b><i>·</i>${s.T} °C<i>·</i>${s.ml} mL</span><span class="is-cf">${right}</span>`;
}

/** Modelin durumuna göre durum adasını ve rozetleri günceller. */
export function sync(app, { blink = [], lights = null, state = undefined } = {}) {
  const { D, H } = app;
  H.setDiz(dizHtml(D, state || D.state));
  // rozetler son hamleyi gösterir: verilmeyen fikirler beklemededir
  H.lights({ ...Object.fromEntries(RULE_KEYS.map((k) => [k, 'idle'])), ...(lights || {}) }, blink);
  D.setAlert(false);
}

// ---------- sahne içi notlar ----------
const captions = new Set();
/** Düzeneğin bir parçasının üstünde kısa süre görünen not. yer: kap | termometre | manometre | kapak. secs 0: kaldırılana dek durur. */
export function caption(app, yer, text, secs = 2.4, cls = 'tip') {
  const l = makeLabel(text, cls);
  const at = app.D.anchors[yer] || app.D.anchors.kap;
  at(l.position);
  l.center.set(0.5, 1);
  app.stage.scene.add(l);
  captions.add(l);
  l.userData.at = at;
  if (secs) {
    tw.after(secs, () => {
      if (captions.delete(l)) removeDeep(l);
    });
  }
  return l;
}
export function dropCaption(l) {
  if (l && captions.delete(l)) removeDeep(l);
}
/** Ekrandaki bütün notları kaldırır (adım ya da görev değişince). */
export function clearCaptions() {
  for (const l of captions) removeDeep(l);
  captions.clear();
}
/** Notlar bağlı oldukları parçayı izler (kapak ve termometre hareket eder). */
export function followCaptions() {
  for (const l of captions) if (l.userData.at) l.userData.at(l.position);
}

// ---------- altyazı ----------
const capEl = () => document.getElementById('caption');
/**
 * Altyazı: anlatımın o anki cümlesi. Geniş ekranda sahnenin altında, dar ekranda panelin üst satırında görünür
 * (dar ekranda sahneyi örtmesin diye). text boşsa sahnedeki satır gizlenir, paneldeki satırda bölümün adı kalır.
 */
export function subtitle(text) {
  const el = capEl();
  if (el) {
    if (!text) el.hidden = true;
    else {
      const p = el.firstElementChild;
      if (p.textContent !== text) p.textContent = text;
      el.hidden = false;
    }
  }
  const pk = document.querySelector('#sh-peek .pk-sub');
  if (pk) {
    const t = text || pk.dataset.bos || '';
    if (pk.textContent !== t) pk.textContent = t;
    pk.classList.toggle('idle', !text);
  }
}

// ---------- tanecik merceği ----------
/**
 * Merceğin açılıp kapanması: bölüm merceği ister (want), öğrenci düğmeyle açıp kapatabilir (user).
 * Düğme, merceğin sağ üst köşesinde durur.
 */
export function createLensControl(app) {
  const { D } = app;
  const chip = document.getElementById('lens-chip');
  D.lens.setTexts({ e: MERCEK.e, c: MERCEK.c, not: MERCEK.not, denge: MERCEK.denge, aria: MERCEK.aria });
  const st = { avail: false, want: false, user: true };
  const paint = () => {
    const on = st.avail && st.want && st.user;
    chip.hidden = !st.avail || !st.want;
    chip.innerHTML = K.icon(st.user ? 'xmark' : 'lens');
    chip.setAttribute('aria-label', st.user ? MERCEK.kapat : MERCEK.ac);
    chip.title = st.user ? MERCEK.kapat : MERCEK.ac;
    chip.classList.toggle('off', !st.user);
    return on;
  };
  let last = null;
  const apply = (instant = false) => {
    const on = paint();
    if (on !== last || instant) {
      last = on;
      D.setLens(on, instant);
    }
    place();
  };
  function place() {
    if (chip.hidden) return;
    const b = D.lens.box();
    chip.style.visibility = D.lens.fits() ? '' : 'hidden';
    chip.style.left = `${Math.round(b.cx + b.r * 0.72 - 18)}px`;
    chip.style.top = `${Math.round(b.cy - b.r * 0.98 - 6)}px`;
  }
  chip.addEventListener('click', () => {
    sfx.play('click');
    st.user = !st.user;
    apply();
  });
  app.stage.onResize.push(() => place());
  return {
    /** Bölüm merceği kullanıyor mu; şu an açık olsun mu. */
    set({ avail = st.avail, want = st.want } = {}, instant = false) {
      if (avail === st.avail && want === st.want && !instant) return;
      st.avail = avail;
      st.want = want;
      apply(instant);
    },
    get user() {
      return st.user;
    },
    setUser(v) {
      st.user = !!v;
      apply();
    },
    place,
  };
}

/** Adım değişirken sahne olağan görünüme döner. */
export function resetView(app) {
  clearCaptions();
  subtitle('');
  tw.clearScope('view');
  app.D.setAlert(false);
  app.D.freeLens();
  app.D.setLabels({ T: true, P: true, N: true, pText: null });
}

/** Seçenekleri karıştırır. Dönen: { items, a, map }: map[i] karışık sıradaki i. seçeneğin özgün sırası. */
export function mix(opts, a) {
  const map = opts.map((_, i) => i);
  for (let i = map.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [map[i], map[j]] = [map[j], map[i]];
  }
  return { items: map.map((i) => opts[i]), a: map.indexOf(a), map };
}

// ---------- basınç tablosu ve grafiği ----------
const COLOR = { su: 'var(--c-su)', etanol: 'var(--c-etanol)', aseton: 'var(--c-aseton)' };
/**
 * Sıcaklık – denge buhar basıncı grafiği (üç sıvı, dört sıcaklık) ve altında değer tablosu.
 * update(s): düzeneğin durumunu grafikte ve tabloda işaretler (kap açıksa basınç sıfırdadır).
 * Düşey eksen karekök ölçeklidir: üç sıvı aynı grafiğe sığar (manometrenin ölçeğiyle aynı).
 */
export function buildChart() {
  const W = 320;
  const H = 186;
  const x0 = 40;
  const x1 = 268;
  const y0 = 160;
  const y1 = 24;
  const X = (t) => x0 + ((t - TEMPS[0]) / (TEMPS[TEMPS.length - 1] - TEMPS[0])) * (x1 - x0);
  const Y = (p) => y0 - Math.sqrt(Math.max(0, p) / P_MAX) * (y0 - y1);
  let g = '';
  for (const p of [0, 50, 200, 500]) g += `<line class="gx" x1="${x0}" x2="${x1}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}"/><text class="gt" x="${x0 - 6}" y="${(Y(p) + 3.5).toFixed(1)}" text-anchor="end">${p}</text>`;
  for (const t of TEMPS) g += `<text class="gt" x="${X(t).toFixed(1)}" y="${y0 + 15}" text-anchor="middle">${t}</text>`;
  g += `<text class="gt u" x="${x1 + 4}" y="${y0 + 15}">°C</text><text class="gt u" x="${x0 - 6}" y="${y1 - 13}" text-anchor="end">mmHg</text>`;
  for (const k of LIQ_KEYS) {
    const pts = TEMPS.map((t) => `${X(t).toFixed(1)},${Y(pShown(k, t)).toFixed(1)}`).join(' ');
    g += `<polyline class="gl" style="stroke:${COLOR[k]}" points="${pts}"/>`;
    for (const t of TEMPS) g += `<circle class="gp" data-k="${k}" data-t="${t}" style="fill:${COLOR[k]}" cx="${X(t).toFixed(1)}" cy="${Y(pShown(k, t)).toFixed(1)}" r="3"/>`;
    g += `<text class="gn" style="fill:${COLOR[k]}" x="${x1 + 8}" y="${(Y(pShown(k, 45)) + 4).toFixed(1)}">${LIQ[k].ad}</text>`;
  }
  g += '<circle class="gc" r="6.5" cx="-20" cy="-20"/>';
  const svg = K.h('div', 'chart', `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${TABLO.grafik}">${g}</svg>`);
  const cur = svg.querySelector('.gc');
  const table = K.h('table', 'ptab');
  table.innerHTML =
    `<thead><tr><td></td>${TEMPS.map((t) => `<th scope="col">${t} °C</th>`).join('')}</tr></thead><tbody>` +
    LIQ_KEYS.map((k) => `<tr><th scope="row"><i style="background:${COLOR[k]}"></i>${LIQ[k].ad}</th>${TEMPS.map((t) => `<td data-k="${k}" data-t="${t}">${pShown(k, t)}</td>`).join('')}</tr>`).join('') +
    '</tbody>';
  const cap = K.h('p', 'pt-cap', TABLO.not);
  const el = K.h('div', 'group chart-box');
  el.append(svg, table);
  return {
    el,
    cap,
    update(s) {
      const closed = s.kap === 'kapali';
      cur.setAttribute('cx', X(s.T).toFixed(1));
      cur.setAttribute('cy', Y(closed ? pShown(s.sivi, s.T) : 0).toFixed(1));
      cur.style.stroke = COLOR[s.sivi];
      cur.classList.toggle('open', !closed);
      for (const td of table.querySelectorAll('td[data-k]')) td.classList.toggle('cur', closed && td.dataset.k === s.sivi && Number(td.dataset.t) === s.T);
      cap.textContent = closed ? TABLO.not : `${TABLO.acik}. ${TABLO.not}`;
    },
  };
}
