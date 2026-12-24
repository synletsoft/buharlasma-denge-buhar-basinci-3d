// Açılış: oyunu hazırlar. Construct'ın yükleme sahnesi (loader yerleşimi) sürerken arka planda çalışır;
// ilerlemeyi ana betiğe bildirir, hazır olunca { goster() } döndürür.
// Proje dosyalarına Construct'ın dosya yöneticisiyle (runtime.assets) erişilir: önizlemede de dışa aktarımda da
// doğru adresi o verir. Bütün modüller en başta, durağan içe aktarmayla yüklenir (Construct dışa aktarırken
// betikleri taşıyıp küçültebildiği için sonradan içe aktarma kullanılmaz).
import { theme } from './core/theme.js';
import { detectTier } from './core/quality.js';
import * as audio from './core/audio.js';
import * as anlatim from './core/anlatim.js';
import * as tw from './core/tween.js';
import * as T from './vendor/three.bundle.min.js';
import * as stageMod from './scene/stage.js';
import * as envMod from './scene/environment.js';
import * as modelMod from './scene/model.js';
import { loadAssets } from './scene/varlik.js';
import * as kit from './ui/kit.js';
import * as hudMod from './ui/hud.js';
import * as panelMod from './ui/panel.js';
import * as appMod from './app.js';
import { kurIskelet } from './ui/iskelet.js';
// içerik: fikirlerin adları sıranın kenarına yazılır; sınama kipinde (?test) senaryolar metinlere, veriye ve
// kurallara buradan erişir
import * as icerik from './data/content.js';
import * as veri from './data/buhar.js';
import * as kurallar from './scene/kurallar.js';

/** Files klasöründeki yazı tipi dosyaları (Inter, değişken ağırlık) ve kapsadıkları harfler. */
const YAZI_TIPLERI = [
  ['yazitipi/inter-latin.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'],
  ['yazitipi/inter-tr.woff2', 'U+011E-011F,U+0130,U+015E-015F'],
];

const sonrakiKare = () => new Promise((r) => setTimeout(r, 0));

/**
 * Oyunu kurar.
 * @param runtime Construct çalışma zamanı (IRuntime)
 * @param ilerle  (0..1) hazırlık ilerlemesini bildiren işlev
 * @returns {Promise<{ goster(): void }>} goster: oyunu görünür kılar ve sahneyi başlatır
 */
export async function kur(runtime, ilerle = () => {}) {
  const dosyalar = runtime.assets;
  const params = new URLSearchParams(location.search);
  const TEST = params.has('test');
  const root = document.documentElement;

  const sahne = kurIskelet();
  if (TEST) {
    window.__TEST__ = true;
    document.body.classList.add('test');
  }

  // Tarayıcı çubuğunun rengi: Synlet açılışında beyaz, oyun açılınca etkin görünümün zemin rengi.
  let acik = false;
  const syncBarColor = () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && acik) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  };

  let basla = () => {}; // sahnenin çizim döngüsünü başlatır
  const sonuc = {
    goster() {
      if (acik) return;
      acik = true;
      root.classList.add('oyunda');
      syncBarColor();
      basla();
    },
  };

  function fail(message) {
    document.body.classList.add('nogl');
    document.getElementById('sh-head').hidden = true;
    document.getElementById('sh-body').innerHTML = `<h1 class="title">3B görüntü açılamadı</h1><div class="prose"><p>${message}</p><p>Tarayıcını güncelleyip yeniden dene.</p></div>`;
    ilerle(1);
    return sonuc;
  }

  try {
    // 1) yazı tipi (kaide üzerindeki yazı tuvale çizildiği için önceden yüklenir)
    try {
      await Promise.all(
        YAZI_TIPLERI.map(async ([yol, aralik]) => {
          const adres = await dosyalar.getProjectFileUrl(yol);
          document.fonts.add(new FontFace('Inter Variable', `url("${adres}") format("woff2")`, { style: 'normal', weight: '100 900', display: 'swap', unicodeRange: aralik }));
        }),
      );
      await Promise.all([document.fonts.load('600 20px "Inter Variable"', 'Buharlaşma ığşİö'), document.fonts.load('400 17px "Inter Variable"', 'Sıvının türü ığşİö')]);
    } catch {
      /* yazı tipi gelmezse sistem yazı tipiyle sürer */
    }
    ilerle(0.1);

    // 2) görüntü kalitesi, ses
    const tier = detectTier();
    if (tier === 'yok') return fail('Bu cihaz 3B görüntülemeyi (WebGL 2) desteklemiyor.');
    // düşük güçlü cihazda cam yüzeylerin arkası bulanıklaştırılmaz
    root.classList.toggle('noblur', tier === 'dusuk');
    if (TEST) {
      audio.setSilent(true);
      anlatim.setSilent(true);
    }
    tw.setQuick(matchMedia('(prefers-reduced-motion: reduce)').matches && !params.has('hareket'));
    // sesler Construct projesinin Sounds klasöründedir; dışa aktarımda media/ klasörüne çıkar
    const soundsReady = audio.preload(
      (ad) => dosyalar.fetchArrayBuffer(dosyalar.mediaFolder + ad),
      (p) => ilerle(0.1 + 0.08 * p),
    );
    // Öğren'in seslendirmesi: Files/ses klasöründeki bölüm dosyaları (içerikte adı geçenler). Dosya yoksa bölüm altyazıyla sürer.
    const anlatimHazir = TEST
      ? Promise.resolve()
      : Promise.all(icerik.SESLI.map(async (id) => ({ id, url: await dosyalar.getProjectFileUrl(`ses/anlatim-${id}.mp3`) })))
          .then((list) => anlatim.preload(list))
          .catch(() => {});
    // sahnenin dokuları: stüdyo ışığı haritası ve meşe kaplama (Files/doku)
    const dokular = loadAssets(
      T,
      { hdr: () => dosyalar.fetchArrayBuffer('doku/studio.hdr'), url: (ad) => dosyalar.getProjectFileUrl(ad) },
      (p) => ilerle(0.18 + 0.27 * p),
    );
    // tarayıcılar sesi ancak kullanıcı dokunuşuyla açar (iOS'ta dokunuşun bitişi sayılır)
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
      window.addEventListener(
        type,
        () => {
          audio.unlock();
          anlatim.unlock();
        },
        { capture: true, passive: true },
      );
    }

    // Hakkında sayfasındaki görseller: uygulama simgesi (Icons klasörü) ve Synlet logosu (Files/gorsel)
    const simgeAdi = (dosyalar.projectFileList || []).map((f) => f.name).find((n) => /(^|\/)icon-128\.png$/.test(n)) || 'icons/icon-128.png';
    const [simge, logo] = await Promise.all([dosyalar.getProjectFileUrl(simgeAdi), dosyalar.getProjectFileUrl('gorsel/synlet-logo.webp')]);
    await soundsReady;
    const assets = await dokular;
    await anlatimHazir;
    ilerle(0.5);

    // 4) sahne
    const dom = {
      stage: sahne,
      canvas: document.getElementById('gl'),
      topbar: document.getElementById('topbar'),
      panel: document.getElementById('sheet'),
      hud: document.getElementById('island-wrap'),
    };
    let stage;
    const builtAs = theme.name; // sahne bu görünümle kurulur
    try {
      stage = stageMod.createStage({ ...dom, tier, manual: TEST, theme: builtAs });
    } catch (e) {
      console.error(e);
      return fail('Bu cihazda 3B görüntüleme açılamadı.');
    }
    ilerle(0.6);
    await sonrakiKare();
    const env = envMod.createEnvironment(stage, builtAs, assets);
    // sıranın ön kenarında dört fikrin adı yazar
    env.setInlay(icerik.RULE_KEYS.map((k) => icerik.RULES[k].ad.toLocaleUpperCase('tr')).join('   ·   '));
    // kare hızı düşerse cam yüzeylerin arkasındaki bulanıklık kapatılır
    stage.onLowPower = () => root.classList.add('noblur');
    ilerle(0.72);
    await sonrakiKare();
    const D = modelMod.createModel(stage, { env, assets, theme: builtAs, host: sahne });

    // görünüm değişince arayüz (kök öğedeki data-theme) ve 3B sahne birlikte boyanır;
    // tarayıcı destekliyorsa eski ve yeni görüntü birbirine karışarak geçer
    const applyTheme = (name) => {
      root.dataset.theme = name;
      stage.setTheme(name);
      env.setTheme(name);
      D.setTheme(name);
      syncBarColor();
    };
    if (theme.name !== builtAs) applyTheme(theme.name); // yükleme sürerken cihazın tercihi değiştiyse
    theme.onChange((name, animate) => {
      const paint = () => {
        applyTheme(name);
        stage.draw();
      };
      const plain = TEST || !animate || tw.isQuick() || document.hidden || typeof document.startViewTransition !== 'function';
      if (plain) {
        paint();
        return;
      }
      let done = false;
      const once = () => {
        if (done) return;
        done = true;
        paint();
      };
      try {
        // art arda dokunuşta önceki geçiş yarıda kesilir; kesilen geçişin reddi hata sayılmaz
        const t = document.startViewTransition(once);
        if (t && t.ready) t.ready.catch(() => {});
      } catch {
        once(); // geçiş başlatılamazsa görünüm yine de değişir
      }
    });
    const H = hudMod.createHud(dom.hud, kit.createPopover(document.getElementById('pop'), dom.stage));
    const ui = panelMod.createUI(dom.stage);
    ilerle(0.9);
    await sonrakiKare();

    // panelin üst kenarı üst şeridin altına hizalanır
    const setTop = () => {
      const top = dom.topbar.getBoundingClientRect().bottom - dom.stage.getBoundingClientRect().top + 8;
      dom.stage.style.setProperty('--top', `${Math.round(top)}px`);
    };
    setTop();
    new ResizeObserver(setTop).observe(dom.topbar);

    // 5) uygulama
    const app = appMod.createApp({ stage, env, D, H, ui, gorsel: { simge, logo } });
    stage.layout();
    app.start(true);
    try {
      stage.renderer.compile(stage.scene, stage.camera);
    } catch {
      /* derleme ilk karede yapılır */
    }
    stage.tick(0.016);
    stage.draw();
    basla = () => stage.start();
    if (TEST) {
      window.__app = { app, stage, D, H, env, tw, ui, theme, anlatim, mods: { content: icerik, buhar: veri, kurallar } };
      document.body.classList.add('ready');
    }
    ilerle(1);
    return sonuc;
  } catch (e) {
    console.error(e);
    return fail('Oyun yüklenirken bir sorun oluştu.');
  }
}
