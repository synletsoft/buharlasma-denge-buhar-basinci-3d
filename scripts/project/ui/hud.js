// Durum adası: sahnenin üstünde yüzen cam kapsül. Ortada düzeneğin durumu (ya da Öğren'de bölümün adı),
// sağda dört fikrin rozeti durur (sönük: beklemede, yeşil: uyuldu, kırmızı: çiğnendi).
// Kural çiğnenince adanın altında kısa bir açıklama açılır. Rozete dokununca fikrin tanımı görünür.
// Öğren'de ada bir oynatıcıya dönüşür: bölüm adına basınca bölüm menüsü açılır; bir bölüm seçilince solda
// geri sar · oynat / durdur · ileri sar kümesi, altta zaman çubuğu, süre ve hız düğmesi belirir.
// Oynatıcı yalnızca anlatımın ve canlandırmanın akışını yönetir; kamera her zaman serbesttir.
import { RULES, RULE_KEYS, RULE_LOCKED } from '../data/content.js';
import { h, icon } from './kit.js';
import { sfx } from '../core/audio.js';

export function createHud(root, popover) {
  const island = h('div', 'glass');
  island.id = 'island';
  const main = h('div', 'is-main', '&nbsp;');
  const rules = h('div', 'is-rules');
  const msg = h('div', 'is-msg glass');
  msg.hidden = true;
  // Öğren'de geri sar · oynat / durdur · ileri sar kümesi; bölüm adına basınca bölüm menüsü açılır
  const prevB = h('button', 'is-nav prev', icon('rew5'));
  const nextB = h('button', 'is-nav next', icon('fwd5'));
  const playB = h('button', 'is-nav play', icon('pause'));
  prevB.type = nextB.type = playB.type = 'button';
  // küme: yanlardaki düğmeler anlatımı 5 saniye sarar, ortadaki düğme oynatır / durdurur
  const ctl = h('div', 'is-ctl');
  ctl.append(prevB, playB, nextB);
  ctl.hidden = true;
  const pickB = h('button', 'is-pick');
  pickB.type = 'button';
  pickB.setAttribute('aria-haspopup', 'menu');
  pickB.setAttribute('aria-expanded', 'false');
  pickB.append(main, h('span', 'is-chev', icon('chevD')));
  const cmenu = h('div', 'cell-menu glass');
  cmenu.setAttribute('role', 'menu');
  cmenu.hidden = true;
  // zaman çubuğu: geçen süre, sürgü, toplam süre, hız
  const bar = h('div', 'is-bar');
  bar.hidden = true;
  const tCur = h('span', 'is-t', '0:00');
  const tAll = h('span', 'is-t', '0:00');
  const range = h('input', 'is-range');
  range.type = 'range';
  range.min = '0';
  range.max = '1';
  range.step = '0.1';
  range.value = '0';
  const rateB = h('button', 'is-rate', '1×');
  rateB.type = 'button';
  bar.append(tCur, range, tAll, rateB);
  island.append(ctl, pickB, rules, bar);
  root.append(island, cmenu, msg);
  let barOpts = null;
  let dragging = false;
  const clock = (s) => {
    const v = Math.max(0, Math.floor(s + 0.001));
    return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
  };
  const paintRange = () => {
    const max = Number(range.max) || 1;
    range.style.setProperty('--p', `${((Number(range.value) / max) * 100).toFixed(2)}%`);
  };
  range.addEventListener('pointerdown', () => {
    dragging = true;
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (barOpts && barOpts.seek) barOpts.seek(Number(range.value), false);
  };
  range.addEventListener('pointerup', endDrag);
  range.addEventListener('pointercancel', endDrag);
  range.addEventListener('input', () => {
    paintRange();
    tCur.textContent = clock(Number(range.value));
    if (barOpts && barOpts.seek) barOpts.seek(Number(range.value), dragging);
  });
  range.addEventListener('keydown', (e) => e.stopPropagation());
  rateB.addEventListener('click', () => {
    sfx.play('click');
    if (barOpts && barOpts.rate) barOpts.rate();
  });
  let nav = null;
  const closeMenu = () => {
    cmenu.hidden = true;
    pickB.setAttribute('aria-expanded', 'false');
  };
  const openMenu = () => {
    const cur = nav && nav.cur ? nav.cur() : null;
    // satırlar bölümden gelir: { id, glyph, title, sub }
    const items = nav && nav.items ? nav.items() : [];
    cmenu.replaceChildren(
      ...items.map((it) => {
        const b = h('button', 'cm-i' + (it.id === cur ? ' on' : ''), `${it.glyph}<span><b>${it.title}</b><small>${it.sub}</small></span><i>${icon('check')}</i>`);
        b.type = 'button';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-checked', it.id === cur ? 'true' : 'false');
        b.addEventListener('click', () => {
          closeMenu();
          sfx.play('click');
          if (nav && nav.pick) nav.pick(it.id);
        });
        return b;
      }),
    );
    cmenu.hidden = false;
    pickB.setAttribute('aria-expanded', 'true');
    cmenu.querySelector('.on, .cm-i').focus({ preventScroll: true });
  };
  pickB.addEventListener('click', () => {
    if (!nav || !nav.pick) return;
    if (cmenu.hidden) openMenu();
    else closeMenu();
  });
  cmenu.addEventListener('keydown', (e) => {
    const items = [...cmenu.querySelectorAll('.cm-i')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      closeMenu();
      pickB.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (!cmenu.hidden && !cmenu.contains(e.target) && !pickB.contains(e.target)) closeMenu();
  }, true);
  prevB.addEventListener('click', () => nav && nav.prev && nav.prev());
  nextB.addEventListener('click', () => nav && nav.next && nav.next());
  playB.addEventListener('click', () => nav && nav.play && nav.play());
  const setPlay = (playing) => {
    playB.innerHTML = icon(playing ? 'pause' : 'play');
    playB.setAttribute('aria-label', playing ? 'Anlatımı durdur' : 'Anlatımı oynat');
    playB.title = playing ? 'Durdur' : 'Oynat';
    playB.classList.toggle('paused', !playing);
  };

  const badges = {};
  const state = {};
  const locked = {};
  for (const k of RULE_KEYS) {
    state[k] = 'idle';
    locked[k] = false;
  }

  const paint = (k) => {
    const b = badges[k];
    const r = RULES[k];
    b.innerHTML = locked[k] ? `${icon('lock')}<span>?</span>` : `${icon(k)}<span>${r.kisa_ad}</span>`;
    b.classList.toggle('locked', locked[k]);
    const durum = locked[k] ? 'henüz keşfedilmedi' : state[k] === 'ok' ? 'uyuldu' : state[k] === 'bad' ? 'çiğnendi' : 'beklemede';
    b.setAttribute('aria-label', locked[k] ? 'Keşfedilmemiş fikir' : `${r.ad}: ${durum}`);
  };
  for (const k of RULE_KEYS) {
    const b = h('button', 'badge');
    b.type = 'button';
    b.dataset.k = k;
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => {
      const r = RULES[k];
      popover.show(b, locked[k] ? `<p>${RULE_LOCKED}</p>` : `<b>${r.ad}</b><p>${r.tanim}</p>`);
    });
    badges[k] = b;
    paint(k);
    rules.appendChild(b);
  }

  let msgTimer = 0;
  return {
    state,
    /**
     * Adanın düğmeleri. o: { prev, next, play, playing(), canPrev, canNext, labels, items(), pick(id), cur(), pickLabel } ya da null.
     * prev/next verilirse sarma düğmeleri görünür; pick verilirse ortadaki ad, menüyü açan düğme olur.
     */
    nav(o) {
      nav = o;
      closeMenu();
      const arrows = !!(o && (o.prev || o.next));
      ctl.hidden = !arrows;
      if (arrows) {
        prevB.disabled = !o.canPrev;
        nextB.disabled = !o.canNext;
        playB.hidden = !o.play;
        setPlay(o.playing ? o.playing() : false);
        const [lp, ln] = o.labels || ['Önceki', 'Sonraki'];
        prevB.setAttribute('aria-label', lp);
        nextB.setAttribute('aria-label', ln);
        prevB.title = lp;
        nextB.title = ln;
      }
      const pick = !!(o && o.pick);
      pickB.disabled = !pick;
      pickB.classList.toggle('on', pick);
      if (pick) pickB.setAttribute('aria-label', (o && o.pickLabel) || 'Örnek durum seç');
      else pickB.removeAttribute('aria-label');
      island.classList.toggle('has-nav', arrows);
    },
    /** Ortadaki düğmenin simgesi: oynuyor mu. */
    playing(p) {
      setPlay(p);
    },
    /**
     * Zaman çubuğu. o: { dur, seek(t, surukleniyor), rate(), labels: { cubuk, hiz } } ya da null (çubuk gizlenir).
     */
    bar(o) {
      barOpts = o;
      bar.hidden = !o;
      island.classList.toggle('has-bar', !!o);
      if (!o) return;
      range.max = String(o.dur);
      range.setAttribute('aria-label', (o.labels && o.labels.cubuk) || 'Zaman');
      rateB.setAttribute('aria-label', (o.labels && o.labels.hiz) || 'Hız');
      tAll.textContent = clock(o.dur);
      paintRange();
    },
    /** Geçen süre (saniye): sürgü ve sayaç güncellenir (kullanıcı sürgüyü tutuyorsa dokunulmaz). */
    time(t) {
      if (!barOpts || dragging) return;
      const v = Math.max(0, Math.min(barOpts.dur, t));
      if (Math.abs(Number(range.value) - v) >= 0.05 || v === 0 || v === barOpts.dur) {
        range.value = String(v);
        paintRange();
      }
      const txt = clock(v);
      if (tCur.textContent !== txt) tCur.textContent = txt;
      range.setAttribute('aria-valuetext', `${txt} / ${clock(barOpts.dur)}`);
    },
    /** Hız düğmesinin yazısı. */
    rate(v) {
      rateB.textContent = `${String(v).replace('.', ',')}×`;
    },
    isScrubbing: () => dragging,
    show(on) {
      root.hidden = !on;
      if (!on) popover.hide();
    },
    /** Rozetlerin durumunu günceller; blink listesindekiler kısa bir vurguyla öne çıkar. */
    lights(next, blink = []) {
      Object.assign(state, next);
      for (const k of RULE_KEYS) {
        const b = badges[k];
        b.classList.toggle('ok', state[k] === 'ok');
        b.classList.toggle('bad', state[k] === 'bad');
        paint(k);
        if (blink.includes(k)) {
          b.classList.remove('pulse');
          void b.offsetWidth; // animasyonu yeniden başlat
          b.classList.add('pulse');
        }
      }
    },
    /** Keşfedilmemiş fikir kilitli görünür; keşfedilince adıyla açılır. */
    lock(k, on, pop = false) {
      if (locked[k] === on) return;
      locked[k] = on;
      paint(k);
      if (!on && pop) {
        badges[k].classList.remove('unlock');
        void badges[k].offsetWidth;
        badges[k].classList.add('unlock');
      }
    },
    setDiz(html, bad = false) {
      main.innerHTML = html;
      island.classList.toggle('bad', bad);
    },
    /**
     * Kısa açıklama kutusu. m: { kind, title, text } ya da null. secs sonra kapanır.
     * where 'up': dar ekranda da adanın altında açılır (yanlış etiket taneciğin altındayken onu örtmesin diye).
     */
    alert(m, secs = 0, where = '') {
      clearTimeout(msgTimer);
      msg.hidden = !m;
      if (!m) return;
      msg.classList.toggle('up', where === 'up');
      msg.dataset.kind = m.kind || 'info';
      msg.innerHTML = `<b>${m.title}</b>${m.text ? `<span>${m.text}</span>` : ''}`;
      if (secs) msgTimer = setTimeout(() => (msg.hidden = true), secs * 1000);
    },
  };
}
