// Tanecik merceği: düzenekteki kabın tanecik ölçeğindeki eşi (özgün videodaki büyüteçle aynı gösterim).
// Merceğin içinde cam kap görünür. Sıvı, kabın dibinde üst üste dizilmiş, birbirine değen taneciklerden oluşur:
// tanecikler bir "su zemininin" içinde yüzmez, sıvının kendisi bu taneciklerdir ve aralarında başka bir şey yoktur.
// Buhar, kabın üst bölümünde birbirinden uzak ve serbest dolaşan taneciklerdir. Yüzeydeki bir tanecik sıvıdan
// ayrılınca (buharlaşma) yerinde bir boşluk kalır; kap kapalıysa buhardaki bir tanecik yüzeye dönüp bir boşluğa
// yerleşir (yoğuşma). Kap açıkken tanecikler kabın ağzından çıkıp gider.
//
// Ölçüler özgün videodan alınmıştır: oksijen küresinin çapı kabın iç çapının 0,078'i; su 200 mL iken dört sıra.
// Sıvıdaki taneciklerin hidrojenleri özgün videodaki gibi açık mavi, buhardakilerin beyazdır: aynı molekül,
// yalnızca bulunduğu hâl işaretlenir. Sayılar ve hızlar temsilîdir (gerçek sayılarla orantılı değildir).
//
// Mercek ana tuvalin içinde çizilir (ikinci bir WebGL bağlamı açılmaz): tanecik sahnesi önce bir dokuya, sonra
// ekrana sabit, yuvarlak bir yüzeye aktarılır. Üstündeki saydam DOM öğesi dokunuşları alır: sürükleyince tanecik
// görünümü döner, tekerlek ya da iki parmakla yakınlaşır.
import * as T from '../vendor/three.bundle.min.js';
import { LIQ, ML_MAX, P_MAX, gasCount, levelOf, pOf } from '../data/buhar.js';
import { PALETTES } from './palette.js';

// ---------- merceğin içindeki kap (birim: kabın iç yarıçapı = 10) ----------
const S = 10 / 0.966; // düzeneğin model birimi -> mercek birimi
const RI = 10;
const RO = 10.5;
const H = (2.222 - 0.104) * S; // iç yükseklik: tabandan ağza
const BASE = 0.95; // taban camının kalınlığı
const LID_IN = 0.8; // kapağın contası kabın ağzından bu kadar içeri girer
const hLiq = (ml) => Math.max(0, (levelOf(ml) - 0.104) * S); // sıvının yüksekliği (düzenekteki düzeyle aynı oran)

// ---------- tanecikler ----------
/** Atom yarıçapları: O küresinin çapı kabın iç çapının 0,078'i (özgün videodaki oran). */
const R_AT = { O: 0.78, H: 0.52, C: 0.83 };
const BOND = 0.8; // ångström -> mercek birimi
/**
 * Molekülün çizim ölçeği. Su özgün videodaki ölçüsündedir. Etanol ve aseton molekülleri çok atomludur: aynı ölçekte
 * çizilince buhar bölümünü doldurup "seyrek buhar" görüntüsünü bozarlar; bu yüzden küçültülmüş ölçekte çizilir.
 */
const MOL = { su: 1, etanol: 0.7, aseton: 0.66 };
/** Sıvıdaki dizilim: s komşu aralığı, h sıra aralığı, pad cam ile tanecik arasındaki pay. Su: 100 mL = iki sıra. */
const PACK = {
  su: { s: 2.05, h: 1.7314, pad: 1.02 },
  etanol: { s: 2.12, h: 1.84, pad: 1.08 },
  aseton: { s: 2.12, h: 1.86, pad: 1.08 },
};
const MAX_GAS = 96;
/** Buharlaşma olaylarının hızı (olay / saniye; temsilî): buhar basıncı yüksek sıvıda ve sıcakta daha sık. */
export const evapRate = (sivi, t) => 3.2 + 7.5 * Math.sqrt(pOf(sivi, t) / P_MAX);
const RATE_MAX = evapRate('aseton', 45);
/** Taneciklerin hız çarpanı (temsilî; sıcaklık farkı görünsün diye büyütülmüştür). */
const pace = (t) => Math.max(0.6, 1 + (t - 25) * 0.02);
/** Boşalan yerin alttaki tanecikle dolma süresi (saniye). */
const REFILL = 1.4;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const smooth = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// site.state
const EMPTY = 0;
const FULL = 1;
const HOLE = 2; // tanecik buharlaştı, yer boş
const TAKEN = 3; // boş yer, yoğuşan bir taneciğe ayrıldı
/** Altyazının yüksekliğini kestirmek için: en uzun anlatım cümlesinin uzunluğu (karakter) ve ortalama harf eni (em). */
const CAP_CHARS = 132;
const CAP_EM = 0.5;

export function createLens(ctx, host, themeName = 'dark', assets = {}) {
  const { renderer } = ctx;
  const cheap = !!ctx.quality.cheap;

  // ---------- tanecik sahnesi ----------
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(18, 1, 8, 600);
  const hemi = new T.HemisphereLight(0xffffff, 0x8a93a6, 1.15);
  const k1 = new T.DirectionalLight(0xfff6ea, 2.1);
  k1.position.set(-22, 40, 30);
  const k2 = new T.DirectionalLight(0xcfe6ff, 0.7);
  k2.position.set(26, 12, -18);
  scene.add(hemi, k1, k2);
  if (ctx.scene.environment) {
    scene.environment = ctx.scene.environment;
    scene.environmentIntensity = 0.55;
  }

  // fon: düşey renk geçişi (sahnenin fonuyla aynı aile)
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = 4;
  bgCanvas.height = 128;
  const bgTex = new T.CanvasTexture(bgCanvas);
  bgTex.colorSpace = T.SRGBColorSpace;
  scene.background = bgTex;

  const world = new T.Group();
  scene.add(world);

  // ----- sıranın kabın altındaki bölümü: kenarı fona karışan yuvarlak bir parça -----
  const radial = (stops, size = 128) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, col] of stops) r.addColorStop(at, col);
    g.fillStyle = r;
    g.fillRect(0, 0, size, size);
    return new T.CanvasTexture(c);
  };
  const deskMat = new T.MeshStandardMaterial({
    color: assets.color ? 0xe7cbae : 0xcca475,
    map: assets.color || null,
    roughness: 0.62,
    metalness: 0,
    transparent: true,
    alphaMap: radial([
      [0, '#fff'],
      [0.62, '#fff'],
      [1, '#000'],
    ]),
    depthWrite: false,
  });
  const desk = new T.Mesh(new T.CircleGeometry(19, 48), deskMat);
  desk.rotation.x = -Math.PI / 2;
  desk.position.y = -BASE - 0.02;
  desk.renderOrder = -3;
  const shadeTex = radial([
    [0, 'rgba(255,255,255,1)'],
    [0.6, 'rgba(255,255,255,.9)'],
    [0.82, 'rgba(255,255,255,.28)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const shadeMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, alphaMap: shadeTex });
  const shade = new T.Mesh(new T.CircleGeometry(14.2, 40), shadeMat);
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = -BASE;
  shade.renderOrder = -2;
  world.add(desk, shade);

  // ----- cam kap: iç ve dış yüzeyi tek bir dönel gövde; yansımalar stüdyo ışığından -----
  const profile = [];
  const arc = (cx, cy, r, a0, a1, n) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      profile.push(new T.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)));
    }
  };
  // dış taban ortası -> dış köşe -> dış duvar -> ağız -> iç duvar -> iç köşe -> iç taban ortası
  profile.push(new T.Vector2(0.001, -BASE));
  arc(RO - 1.7, -BASE + 1.7, 1.7, -Math.PI / 2, 0, 8);
  profile.push(new T.Vector2(RO, H - 0.22));
  arc((RO + RI) / 2, H - 0.22, (RO - RI) / 2, 0, Math.PI, 8);
  profile.push(new T.Vector2(RI, 1.25));
  arc(RI - 1.25, 1.25, 1.25, 0, -Math.PI / 2, 8);
  profile.push(new T.Vector2(0.001, 0));
  const glassGeo = new T.LatheGeometry(profile, cheap ? 56 : 96);
  const glassU = {
    hdr: { value: assets.hdr || null },
    hasHdr: { value: assets.hdr ? 1 : 0 },
    tint: { value: new T.Color(0xffffff) },
    gain: { value: 1 },
    edge: { value: 0.22 },
  };
  const glassMat = (side) =>
    new T.ShaderMaterial({
      uniforms: glassU,
      side,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      vertexShader: /* glsl */ `varying vec3 vN;varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */ `
        uniform sampler2D hdr;uniform float hasHdr,gain,edge;uniform vec3 tint;varying vec3 vN;varying vec3 vP;
        vec3 studio(vec3 v){
          vec2 uv=vec2(.5+atan(v.z,v.x)*.1591549431,.5+asin(clamp(v.y,-1.,1.))*.318309886);
          vec3 l=texture2D(hdr,uv).rgb;return l/(1.+.06*l);
        }
        void main(){
          vec3 V=normalize(cameraPosition-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
          float c=clamp(dot(N,V),0.,1.);
          float F=.04+.96*pow(1.-c,5.);
          vec3 R=reflect(-V,N);
          vec3 refl=hasHdr>.5?studio(R):vec3(.55+.45*R.y);
          // camın kenarı (bakışa teğet yüzey) kalın görünür: hafif koyulaşır ve yansıma güçlenir
          float rim=pow(1.-c,2.2);
          vec3 col=refl*gain*(F*1.25+.012)+tint*rim*edge*.5;
          float a=clamp(F*.9+rim*edge+.02,0.,1.);
          gl_FragColor=vec4(col,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  const glassBack = new T.Mesh(glassGeo, glassMat(T.BackSide));
  glassBack.renderOrder = 4;
  const glassFront = new T.Mesh(glassGeo, glassMat(T.FrontSide));
  glassFront.renderOrder = 9;
  world.add(glassBack, glassFront);

  // ----- kapak: grafit gövde, çelik çember, kabın ağzına giren conta (düzenekteki kapakla aynı aile) -----
  const lid = new T.Group();
  const lidMat = new T.MeshStandardMaterial({ color: 0x27303c, roughness: 0.52, metalness: 0.25 });
  const hoopMat = new T.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.26, metalness: 1 });
  const sealMat = new T.MeshStandardMaterial({ color: 0x15181d, roughness: 0.85, metalness: 0 });
  const cyl = (r, h, y, m, seg = 112) => {
    const o = new T.Mesh(new T.CylinderGeometry(r, r, h, cheap ? 56 : seg), m);
    o.position.y = y;
    lid.add(o);
    return o;
  };
  cyl(RI - 0.08, LID_IN + 0.1, H - LID_IN / 2 + 0.05, sealMat);
  cyl(RO + 0.62, 0.34, H + 0.2, hoopMat);
  cyl(RO + 0.44, 1.3, H + 0.99, lidMat);
  cyl(RO + 0.36, 0.1, H + 1.68, sealMat);
  world.add(lid);

  // ----- atomlar: element başına tek örneklenmiş küre ağı; renk her tanecikte hâline göre verilir -----
  const ball = new T.SphereGeometry(1, cheap ? 12 : 18, cheap ? 8 : 12);
  const ballSmall = new T.SphereGeometry(1, cheap ? 8 : 11, cheap ? 6 : 8);
  const CAP = { O: 640, H: 3000, C: 1500 };
  const batch = {};
  for (const el of ['O', 'H', 'C']) {
    const m = new T.InstancedMesh(ball, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0 }), CAP[el]);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0, new T.Color(1, 1, 1));
    m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.count = 0;
    world.add(m);
    batch[el] = m;
  }
  /** Hâle göre atom renkleri: sıvıda (liq) ve buharda (gas). */
  const tone = { liq: { O: new T.Color(), H: new T.Color(), C: new T.Color() }, gas: { O: new T.Color(), H: new T.Color(), C: new T.Color() } };

  // ---------- durum ----------
  const st = { sivi: 'su', T: 25, mode: 'kapali', frac: 1, ml: 200, lid: 0, evap: false };
  let pack = PACK.su;
  let template = null; // [{ el, x, y, z, r }]
  let rb = 1; // taneciğin sınır yarıçapı
  let sites = []; // sıvıdaki yerler, alttan üste; sıranın içinde rastgele
  let layerCnt = []; // sıra başına yer sayısı
  let layerAt = []; // sıranın ilk yerinin dizini
  let N = 0; // sıvının olağan tanecik sayısı (ilk N yer dolu)
  let gas = []; // buhardaki tanecikler
  let rand = rng(20261224);
  let clock = 0;
  let evapAcc = 0;
  let condAcc = 0;
  let smoothN = 0;
  let eqOn = false;

  function buildTemplate(key) {
    const atoms = LIQ[key].atoms;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const a of atoms) {
      cx += a[1];
      cy += a[2];
      cz += a[3];
    }
    cx /= atoms.length;
    cy /= atoms.length;
    cz /= atoms.length;
    const k = MOL[key];
    template = atoms.map(([el, x, y, z]) => ({ el, x: (x - cx) * BOND * k, y: (y - cy) * BOND * k, z: (z - cz) * BOND * k, r: R_AT[el] * k }));
    // küçük çizilen moleküllerde küreler daha az yüzeyle çizilir
    for (const e of ['O', 'H', 'C']) batch[e].geometry = k < 0.9 ? ballSmall : ball;
    rb = 0;
    for (const a of template) rb = Math.max(rb, Math.hypot(a.x, a.y, a.z) + a.r);
  }
  /** Sıvının yerleri: sıra sıra, her sırada altıgen dizilim; komşu sıralar yarım aralık kaymıştır. */
  function buildSites() {
    pack = PACK[st.sivi];
    const { s, h, pad } = pack;
    const r = rng(977 + st.sivi.length * 131);
    const R = RI - pad;
    sites = [];
    layerCnt = [];
    layerAt = [];
    const layers = Math.ceil(hLiq(ML_MAX) / h) + 2;
    const n = Math.ceil(R / s) + 2;
    for (let j = 0; j < layers; j++) {
      const y = pad + j * h;
      const ox = (j % 2) * s * 0.5;
      const oz = (j % 2) * s * 0.2887;
      const row = [];
      for (let a = -n; a <= n; a++) {
        for (let b = -n; b <= n; b++) {
          const x = (a + b * 0.5) * s + ox;
          const z = b * s * 0.866 + oz;
          if (x * x + z * z > R * R) continue;
          row.push({
            x: x + (r() - 0.5) * 0.16 * s,
            y: y + (r() - 0.5) * 0.05 * s,
            z: z + (r() - 0.5) * 0.16 * s,
            // sıvıda molekülün düzlemi sıraya yakın durur (yatık), kendi ekseninde rastgele döner: sıralar seçilir
            a: (r() < 0.5 ? 1 : -1) * Math.PI / 2 + (r() - 0.5) * 0.9,
            b: (r() - 0.5) * 0.9,
            c: r() * 6.28,
            da: 0,
            db: 0,
            dc: 0,
            p1: r() * 6.28,
            p2: r() * 6.28,
            p3: r() * 6.28,
            layer: j,
            rim: Math.hypot(x, z) > R - 2.1 * s,
            above: [],
            state: EMPTY,
            pulse: 1,
            wait: 0,
          });
        }
      }
      // sıranın dolma sırası rastgeledir: yarım kalan üst sıra düzgün bir kenar değil, dağınık bir yüzey verir
      for (let i = row.length - 1; i > 0; i--) {
        const k = Math.floor(r() * (i + 1));
        [row[i], row[k]] = [row[k], row[i]];
      }
      layerAt.push(sites.length);
      layerCnt.push(row.length);
      sites.push(...row);
    }
    // her yerin üstündeki komşuları: üstü kapalı tanecik buharlaşamaz
    for (let j = 0; j < layers - 1; j++) {
      const a0 = layerAt[j];
      const b0 = layerAt[j + 1];
      for (let i = a0; i < a0 + layerCnt[j]; i++) {
        const p = sites[i];
        for (let k = b0; k < b0 + layerCnt[j + 1]; k++) {
          const q = sites[k];
          if (Math.hypot(p.x - q.x, p.z - q.z) < s * 0.8) p.above.push(k);
        }
      }
    }
  }
  /** Sıvı miktarına karşılık gelen tanecik sayısı. */
  function countFor(ml) {
    const L = hLiq(ml) / pack.h + 0.025;
    let n = 0;
    for (let j = 0; j < layerCnt.length; j++) {
      const f = Math.max(0, Math.min(1, L - j));
      if (f <= 0) break;
      n += Math.round(layerCnt[j] * f);
    }
    return n;
  }
  /** Sıvının üst düzeyi (buhar tanecikleri buradan seker). */
  function surfaceY() {
    if (N <= 0) return 0;
    return sites[N - 1].y + rb * 0.55;
  }
  const present = (s) => s.state === FULL || s.state === TAKEN;
  const covered = (s) => {
    for (const k of s.above) if (present(sites[k])) return true;
    return false;
  };

  /** Dengedeki buhar taneciği sayısı (bu sıvı ve sıcaklık için). */
  const eqCount = () => Math.min(MAX_GAS - 4, gasCount(pOf(st.sivi, st.T)));
  /** Kap açıkken yolda olan tanecik sayısı (yaklaşık): yüzeyden çıkıp kabın ağzına varana kadar. */
  const transit = () => Math.min(MAX_GAS - 30, Math.round(evapRate(st.sivi, st.T) * 3.4));
  /** Şu an hedeflenen sayı: kap kapalıysa dengeye yaklaşma oranı kadar; açıksa hedef yoktur. */
  const target = () => (N <= 0 ? 0 : st.mode === 'kapali' ? eqCount() * Math.max(0, Math.min(1.15, st.frac)) : null);
  const speed = () => 5.2 * pace(st.T);

  function newGas() {
    return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: rand() * 6.28, b: rand() * 6.28, c: rand() * 6.28, wa: (rand() - 0.5) * 2.6, wb: (rand() - 0.5) * 2.6, wc: (rand() - 0.5) * 2.6, s: 1, tint: 1, phase: 'gas', age: 0, site: -1 };
  }
  /** Dengedeki bir buhar taneciği: buhar bölümünde rastgele bir yerde, rastgele yönde. */
  function spawnFree(above = false) {
    if (gas.length >= MAX_GAS) return;
    const g = newGas();
    const v = speed();
    const top = above ? H + 5 : H - LID_IN - rb;
    const y0 = surfaceY() + rb + 0.6;
    const rr = Math.sqrt(rand()) * (RI - rb - 0.3);
    const th = rand() * 6.28;
    g.x = rr * Math.cos(th);
    g.z = rr * Math.sin(th);
    g.y = y0 + rand() * Math.max(0.5, top - y0);
    const dir = rand() * 6.28;
    const up = above ? 0.35 + rand() * 0.65 : (rand() - 0.5) * 1.7;
    const k = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, up * up * 0.6)));
    g.vx = Math.cos(dir) * v * k;
    g.vz = Math.sin(dir) * v * k;
    g.vy = up * v * 0.75;
    g.age = 2 + rand() * 4;
    gas.push(g);
  }
  /** Bir yerdeki tanecik sıvıdan ayrılır: yerinde boşluk kalır. */
  function launch(i, keepSite = false) {
    const s = sites[i];
    if (gas.length >= MAX_GAS) return false;
    const g = newGas();
    const v = speed();
    const w = wobble(s);
    g.x = w.x;
    g.y = w.y;
    g.z = w.z;
    g.a = w.a;
    g.b = w.b;
    g.c = w.c;
    const lean = (rand() - 0.5) * 1.5;
    const dir = rand() * 6.28;
    g.vx = Math.sin(lean) * Math.cos(dir) * v * 0.8;
    g.vz = Math.sin(lean) * Math.sin(dir) * v * 0.8;
    g.vy = Math.cos(lean) * v * (0.85 + rand() * 0.3);
    g.phase = 'rise';
    g.tint = 0;
    gas.push(g);
    if (!keepSite) {
      s.state = HOLE;
      s.wait = 0;
    }
    return true;
  }
  function evaporate() {
    // üstü açık, yerinde duran tanecikler; fazladan gelenler (olağan sayının üstündekiler) önce ayrılır
    let extra = -1;
    let pick = -1;
    let seen = 0;
    let seenX = 0;
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      if (s.state !== FULL || s.pulse < 0.95 || covered(s)) continue;
      if (i >= N) {
        seenX++;
        if (rand() * seenX < 1) extra = i;
      } else {
        seen++;
        if (rand() * seen < 1) pick = i;
      }
    }
    const i = extra >= 0 && (pick < 0 || rand() < 0.7) ? extra : pick;
    if (i < 0) return;
    launch(i);
    if (i >= N) sites[i].state = EMPTY;
  }
  /** Buhar taneciklerinden biri yüzeye döner: bir boşluğa, boşluk yoksa yüzeyin üstündeki ilk yere yerleşir. */
  function condenseOne() {
    // yüzeye en yakın, aşağı doğru giden tanecik (küçük bir rastgelelikle)
    let g = null;
    let best = Infinity;
    for (const c of gas) {
      if (c.phase !== 'gas' || c.age < 0.8) continue;
      const score = c.y - (c.vy < 0 ? 2.5 : 0) + rand() * 2.5;
      if (score < best) {
        best = score;
        g = c;
      }
    }
    if (!g || g.y > surfaceY() + 9) return false;
    let at = -1;
    let d = Infinity;
    for (let i = 0; i < N; i++) {
      const s = sites[i];
      if (s.state !== HOLE || covered(s)) continue;
      const dd = Math.hypot(s.x - g.x, s.z - g.z) - s.wait * 2;
      if (dd < d) {
        d = dd;
        at = i;
      }
    }
    if (at < 0) {
      // boşluk yok: sıvı bir tanecik kazanır (olağan sayının üstündeki ilk boş yer)
      for (let i = N; i < Math.min(sites.length, N + 40); i++) {
        if (sites[i].state === EMPTY) {
          at = i;
          break;
        }
      }
    }
    if (at < 0) return false;
    sites[at].state = TAKEN;
    sites[at].wait = 0;
    g.phase = 'fall';
    g.age = 0;
    g.site = at;
    return true;
  }
  const free = (g) => {
    g.phase = 'gas';
    g.site = -1;
    g.vy = Math.abs(g.vy) + 1;
  };
  /** Sıvının tanecik sayısını değiştirir. evap: azalma buharlaşmayla oluyorsa ayrılan tanecikler buhara geçer. */
  function setCount(n, evap) {
    n = Math.max(0, Math.min(sites.length, n));
    if (n === N) return;
    if (n > N) {
      for (let i = N; i < n; i++) {
        const s = sites[i];
        if (s.state === EMPTY) {
          s.state = FULL;
          s.pulse = 0;
        }
      }
    } else {
      let budget = 3;
      for (let i = N - 1; i >= n; i--) {
        const s = sites[i];
        if (s.state === FULL && evap && budget > 0 && launch(i, true)) budget--;
        if (s.state === TAKEN) for (const g of gas) if (g.site === i) free(g);
        s.state = EMPTY;
      }
    }
    N = n;
  }
  /** Sayıları ve yerleri hedefe anında getirir (ileri ya da geri sarıldığında, bölüm değiştiğinde). */
  function snap() {
    N = countFor(st.ml);
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      s.state = i < N ? FULL : EMPTY;
      s.pulse = 1;
      s.wait = 0;
      s.da = s.db = s.dc = 0;
    }
    gas = [];
    if (N > 0) {
      const t = target();
      if (t === null) {
        const want = transit();
        for (let i = 0; i < want; i++) spawnFree(true);
        for (const g of gas) g.vy = Math.abs(g.vy) + 1.5;
      } else {
        const want = Math.round(t);
        for (let i = 0; i < want; i++) spawnFree(false);
      }
    }
    smoothN = gas.length;
    evapAcc = 0;
    condAcc = 0;
  }

  /** Bir yerdeki taneciğin o andaki yeri ve yönü (yerinde titreşim ve salınım). */
  const wob = { x: 0, y: 0, z: 0, a: 0, b: 0, c: 0 };
  function wobble(s) {
    const jig = (0.05 + 0.035 * pace(st.T)) * pack.s;
    const w = 1.5 * pace(st.T);
    const t = clock;
    wob.x = s.x + jig * Math.sin(t * w * 1.7 + s.p1) + 0.5 * jig * Math.sin(t * w * 0.9 + s.p2);
    wob.y = s.y + jig * 0.8 * Math.cos(t * w * 1.4 + s.p2);
    wob.z = s.z + jig * Math.sin(t * w * 1.1 + s.p3);
    wob.a = s.a + s.da + 0.26 * Math.sin(t * w * 0.8 + s.p3);
    wob.b = s.b + s.db + 0.26 * Math.cos(t * w * 0.7 + s.p1);
    wob.c = s.c + s.dc + 0.5 * Math.sin(t * w * 0.6 + s.p2);
    return wob;
  }

  function step(dt) {
    if (dt <= 0) return;
    clock += dt;
    const has = N > 0;
    const rate = has ? evapRate(st.sivi, st.T) : 0;
    const tgt = target();
    const closed = st.mode === 'kapali';
    let n = 0;
    for (const g of gas) if (g.phase === 'gas' || g.phase === 'rise') n++;
    // hedefin gerisindeyse buharlaşma öne geçer, ilerisindeyse yoğuşma
    let eBoost = 1;
    let cBoost = 1;
    if (tgt !== null) {
      if (n < tgt - 2) {
        eBoost = 2;
        cBoost = 0.2;
      } else if (n > tgt + 2 && st.frac >= 0.97) {
        // dengenin üstünde buhar varsa (soğutma) yoğuşma öne geçer. Kap yeni kapanmışken (denge kurulurken)
        // bu düzeltme uygulanmaz: buhar yalnızca birikir.
        eBoost = 0.4;
        cBoost = 3;
      }
    }
    evapAcc += rate * eBoost * dt;
    while (evapAcc >= 1) {
      evapAcc -= 1;
      if (gas.length >= MAX_GAS - 2) break;
      evaporate();
    }
    if (closed && has && n > 0) {
      const eq = Math.max(1, eqCount());
      // toplam yoğuşma hızı = buharlaşma hızı × (buhardaki tanecik / dengedeki tanecik)
      condAcc += rate * Math.min(1.6, n / eq) * cBoost * dt;
      let guard = 4;
      while (condAcc >= 1 && guard-- > 0) {
        if (!condenseOne()) break;
        condAcc -= 1;
      }
      if (condAcc > 3) condAcc = 3;
    } else condAcc = 0;

    // ----- sıvıdaki yerler -----
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      if (s.state === HOLE) {
        s.wait += dt;
        if (i >= N) s.state = EMPTY;
        else if (s.wait > REFILL) {
          s.state = FULL; // alttaki tanecik yukarı çıkar
          s.pulse = 0;
        }
      } else if (s.state === FULL && s.pulse < 1) s.pulse = Math.min(1, s.pulse + dt * 2.2);
      if (s.da || s.db || s.dc) {
        const q = Math.exp(-dt * 3.2);
        s.da = Math.abs(s.da) < 0.004 ? 0 : s.da * q;
        s.db = Math.abs(s.db) < 0.004 ? 0 : s.db * q;
        s.dc = Math.abs(s.dc) < 0.004 ? 0 : s.dc * q;
      }
    }

    // ----- buhardaki tanecikler -----
    const v0 = speed();
    const ys = surfaceY() + rb * 0.75;
    const yLid = H - LID_IN - rb * 0.8;
    const Rg = RI - rb * 0.8;
    for (let i = gas.length - 1; i >= 0; i--) {
      const g = gas[i];
      g.age += dt;
      g.a += g.wa * dt;
      g.b += g.wb * dt;
      g.c += g.wc * dt;
      if (!has && g.phase !== 'out') g.phase = 'out'; // kap boşaltıldı
      if (g.phase === 'out') {
        g.s -= dt * 2.6;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        if (g.s <= 0.04) gas.splice(i, 1);
        continue;
      }
      if (g.phase === 'fall') {
        const s = sites[g.site];
        if (!s || s.state !== TAKEN) {
          free(g);
          continue;
        }
        const w = wobble(s);
        const dx = w.x - g.x;
        const dy = w.y - g.y;
        const dz = w.z - g.z;
        const d = Math.hypot(dx, dy, dz);
        const go = Math.max(v0 * 1.15, 4) * dt;
        g.tint = Math.min(g.tint, smooth(0.3, 2.6, d));
        if (d <= go + 0.05) {
          // yerine oturdu: sıvıya katıldı
          s.state = FULL;
          s.pulse = 1;
          // geldiği yönle oturur, sonra yerindeki yöne döner
          s.da = wrap(g.a - (w.a - s.da));
          s.db = wrap(g.b - (w.b - s.db));
          s.dc = wrap(g.c - (w.c - s.dc));
          gas.splice(i, 1);
          continue;
        }
        g.x += (dx / d) * go;
        g.y += (dy / d) * go;
        g.z += (dz / d) * go;
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      if (g.phase === 'rise') {
        g.tint = Math.min(1, g.age / 0.55);
        if (g.age > 0.7) g.phase = 'gas';
      }
      // hızı sıcaklığa uyar
      const sp = Math.hypot(g.vx, g.vy, g.vz) || 1;
      const k = 1 + (v0 / sp - 1) * Math.min(1, dt * 2);
      g.vx *= k;
      g.vy *= k;
      g.vz *= k;
      if (g.y < H + 0.4) {
        // cam duvar
        const rho = Math.hypot(g.x, g.z);
        if (rho > Rg) {
          const nx = g.x / rho;
          const nz = g.z / rho;
          const vr = g.vx * nx + g.vz * nz;
          if (vr > 0) {
            g.vx -= 2 * vr * nx;
            g.vz -= 2 * vr * nz;
          }
          g.x = nx * Rg;
          g.z = nz * Rg;
        }
      }
      if (g.phase === 'gas' && g.y < ys && g.vy < 0) {
        g.vy = -g.vy; // yüzeyden seker
        g.y = ys;
      }
      if (closed) {
        if (g.y > yLid) {
          if (g.y > H + 0.4) {
            g.phase = 'out'; // kapak kapanırken dışarıda kalan uzaklaşır
            continue;
          }
          g.y = yLid;
          if (g.vy > 0) g.vy = -g.vy; // kapaktan döner
        }
      } else {
        g.vy += dt * 2.4; // açık kapta tanecikler yukarı, kabın dışına doğru yol alır
        if (g.y > H + 9 || Math.hypot(g.x, g.z) > 24) gas.splice(i, 1);
      }
    }
    // buhar tanecikleri birbirine çarpınca yön değiştirir (eşit kütleli esnek çarpışma)
    const dmin = rb * 1.5;
    for (let i = 0; i < gas.length; i++) {
      const p = gas[i];
      if (p.phase !== 'gas') continue;
      for (let j = i + 1; j < gas.length; j++) {
        const q = gas[j];
        if (q.phase !== 'gas') continue;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const dz = q.z - p.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > dmin * dmin || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny + (q.vz - p.vz) * nz;
        if (rel >= 0) continue;
        p.vx += rel * nx;
        p.vy += rel * ny;
        p.vz += rel * nz;
        q.vx -= rel * nx;
        q.vy -= rel * ny;
        q.vz -= rel * nz;
      }
    }
    smoothN += (n - smoothN) * Math.min(1, dt * 1.4);
  }

  // ---------- çizim ----------
  const dummy = new T.Object3D();
  const mat = new T.Matrix4();
  const tmpV = new T.Vector3();
  const tmpC = new T.Color();
  const count = { O: 0, H: 0, C: 0 };
  function putMolecule(x, y, z, a, b, c, scale, tint) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(a, b, c);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    for (const at of template) {
      const m = batch[at.el];
      const i = count[at.el];
      if (i >= CAP[at.el]) continue;
      tmpV.set(at.x, at.y, at.z).applyMatrix4(dummy.matrix);
      mat.makeScale(at.r * scale, at.r * scale, at.r * scale);
      mat.setPosition(tmpV);
      m.setMatrixAt(i, mat);
      m.setColorAt(i, tint <= 0 ? tone.liq[at.el] : tint >= 1 ? tone.gas[at.el] : tmpC.copy(tone.liq[at.el]).lerp(tone.gas[at.el], tint));
      count[at.el] = i + 1;
    }
  }
  function paint() {
    count.O = count.H = count.C = 0;
    // sıvının tam ortasında kalan, hiçbir açıdan görünmeyen tanecikler çizilmez: üst iki sıra, dıştaki iki halka ve üstü açık olanlar çizilir
    const topL = N > 0 ? sites[N - 1].layer : 0;
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      if (s.state !== FULL) continue;
      if (!s.rim && s.layer < topL - 1 && covered(s)) continue;
      const w = wobble(s);
      const k = s.pulse;
      putMolecule(w.x, w.y - (1 - k) * pack.h * 0.8, w.z, w.a, w.b, w.c, 0.5 + 0.5 * k, 0);
    }
    for (const g of gas) putMolecule(g.x, g.y, g.z, g.a, g.b, g.c, g.s, g.tint);
    for (const el of ['O', 'H', 'C']) {
      const m = batch[el];
      m.count = count[el];
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
    // kapak: kabın ağzından yukarı kalkar ve görünümden çıkar
    const up = smooth(0, 0.3, st.lid);
    lid.visible = up < 0.995;
    lid.position.y = up * 15;
  }

  // ---------- doku ve ekrandaki yuvarlak yüzey ----------
  const floatOk = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const rt = new T.WebGLRenderTarget(256, 256, { type: floatOk ? T.HalfFloatType : T.UnsignedByteType, samples: cheap ? 0 : 4, depthBuffer: true });
  const quadU = { map: { value: rt.texture }, uC: { value: new T.Vector2() }, uS: { value: new T.Vector2(0.2, 0.2) }, uK: { value: 0 }, uRim: { value: new T.Color(0xffffff) } };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: quadU,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `uniform vec2 uC,uS;uniform float uK;varying vec2 q;void main(){q=position.xy;gl_Position=vec4(uC+position.xy*uS*(.86+.14*uK),0.,1.);}`,
      fragmentShader: `
        uniform sampler2D map; uniform float uK; uniform vec3 uRim; varying vec2 q;
        void main(){
          float r=length(q), aa=fwidth(r)*1.2;
          float inside=1.-smoothstep(1.-aa,1.,r);
          vec3 c=texture2D(map,q*.5+.5).rgb;
          // büyütecin camı: kenarda ince bir iç gölge, üstte hafif ışık
          c*=1.-.22*smoothstep(.86,1.,r);
          c+=uRim*.06*smoothstep(.88,.98,r)*smoothstep(-.2,.9,q.y);
          gl_FragColor=vec4(c,inside*uK);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  quad.frustumCulled = false;
  quad.renderOrder = 999;
  quad.visible = false;
  ctx.scene.add(quad);

  // ---------- DOM: dokunma alanı ve çelik halka, başlık, hız çubukları; düzenekle merceği birleştiren ışık konisi ----------
  const el = document.createElement('div');
  el.id = 'lens';
  el.hidden = true;
  el.innerHTML =
    '<div class="ln-glass" tabindex="0" role="img"></div>' +
    '<div class="ln-card glass"><b class="ln-name"></b>' +
    '<div class="ln-rate" data-k="e"><span></span><i><u></u></i></div>' +
    '<div class="ln-rate" data-k="c"><span></span><i><u></u></i></div>' +
    '<div class="ln-eq" hidden></div>' +
    '<small class="ln-note"></small></div>';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('id', 'lens-link');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<path/>';
  svg.style.display = 'none';
  host.insertBefore(svg, host.querySelector('.labels'));
  host.insertBefore(el, host.querySelector('#topbar'));
  const glass = el.querySelector('.ln-glass');
  const nameEl = el.querySelector('.ln-name');
  const noteEl = el.querySelector('.ln-note');
  const eqEl = el.querySelector('.ln-eq');
  const barE = el.querySelector('[data-k=e] u');
  const barC = el.querySelector('[data-k=c] u');
  const rowC = el.querySelector('[data-k=c]');
  const labE = el.querySelector('[data-k=e] span');
  const labC = el.querySelector('[data-k=c] span');
  const linkPath = svg.querySelector('path');

  // merceğin kendi bakışı: sürükleyince kabın çevresinde döner, yakınlaşınca sıvının yüzeyine odaklanır
  const HOME = { yaw: 0.16, pitch: 0.055, zoom: 1 };
  const view = { ...HOME };
  const Z0 = 0.8;
  const Z1 = 3.2;
  const P0 = 0.02;
  const P1 = 1.15;
  function placeCam() {
    const d = 91 / view.zoom;
    const f = smooth(1, 2.4, view.zoom);
    const mid = (H + 1.2) / 2 - 0.2;
    const ty = mid + (Math.min(H - 6, surfaceY() + 2.2) - mid) * f;
    cam.position.set(d * Math.sin(view.yaw) * Math.cos(view.pitch), ty + d * Math.sin(view.pitch), d * Math.cos(view.yaw) * Math.cos(view.pitch));
    cam.lookAt(0, ty, 0);
  }
  placeCam();
  const pts = new Map();
  let pinch = 0;
  glass.addEventListener('pointerdown', (e) => {
    glass.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = 0;
    e.stopPropagation();
  });
  glass.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0];
    const dy = e.clientY - p[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2) {
      const [a, b] = [...pts.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) view.zoom = Math.max(Z0, Math.min(Z1, view.zoom * (dist / pinch)));
      pinch = dist;
    } else {
      view.yaw -= dx * 0.011;
      view.pitch = Math.max(P0, Math.min(P1, view.pitch + dy * 0.009));
    }
    placeCam();
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    pinch = 0;
  };
  glass.addEventListener('pointerup', up);
  glass.addEventListener('pointercancel', up);
  glass.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom = Math.max(Z0, Math.min(Z1, view.zoom * Math.exp(-e.deltaY * 0.0012)));
      placeCam();
    },
    { passive: false },
  );
  glass.addEventListener('dblclick', () => {
    Object.assign(view, HOME);
    placeCam();
  });
  glass.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.12, 0, 1], ArrowRight: [0.12, 0, 1], ArrowUp: [0, 0.1, 1], ArrowDown: [0, -0.1, 1], '+': [0, 0, 1.15], '=': [0, 0, 1.15], '-': [0, 0, 1 / 1.15] }[e.key];
    if (!k) return;
    e.preventDefault();
    e.stopPropagation();
    view.yaw += k[0];
    view.pitch = Math.max(P0, Math.min(P1, view.pitch + k[1]));
    view.zoom = Math.max(Z0, Math.min(Z1, view.zoom * k[2]));
    placeCam();
  });

  // ---------- yerleşim ----------
  let open = false;
  let fits = true; // serbest alan merceğe yetiyor mu
  let k = 0; // açılma oranı (0..1)
  let box = { cx: 0, cy: 0, r: 80 };
  let texts = { ad: '', e: 'Buharlaşma', c: 'Yoğuşma', not: '', denge: '' };
  const anchor = new T.Vector3();
  let anchorFn = null;
  let capSide = null; // mercek açıkken altyazının sağdan bırakacağı pay (px); çakışma yoksa null
  let capShown = '';
  /** Altyazının yazı boyu (px): ekranla birlikte değişir (oyun.css, #caption). Pencere boyutu değişince yeniden okunur. */
  let capFs = { key: '', px: 15.5 };
  function capFont() {
    const key = `${window.innerWidth}x${window.innerHeight}`;
    if (capFs.key !== key) {
      const c = document.getElementById('caption');
      capFs = { key, px: (c && parseFloat(getComputedStyle(c).fontSize)) || 15.5 };
    }
    return capFs.px;
  }
  /** Altyazının payı yalnızca mercek görünürken geçerlidir. */
  function paintCapSide() {
    const val = open && fits && capSide ? `${capSide}px` : '';
    if (val === capShown) return;
    capShown = val;
    if (val) host.style.setProperty('--cap-in', val);
    else host.style.removeProperty('--cap-in');
  }
  function layout() {
    const v = ctx.view;
    if (!v || !v.W) return;
    const w = v.x1 - v.x0;
    const h = v.y1 - v.y0;
    // kart alana göre sadeleşir: tam (ad, hızlar, denge yazısı, not) · orta (not yok) · dar (yalnızca hızlar ve denge
    // yazısı) · yalın (kart yok, yalnızca mercek)
    const cap = Math.min(270, w * 0.215);
    const fit = (cardH) => Math.round(Math.min(cap, (h - cardH - 26) / 2));
    let cardH = 136;
    let r = fit(cardH);
    let kind = 'full';
    if (h < 440 || 2 * r < 250) {
      kind = 'mid';
      cardH = 100;
      r = fit(cardH);
    }
    if (h < 300 || r < 60) {
      kind = 'compact';
      cardH = 76;
      r = fit(cardH);
    }
    if (r < 52) {
      kind = 'bare';
      cardH = 0;
      r = Math.round(Math.min(cap, (h - 22) / 2));
    }
    for (const c of ['mid', 'compact', 'bare']) el.classList.toggle(c, kind === c);
    // alan merceğe yetmiyorsa (panel büyütülmüşken) mercek geçici olarak gizlenir
    fits = r >= 40 && w >= 150;
    r = Math.max(40, r);
    el.classList.toggle('on', open && fits);
    // serbest alanın sağ yanında, düşeyde ortanın biraz üstünde; kartıyla birlikte alanın içinde kalır
    const cx = Math.round(v.x1 - r - Math.max(14, w * 0.035));
    const cy = Math.round(Math.min(v.y0 + Math.max(r + 12, (h - cardH) * 0.42), v.y1 - cardH - 16 - r));
    box = { cx, cy, r };
    capSide = null;
    if (fits) {
      // Altyazı sahnenin altındayken (geniş düzen) merceğin kartına değecekse, altyazı merceğin soluna sığacak kadar
      // daralır. Ölçü: kartın en uzun hâli ile en uzun cümlenin altyazısı (satır sayısı yazı boyundan ve enden kestirilir).
      const small = v.W <= 520 || v.H <= 520;
      const fs = capFont();
      const lh = fs * (small ? 1.3 : 1.36);
      const inner = Math.max(80, Math.min(41 * fs, w - 20) - (small ? 20 : fs * 1.8));
      const rows = Math.max(2, Math.min(5, Math.ceil((CAP_CHARS * CAP_EM * fs) / inner)));
      const capTop = v.y1 - 10 - (lh * rows + (small ? 11 : fs * 0.97));
      const bottom = cy + r + (cardH ? cardH - 3 : 0);
      // kart mercekten geniş olabilir (en az 150 px, sağa yaslı)
      const left = cardH ? Math.min(cx - r, cx + r - 150) : cx - r;
      const room = left - v.x0 - 30;
      if (bottom > capTop - 6 && room >= Math.max(220, fs * 14)) capSide = Math.round(v.x1 - left + 10);
    }
    paintCapSide();
    el.style.left = `${cx - r}px`;
    el.style.top = `${cy - r}px`;
    el.style.setProperty('--d', `${2 * r}px`);
    const px = Math.min(800, Math.round(2 * r * renderer.getPixelRatio()));
    if (rt.width !== px) rt.setSize(px, px);
    quadU.uC.value.set((cx / v.W) * 2 - 1, 1 - (cy / v.H) * 2);
    quadU.uS.value.set((2 * r) / v.W, (2 * r) / v.H);
  }
  ctx.onResize.push(layout);

  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  function paintTheme(name) {
    const P = PALETTES[name].lens;
    const g = bgCanvas.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, hex(P.top));
    gr.addColorStop(1, hex(P.bottom));
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 128);
    bgTex.needsUpdate = true;
    for (const ph of ['liq', 'gas']) for (const e of ['O', 'H', 'C']) tone[ph][e].set(P[ph][e]);
    glassU.tint.value.set(P.wall);
    glassU.edge.value = P.wallK;
    glassU.gain.value = P.glassGain;
    lidMat.color.set(P.lid);
    shadeMat.opacity = P.shade;
    deskMat.color.set(assets.color ? P.desk : P.deskFlat);
    scene.environmentIntensity = P.env;
    hemi.intensity = P.hemi;
    k1.intensity = P.key;
    quadU.uRim.value.set(P.rim);
  }
  paintTheme(themeName);
  buildTemplate(st.sivi);
  buildSites();
  snap();

  const sv = new T.Vector3();
  let since = 1;
  const api = {
    el,
    isOpen: () => open,
    /** Merceği açar ya da kapatır. anchorOf(v): merceğin baktığı dünya noktasını v'ye yazar. */
    setOpen(on, anchorOf = null, instant = false) {
      open = !!on;
      if (anchorOf) anchorFn = anchorOf;
      if (open) {
        el.hidden = false;
        layout();
      }
      if (instant) k = open ? 1 : 0;
      el.classList.toggle('on', open);
      paintCapSide();
    },
    /** Yazılar: { ad, e, c, not, denge, aria }. */
    setTexts(t) {
      Object.assign(texts, t);
      nameEl.innerHTML = texts.ad;
      labE.textContent = texts.e;
      labC.textContent = texts.c;
      noteEl.textContent = texts.not || '';
      noteEl.hidden = !texts.not;
      eqEl.innerHTML = texts.denge || '';
      if (texts.aria) glass.setAttribute('aria-label', texts.aria);
    },
    /**
     * Durum: { sivi, T, mode: 'acik' | 'kapali', frac: dengeye yaklaşma oranı, ml: sıvı miktarı,
     * lid: kapağın yeri (0 kabın ağzında), evap: sıvı buharlaşarak mı azalıyor }.
     */
    set(next) {
      const sivi = next.sivi && next.sivi !== st.sivi;
      Object.assign(st, next);
      if (sivi) {
        buildTemplate(st.sivi);
        buildSites();
        snap();
        return;
      }
      const n = countFor(st.ml);
      if (n !== N) setCount(n, !!st.evap && st.mode !== 'kapali');
    },
    snap,
    state: st,
    /** Buhardaki tanecik sayısı ve iki hızın 0..1 arası değeri. */
    rates() {
      const has = N > 0;
      const e = has ? evapRate(st.sivi, st.T) / RATE_MAX : 0;
      const eq = Math.max(1, eqCount());
      const c = st.mode === 'kapali' && has ? e * Math.min(1, smoothN / eq) : 0;
      return { e, c, n: gas.length, eq: eqCount() };
    },
    /** Dengede mi (iki hız eşit): kapalı kapta buhardaki tanecik sayısı denge sayısına ulaştıysa. */
    atEquilibrium: () => eqOn,
    resetView() {
      Object.assign(view, HOME);
      placeCam();
    },
    view,
    setTheme: paintTheme,
    /** Her karede. dt: canlandırmanın ilerlediği süre (oynatıcı durmuşsa 0); real: geçen gerçek süre. */
    update(dt, real = dt) {
      const goal = open && fits ? 1 : 0;
      if (goal && el.hidden) el.hidden = false;
      if (k !== goal) {
        k += Math.sign(goal - k) * Math.min(Math.abs(goal - k), real * 4.2);
        if (k <= 0.001 && !goal) el.hidden = true;
      }
      el.classList.toggle('on', open && fits);
      quad.visible = k > 0.001;
      quadU.uK.value = k * k * (3 - 2 * k);
      svg.style.display = quad.visible ? '' : 'none';
      if (!quad.visible) return;
      step(dt);
      // ışık konisi: düzenekteki noktadan merceğin iki teğet noktasına (her karede; kamera dönerken de yerinde kalır)
      if (anchorFn) {
        anchorFn(anchor);
        sv.copy(anchor).project(ctx.camera);
        const x = ((sv.x + 1) / 2) * ctx.view.W;
        const y = ((1 - sv.y) / 2) * ctx.view.H;
        const R = box.r * 1.035;
        const dx = x - box.cx;
        const dy = y - box.cy;
        const d = Math.hypot(dx, dy);
        if (d > R + 14) {
          const th = Math.atan2(dy, dx);
          const ph = Math.acos(R / d);
          const ax = box.cx + R * Math.cos(th + ph);
          const ay = box.cy + R * Math.sin(th + ph);
          const bx = box.cx + R * Math.cos(th - ph);
          const by = box.cy + R * Math.sin(th - ph);
          // kenarlar içe doğru hafifçe eğridir (özgün videodaki koni gibi)
          const mx = box.cx + (dx / d) * (R + (d - R) * 0.52);
          const my = box.cy + (dy / d) * (R + (d - R) * 0.52);
          const c1x = (x + ax) / 2 + (mx - (x + ax) / 2) * 0.42;
          const c1y = (y + ay) / 2 + (my - (y + ay) / 2) * 0.42;
          const c2x = (x + bx) / 2 + (mx - (x + bx) / 2) * 0.42;
          const c2y = (y + by) / 2 + (my - (y + by) / 2) * 0.42;
          linkPath.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}Q${c1x.toFixed(1)} ${c1y.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 0 ${bx.toFixed(1)} ${by.toFixed(1)}Q${c2x.toFixed(1)} ${c2y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`);
          svg.style.opacity = String(k);
        } else svg.style.opacity = '0';
      }
      // tanecik görünümü saniyede en çok 30 kez çizilir (60 karede iki karede bir); açılıp kapanırken her karede
      since += real;
      if (since < 0.03 && k === 1) return;
      since = 0;
      placeCam();
      paint();
      const r = api.rates();
      barE.style.transform = `scaleX(${Math.max(0.02, r.e).toFixed(3)})`;
      barC.style.transform = `scaleX(${Math.max(0.0, r.c).toFixed(3)})`;
      rowC.classList.toggle('off', st.mode !== 'kapali');
      // denge yazısı: iki hız eşitlenince görünür (küçük oynamalarla yanıp sönmesin diye iki eşik)
      const ratio = r.e > 0 ? r.c / r.e : 0;
      if (!eqOn && ratio >= 0.95) eqOn = true;
      else if (eqOn && ratio < 0.84) eqOn = false;
      const show = eqOn && !!texts.denge;
      if (eqEl.hidden === show) eqEl.hidden = !show;
      // doku
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
    },
    layout,
    /** Merceğin ekrandaki yeri: { cx, cy, r } (piksel). */
    box: () => box,
    /** Serbest alan merceğe yetiyor mu (yetmiyorsa mercek gizlidir). */
    fits: () => fits,
    /** Sınama için: tanecik sayıları. */
    counts: () => {
      let liq = 0;
      let hole = 0;
      for (const s of sites) {
        if (s.state === FULL) liq++;
        else if (s.state === HOLE || s.state === TAKEN) hole++;
      }
      return { sivi: liq, olagan: N, bosluk: hole, buhar: gas.length, yukselen: gas.filter((g) => g.phase === 'rise').length, inen: gas.filter((g) => g.phase === 'fall').length };
    },
    /** Sınama için: sıra sayıları ve ölçüler. */
    info: () => ({ rb, perLayer: layerCnt.slice(), N, surface: surfaceY(), H, RI, rO: R_AT.O }),
    reseed(seed) {
      rand = rng(seed);
    },
  };
  return api;
}
