// Konunun verisi: sıvılar, denge buhar basıncı ve düzeneğin durumları. Arayüzden ve sahneden habersizdir.
// Buhar basınçları Antoine eşitliğiyle hesaplanır (mmHg); katsayılar yayımlanmış değerlerdir:
//   su ve etanol: log10 P = A − B / (C + t), t °C   (su 1–100 °C, etanol −57–80 °C)
//   aseton:       ln P = A − B / (C + T),   T K     (241–350 K)
// Oyunda kullanılan aralık 15–45 °C'tır: asetonun kaynama noktasının (56 °C) altında kalır.

/** Sıvılar: ad, formül, moleküller arası etkileşim ve tanecik modeli (atom yerleri ångström, yaklaşık). */
export const LIQ = {
  su: {
    ad: 'Su',
    kucuk: 'su',
    formul: 'H₂O',
    antoine: { A: 8.07131, B: 1730.63, C: 233.426, ln: false },
    etkilesim: 'Güçlü hidrojen bağları',
    kaynama: 100,
    atoms: [
      ['O', 0, 0, 0],
      ['H', -0.757, -0.586, 0],
      ['H', 0.757, -0.586, 0],
    ],
  },
  etanol: {
    ad: 'Etanol',
    kucuk: 'etanol',
    formul: 'C₂H₅OH',
    antoine: { A: 8.20417, B: 1642.89, C: 230.3, ln: false },
    etkilesim: 'Hidrojen bağı, sudakinden zayıf etkileşim',
    kaynama: 78,
    atoms: [
      ['C', -1.168, -0.393, 0],
      ['C', 0, 0.554, 0],
      ['O', 1.186, -0.229, 0],
      ['H', 1.943, 0.36, 0],
      ['H', 0.02, 1.2, 0.885],
      ['H', 0.02, 1.2, -0.885],
      ['H', -2.08, 0.2, 0],
      ['H', -1.15, -1.03, 0.885],
      ['H', -1.15, -1.03, -0.885],
    ],
  },
  aseton: {
    ad: 'Aseton',
    kucuk: 'aseton',
    formul: 'CH₃COCH₃',
    antoine: { A: 16.6513, B: 2940.46, C: -35.93, ln: true },
    etkilesim: 'Dipol-dipol etkileşimi; hidrojen bağı yok',
    kaynama: 56,
    atoms: [
      ['C', 0, 0.1, 0],
      ['O', 0, 1.32, 0],
      ['C', -1.29, -0.69, 0],
      ['C', 1.29, -0.69, 0],
      ['H', -2.14, 0, 0],
      ['H', -1.32, -1.33, 0.88],
      ['H', -1.32, -1.33, -0.88],
      ['H', 2.14, 0, 0],
      ['H', 1.32, -1.33, 0.88],
      ['H', 1.32, -1.33, -0.88],
    ],
  },
};
/** Sıvılar, buhar basıncı düşük olandan yüksek olana (uçuculuk sırası). */
export const LIQ_KEYS = ['su', 'etanol', 'aseton'];

export const T_MIN = 15;
export const T_MAX = 45;
export const T_STEP = 10;
export const TEMPS = [15, 25, 35, 45];
export const ML_MIN = 100;
export const ML_MAX = 300;
export const ML_STEP = 100;

/** Denge buhar basıncı (mmHg): sıvının türüne ve sıcaklığa (°C) bağlıdır; miktara bağlı değildir. */
export function pOf(sivi, t) {
  const a = LIQ[sivi].antoine;
  return a.ln ? Math.exp(a.A - a.B / (a.C + t + 273.15)) : Math.pow(10, a.A - a.B / (a.C + t));
}
/** Göstergede yazan değer: tam sayıya yuvarlanmış mmHg. */
export const pShown = (sivi, t) => Math.round(pOf(sivi, t));
/** Oyundaki en yüksek basınç (aseton, 45 °C): ölçeklerin üst ucu. */
export const P_MAX = pOf('aseton', T_MAX);

/** Bir durumun manometrede okunan basıncı: kap açıksa buhar birikmez (0). */
export const pState = (s) => (s.kap === 'kapali' ? pOf(s.sivi, s.T) : 0);

// ---------- görsel eşlemeler (model birimi: kabın dış yarıçapı) ----------
/** Manometrede iki kol arasındaki fark. Ölçek sıkıştırılmıştır (karekök): bütün durumlar kısa kollara sığar. */
export const dhOf = (p) => 1.06 * Math.sqrt(Math.max(0, p) / P_MAX);
/** Sıvı yüzeyinin yüksekliği: kabın baskısındaki çizgilerle aynı (25 mL = bir çizgi). */
export const levelOf = (ml) => 0.1002 + 0.003345 * Math.max(0, ml);
/** Termometredeki kırmızı sütunun boyu: her çizgi 1 °C, ilk çizgi −10 °C. */
export const columnOf = (t) => 0.19 + (t + 10) * 0.044;
/** Ortam ışığının sıcaklığı için 0..1 arası değer. */
export const energyOf = (p) => Math.sqrt(Math.max(0, p) / P_MAX);

// ---------- tanecik görünümü ----------
/**
 * Dengede buhardaki tanecik sayısı (temsilî; basınçla artar). Su 25 °C'ta 40 tanecik: özgün videodaki büyüteçle
 * aynı yoğunluk. Gerçek sayılarla orantılı değildir (ölçek sıkıştırılmıştır): aseton 45 °C'ta 74.
 */
export const gasCount = (p) => (p <= 0 ? 0 : Math.max(6, Math.min(80, Math.round(40 * Math.pow(p / 23.8, 0.2)))));
/** Sıvıdaki tanecik sayısı (temsilî; miktarla artar). */
export const liquidCount = (ml) => (ml <= 0 ? 0 : Math.round(20 + 0.17 * ml));
/** Taneciklerin hız çarpanı: ortalama hız mutlak sıcaklığın kareköküyle artar. */
export const speedOf = (t) => Math.sqrt((t + 273.15) / 298.15);

// ---------- Uygula: düzeneğin durumu ve hamleler (kural motorundan bağımsız beklenen sonuçlar) ----------
export const START = { kap: 'acik', sivi: 'su', T: 25, ml: 200 };
/** Raftaki kartlar ve değiştirdikleri değişken. */
export const CARD_VAR = { kapak: 'kap', isit: 'T', sogut: 'T', ekle: 'ml', azalt: 'ml', su: 'sivi', etanol: 'sivi', aseton: 'sivi' };
export const CARD_KEYS = Object.keys(CARD_VAR);

/**
 * Görevler: amaç (kur: dengeyi kur, art / azal: buhar basıncını artır / azalt, ayni: değiştirme, sifir: farkı sıfırla)
 * ve yalnızca değiştirilmesine izin verilen değişken (bağımsız değişken; null: serbest).
 */
export const TASKS = [
  { amac: 'kur', degisken: 'kap' },
  { amac: 'art', degisken: 'T' },
  { amac: 'art', degisken: 'T' },
  { amac: 'ayni', degisken: 'ml' },
  { amac: 'azal', degisken: 'T' },
  { amac: 'art', degisken: 'sivi' },
  { amac: 'azal', degisken: 'sivi' },
  { amac: 'sifir', degisken: 'kap' },
  { amac: 'kur', degisken: 'kap' },
  { amac: 'art', degisken: null },
];
export const TOTAL = TASKS.length;

/** Kartın bir duruma uygulanmış hâli; kart bir şey değiştirmiyorsa null (bağımsız hesap: tablo). */
export function resultOf(s, card) {
  const n = { ...s };
  if (card === 'kapak') n.kap = s.kap === 'acik' ? 'kapali' : 'acik';
  else if (card === 'isit') n.T = s.T + T_STEP;
  else if (card === 'sogut') n.T = s.T - T_STEP;
  else if (card === 'ekle') n.ml = s.ml + ML_STEP;
  else if (card === 'azalt') n.ml = s.ml - ML_STEP;
  else n.sivi = card;
  if (n.T > T_MAX || n.T < T_MIN || n.ml > ML_MAX || n.ml < ML_MIN) return null;
  if (n.kap === s.kap && n.T === s.T && n.ml === s.ml && n.sivi === s.sivi) return null;
  return n;
}

/**
 * Bir görevde bir kartın beklenen sonucu, kural motorundan bağımsız olarak: 'ok', 'full' ya da çiğnenen fikir.
 * Sınama (S-01) kural motorunun yanıtını bununla karşılaştırır. Basınçlar tablodan okunur.
 */
export const TABLO = Object.fromEntries(LIQ_KEYS.map((k) => [k, Object.fromEntries(TEMPS.map((t) => [t, pOf(k, t)]))]));
export function expected(task, s, card) {
  const n = resultOf(s, card);
  if (!n) return 'full';
  const v = CARD_VAR[card];
  const acik0 = s.kap === 'acik';
  const acik1 = n.kap === 'acik';
  const p0 = acik0 ? 0 : TABLO[s.sivi][s.T];
  const p1 = acik1 ? 0 : TABLO[n.sivi][n.T];
  const byVar = { T: 'sicaklik', sivi: 'tur', ml: 'denge', kap: 'buhar' };
  if (task.amac === 'kur') return v === 'kap' && !acik1 ? 'ok' : 'buhar';
  if (task.amac === 'sifir') return v === 'kap' && acik1 ? 'ok' : byVar[v];
  if (acik0 || acik1) return 'buhar';
  if (task.amac === 'ayni') return v === 'ml' ? 'ok' : byVar[v];
  if (v === 'ml') return 'denge';
  const up = p1 > p0;
  if ((task.amac === 'art') !== up) return byVar[v];
  if (task.degisken && task.degisken !== v) return byVar[v];
  return 'ok';
}
