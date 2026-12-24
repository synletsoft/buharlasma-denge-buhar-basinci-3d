// Construct 3 ana betiği: Construct ile üç boyutlu oyun arasındaki köprü.
//
// Oyunun kendisi (Öğren · Uygula · Test, three.js sahnesi, arayüz) bu klasördeki öteki betiklerdedir:
//   kurulum.js   açılış: yazı tipi, ses, dokular, sahne, uygulama
//   app.js       bölümler arası gezinme, menü, Hakkında
//   data/        metinler (content.js); sıvılar, buhar basınçları ve görevler (buhar.js)
//   scene/       3B sahne, deney düzeneği (duzenek.js, optik.js), tanecik merceği (mercek.js), kural motoru (kurallar.js)
//   sections/    Öğren (discover.js), Uygula (play.js), Test (quiz.js)
//   ui/, core/   arayüz parçaları; ses, anlatım, görünüm, canlandırma, görüntü kalitesi
//   vendor/      three.js (tek dış kitaplık)
// Proje dosyaları (Files): oyun.css, doku/ (meşe kaplama ve stüdyo ışığı), ses/ (Öğren'in anlatımı), yazitipi/, gorsel/, lisans/.
//
// Akış:
//   1. Sayfa açılırken Construct bu betiği yükler; oyun arka planda hazırlanır (kur).
//   2. "loader" yerleşimi Synlet açılışını gösterir. loaderE olay sayfası oyunYukleme değişkenini izler:
//      çubuğun ikinci yarısı bu değerle dolar, değer 1 olunca "game" yerleşimine geçilir.
//   3. "game" yerleşimi başladığında gameE olay sayfası Oyun.goster(runtime) çağırır; oyun görünür.
import { kur } from "./kurulum.js";

const durum = {
  ilerleme: 0, // oyunun hazırlık ilerlemesi (0..1)
  oyun: null, // hazır olduğunda { goster() }
  istendi: false, // "game" yerleşimi açıldı, oyunun gösterilmesi bekleniyor
  acildi: false,
};

function ac() {
  if (durum.acildi || !durum.oyun) return;
  durum.acildi = true;
  durum.oyun.goster();
}

runOnStartup(async (runtime) => {
  // Construct'ın genel değişkeni (loaderE olay sayfasında tanımlı) her karede güncellenir.
  runtime.addEventListener("tick", () => {
    const g = runtime.globalVars;
    if (g && "oyunYukleme" in g) g.oyunYukleme = durum.ilerleme;
  });
  // Hazırlık bitmeden değer 1 olmaz: yükleme sahnesi oyunu bekler.
  durum.oyun = await kur(runtime, (p) => {
    durum.ilerleme = Math.max(durum.ilerleme, Math.min(0.98, p));
  });
  durum.ilerleme = 1;
  if (durum.istendi) ac(); // "game" yerleşimi doğrudan önizlendiyse
});

/** gameE olay sayfasından çağrılır ("game" yerleşimi başladığında): oyunu gösterir ve sahneyi başlatır. */
export function goster() {
  durum.istendi = true;
  ac();
}
