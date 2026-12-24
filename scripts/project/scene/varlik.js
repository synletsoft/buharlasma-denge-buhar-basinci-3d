// Sahnenin dokuları (kaynak paketteki varlik.js; oyunun modül düzenine taşındı): stüdyo ışığı haritası (RGBE biçimli
// .hdr dosyası, burada çözülür) ve meşe kaplamanın renk, kabartma ve pürüz dokuları. Dosyalar Files/doku klasöründedir.

/** RGBE (.hdr) dosyasını çözer: satır satır sıkıştırılmış veriyi kayan noktalı piksellere çevirir. */
function readPanorama(bin) {
  let text = '';
  for (let i = 0; i < 180 && i < bin.length; i++) text += String.fromCharCode(bin[i]);
  const head = text.match(/-Y (\d+) \+X (\d+)\n/);
  if (!head) throw new Error('HDR biçimi tanınmadı');
  const w = +head[2];
  const h = +head[1];
  const data = new Float32Array(w * h * 4);
  const scan = new Uint8Array(w * 4);
  let i = head.index + head[0].length;
  for (let y = 0; y < h; y++) {
    if (bin[i++] !== 2 || bin[i++] !== 2 || bin[i++] * 256 + bin[i++] !== w) throw new Error('HDR satırı hatalı');
    for (let j = 0; j < 4 * w; ) {
      const run = bin[i++];
      if (!run || i >= bin.length) throw new Error('Eksik HDR verisi');
      if (run > 128) {
        scan.fill(bin[i++], j, j + run - 128);
        j += run - 128;
      } else {
        scan.set(bin.subarray(i, i + run), j);
        j += run;
        i += run;
      }
    }
    for (let x = 0; x < w; x++) {
      const f = Math.pow(2, scan[3 * w + x] - 136);
      const at = ((h - y - 1) * w + x) * 4;
      for (let b = 0; b < 3; b++) data[at + b] = (scan[x + b * w] + 0.5) * f;
      data[at + 3] = 1;
    }
  }
  return { w, h, data };
}

/**
 * Dokuları yükler. getir: { hdr(): Promise<ArrayBuffer>, url(ad): Promise<string> }.
 * Bir doku gelmezse sahne onsuz kurulur (ahşap düz renkle, yansımalar stage.js'in iç ortamıyla çizilir).
 */
export async function loadAssets(T, getir, onProgress = () => {}) {
  const out = { hdr: null, color: null, normal: null, roughness: null };
  let done = 0;
  const step = () => onProgress(++done / 4);
  const tex = async (name, srgb) => {
    try {
      const map = await new T.TextureLoader().loadAsync(await getir.url(name));
      if (srgb) map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      return map;
    } catch (e) {
      console.warn(`[doku] ${name} yüklenemedi`);
      return null;
    } finally {
      step();
    }
  };
  const hdr = (async () => {
    try {
      const { w, h, data } = readPanorama(new Uint8Array(await getir.hdr()));
      const pixels = new Uint16Array(data.length);
      for (let i = 0; i < pixels.length; i++) pixels[i] = T.DataUtils.toHalfFloat(data[i]);
      const t = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType);
      t.mapping = T.EquirectangularReflectionMapping;
      t.colorSpace = T.LinearSRGBColorSpace;
      t.minFilter = t.magFilter = T.LinearFilter;
      t.wrapS = T.RepeatWrapping;
      t.needsUpdate = true;
      return t;
    } catch (e) {
      console.warn('[doku] studio.hdr çözülemedi');
      return null;
    } finally {
      step();
    }
  })();
  [out.hdr, out.color, out.normal, out.roughness] = await Promise.all([hdr, tex('doku/wood_color.jpg', true), tex('doku/wood_normal.jpg', false), tex('doku/wood_roughness.jpg', false)]);
  return out;
}
