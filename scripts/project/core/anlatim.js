// Anlatım: Öğren bölümlerinin seslendirmesi. Her bölümün tek bir ses dosyası vardır (Files/ses/anlatim-<bölüm>.mp3);
// dosyada cümleler, bölümün zaman çizelgesindeki yerlerinde durur (aralar sessizdir). Böylece sesin zamanı ile
// canlandırmanın zamanı aynıdır: oynatıcı ileri ya da geri sarılınca ses de aynı ana gider.
// Ses <audio> öğesiyle çalınır: hız değişince sesin perdesi korunur. Bir dosya yoksa ya da çalınamıyorsa bölüm
// altyazıyla sürer. Oyunun genel ses anahtarı (menüdeki Ses) anlatımı da kapatır.
import { sfx } from './audio.js';

const clips = {}; // bölüm kimliği -> HTMLAudioElement
const primed = new Set();
const tried = new Map(); // bölüm kimliği -> son çalma denemesinin zamanı (ms)
let silent = false;
let active = null;
let wanted = false; // etkin bölümün sesi şu an çalmalı mı
let denied = false; // tarayıcı, kullanıcı sayfaya dokunmadan sesi başlatmayı reddetti (ilk dokunuşla kalkar)

export function setSilent(v) {
  silent = !!v;
}

/** Açılışın seslendirmeyi en çok bekleyeceği süre (ms). Geciken dosya geldiğinde yine devreye girer. */
const WAIT = 8000;

/**
 * Seslendirme dosyalarını hazırlar. list: [{ id, url }]. Yüklenemeyen dosya atlanır.
 * Dosya bütünüyle belleğe alınır (bölüm başına 0,3–0,5 MB): ileri geri sarmak ağa ya da çevrimdışı önbelleğin parça
 * isteklerine bağlı kalmaz. Dosya belleğe gelince bölümün sesi hazır sayılır; tarayıcının "çalınabilir" olayları
 * beklenmez, çünkü bazı tarayıcılar (iOS) ses verisini kullanıcı dokunmadan çözmez.
 * Bekleme WAIT ile sınırlıdır: yavaş ağda oyun açılır, bölüm o ana dek altyazıyla sürer, ses gelince kendiliğinden katılır.
 * Dönen: o ana dek hazır olan bölümlerin kimlikleri.
 */
export async function preload(list, onProgress) {
  let done = 0;
  await Promise.all(
    list.map(
      ({ id, url }) =>
        new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            done++;
            if (onProgress) onProgress(done / list.length);
            resolve();
          };
          setTimeout(finish, WAIT);
          fetch(url)
            .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
            .then((b) => {
              const a = new Audio();
              a.preload = 'auto';
              // çözülemeyen dosya: bölüm altyazıyla sürer
              a.addEventListener('error', () => {
                if (clips[id] === a) delete clips[id];
                primed.delete(id);
              });
              a.src = URL.createObjectURL(b.type ? b : new Blob([b], { type: 'audio/mpeg' }));
              a.load();
              clips[id] = a;
              finish();
            })
            .catch(finish);
        }),
    ),
  );
  return Object.keys(clips);
}

/** Bölümün seslendirmesi var mı. */
export const has = (id) => !!clips[id];
/** Seslendirmesi olan bölüm sayısı. */
export const count = () => Object.keys(clips).length;
/**
 * Tarayıcı sesi dokunuş olmadan başlatmıyor mu. Oynatıcı bu durumda anlatımı bekletir; ilk dokunuşta ses de anlatım
 * da başlar (uygulama ilk bölümle kendiliğinden açıldığında sayfaya henüz dokunulmamış olabilir).
 */
export const blocked = () => denied && !silent;

/**
 * Kullanıcının her dokunuşunda çağrılır: tarayıcılar sesi ancak dokunuştan sonra çalar. Henüz çalmamış dosyalar
 * sessizce başlatılıp durdurulur; sonraki çalma isteği dokunuş beklemez. Sonradan gelen dosyalar da bir sonraki
 * dokunuşta aynı yoldan açılır.
 */
export function unlock() {
  if (silent) return;
  denied = false;
  for (const id in clips) {
    if (primed.has(id)) continue;
    const a = clips[id];
    if (id === active && wanted) {
      // O an çalması gereken bölüm: çalıyorsa dokunulmaz; çalamıyorsa (ses sonradan gelmiş, dokunuş bekliyor) dokunuşun
      // içinde doğrudan başlatılır.
      if (!a.paused) continue;
      primed.add(id);
      try {
        const p = a.play();
        if (p && p.catch) p.catch(() => primed.delete(id));
      } catch {
        primed.delete(id);
      }
      continue;
    }
    primed.add(id);
    try {
      a.muted = true;
      const p = a.play();
      if (p && p.then) {
        p.then(() => {
          if (!(id === active && wanted)) a.pause();
          a.muted = false;
        }).catch((e) => {
          a.muted = false;
          // durdurulduğu için yarıda kesilen deneme de dokunuş sayılır; izin verilmediyse sonraki dokunuşta yinelenir
          if (!e || e.name !== 'AbortError') primed.delete(id);
        });
      }
    } catch {
      a.muted = false;
      primed.delete(id);
    }
  }
}

function pauseAll(except = null) {
  for (const id in clips) {
    if (id === except) continue;
    const a = clips[id];
    if (!a.paused) a.pause();
  }
}

/**
 * Her karede çağrılır: id bölümünün sesi t anında, verilen hızda çalsın (ya da dursun).
 * Dönen: ses çalıyorsa sesin kendi zamanı (canlandırma buna hizalanır); çalmıyorsa null.
 */
export function sync(id, t, playing, rate = 1) {
  const a = clips[id];
  if (!a || silent) {
    active = null;
    wanted = false;
    pauseAll();
    return null;
  }
  pauseAll(id);
  active = id;
  // süre henüz bilinmiyorsa (ses verisi ilk çalışta çözülür) bölümün kendi süresi geçerlidir: çalma denenir
  const end = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Infinity;
  if (!playing || sfx.muted || t >= end - 0.04) {
    wanted = false;
    tried.delete(id);
    if (!a.paused) a.pause();
    return null;
  }
  wanted = true;
  a.muted = false;
  if (a.playbackRate !== rate) a.playbackRate = rate;
  if (a.paused) {
    // çalma başlatılamıyorsa (tarayıcı dokunuş bekliyor) her karede değil, aralıklı yeniden denenir
    const now = performance.now();
    if (now - (tried.get(id) || -1e9) < 350) return null;
    tried.set(id, now);
    try {
      a.currentTime = Math.max(0, t);
      const p = a.play();
      if (p && p.then) {
        p.then(
          () => {
            denied = false;
          },
          (e) => {
            if (e && e.name === 'NotAllowedError') denied = true;
          },
        );
      }
    } catch {
      /* çalma başlatılamazsa bölüm altyazıyla sürer */
    }
    return null;
  }
  if (a.seeking) return null;
  const drift = a.currentTime - t;
  if (Math.abs(drift) > 0.4) {
    try {
      a.currentTime = Math.max(0, t);
    } catch {
      /* yok say */
    }
    return null;
  }
  return a.currentTime;
}

/** Bütün sesleri durdurur (bölümden çıkarken). */
export function stop() {
  active = null;
  wanted = false;
  pauseAll();
}

/** Sekme gizlenince ses durur. */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseAll();
  });
}
