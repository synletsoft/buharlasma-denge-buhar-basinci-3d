// Sahnenin iki görünümü. Arayüzün renkleri oyun.css içindedir; buradaki değerler yalnızca 3B sahneyi boyar.
//   açık: kaynak paketteki açık mavi sanal stüdyo ve meşe kaplamalı okul sırası.
//   koyu: önceki Synlet oyunlarındaki lacivert-mor laboratuvar stüdyosu; sıra ve düzenek aynıdır.
// Renklerin anlamı iki görünümde aynıdır: atom renkleri Synlet'in renk kodudur (hidrojen krem, oksijen kırmızı,
// karbon mor); yeşil ve kırmızı parıltı kural durumunu, kehribar eylemi ve ana niceliği (buhar basıncı) gösterir.
// Sıranın ışıkları ortam modülündedir (environment.js): stage.js'in kendi ışıkları bu oyunda kapalıdır.

/** Atom renkleri (iki görünümde aynı). */
export const ATOM = { H: 0xfff7e7, O: 0xf93546, C: 0x9352f6 };

export const PALETTES = {
  // ---------- koyu: lacivert-mor stüdyo, zeminde serin ışık havuzu ----------
  dark: {
    // stage.js'in genel ışıkları kapalı (şiddet 0); ortamın yansıma gücü ve pozlama buradan gelir
    lights: { hemi: [0xffffff, 0x000000, 0], key: [0xffffff, 0], fill: [0xffffff, 0], rim: [0xffffff, 0], env: 0.4, exposure: 0.93 },
    env: {
      bg: 0x0b0b13,
      bgGlow: 0x23234a,
      bgGlowK: 0.62,
      bgTop: 0x000000,
      floor: 0x12121b,
      floorLit: 0x7f86ff,
      floorLitK: 0.34,
      warm: 0xffb85c,
      alert: 0xff5446,
      line: 0xb9b4ff,
      lineK: 0.2,
      shade: 0.46,
      shadow: 0x020207,
      shadowK: 1.5,
      light: { hemi: 0.5, dir: 0.9, point: 0.86 },
      caustic: 0.75,
      inlay: 0x2c1a0b,
      inlayK: 0.46,
    },
    // kabın içinden ve yüzeyinden görünen ortam (optik.js)
    optik: { bgLo: [0.004, 0.004, 0.009], bgHi: [0.024, 0.024, 0.06], amb: 0.3, deskGain: 0.84, envGain: 0.8 },
    model: {
      ok: 0x32d74b,
      no: 0xff453a,
      tint: 0xffb43b,
      blob: { color: 0x05050a, opacity: 0.5 },
    },
    lens: {
      top: 0x1d2140,
      bottom: 0x10122a,
      wall: 0xc4ccff,
      wallK: 0.3,
      glassGain: 1.15,
      lid: 0x2f3644,
      rim: 0xb9c4ff,
      shade: 0.5,
      desk: 0xb89a80,
      deskFlat: 0x9c7a56,
      env: 0.7,
      hemi: 0.42,
      key: 1.35,
      // sıvıdaki tanecikler (özgün videodaki gibi açık mavi hidrojenli) ve buhardaki tanecikler
      liq: { O: 0x951427, H: 0x74cbe6, C: 0x6444bd },
      gas: { O: 0xc91d2a, H: 0xdcdfee, C: 0x9466ee },
    },
  },

  // ---------- açık: açık mavi stüdyo ----------
  light: {
    lights: { hemi: [0xffffff, 0x000000, 0], key: [0xffffff, 0], fill: [0xffffff, 0], rim: [0xffffff, 0], env: 0.61, exposure: 0.97 },
    env: {
      bg: 0x13345d,
      bgGlow: 0x7c827d,
      bgGlowK: 1,
      bgTop: 0x0e1113,
      floor: 0x4673aa,
      floorLit: 0x342e25,
      floorLitK: 1,
      warm: 0x6a4a1c,
      alert: 0x7a2a22,
      line: 0xdcecff,
      lineK: 0.16,
      shade: 0.2,
      shadow: null,
      shadowK: 1,
      light: { hemi: 1, dir: 1, point: 1 },
      caustic: 1,
      inlay: 0x5a3a1c,
      inlayK: 0.42,
    },
    optik: { bgLo: [0.048, 0.159, 0.277], bgHi: [0.324, 0.517, 0.719], amb: 1, deskGain: 1, envGain: 1 },
    model: {
      ok: 0x22b14c,
      no: 0xe5352b,
      tint: 0xf59a00,
      blob: { color: 0x3a2e30, opacity: 0.3 },
    },
    lens: {
      top: 0xa9c6e6,
      bottom: 0x7fa6d2,
      wall: 0x35506e,
      wallK: 0.26,
      glassGain: 1.0,
      lid: 0x27303c,
      rim: 0xffffff,
      shade: 0.4,
      desk: 0xe7cbae,
      deskFlat: 0xcca475,
      env: 0.72,
      hemi: 0.45,
      key: 1.4,
      liq: { O: 0x951427, H: 0x74cbe6, C: 0x6444bd },
      gas: { O: 0xc41c29, H: 0xd9dcec, C: 0x9466ee },
    },
  },
};
