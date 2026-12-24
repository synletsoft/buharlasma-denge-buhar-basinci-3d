// Deney düzeneği (kaynak paketteki duzenek.js; oyunun modül düzenine taşındı): dereceli cam kap, kapak, termometre
// ve cıvalı U borulu manometre. Model birimi kabın dış yarıçapıdır; düzenek sıranın üstünde, x = OFF_X'te durur.
// Pakette iki sabit durum vardı (açık, kapalı); burada düzenek sürekli bir duruşla (pose) sürülür:
//   ml    sıvının hacmi (0–500; 0'da kap boştur)        T    termometrenin gösterdiği sıcaklık (°C)
//   dh    manometrenin iki kolu arasındaki fark (model birimi; sol kol yükselir, sağ kol alçalır)
//   lid   kapağın yeri: 0 kabın ağzında, 1 sıranın üstünde (arada kalkar, yana gider, iner)
//   man   manometre takılı mı (0 / 1)                    beads  kabın iç yüzeyindeki yoğuşma damlaları (0–1)
// Kapak kalkınca termometre kabın kenarına yaslanır (pakette açık kaptaki duruş).
import { columnOf, levelOf } from '../data/buhar.js';
import { vesselOptics } from './optik.js';

export const OFF_X = 0.26;
/** Kapağın sıradaki yeri (düzeneğin kendi eksenlerinde) ve taşınırken çıktığı yükseklik. */
const LID_REST = { x: 2.2, y: -2.136, z: 0.75 };
const LID_HIGH = 1.3;
/** Manometrenin kolları (düzeneğin kendi eksenlerinde): sol kol havaya açık, sağ kol kaba bağlı. */
export const ARM = { A: -1.92, B: -1.48, base: 0.44, mid: 1.03 };

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createApparatus(T, assets, { cheap = false } = {}) {
  const TAU = 2 * Math.PI;
  const V = T.Vector3;
  const root = new T.Group();
  root.name = 'deney';
  root.position.x = OFF_X;
  const part = (parent, name, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const mesh = (parent, name, geo, mat, x = 0, y = 0, z = 0, order = 0) => {
    const m = new T.Mesh(geo, mat);
    m.name = name;
    m.position.set(x, y, z);
    m.renderOrder = order;
    parent.add(m);
    return m;
  };
  const metal = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const soft = (color, opacity) => new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  const graph = metal(0x272c33, 0.51, 0.11);
  const rubber = metal(0x0b0e12, 0.68, 0.02);
  const silver = metal(0xcdd5df, 0.289, 0.8);
  const liquid = metal(0x3a464f, 0.144, 0.93);
  const liquidEdge = metal(0xe2dfd7, 0.16, 0.95);
  const engrave = soft(0xf3ffff, 0.86);
  const glint = soft(0xedffff, 0.68);
  const cylinder = (p, n, r, h, m, y = 0, x = 0, z = 0, o = 0, segments = 48, open = false) => mesh(p, n, new T.CylinderGeometry(r, r, h, segments, 1, open), m, x, y, z, o);
  const ring = (p, n, r, t, m, y, x = 0, z = 0, o = 0) => {
    const m1 = mesh(p, n, new T.TorusGeometry(r, t, 12, r > 0.5 ? 128 : 40), m, x, y, z, o);
    m1.rotation.x = Math.PI / 2;
    return m1;
  };
  const sph = (p, n, r, m, x, y, z, o = 0) => mesh(p, n, new T.SphereGeometry(r, 32, 20), m, x, y, z, o);
  const pipe = (p, n, path, r, m, o) => mesh(p, n, new T.TubeGeometry(path, 100, r, 28, false), m, 0, 0, 0, o);

  const optics = vesselOptics(T, assets);
  const U = optics.uniforms;
  const { tube, back } = optics;

  // ---------- cam kap ----------
  const cup = part(root, 'cam-kap');
  const hull = new T.CylinderGeometry(1, 1, 2.22, cheap ? 96 : 192, 1, false);
  const shell = mesh(cup, 'cam-su-hava', hull, optics.shell, 0, 1.112, 0, 6);
  const lip = part(cup, 'ağız');
  ring(lip, 'alevde-yuvarlanmış-kenar', 0.99, 0.03, tube, 2.225, 0, 0, 9);
  ring(lip, 'iç-ışık', 0.97, 0.005, glint, 2.243, 0, 0, 10);
  ring(lip, 'dış-dudak', 1.012, 0.004, soft(0x243746, 0.69), 2.213, 0, 0, 9);
  // Porselen boya baskısı silindire sarılıdır: 25 mL'de bir çizgi, 100 mL'de bir sayı.
  const marks = part(cup, 'hacim-ölçeği');
  const scale = document.createElement('canvas');
  scale.width = 448;
  scale.height = 1536;
  const pen = scale.getContext('2d');
  pen.strokeStyle = pen.fillStyle = 'white';
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  pen.font = '500 68px Arial, sans-serif';
  pen.shadowColor = 'rgba(15,46,64,.30)';
  pen.shadowBlur = 3;
  pen.shadowOffsetY = 2;
  for (let j = 0; j <= 20; j++) {
    const y = 1455 - j * 65;
    const long = j % 4 === 0;
    pen.lineWidth = long ? 11 : 6;
    pen.beginPath();
    pen.moveTo(42, y);
    pen.lineTo(long ? 197 : j % 2 === 0 ? 143 : 103, y);
    pen.stroke();
    if (long && j > 0) pen.fillText(String(j * 25), 228, y + 1);
  }
  pen.font = '600 60px Arial, sans-serif';
  pen.fillText('mL', 220, 73);
  const print = new T.CanvasTexture(scale);
  print.colorSpace = T.SRGBColorSpace;
  print.anisotropy = 8;
  engrave.map = print;
  engrave.opacity = 0.9;
  engrave.side = T.FrontSide;
  mesh(marks, 'hacim-çizgileri', new T.CylinderGeometry(1.003, 1.003, 1.976, 40, 1, true, -0.785, 0.568), engrave, 0, 0.984, 0, 11);

  // ---------- termometre ----------
  const thermo = part(root, 'termometre', 0, 0.211, 0);
  const red = metal(0xf40924, 0.17, 0.21);
  red.emissive.set(0x610106);
  const ceramic = metal(0xfaf6ef, 0.29, 0.08);
  const ink = metal(0x142237, 0.42, 0.05);
  const bulb = sph(thermo, 'hazne', 0.068, red, 0, 0, 0);
  bulb.scale.y = 1.4;
  sph(thermo, 'hazne-camı', 0.075, tube, 0, 0, 0, 2.9).scale.y = 1.4;
  cylinder(thermo, 'ölçek-zemini', 0.036, 2.92, ceramic, 1.525, 0, -0.009, 0, 28);
  cylinder(thermo, 'koruyucu-cam', 0.058, 2.948, tube, 1.524, 0, 0, 3, 40, true);
  const columnInk = cylinder(thermo, 'kırmızı-sütun', 0.017, 1, red, 0.6, 0, 0.038, 0, 20);
  for (let j = 0; j <= 62; j++) {
    const long = j % 5 === 0;
    mesh(thermo, 'çizgi-' + j, new T.BoxGeometry(long ? 0.033 : 0.017, long ? 0.008 : 0.005, 0.004), ink, long ? -0.031 : -0.036, 0.19 + j * 0.044, 0.027);
  }
  cylinder(thermo, 'başlık', 0.059, 0.071, graph, 2.997);
  const tip = sph(thermo, 'uç', 0.059, graph, 0, 3.03, 0);
  tip.scale.y = 0.55;
  ring(thermo, 'uç-bileziği', 0.056, 0.005, silver, 2.965);

  // ---------- kapak: ince kabartmalı, preslenmiş contalı; kabın ağzına oturur ----------
  const lid = part(root, 'sızdırmaz-kapak');
  const granules = document.createElement('canvas');
  granules.width = granules.height = 512;
  const gc = granules.getContext('2d');
  const grain = gc.createImageData(512, 512);
  let seed = 751921;
  for (let k = 0; k < grain.data.length; k += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain.data[k] = grain.data[k + 1] = grain.data[k + 2] = 150 + (seed >>> 24) * 0.4;
    grain.data[k + 3] = 255;
  }
  gc.putImageData(grain, 0, 0);
  const texture = new T.CanvasTexture(granules);
  const nylon = metal(0x172330, 0.485, 0.3);
  nylon.bumpMap = texture;
  nylon.bumpScale = 0.0043;
  nylon.roughnessMap = texture;
  cylinder(lid, 'alt-conta', 0.974, 0.079, rubber, 2.175, 0, 0, 0, 112);
  cylinder(lid, 'çelik-çember', 1.063, 0.031, silver, 2.246, 0, 0, 0, 160);
  ring(lid, 'çember-altı', 1.054, 0.011, rubber, 2.226);
  ring(lid, 'kenar-pahı', 1.04, 0.026, nylon, 2.342);
  const flank = new T.CylinderGeometry(1.063, 1.063, 0.091, 576, 1, true);
  const vertex = flank.attributes.position;
  for (let k = 0; k < vertex.count; k++) {
    const f = (k % 577) % 4 < 2 ? 1 : 0.993;
    vertex.setXYZ(k, vertex.getX(k) * f, vertex.getY(k), vertex.getZ(k) * f);
  }
  flank.computeVertexNormals();
  mesh(lid, 'tırtıklı-tutuş', flank, metal(0x435261, 0.379, 0.37), 0, 2.303, 0);
  cylinder(lid, 'grafit', 1.044, 0.126, graph, 2.292, 0, 0, 0, 128);
  cylinder(lid, 'üst-yüzey', 1.038, 0.021, nylon, 2.356, 0, 0, 0, 160);
  ring(lid, 'grafit-pah', 1.044, 0.005, silver, 2.366);
  ring(lid, 'üst-oluk', 0.956, 0.006, rubber, 2.365);
  ring(lid, 'kalıp-izi', 0.945, 0.003, graph, 2.367);
  ring(lid, 'sensör-contası', 0.111, 0.025, rubber, 2.38);
  cylinder(lid, 'tapa', 0.107, 0.083, graph, 2.396);
  cylinder(lid, 'sıkma-bileziği', 0.109, 0.019, silver, 2.419);
  ring(lid, 'iç-conta', 0.076, 0.017, rubber, 2.438);
  // tapanın ortasındaki termometre geçişi: kapak sıradayken koyu bir delik olarak görünür
  cylinder(lid, 'geçiş', 0.058, 0.004, rubber, 2.4395, 0, 0, 0, 24);
  // termometrenin kapaktaki yakın temas gölgesi (kapak kabın ağzındayken)
  const occl = document.createElement('canvas');
  occl.width = occl.height = 128;
  const oc = occl.getContext('2d');
  const grad = oc.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(5,9,20,.84)');
  grad.addColorStop(0.42, 'rgba(5,9,20,.48)');
  grad.addColorStop(1, 'rgba(5,9,20,0)');
  oc.fillStyle = grad;
  oc.fillRect(0, 0, 128, 128);
  const contact = soft(0x101a2a, 0.66);
  contact.map = new T.CanvasTexture(occl);
  const sensorShade = mesh(lid, 'sensör-gölgesi', new T.PlaneGeometry(0.55, 0.49), contact, 0.031, 2.368, -0.006, -1);
  sensorShade.rotation.x = -Math.PI / 2;
  const thinShadow = mesh(lid, 'çubuk-gölgesi', new T.PlaneGeometry(0.77, 0.154), contact, 0.278, 2.369, -0.15, -1);
  thinShadow.rotation.order = 'YXZ';
  thinShadow.rotation.set(-Math.PI / 2, 0.49, 0);
  // kapak sıradayken altındaki yumuşak temas gölgesi
  const restMat = soft(0x2a2126, 0.5);
  restMat.map = contact.map;
  const restShade = mesh(lid, 'sıra-gölgesi', new T.PlaneGeometry(2.9, 2.75), restMat, 0.07, 2.139, -0.05, -3);
  restShade.rotation.x = -Math.PI / 2;

  // ---------- yoğuşma damlaları: kabın iç yüzeyinde, her biri kendi yerel normaliyle ışık alır ----------
  const beads = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { amount: { value: 0 } },
      vertexShader: `
      uniform float amount;
      varying vec2 q;
      varying float visibleSide;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position.xy*amount,0.,1.);
        vec3 N=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        visibleSide=smoothstep(.08,.86,dot(N,normalize(-p.xyz)))*amount;
        q=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 q;
      varying float visibleSide;
      void main(){
        vec2 p=q*vec2(1.+.1*q.y,1.);
        float r=dot(p,p),aa=max(.03,fwidth(r)*.5);
        float fade=1.-smoothstep(.86-aa,.86+aa,r);
        float glint=exp(-20.*dot(p-vec2(-.32,.41),p-vec2(-.32,.41)));
        float gleam=exp(-6.*dot(p-vec2(.20,-.68),p-vec2(.20,-.68)));
        float edge=smoothstep(.3,.94,r);
        vec3 c=mix(vec3(.04,.18,.25),vec3(.96,1.,1.),clamp(glint*1.76+gleam*1.17,0.,1.));
        gl_FragColor=vec4(c,(.12+.47*edge+.63*glint+.45*gleam)*fade*visibleSide);
      }`,
    }),
    186,
  );
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const bead = new T.Object3D();
  for (let k = 0; k < beads.count; k++) {
    const a = TAU * random();
    const zone = 0.42 + 0.49 * Math.abs(Math.sin(a * 3.2 + 1.1));
    const size = 0.004 + 0.019 * Math.pow(random(), 3.9);
    bead.position.set(0.96 * Math.sin(a), 2.105 - zone * Math.pow(random(), 1.9), 0.96 * Math.cos(a));
    bead.rotation.y = a;
    bead.scale.set(size, size * (1.02 + random() * 0.31), 1);
    bead.updateMatrix();
    beads.setMatrixAt(k, bead.matrix);
  }
  beads.name = 'yoğuşma';
  beads.renderOrder = 8;
  root.add(beads);

  // ---------- manometre ----------
  const man = part(root, 'manometre');
  const { A, B, base } = ARM;
  const r = (B - A) / 2;
  const path = new T.CurvePath();
  const line = (x, y, x2, y2) => path.add(new T.LineCurve3(new V(x, y, 0), new V(x2, y2, 0)));
  line(A, 1.99, A, base);
  path.add(new T.CubicBezierCurve3(new V(A, base, 0), new V(A, base - r * 0.552, 0), new V(A + r * 0.448, base - r, 0), new V(A + r, base - r, 0)));
  path.add(new T.CubicBezierCurve3(new V(B - r, base - r, 0), new V(B - r * 0.448, base - r, 0), new V(B, base - r * 0.552, 0), new V(B, base, 0)));
  line(B, base, B, 1.514);
  path.add(new T.CubicBezierCurve3(new V(B, 1.514, 0), new V(B, 1.607, 0), new V(B + 0.075, 1.682, 0), new V(B + 0.168, 1.682, 0)));
  line(B + 0.168, 1.682, -0.963, 1.682);
  const outer = pipe(man, 'cam-boru', path, 0.082, tube, 4);
  const inner = pipe(man, 'cam-boru-iç', path, 0.067, back, 1);
  cylinder(man, 'referans-ağzı', 0.091, 0.073, graph, 2, A, 0, 0, 56, true);
  ring(man, 'ağız-çeperi', 0.079, 0.012, graph, 2.037, A);
  ring(man, 'iç-cam', 0.066, 0.004, silver, 2.032, A);
  cylinder(man, 'lümen', 0.066, 0.002, rubber, 2.022, A);
  ring(man, 'referans-çemberi', 0.09, 0.007, silver, 1.966, A);
  const bend = mesh(man, 'U-sıvısı', new T.TorusGeometry(r, 0.061, 24, 48, Math.PI), liquid, A + r, base, 0);
  bend.rotation.z = Math.PI;
  const levels = [A, B].map((x, i) => ({
    col: cylinder(man, i ? 'sağ' : 'sol', 0.061, 1, liquid, 0, x),
    cap: sph(man, 'seviye', 0.061, liquidEdge, x, 0, 0),
  }));
  // kolların çevresindeki ince çizgiler seviye farkını izlemeyi kolaylaştırır
  const dashesMat = soft(0xf2ffff, 0.87);
  dashesMat.side = T.FrontSide;
  for (let j = -9; j <= 9; j++) {
    for (const x of [A, B]) {
      const long = j % 5 === 0;
      const sgn = x === A ? -1 : 1;
      const a = long ? 1.32 : 0.82;
      mesh(man, 'taksimat', new T.CylinderGeometry(0.0826, 0.0826, long ? 0.009 : 0.0055, 12, 1, true, sgn * 0.82 + 0.18 - a / 2, a), dashesMat, x, 1.03 + j * 0.052, 0, 11);
    }
  }
  const ferrule = part(man, 'basınç-girişi', -1.013, 1.682, 0);
  ferrule.rotation.z = Math.PI / 2;
  cylinder(ferrule, 'ara-conta', 0.141, 0.078, rubber, -0.014);
  ring(ferrule, 'flanş', 0.134, 0.012, graph, 0.013);
  cylinder(ferrule, 'rakor', 0.119, 0.089, silver, 0.067);
  cylinder(ferrule, 'altıgen-somun', 0.142, 0.061, silver, 0.062, 0, 0, 0, 6);
  cylinder(ferrule, 'koruyucu', 0.093, 0.036, graph, 0.116);
  ring(ferrule, 'birleşim', 0.097, 0.009, silver, 0.122);
  // İşaretler malzeme başına tek çizim çağrısında birleştirilir.
  function collect(parent, material, name) {
    const pieces = parent.children.filter((m) => m.material === material);
    if (!pieces.length) return null;
    const arrays = [];
    for (const m of pieces) {
      m.updateMatrix();
      const g = m.geometry.toNonIndexed().applyMatrix4(m.matrix);
      arrays.push(...g.attributes.position.array);
      g.dispose();
      m.geometry.dispose();
      parent.remove(m);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(arrays, 3));
    geometry.computeVertexNormals();
    return mesh(parent, name, geometry, material, 0, 0, 0, material.transparent ? 11 : 0);
  }
  collect(thermo, ink, 'sıcaklık-çizgileri');
  const dashes = collect(man, dashesMat, 'manometre-çizgileri');

  // ---------- Δh ölçüsü: sol kolun yanında ince bir ayraç, sağ kolun seviyesinden gelen kılavuz çizgi ----------
  const gauge = part(man, 'ölçü');
  const rule = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
  const BX = A - 0.3; // ayracın dikey çizgisi
  const bar = (name) => mesh(gauge, name, new T.BoxGeometry(1, 1, 0.012), rule, 0, 0, 0, 12);
  const gV = bar('dikey');
  const gT = bar('üst');
  const gB = bar('alt');
  const guide = part(gauge, 'kılavuz');
  for (let i = 0; i < 7; i++) mesh(guide, 'nokta', new T.BoxGeometry(0.034, 0.012, 0.012), rule, A + 0.12 + i * 0.047, 0, 0, 12);
  gauge.visible = false;

  // ---------- manometrenin kabın arkasından görünmesi (paketteki yöntem) ----------
  // Kamera kabın sağına geçtiğinde manometre camın arkasında kalır: çizilmiş görüntüsü bir dokuya alınır ve
  // kabın gölgelendiricisi kırılan ışınları bu dokudan okur.
  const v = new V();
  const size = new T.Vector2();
  const origin = new T.Vector2();
  const res = new T.Vector2();
  const sample = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  sample.needsUpdate = true;
  Object.assign(U, {
    useGauge: { value: 0 },
    viewProj: { value: new T.Matrix4() },
    gaugeFrame: { value: sample },
    viewport: { value: res },
    clipOffset: { value: origin },
    clipSize: { value: size },
  });
  shell.onBeforeRender = (renderer, scene, camera) => {
    const cx = camera.position.x - OFF_X;
    const need = man.visible && cx > 0 && cx > Math.abs(camera.position.z) * 0.72 && !renderer.getRenderTarget();
    U.useGauge.value = need ? 1 : 0;
    if (!need) return;
    renderer.getDrawingBufferSize(res);
    U.viewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    v.set(-1.38 + OFF_X, 1.1, 0).applyMatrix4(camera.matrixWorldInverse);
    const s = Math.ceil((1.58 * res.y * camera.projectionMatrix.elements[5]) / Math.max(-v.z, 0.5) / 128) * 128;
    v.applyMatrix4(camera.projectionMatrix);
    const w = Math.min(s, res.x);
    const h = Math.min(s, res.y);
    origin.set(Math.max(0, Math.min(res.x - w, Math.floor((v.x + 1) * res.x * 0.5 - w * 0.5))), Math.max(0, Math.min(res.y - h, Math.floor((v.y + 1) * res.y * 0.5 - h * 0.5))));
    if (size.x !== w || size.y !== h) {
      U.gaugeFrame.value.dispose();
      const tex = new T.FramebufferTexture(w, h);
      tex.minFilter = tex.magFilter = T.LinearFilter;
      tex.generateMipmaps = false;
      U.gaugeFrame.value = tex;
      size.set(w, h);
    }
    renderer.copyFramebufferToTexture(U.gaugeFrame.value, origin);
  };

  // ---------- duruş ----------
  const pose = { ml: 200, T: 25, dh: 0, lid: 1, man: 0, beads: 0, mark: 0 };
  const lerp = (a, b, t) => a + (b - a) * t;
  function apply() {
    const p = pose;
    // kapak: 1 sırada · 0,62 sıranın üstünde, yukarıda · 0,3 kabın üstünde, yukarıda · 0 kabın ağzında
    const L = Math.max(0, Math.min(1, p.lid));
    let lx;
    let ly;
    let lz;
    if (L > 0.62) {
      const k = smooth(0.62, 1, L);
      lx = LID_REST.x;
      lz = LID_REST.z;
      ly = lerp(LID_HIGH, LID_REST.y, k);
    } else if (L > 0.3) {
      const k = smooth(0.3, 0.62, L);
      lx = LID_REST.x * k;
      lz = LID_REST.z * k;
      ly = LID_HIGH;
    } else {
      const k = smooth(0, 0.3, L);
      lx = 0;
      lz = 0;
      ly = LID_HIGH * k;
    }
    lid.position.set(lx, ly, lz);
    const on = L < 0.004;
    lip.visible = !on;
    sensorShade.visible = thinShadow.visible = on;
    restMat.opacity = 0.5 * smooth(0.9, 1, L);
    restShade.visible = restMat.opacity > 0.01;
    U.sealed.value = on ? 1 : 0;
    // kapak kabın üstünden çekilince termometre kenara yaslanır
    const tilt = smooth(0.34, 0.6, L);
    thermo.position.set(-0.15 * tilt, 0.211, 0);
    thermo.rotation.z = -0.479 * tilt;
    U.tilt.value = tilt;
    // sıvı ve termometre
    U.level.value = p.ml > 0.5 ? levelOf(p.ml) : 0.104;
    const column = columnOf(p.T);
    U.columnTop.value = column;
    columnInk.scale.y = column;
    columnInk.position.y = column / 2;
    // yoğuşma
    const b = Math.max(0, Math.min(1, p.beads));
    beads.material.uniforms.amount.value = Math.sqrt(b);
    beads.visible = b > 0.01;
    // manometre
    man.visible = p.man > 0.5;
    const half = Math.max(0, p.dh) / 2;
    const tops = [ARM.mid + half, ARM.mid - half];
    levels.forEach(({ col, cap }, i) => {
      const top = tops[i];
      col.position.y = (base + top) / 2 - 0.003;
      col.scale.y = top - base + 0.006;
      cap.position.y = top;
      cap.scale.y = 0.15;
    });
    // Δh ayracı
    const m = Math.max(0, Math.min(1, p.mark));
    gauge.visible = man.visible && m > 0.01 && p.dh > 0.012;
    if (gauge.visible) {
      rule.opacity = 0.92 * m;
      const [ta, tb] = tops;
      gV.position.set(BX, (ta + tb) / 2, 0);
      gV.scale.set(0.014, ta - tb, 1);
      gT.position.set(BX + 0.085, ta, 0);
      gT.scale.set(0.17, 0.014, 1);
      gB.position.set(BX + 0.085, tb, 0);
      gB.scale.set(0.17, 0.014, 1);
      guide.position.y = tb;
    }
  }
  apply();

  const tmp = new V();
  return {
    root,
    pose,
    uniforms: U,
    /** Duruşu değiştirir (verilmeyen alanlar olduğu gibi kalır) ve modele uygular. */
    set(next) {
      if (next) Object.assign(pose, next);
      apply();
    },
    apply,
    /** Her karede: manometre kameranın önündeyse cam borusu kabın önünde çizilir. */
    onCamera(camera) {
      const ahead = camera.position.x < OFF_X;
      outer.renderOrder = ahead ? 9 : 4;
      inner.renderOrder = ahead ? 8.7 : 1;
      if (dashes) dashes.renderOrder = ahead ? 11 : 4.5;
    },
    /** Sahne görünümü: kabın içinden görünen ortamın renkleri. */
    setTheme(o) {
      U.bgLo.value.setRGB(o.bgLo[0], o.bgLo[1], o.bgLo[2]);
      U.bgHi.value.setRGB(o.bgHi[0], o.bgHi[1], o.bgHi[2]);
      U.amb.value = o.amb;
      U.deskGain.value = o.deskGain;
      U.envGain.value = o.envGain;
    },
    // ---------- etiketlerin ve merceğin bağlandığı noktalar (dünya koordinatı) ----------
    /** Sıvı yüzeyinde, kabın ön sağında bir nokta: tanecik merceği buraya bakar. */
    surfacePoint(out = tmp) {
      return out.set(OFF_X + 0.52, pose.ml > 0.5 ? levelOf(pose.ml) : 0.14, 0.66);
    },
    /** Termometrenin ucu. */
    thermoTop(out = tmp) {
      thermo.updateWorldMatrix(true, false);
      return thermo.localToWorld(out.set(0, 3.2, 0));
    },
    /** Manometrenin üstü: basınç etiketi burada durur. */
    gaugePoint(out = tmp) {
      return out.set(OFF_X + (ARM.A + ARM.B) / 2, 2.2, 0);
    },
    /** Kabın önünde, sıranın üstünde: sıvının adı burada yazar. */
    namePoint(out = tmp) {
      return out.set(OFF_X, 0.02, 1.42);
    },
    lidPoint(out = tmp) {
      lid.updateWorldMatrix(true, false);
      return lid.localToWorld(out.set(0, 2.62, 0));
    },
    parts: { cup, lid, thermo, man, beads },
  };
}
