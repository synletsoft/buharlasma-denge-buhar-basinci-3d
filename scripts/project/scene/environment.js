// Ortam: sanal stüdyo ve okul sırası (kaynak paketteki masa.js; oyunun modül düzenine taşındı).
// Model birimi cam kabın dış yarıçapıdır; sıra yüzeyinin ortası (0, 0, 0), zemin y = FLOOR_Y.
// Pakete göre değişenler:
//  - Zemin, önceki Synlet oyunlarındaki kırık hücre (Voronoi) desenini taşır; desen sıradan uzaklaştıkça silinir.
//  - İki görünüm vardır (renkler palette.js içinde): açık görünüm paketteki açık mavi stüdyodur, koyu görünüm
//    lacivert-mor laboratuvar stüdyosudur. Sıra ve düzenek ikisinde de aynıdır.
//  - Sıranın altındaki ışık havuzu ana niceliği (buhar basıncı) izler: basınç yükseldikçe ısınır, kural
//    çiğnenince kısa süre kızarır.
import * as T from '../vendor/three.bundle.min.js';
import { PALETTES } from './palette.js';

export const FLOOR_Y = -2.6;
export const DESK = { W: 7.18, D: 4.26 };
const PI = Math.PI;

/** Görüntü uzayındaki (sRGB) renk bileşenleri: fon gölgelendiricisi renk dönüşümü yapmadan yazar. */
const raw = (hex) => new T.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

export function createEnvironment(ctx, themeName = 'dark', assets = {}) {
  const { scene, renderer } = ctx;
  const add = (g, m, x, y, z, name, p = scene) => {
    const o = new T.Mesh(g, m);
    o.name = name;
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const group = (name, p = scene) => {
    const o = new T.Group();
    o.name = name;
    p.add(o);
    return o;
  };
  const root = group('ortam');
  const bench = group('okul-sırası', root);
  const top = group('tabla', bench);
  const frame = group('iskelet', bench);
  const metal = (color, metalness = 0.5, roughness = 0.36) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = metal(0xc3ccda, 0.82, 0.235);
  const blue = metal(0x265781, 0.46, 0.285);
  const rubber = metal(0x172434, 0.09, 0.56);
  const rack = metal(0x163754, 0.39, 0.39);

  // ---------- fon ve sonsuz zemin: ekranı kaplayan tek dörtgen, zemin ışın–düzlem kesişimiyle bulunur ----------
  const U = {
    eye: { value: new T.Vector3() },
    basis: { value: new T.Matrix3() },
    frustum: { value: new T.Vector4() },
    floorY: { value: FLOOR_Y },
    uCenter: { value: new T.Vector2(0.4, 0.54) }, // modelin ekrandaki yeri: fonun aydınlığı onun arkasındadır
    cBg: { value: new T.Vector3() },
    cBgGlow: { value: new T.Vector3() },
    cBgTop: { value: new T.Vector3() },
    cFloor: { value: new T.Vector3() },
    cFloorLit: { value: new T.Vector3() },
    cWarm: { value: new T.Vector3() },
    cAlert: { value: new T.Vector3() },
    cLine: { value: new T.Vector3() },
    uLine: { value: 0.3 },
    uShade: { value: 0.2 },
    uEnergy: { value: 0 },
    uAlert: { value: 0 },
  };
  // Fon, saydam olmayan nesnelerden sonra ve derinlik sınamasıyla çizilir: sıranın ve düzeneğin örttüğü piksellerde
  // zemin deseni hiç hesaplanmaz (tümleşik ekran kartlarında belirgin kazanç).
  const world = new T.ShaderMaterial({
    toneMapped: false,
    depthWrite: false,
    depthTest: true,
    uniforms: U,
    vertexShader: /* glsl */ `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.0,1.0);}`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform mat3 basis; uniform vec3 eye; uniform vec4 frustum; uniform float floorY; uniform vec2 uCenter;
      uniform vec3 cBg, cBgGlow, cBgTop, cFloor, cFloorLit, cWarm, cAlert, cLine;
      uniform float uLine, uShade, uEnergy, uAlert;
      float hash(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711056,.00583715))));}
      // Kırık hücre deseni: her karede rastgele bir çekirdek; en yakın iki çekirdeğe uzaklıkların farkı kenarda sıfıra iner.
      vec2 seed2(vec2 p){
        p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));
        return fract(sin(p)*43758.5453);
      }
      float tissueEdge(vec2 x){
        vec2 n=floor(x), f=fract(x);
        float d1=8.0, d2=8.0;
        for(int j=-1;j<=1;j++){
          for(int i=-1;i<=1;i++){
            vec2 g=vec2(float(i),float(j));
            vec2 r=g+0.16+0.68*seed2(n+g)-f;
            float d=dot(r,r);
            if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}
          }
        }
        return sqrt(d2)-sqrt(d1);
      }
      void main(){
        vec2 uv=vUv;
        vec3 bg=cBg;
        float radial=length((uv-uCenter)*vec2(1.27,1.08));
        bg+=cBgGlow*exp(-radial*radial*3.05);
        bg+=cBgTop*smoothstep(.35,.98,uv.y);
        vec3 rd=basis*vec3(uv*frustum.xy+frustum.zw,-1.);
        if(rd.y<-.0001){
          vec2 w=eye.xz+rd.xz*((floorY-eye.y)/rd.y);
          float d=length(w), weight=1.-smoothstep(4.,19.,d);
          float light=exp(-d*d/42.);
          // ışık havuzu: buhar basıncı yükseldikçe ısınır, kural çiğnenince kızarır
          vec3 lit=mix(cFloorLit,cWarm,uEnergy*.62);
          lit=mix(lit,cAlert,uAlert*.7);
          vec3 base=cFloor+lit*light;
          // desen sıradan uzaklaştıkça ve ufka yaklaştıkça silinir
          vec2 a=w*.74;
          float e=tissueEdge(a);
          float t=length(fwidth(a));
          float aa=fwidth(e)*1.25+.004;
          float line=1.-smoothstep(.028,.028+aa,e);
          base+=cLine*line*uLine*(.42+.58*light)*clamp(1.-t*5.,0.,1.);
          base*=1.-uShade*exp(-dot(w*vec2(.21,.31),w*vec2(.21,.31))*1.7);
          bg=mix(bg,base,weight);
        }
        bg+=(hash(gl_FragCoord.xy)-.5)*.012;
        gl_FragColor=vec4(bg,1.);
      }`,
  });
  const ground = add(new T.PlaneGeometry(2, 2), world, 0, 0, 0, 'sonsuz-zemin', root);
  ground.frustumCulled = false;
  ground.renderOrder = 1000;
  function cameraChange(c) {
    c.updateMatrixWorld();
    const e = c.projectionMatrix.elements;
    U.eye.value.copy(c.position);
    U.basis.value.setFromMatrix4(c.matrixWorld);
    U.frustum.value.set(2 / e[0], 2 / e[5], (e[8] - 1) / e[0], (e[9] - 1) / e[5]);
  }

  function round(p, n, w, d, h, r, b, m, x, y, z) {
    const s = new T.Shape();
    const a = w / 2 - b;
    const l = d / 2 - b;
    const k = r - b;
    s.moveTo(-a + k, -l);
    s.lineTo(a - k, -l);
    s.absarc(a - k, -l + k, k, -PI / 2, 0, false);
    s.lineTo(a, l - k);
    s.absarc(a - k, l - k, k, 0, PI / 2, false);
    s.lineTo(-a + k, l);
    s.absarc(-a + k, l - k, k, PI / 2, PI, false);
    s.lineTo(-a, -l + k);
    s.absarc(-a + k, -l + k, k, PI, PI * 1.5, false);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, steps: 1, curveSegments: 8, bevelEnabled: b > 0, bevelSegments: 4, bevelThickness: b, bevelSize: b });
    g.rotateX(-PI / 2);
    g.translate(0, -h / 2 + b, 0);
    return add(g, m, x, y, z, n, p);
  }
  function map(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const fade = map(128, (g, s) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.39, 0.89], [0.68, 0.49], [1, 0]].forEach(([k, v]) => r.addColorStop(k, `rgba(255,255,255,${v})`));
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  const floorShades = []; // zemindeki gölgeler: rengi görünüme göre değişir
  function shade(p, x, y, z, sx, sz, alpha, color = 0x080914, onFloor = false) {
    const m = new T.MeshBasicMaterial({ map: fade, color, transparent: true, opacity: alpha, depthWrite: false, toneMapped: false });
    const o = add(new T.PlaneGeometry(sx, sz), m, x, y, z, 'temas', p);
    o.rotation.x = -PI / 2;
    o.renderOrder = -4;
    if (onFloor) floorShades.push({ m, alpha, color });
    return o;
  }
  const { W, D } = DESK;

  // Damar koordinatları yuvarlatılmış köşelerde de süreklidir.
  let seed = 13071;
  const rnd = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const lut = Float32Array.from({ length: 8192 }, () => rnd() - 0.5);
  const noise = (x) => {
    const a = Math.floor(x);
    const f = x - a;
    return lut[a & 8191] + (lut[(a + 1) & 8191] - lut[a & 8191]) * f * f * (3 - 2 * f);
  };
  function pigment(width, height, sample) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const g = c.getContext('2d');
    const img = g.createImageData(width, height);
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) sample(img.data, (i + j * width) * 4, i / width, j / height);
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  const cheap = !!ctx.quality.cheap;
  const birch = cheap
    ? new T.MeshStandardMaterial({ color: assets.color ? 0xe7cbae : 0xcca475, roughness: 0.6, metalness: 0 })
    : new T.MeshPhysicalMaterial({ color: assets.color ? 0xe7cbae : 0xcca475, roughness: 0.84, metalness: 0, clearcoat: 0.093, clearcoatRoughness: 0.47 });
  if (assets.color) birch.map = assets.color;
  if (assets.normal && !cheap) {
    birch.normalMap = assets.normal;
    birch.normalScale.set(0.53, 0.53);
  }
  if (assets.roughness && !cheap) birch.roughnessMap = assets.roughness;
  // Kesik kenarlarda ince üst kaplamanın altındaki huş katmanları görünür.
  const trim = pigment(768, 96, (pix, k, x, y) => {
    const ply = y * 7.2 + 0.044 * noise(x * 20 + y);
    const join = Math.pow(0.5 + 0.5 * Math.cos(ply * 2 * PI), 6);
    const warmth = 11 * Math.cos(PI * ply) - 27 * join + 17 * noise(y * 100 + x * 2) + 12 * (rnd() - 0.5) + 8 * noise(x * 17 + y * 2);
    pix[k] = 177 + warmth;
    pix[k + 1] = 125 + 0.91 * warmth;
    pix[k + 2] = 75 + 0.64 * warmth;
    pix[k + 3] = 255;
  });
  const edgeMat = metal(0xfffaf4, 0, 0.47);
  edgeMat.map = trim;
  edgeMat.bumpMap = trim;
  edgeMat.bumpScale = 0.00072;
  const slab = round(top, 'meşe-yüzey', W, D, 0.05, 0.267, 0.022, birch, 0, -0.025, 0);
  {
    const pos = slab.geometry.attributes.position;
    const uv = slab.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, 0.5 - pos.getZ(i) / D);
  }
  const edges = round(top, 'lamine-kenar', W - 0.013, D - 0.013, 0.173, 0.26, 0.019, edgeMat, 0, -0.129, 0);
  {
    const cut = edges.geometry.attributes.position;
    const coords = edges.geometry.attributes.uv;
    for (let i = 0; i < cut.count; i++) coords.setXY(i, 0.5 + cut.getX(i) / (W * 1.67) + cut.getZ(i) / (D * 2.6), 0.5 - cut.getY(i) / 0.174);
  }
  round(top, 'alt-tabaka', W - 0.073, D - 0.073, 0.036, 0.25, 0.014, metal(0xa36b3e, 0.015, 0.53), 0, -0.213, 0);

  // Toz boyalı bükme borular: her yan tek parça iskelet.
  function tube(p, n, points, r, m) {
    const path = new T.CurvePath();
    let last = new T.Vector3(...points[0]);
    for (const end of points.slice(1)) {
      if (end.length === 3) {
        const q = new T.Vector3(...end);
        path.add(new T.LineCurve3(last, q));
        last = q;
      } else {
        const q = new T.Vector3(...end.slice(3));
        path.add(new T.QuadraticBezierCurve3(last, new T.Vector3(...end), q));
        last = q;
      }
    }
    return add(new T.TubeGeometry(path, cheap ? 40 : 80, r, cheap ? 12 : 24, false), m, 0, 0, 0, n, p);
  }
  function bar(p, n, start, end, r, m) {
    const a = new T.Vector3(...start);
    const b = new T.Vector3(...end);
    const q = b.clone().sub(a);
    const c = a.clone().lerp(b, 0.5);
    const mesh = add(new T.CylinderGeometry(r, r, q.length(), cheap ? 12 : 24), m, c.x, c.y, c.z, n, p);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.normalize());
    return mesh;
  }
  // Sıranın altındaki geniş yarı gölge; ayakların temas gölgelerini tamamlar.
  const shadeMap = map(512, (g, n) => {
    const sides = 5.7;
    const depth = 4.3;
    const xy = (x, z) => [((x / sides) * 0.5 + 0.5) * n, ((z / depth) * 0.5 + 0.5) * n];
    function cast(blur, a, draw) {
      g.filter = `blur(${blur}px)`;
      g.strokeStyle = g.fillStyle = `rgba(255,255,255,${a})`;
      draw();
      g.filter = 'none';
    }
    cast(36, 0.87, () => g.fillRect(...xy(-2.3, -2.87), 320, 258));
    cast(25, 0.21, () => g.fillRect(...xy(-3.45, -2.18), 303, 230));
    for (const side of [-1, 1]) {
      for (const d of [-1, 1]) {
        const x = 3.098 * side;
        const z = 1.73 * d;
        for (let seg = 0; seg < 3; seg++) {
          cast(2 + seg * 3, 0.53 - seg * 0.1, () => {
            const a = seg / 3;
            const b = (seg + 1) / 3;
            g.beginPath();
            g.lineCap = 'round';
            g.lineWidth = 10 - seg;
            g.moveTo(...xy(x + 1.28 * a, z - 0.68 * a));
            g.lineTo(...xy(x + 1.28 * b, z - 0.68 * b));
            g.stroke();
          });
        }
      }
    }
    // doku sınırı görünmesin diye gölge kenara doğru söner
    g.globalCompositeOperation = 'destination-in';
    for (let dir = 0; dir < 2; dir++) {
      const mask = g.createLinearGradient(0, 0, dir ? n : 0, dir ? 0 : n);
      for (const [t, v] of [[0, 0], [0.035, 0.28], [0.08, 0.88], [0.115, 1], [0.88, 1], [0.93, 0.83], [0.98, 0.12], [1, 0]]) mask.addColorStop(t, `rgba(0,0,0,${v})`);
      g.fillStyle = mask;
      g.fillRect(0, 0, n, n);
    }
  });
  const castMat = new T.MeshBasicMaterial({ color: 0x19365a, map: shadeMap, depthWrite: false, toneMapped: false, transparent: true, opacity: 0.45 });
  const cast = add(new T.PlaneGeometry(11.4, 8.6), castMat, 0, FLOOR_Y + 0.0008, 0, 'sıra-gölgesi', frame);
  cast.rotation.x = -PI / 2;
  cast.renderOrder = -5;
  floorShades.push({ m: castMat, alpha: 0.45, color: 0x19365a });
  shade(frame, 0.12, FLOOR_Y + 0.001, 0.03, 9.64, 5.44, 0.16, 0x203e63, true);
  for (const side of [-1, 1]) {
    const X = side * 3.015;
    const pair = group('bükümlü-boru', frame);
    pair.position.x = X;
    tube(pair, 'mavi-çelik', [[side * 0.083, -2.54, 1.73], [0, -0.68, 1.535], [0, -0.327, 1.502, 0, -0.327, 1.17], [0, -0.327, -1.17], [0, -0.327, -1.502, 0, -0.68, -1.535], [side * 0.083, -2.54, -1.73]], 0.125, blue);
    for (const d of [-1, 1]) {
      const Z = d * 1.73;
      const foot = group('kauçuk-ayak', pair);
      foot.position.set(side * 0.083, 0, Z);
      bar(foot, 'zemin-koruyucu', [0, -2.588, 0], [-side * 0.009, -2.369, -d * 0.019], 0.146, rubber);
      bar(foot, 'bilezik', [-side * 0.008, -2.38, -d * 0.018], [-side * 0.01, -2.345, -d * 0.02], 0.139, steel);
      bar(foot, 'kenar', [-side * 0.009, -2.347, -d * 0.019], [-side * 0.01, -2.327, -d * 0.022], 0.133, rubber);
      bar(foot, 'taban', [0, FLOOR_Y, 0], [0, -2.566, 0], 0.141, rubber);
      shade(foot, 0, FLOOR_Y + 0.003, 0, 1.15, 1.0, 0.47, 0x1d3956, true);
      shade(foot, 0, FLOOR_Y + 0.004, 0, 0.54, 0.54, 0.76, 0x10253f, true);
      round(pair, 'bağlantı', 0.366, 0.38, 0.125, 0.057, 0.018, rack, 0, -0.266, d * 0.962);
      bar(pair, 'rondela', [side * 0.11, -0.655, d * 1.53], [side * 0.135, -0.655, d * 1.53], 0.06, steel);
      bar(pair, 'vida', [side * 0.134, -0.655, d * 1.53], [side * 0.145, -0.655, d * 1.53], 0.032, rubber);
      bar(pair, 'bağlantı-vidası', [0, -0.647, d * 1.593], [0, -0.647, d * 1.667], 0.038, steel);
      bar(pair, 'iç-vida', [0, -0.647, d * 1.666], [0, -0.647, d * 1.668], 0.017, rubber);
    }
  }
  for (const d of [-1, 1]) round(frame, 'yatay-kiriş', 6.02, 0.14, 0.18, 0.046, 0.017, blue, 0, -0.33, d * 1.025);
  // Tablanın altında, iki yan iskelet arasında ince bir kitap gözü.
  const shelf = group('kitap-gözü', frame);
  round(shelf, 'raf', 5.797, 2.26, 0.056, 0.09, 0.015, rack, 0, -0.777, -0.03);
  round(shelf, 'raf-içi', 5.67, 2.143, 0.014, 0.059, 0.005, metal(0x102237, 0.23, 0.56), 0, -0.744, -0.041);
  round(shelf, 'raf-ön-panel', 5.796, 0.07, 0.11, 0.034, 0.012, metal(0x234462, 0.34, 0.44), 0, -0.744, 1.081);
  for (const s of [-1, 1]) bar(shelf, 'perçin', [s * 2.72, -0.748, 1.113], [s * 2.72, -0.748, 1.13], 0.026, steel);
  round(shelf, 'arka-destek', 5.78, 0.068, 0.53, 0.025, 0.012, rack, 0, -0.511, -1.138);
  for (const s of [-1, 1]) round(shelf, 'yan-destek', 0.059, 2.24, 0.535, 0.024, 0.01, blue, s * 2.866, -0.51, -0.03);
  bar(shelf, 'raf-önü', [-2.898, -0.704, 1.079], [2.898, -0.704, 1.079], 0.027, blue);

  // ---------- kabın tabladaki gölgeleri ve kırdığı ışık ----------
  const shadows = group('kap-gölgesi', top);
  const tubeShadow = shade(top, -1.404, 0.004, -0.16, 0.96, 0.41, 0.41, 0x513944);
  shade(shadows, 0.055, 0.002, 0, 2.48, 2.42, 0.34, 0x563936);
  shade(shadows, 0.74, 0.0027, -0.32, 3.47, 2.33, 0.23, 0x4e4043);
  // kapağın ve borunun geniş ana ışıktan düşen gölgesi
  const lidShadow = map(512, (g) => {
    g.filter = 'blur(27px)';
    g.fillStyle = 'rgba(255,255,255,.80)';
    g.beginPath();
    g.arc(256, 256, 175, 0, 2 * PI);
    g.fill();
    g.filter = 'blur(10px)';
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineCap = 'round';
    g.lineWidth = 25;
    g.beginPath();
    g.moveTo(64, 284);
    g.lineTo(183, 232);
    g.stroke();
  });
  const shadeLid = add(new T.PlaneGeometry(3.28, 3.06), new T.MeshBasicMaterial({ map: lidShadow, transparent: true, color: 0x3a2e30, opacity: 0.31, depthWrite: false, toneMapped: false }), 1.29, 0.0035, -0.52, 'kapak-gölgesi', shadows);
  shadeLid.rotation.x = -PI / 2;
  shadeLid.renderOrder = -4;
  const contact = map(256, (g, n) => {
    const c = n / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    for (const [k, a] of [[0, 0.12], [0.59, 0.17], [0.72, 0.3], [0.79, 0.69], [0.815, 0.89], [0.83, 0.68], [0.87, 0.28], [1, 0]]) r.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, n, n);
  });
  const line = add(new T.PlaneGeometry(2.4, 2.4), new T.MeshBasicMaterial({ color: 0x4d3123, map: contact, depthWrite: false, transparent: true, opacity: 0.69, toneMapped: false }), 0, 0.003, 0, 'taban-teması', shadows);
  line.rotation.x = -PI / 2;
  line.renderOrder = -3;
  // eğri camın tablaya düşürdüğü birkaç ışık yayı
  const glow = map(512, (g, n) => {
    g.translate(n / 2, n / 2);
    g.globalCompositeOperation = 'lighter';
    for (const [a, b, r, width, hue] of [[-0.98, 0.08, 155, 1.9, 203], [-0.84, 0.15, 164, 1.4, 39], [0.2, 0.53, 162, 1.1, 48], [1.46, 1.94, 151, 0.8, 193], [2.56, 3.11, 153, 0.9, 42]]) {
      for (const widthScale of [17, 7, 3, 1]) {
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i <= 55; i++) {
          const t = i / 55;
          const theta = a + (b - a) * t;
          const d = r + (1.9 * Math.sin(21 * theta) + 4 * Math.cos(theta * 12)) * Math.sin(PI * t);
          g.lineTo(Math.cos(theta) * d, 0.98 * Math.sin(theta) * d);
        }
        g.shadowColor = `hsla(${hue},100%,85%,.88)`;
        g.shadowBlur = widthScale * width;
        g.lineWidth = width * widthScale;
        g.strokeStyle = `hsla(${hue},90%,84%,${0.63 / Math.pow(widthScale, 0.9)})`;
        g.stroke();
      }
    }
    g.shadowBlur = 0;
    for (let i = 0; i < 21; i++) {
      g.save();
      g.translate(146 + rnd() * 40, -144 + rnd() * 142);
      g.rotate(-0.74 + rnd() * 0.52);
      g.scale(12 + rnd() * 39, 2 + rnd() * 6);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, 'rgba(255,248,211,.58)');
      r.addColorStop(1, 'rgba(225,248,255,0)');
      g.fillStyle = r;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  });
  const halo = add(new T.PlaneGeometry(3.56, 3.56), new T.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.38, blending: T.AdditiveBlending, depthWrite: false }), 0, 0.005, 0, 'kırılan-ışık', shadows);
  halo.rotation.x = -PI / 2;
  halo.renderOrder = -2;

  // ---------- tablanın ön kenarında fikirlerin adları: lazerle işlenmiş ince yazı ----------
  let inlay = null;
  function setInlay(text) {
    if (inlay) {
      inlay.material.map.dispose();
      top.remove(inlay);
    }
    const tex = map(2048, (g, n) => {
      g.clearRect(0, 0, n, n);
      g.font = '600 46px "Inter Variable", -apple-system, "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,1)';
      try {
        g.letterSpacing = '5px';
      } catch {
        /* eski tarayıcıda harf aralığı olağan kalır */
      }
      g.fillText(text, n / 2, 60);
    });
    const m = new T.MeshBasicMaterial({ map: tex, color: 0x5a3a1c, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    const g = new T.PlaneGeometry(5.6, 5.6 * (120 / 2048));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * (120 / 2048));
    inlay = add(g, m, 0, 0.0012, D / 2 - 0.3, 'fikir-yazısı', top);
    inlay.rotation.x = -PI / 2;
    inlay.renderOrder = -1;
  }

  // ---------- stüdyo ışıkları ve yansımalar ----------
  if (assets.hdr) {
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(assets.hdr).texture;
    pm.dispose();
  }
  // stage.js'in kendi dört ışığı bu sahnede kullanılmaz (şiddetleri sıfır); gölgelendiricilerde yer tutmasınlar diye gizlenir
  scene.traverse((o) => {
    if (o.isLight) o.visible = false;
  });
  const lights = [];
  const light = (o, base) => {
    scene.add(o);
    lights.push({ o, base, kind: o.isHemisphereLight ? 'hemi' : o.isPointLight ? 'point' : 'dir' });
    return o;
  };
  light(new T.HemisphereLight(0xe4f1ff, 0x6e7381, 0.31), 0.31);
  const key = (c, i, x, y, z) => {
    const o = new T.DirectionalLight(c, i);
    o.position.set(x, y, z);
    return light(o, i);
  };
  key(0xfff6e8, 1.25, -4.3, 6.5, 3.4);
  key(0xbad7ff, 0.66, -3.5, 2, -5);
  key(0xffdcbe, 0.61, 5, 2.6, -2.4);
  const point = (c, i, dist, x, y, z) => {
    const o = new T.PointLight(c, i, dist);
    o.position.set(x, y, z);
    return light(o, i);
  };
  point(0xffefdd, 2.9, 10, -2.6, 3.7, 0.21);
  point(0xd7e9ff, 2.8, 7.5, 2, 3.2, -2.8);
  point(0xc3dfff, 4.1, 6, -1.42, 3.48, -3.1);
  point(0xe1f1ff, 3.8, 5.6, -2.1, 2.58, 2.4);

  let energy = 0;
  let alert = 0;
  let tgtE = 0;
  let tgtA = 0;

  /** Sahneyi verilen görünümün renkleriyle boyar. */
  function setTheme(name) {
    const P = PALETTES[name].env;
    U.cBg.value.copy(raw(P.bg));
    U.cBgGlow.value.copy(raw(P.bgGlow)).multiplyScalar(P.bgGlowK);
    U.cBgTop.value.copy(raw(P.bgTop));
    U.cFloor.value.copy(raw(P.floor));
    U.cFloorLit.value.copy(raw(P.floorLit)).multiplyScalar(P.floorLitK);
    U.cWarm.value.copy(raw(P.warm)).multiplyScalar(P.floorLitK);
    U.cAlert.value.copy(raw(P.alert)).multiplyScalar(P.floorLitK);
    U.cLine.value.copy(raw(P.line));
    U.uLine.value = P.lineK;
    U.uShade.value = P.shade;
    for (const s of floorShades) {
      s.m.color.set(P.shadow === null ? s.color : P.shadow);
      s.m.opacity = s.alpha * P.shadowK;
    }
    for (const l of lights) l.o.intensity = l.base * P.light[l.kind];
    halo.material.opacity = haloBase * P.caustic;
    if (inlay) {
      inlay.material.color.set(P.inlay);
      inlay.material.opacity = P.inlayK;
    }
    themeName = name;
  }
  let haloBase = 0.38;
  setTheme(themeName);

  return {
    group: root,
    top,
    shadows,
    setTheme,
    setInlay(text) {
      setInlay(text);
      setTheme(themeName);
    },
    /** Kabın tabladaki izleri: kapak kabın üstünde mi, manometre takılı mı, kırılan ışığın gücü (0..1). */
    setMode({ lid = true, man = true, caustic = 0.5 } = {}) {
      shadeLid.visible = lid;
      tubeShadow.visible = man;
      haloBase = caustic;
      halo.material.opacity = haloBase * PALETTES[themeName].env.caustic;
    },
    /** Işığın rengi: e 0..1 (buhar basıncı), alertOn kural ihlali. */
    setEnergy(e, alertOn = false) {
      tgtE = Math.max(0, Math.min(1, e));
      tgtA = alertOn ? 1 : 0;
    },
    update(dt) {
      energy += (tgtE - energy) * Math.min(1, dt * 2.2);
      alert += (tgtA - alert) * Math.min(1, dt * 5);
      U.uEnergy.value = energy;
      U.uAlert.value = alert;
      // modelin ekrandaki yeri: fonun aydınlığı serbest alanın ortasında durur
      const v = ctx.view;
      if (v && v.W) U.uCenter.value.set((v.x0 + v.x1) / 2 / v.W - 0.04, 1 - (v.y0 + v.y1) / 2 / v.H + 0.04);
      cameraChange(ctx.camera);
    },
  };
}
