// Kural motoru (tek yer, T-15): bir kartın, o anki görevde düzeneğe uygulanıp uygulanamayacağını söyler.
// Oyun, gösterimler, ipucu, otomatik adım ve sınamalar yalnızca check ve nextMove işlevlerini kullanır.
// Dört fikir denetlenir:
//   buhar     Buharlaşma: kap açıkken buhar uzaklaşır, basınç birikmez.
//   denge     Dinamik denge: kapalı kapta denge kurulur; denge buhar basıncı sıvının miktarına bağlı değildir.
//   sicaklik  Sıcaklık arttıkça denge buhar basıncı artar.
//   tur       Tanecikleri arasındaki etkileşim zayıf olan sıvının denge buhar basıncı daha yüksektir.
import { CARD_VAR, LIQ_KEYS, ML_MAX, ML_MIN, ML_STEP, START, TASKS, T_MAX, T_MIN, T_STEP, pState } from '../data/buhar.js';

const IDEA = { T: 'sicaklik', sivi: 'tur', ml: 'denge', kap: 'buhar' };

/** Kartı duruma uygular. Dönen: yeni durum ya da (kart bir şey değiştiremiyorsa) { full: neden }. */
export function apply(s, card) {
  switch (card) {
    case 'kapak':
      return { ...s, kap: s.kap === 'acik' ? 'kapali' : 'acik' };
    case 'isit':
      return s.T + T_STEP > T_MAX ? { full: 'sicak' } : { ...s, T: s.T + T_STEP };
    case 'sogut':
      return s.T - T_STEP < T_MIN ? { full: 'soguk' } : { ...s, T: s.T - T_STEP };
    case 'ekle':
      return s.ml + ML_STEP > ML_MAX ? { full: 'dolu' } : { ...s, ml: s.ml + ML_STEP };
    case 'azalt':
      return s.ml - ML_STEP < ML_MIN ? { full: 'az' } : { ...s, ml: s.ml - ML_STEP };
    default:
      if (!LIQ_KEYS.includes(card)) return { full: 'yok' };
      return s.sivi === card ? { full: 'ayni' } : { ...s, sivi: card };
  }
}

/**
 * Hamleyi denetler. Dönen:
 *   { ok, to, fikir }                       görevi yerine getiren hamle; fikir: uygulanan fikir
 *   { full }                                kart bu durumda bir şey değiştirmez
 *   { viol: [fikir], tip, to, p0, p1, v }   kurala aykırı; to: denenince oluşan durum, tip: nedenin türü
 * tip: 'acik' (kap açık, ölçüm olmaz) · 'kacti' (kapak açıldı, denge bozuldu) · 'degismez' (miktar basıncı
 * değiştirmez) · 'yon' (basınç ters yöne gitti) · 'kontrol' (kontrol değişkeni değişti) · 'degisti' (basınç
 * değişmemeliydi) · 'sifirlanmaz' (fark değişti ama sıfırlanmadı).
 */
export function check(task, s, card) {
  if (!task) return { full: 'bitti' };
  const to = apply(s, card);
  if (to.full) return { full: to.full };
  const v = CARD_VAR[card];
  const p0 = pState(s);
  const p1 = pState(to);
  const bad = (k, tip) => ({ viol: [k], tip, to, p0, p1, v });
  const good = (k) => ({ ok: true, to, fikir: k, p0, p1, v });

  if (task.amac === 'kur') {
    // ölçüm ancak kap kapanınca yapılabilir
    return card === 'kapak' && to.kap === 'kapali' ? good('denge') : bad('buhar', 'acik');
  }
  if (task.amac === 'sifir') {
    if (card === 'kapak' && to.kap === 'acik') return good('buhar');
    return bad(IDEA[v], v === 'ml' ? 'degismez' : 'sifirlanmaz');
  }
  // kalan görevlerde denge korunmalıdır
  if (s.kap === 'acik') return bad('buhar', 'acik');
  if (to.kap === 'acik') return bad('buhar', 'kacti');
  if (task.amac === 'ayni') return v === 'ml' ? good('denge') : bad(IDEA[v], 'degisti');
  if (v === 'ml') return bad('denge', 'degismez');
  const want = task.amac === 'art' ? 1 : -1;
  if (Math.sign(p1 - p0) !== want) return bad(IDEA[v], 'yon');
  if (task.degisken && task.degisken !== v) return bad(IDEA[v], 'kontrol');
  return good(IDEA[v]);
}

/** Görevi yerine getiren, kurallara uygun bir kart (ipucu ve otomatik adım için); yoksa null. */
export function nextMove(task, s) {
  if (!task) return null;
  const order = {
    kur: ['kapak'],
    sifir: ['kapak'],
    ayni: ['ekle', 'azalt'],
    art: task.degisken === 'sivi' ? ['etanol', 'aseton', 'isit'] : ['isit', 'etanol', 'aseton'],
    azal: task.degisken === 'sivi' ? ['etanol', 'su', 'sogut'] : ['sogut', 'etanol', 'su'],
  }[task.amac];
  for (const c of order) if (check(task, s, c).ok) return c;
  return null;
}

/** Kabul edilmiş hamle dizisinden durumu yeniden kurar (geri alma, bölüme dönüş). */
export function replay(hist) {
  let s = { ...START };
  for (const c of hist) {
    const n = apply(s, c);
    if (!n.full) s = n;
  }
  return s;
}

/** Kayıtlı hamle dizisi kurallara uyuyor mu. */
export function validHistory(hist) {
  if (!Array.isArray(hist) || hist.length > TASKS.length) return false;
  let s = { ...START };
  for (let i = 0; i < hist.length; i++) {
    const r = check(TASKS[i], s, hist[i]);
    if (!r.ok) return false;
    s = r.to;
  }
  return true;
}
