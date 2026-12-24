// Türkçe metinler. İçerik, Türkiye Yüzyılı Maarif Modeli 9. sınıf kimya programının 2. teması "Çeşitlilik" ile
// uyumludur (KİM.9.2.9: sıvıların buhar basıncını etkileyen faktörlere ilişkin hipotez oluşturabilme).
// Öğren'in ilk iki bölümü özgün uygulamadaki iki videonun anlatımıdır (aynı cümleler, aynı sıra, aynı zamanlar);
// son iki bölüm öğrenme çıktısı için eklenmiştir. Bölümlerdeki tek değişiklik: ikinci videonun son cümlesi
// ("Kurulan bu dengeye denge buhar basıncı denir") bilimsel olarak düzeltildi; denge buhar basıncı dengenin değil,
// dengedeki buharın basıncının adıdır.
import { LIQ, pShown } from './buhar.js';

export const SECTIONS = [
  { id: 'ogren', short: 'Öğren' },
  { id: 'uygula', short: 'Uygula' },
  { id: 'test', short: 'Test' },
];

/** Dört fikir: kural motorunun denetlediği kurallar, rozetler ve karnenin satırları. */
export const RULE_KEYS = ['buhar', 'denge', 'sicaklik', 'tur'];

export const RULES = {
  buhar: {
    ad: 'Buharlaşma',
    kisa_ad: 'Buharlaşma',
    tanim: 'Sıvının yüzeyindeki yüksek enerjili tanecikler her sıcaklıkta gaz hâle geçer. Kap açıksa buhar uzaklaşır: basınç birikmez, sıvı azalır ve soğur.',
  },
  denge: {
    ad: 'Dinamik denge',
    kisa_ad: 'Denge',
    tanim: 'Kapalı kapta buharlaşma ve yoğuşma aynı anda sürer. Hızları eşitlenince buharın basıncı sabit kalır: denge buhar basıncı. Bu basınç sıvının miktarına bağlı değildir.',
  },
  sicaklik: {
    ad: 'Sıcaklık etkisi',
    kisa_ad: 'Sıcaklık',
    tanim: 'Sıcaklık arttıkça taneciklerin ortalama kinetik enerjisi artar, sıvıdan ayrılabilen tanecik çoğalır ve denge buhar basıncı yükselir.',
  },
  tur: {
    ad: 'Sıvının türü',
    kisa_ad: 'Tür',
    tanim: 'Tanecikleri arasındaki etkileşim zayıf olan sıvı daha kolay buharlaşır: aynı sıcaklıkta denge buhar basıncı daha yüksektir.',
  },
};

/** Henüz keşfedilmemiş bir fikrin rozetine dokununca görünen not. */
export const RULE_LOCKED = 'Bu fikri Öğren bölümünde, anlatımı izleyip soruyu yanıtlayınca açacaksın.';

/** Düzeneğin parçaları: dokununca görünen kısa adlar. */
export const PARCA = {
  kap: 'Dereceli cam kap',
  termometre: 'Termometre: sıvının sıcaklığı',
  manometre: 'Manometre: iki kol arasındaki fark buharın basıncını gösterir',
  kapak: 'Sızdırmaz kapak',
};

/** Tanecik merceğinin yazıları. */
export const MERCEK = {
  e: 'Buharlaşma',
  c: 'Yoğuşma',
  acikNot: 'Kap açık: buhar uzaklaşır',
  not: 'Sıvıdaki tanecikler açık mavi, buhardakiler beyaz hidrojenle gösterilir; molekül aynıdır. Sayılar temsilîdir.',
  denge: 'V<sub>buharlaşma</sub> = V<sub>yoğuşma</sub>',
  aria: 'Tanecik görünümü: sürükleyerek döndür, tekerlekle ya da iki parmakla yakınlaştır',
  ac: 'Tanecikleri göster',
  kapat: 'Tanecik görünümünü kapat',
};

/** Öğren bölümünün açılış adımı. */
export const HERO = {
  title: 'Buhar basıncı nereden gelir?',
  text:
    '<p>Islak çamaşır kurur, bardaktaki su günler içinde azalır, kapağı kapalı şişedeki su ise azalmaz. Hepsinin ardında sıvının yüzeyinden ayrılan tanecikler vardır.</p>' +
    '<p>Dört kısa bölümü izle, her bölümün sorusunu yanıtlayıp fikrini aç; sonra aynı düzenekte kendi denemelerini yap.</p>',
  action: 'Başla',
  sec: 'Bölüm seç',
  foot: 'Anlatım sürerken sahneyi sürükleyerek döndürebilir, tekerlekle ya da iki parmakla yakınlaştırabilirsin. Tanecik görünümü de aynı biçimde döner.',
};

/**
 * Öğren'in anlatımlı bölümleri. cumle: { at: bölümde başladığı an (s), sure: seslendirmenin süresi (s), text }.
 * İlk iki bölümde "at" değerleri özgün videodaki cümle başlangıçlarıdır. not: sahnedeki kısa notlar
 * { t0, t1, yer (kap | termometre | manometre | yuzey), text }. Düzeneğin her andaki duruşu discover.js içindedir.
 */
export const PARTS = [
  {
    id: 'acik',
    fikir: 'buhar',
    ad: 'Açık kap',
    baslik: 'Açık kapta buharlaşma',
    alt: 'Buharlaşma',
    sure: 62,
    cumle: [
      { at: 2.2, sure: 9.16, text: 'Herhangi bir sıcaklıkta sıvı yüzeyindeki yüksek enerjili moleküllerin sıvı fazdan ayrılarak gaz fazına geçmesine buharlaşma denir.' },
      { at: 14.9, sure: 2.68, text: 'Buharlaşma endotermik bir olaydır.' },
      { at: 17.9, sure: 7.48, text: 'Sıvının yüzeyindeki tanecikler, moleküller arası etkileşimleri yenmek için gerekli enerjiyi sıvı moleküllerinden alır.' },
      { at: 25.7, sure: 4.0, text: 'Bu nedenle buharlaşma sırasında geride kalan sıvı soğur.' },
      { at: 35.5, sure: 6.64, text: 'Ağzı açık bir kapta bulunan sıvı buharlaştığında gaz hâle geçen tanecikler kabı terk eder.' },
      { at: 42.5, sure: 6.56, text: 'Geride kalan sıvı sürekli olarak buharlaşır ve kapta sıvı kalmayıncaya kadar buharlaşma devam eder.' },
    ],
    not: [
      { t0: 15.0, t1: 24.6, yer: 'kap', text: 'Endotermik: tanecik ayrılırken sıvıdan enerji alır' },
      { t0: 26.0, t1: 34.6, yer: 'termometre', text: 'Sıvı soğuyor' },
      { t0: 36.4, t1: 58.6, yer: 'kap', text: 'Hızlandırılmış gösterim' },
    ],
    soru: {
      q: 'Açık kaptaki su zamanla neden azaldı?',
      opts: ['Yüzeyden ayrılan tanecikler kaptan uzaklaştığı için', 'Su yalnızca kaynayınca buharlaştığı için', 'Sıvının bütün tanecikleri aynı anda gaz hâle geçtiği için'],
      a: 0,
      ok: { title: 'Buharlaşma', text: 'Buharlaşma her sıcaklıkta ve yalnızca yüzeyde olur. Kap açık olduğunda ayrılan tanecikler ortama yayılır ve geri dönmez; sıvı azalır.' },
      no: { title: 'Mercekteki yüzeye bak', text: 'Su kaynamıyor: tanecikler tek tek, yalnızca yüzeyden ayrılıyor ve kabın dışına çıkıyor.' },
    },
  },
  {
    id: 'kapali',
    fikir: 'denge',
    ad: 'Kapalı kap',
    baslik: 'Kapalı kapta denge',
    alt: 'Dinamik denge',
    sure: 32.5,
    cumle: [
      { at: 1.0, sure: 8.08, text: 'Sıvının bulunduğu kap kapalı ise gaz fazına geçen taneciklerden bazıları sıvı yüzeyine çarparak tekrar sıvıya döner.' },
      { at: 9.7, sure: 6.16, text: 'Buhar taneciklerinin sıvının yüzeyine çarparak sıvı hâle geri dönmelerine yoğuşma denir.' },
      { at: 16.4, sure: 4.2, text: 'Buharlaşma ve yoğuşma olayları eş zamanlı olarak gerçekleşir.' },
      { at: 20.9, sure: 4.84, text: 'Buharlaşma hızı yoğuşma hızına eşit olduğu anda bir denge kurulur.' },
      { at: 26.2, sure: 4.44, text: 'Bu dengede buharın yaptığı basınca denge buhar basıncı denir.' },
    ],
    not: [
      { t0: 3.2, t1: 9.2, yer: 'manometre', text: 'Buhar birikiyor: fark büyüyor' },
      { t0: 21.2, t1: 25.9, yer: 'kap', text: 'Dinamik denge: iki hız eşit' },
    ],
    soru: {
      q: 'Dengede manometredeki fark neden artık değişmiyor?',
      opts: ['Buharlaşma ve yoğuşma aynı hızda sürdüğü için', 'Buharlaşma durduğu için', 'Kaptaki suyun tamamı buharlaştığı için'],
      a: 0,
      ok: { title: 'Dinamik denge', text: 'İki olay durmaz, eşit hızda sürer: buhardaki tanecik sayısı ve buharın basıncı sabit kalır. Bu basınç denge buhar basıncıdır.' },
      no: { title: 'Mercekteki iki çubuğa bak', text: 'Dengede de tanecikler yüzeyden ayrılıyor ve yüzeye dönüyor. Değişmeyen şey, ikisinin hızının eşit olması.' },
    },
  },
  {
    id: 'sicaklik',
    fikir: 'sicaklik',
    ad: 'Sıcaklık',
    baslik: 'Sıcaklık değişince',
    alt: 'Sıcaklık etkisi',
    sure: 35.5,
    cumle: [
      { at: 0.6, sure: 2.4, text: 'Buhar basıncı sıcaklıkla değişir mi?' },
      { at: 3.3, sure: 3.12, text: 'Tahminini seç, sonra denemeyi izle.' },
      { at: 7.6, sure: 3.92, text: 'Kapalı kaptaki su yirmi beş santigrat derecede dengede.' },
      { at: 11.9, sure: 2.56, text: 'Manometredeki seviye farkına dikkat et.' },
      { at: 15.4, sure: 4.88, text: 'Şimdi aynı miktarda su, kırk beş santigrat derecede dengeye geliyor.' },
      { at: 21.2, sure: 7.76, text: 'Sıcaklık yükselince taneciklerin ortalama kinetik enerjisi artar ve sıvıdan ayrılabilen tanecik sayısı çoğalır.' },
      { at: 29.6, sure: 4.48, text: 'Bu nedenle sıcaklık arttıkça denge buhar basıncı da artar.' },
    ],
    not: [
      { t0: 12.0, t1: 15.2, yer: 'manometre', text: `25 °C: ${pShown('su', 25)} mmHg` },
      { t0: 21.4, t1: 34.6, yer: 'manometre', text: `45 °C: ${pShown('su', 45)} mmHg` },
    ],
    soru: {
      tahmin: true,
      q: 'Kapalı kaptaki su ısıtılırsa manometredeki fark nasıl değişir?',
      opts: ['Artar', 'Azalır', 'Değişmez'],
      a: 0,
      ok: { title: 'Sıcaklık etkisi', text: `Su 25 °C’ta ${pShown('su', 25)} mmHg, 45 °C’ta ${pShown('su', 45)} mmHg: sıcaklık arttıkça denge buhar basıncı artar.` },
      no: { title: 'Sıcaklık etkisi', text: `Denemeyi izle: su 25 °C’ta ${pShown('su', 25)} mmHg, 45 °C’ta ${pShown('su', 45)} mmHg. Sıcaklık arttıkça denge buhar basıncı artar.` },
    },
  },
  {
    id: 'tur',
    fikir: 'tur',
    ad: 'Sıvının türü',
    baslik: 'Sıvı değişince',
    alt: 'Sıvının türü',
    sure: 38.5,
    cumle: [
      { at: 0.6, sure: 3.2, text: 'Peki sıvının türü buhar basıncını etkiler mi?' },
      { at: 4.1, sure: 2.4, text: 'Tahminini seç, sonra izle.' },
      { at: 7.6, sure: 7.2, text: 'Aynı sıcaklıkta ve aynı miktarda üç sıvı sırayla deneniyor: su, etanol ve aseton.' },
      { at: 15.4, sure: 3.76, text: 'Su moleküllerini güçlü hidrojen bağları bir arada tutar.' },
      { at: 19.6, sure: 4.4, text: 'Etanolde ve asetonda moleküller arası etkileşim daha zayıftır.' },
      { at: 25.4, sure: 6.36, text: 'Etkileşim zayıfladıkça tanecikler sıvıdan daha kolay ayrılır ve denge buhar basıncı yükselir.' },
      { at: 32.6, sure: 4.0, text: 'Sıvının miktarı ise denge buhar basıncını değiştirmez.' },
    ],
    not: [
      { t0: 15.4, t1: 19.3, yer: 'manometre', text: `Su: ${pShown('su', 25)} mmHg` },
      { t0: 21.7, t1: 23.0, yer: 'manometre', text: `Etanol: ${pShown('etanol', 25)} mmHg` },
      { t0: 25.6, t1: 32.0, yer: 'manometre', text: `Aseton: ${pShown('aseton', 25)} mmHg` },
      { t0: 33.0, t1: 37.8, yer: 'manometre', text: 'Miktar değişti, fark aynı' },
    ],
    soru: {
      tahmin: true,
      q: 'Aynı sıcaklıkta su, etanol ve aseton denenirse manometredeki fark hangisinde en büyük olur?',
      opts: ['Asetonda', 'Suda', 'Üçünde de aynı olur'],
      a: 0,
      ok: {
        title: 'Sıvının türü',
        text: `25 °C’ta su ${pShown('su', 25)}, etanol ${pShown('etanol', 25)}, aseton ${pShown('aseton', 25)} mmHg. Tanecikleri arasındaki etkileşim zayıf olan sıvının denge buhar basıncı daha yüksektir.`,
      },
      no: {
        title: 'Sıvının türü',
        text: `Denemeyi izle: 25 °C’ta su ${pShown('su', 25)}, etanol ${pShown('etanol', 25)}, aseton ${pShown('aseton', 25)} mmHg. Etkileşim zayıfladıkça denge buhar basıncı yükselir.`,
      },
    },
  },
];

/**
 * Seslendirmesi olan bölümler (Files/ses/anlatim-<kimlik>.mp3). Listede olmayan bölüm altyazıyla oynar.
 */
export const SESLI = ['acik', 'kapali', 'sicaklik', 'tur'];

/** Öğren'in oynatıcısı ve özet adımı. */
export const DISCOVER = {
  oynat: 'Anlatımı oynat',
  durdur: 'Anlatımı durdur',
  geri: '5 saniye geri sar',
  ileri: '5 saniye ileri sar',
  cubuk: 'Anlatımın zamanı',
  hiz: 'Oynatma hızı',
  sec: 'Bölüm seç',
  siradaki: (ad) => `Sıradaki bölüm: ${ad}`,
  bitti: 'Bölüm bitti',
  sessiz: 'Ses kapalı: anlatım altyazıyla sürer.',
  sesYok: 'Bu bölümün seslendirmesi yüklü değil: anlatım altyazıyla sürer.',
  metin: 'Anlatım',
  soru: 'Soru',
  ozete: 'Özete geç',
  ozet: {
    title: 'Dört fikir, tek düzenek',
    text: '<p>Buharın basıncını belirleyen iki değişken var: sıcaklık ve sıvının türü. Kap açıksa basınç birikmez; sıvının miktarı ise denge buhar basıncını değiştirmez.</p>',
    card: {
      fikir: {
        title: 'Fikirler',
        items: RULE_KEYS.map((k) => `<b>${RULES[k].ad}.</b> ${RULES[k].tanim}`),
      },
      kavram: {
        title: 'Kavramlar',
        items: [
          '<b>Buharlaşma.</b> Sıvı yüzeyindeki yüksek enerjili taneciklerin gaz hâle geçmesi; her sıcaklıkta olur, endotermiktir.',
          '<b>Yoğuşma.</b> Buhar taneciklerinin yüzeye çarpıp yeniden sıvıya dönmesi.',
          '<b>Dinamik denge.</b> Kapalı kapta buharlaşma hızının yoğuşma hızına eşit olduğu durum.',
          '<b>Denge buhar basıncı.</b> Dengede buharın yaptığı basınç. Sıcaklığa ve sıvının türüne bağlıdır.',
        ],
      },
    },
  },
};

/** Basınç tablosu ve grafiği (göstergeler). */
export const TABLO = {
  baslik: 'Denge buhar basıncı (mmHg)',
  not: 'Değerler Antoine eşitliğiyle hesaplanmış, tam sayıya yuvarlanmıştır.',
  grafik: 'Sıcaklık (°C) ve denge buhar basıncı',
  acik: 'Kap açık: basınç birikmez',
};

/** Menü, başlıklar ve Hakkında sayfası. */
export const UI = {
  devam: 'Devam',
  oyna: 'Uygula’ya geç',
  gorunum: { acik: 'Açık görünüme geç', koyu: 'Koyu görünüme geç' },
  menu: {
    bastan: 'Baştan başla',
    ses: 'Ses',
    tam: 'Tam ekran',
    tamCik: 'Tam ekrandan çık',
    paylas: 'Paylaş',
    hakkinda: 'Hakkında',
  },
  paylasim: 'Buharlaşma ve denge buhar basıncı: sanal deney düzeneğinde izle, dene, sına.',
  hakkinda: {
    title: 'Buharlaşma ve Denge Buhar Basıncı',
    lead: 'Dereceli cam kap, termometre ve manometreden oluşan üç boyutlu bir düzenekte buharlaşmayı, dinamik dengeyi ve denge buhar basıncını etkileyen değişkenleri inceleme uygulaması.',
    program: 'Türkiye Yüzyılı Maarif Modeli, 9. sınıf kimya, 2. tema: Çeşitlilik',
    items: [['KİM.9.2.9', 'Sıvıların buhar basıncını etkileyen faktörlere ilişkin hipotez oluşturabilme.']],
    kavramlar: 'Buharlaşma, yoğuşma, dinamik denge, denge buhar basıncı, uçuculuk, bağımsız değişken, bağımlı değişken, kontrol değişkeni.',
    model:
      'Düzenek temsilîdir: manometrenin ölçeği sıkıştırılmıştır. Tanecik görünümü, kabın tanecik ölçeğindeki eşidir: sıvı birbirine değen taneciklerden oluşur, aralarında başka bir şey yoktur; buharda tanecikler birbirinden uzaktır. Sıvıdaki taneciklerin hidrojenleri açık mavi, buhardakilerin beyaz gösterilir; molekül aynıdır. Tanecik sayıları ve hızları gerçek sayılarla orantılı değildir; etanol ve aseton molekülleri küçültülmüş ölçekte çizilir. Basınç değerleri Antoine eşitliğiyle hesaplanmıştır (su, etanol, aseton; 15–45 °C).',
    ses: 'Öğren bölümündeki anlatım yapay zekâ ile seslendirilmiştir. İlk iki bölümün metni özgün uygulamadaki videoların anlatımıdır.',
  },
};

// ---------- Uygula ----------
const A = (k) => LIQ[k].ad;
const cap = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
/** Değişkenlerin adları. */
export const DEGISKEN = { kap: 'kabın açık ya da kapalı olması', T: 'sıcaklık', ml: 'sıvının miktarı', sivi: 'sıvının türü' };
const KISA = { kap: 'Kapak', T: 'Sıcaklık', ml: 'Miktar', sivi: 'Sıvının türü' };

/** Raftaki kartlar: { ad, alt, aria }. Kapak kartının adı duruma göre değişir. */
export const KARTLAR = {
  kapak: (s) => (s.kap === 'acik' ? { ad: 'Kapağı kapat', alt: 'Kap kapanır' } : { ad: 'Kapağı aç', alt: 'Buhar çıkar' }),
  isit: () => ({ ad: 'Isıt', alt: '+10 °C' }),
  sogut: () => ({ ad: 'Soğut', alt: '−10 °C' }),
  ekle: () => ({ ad: 'Sıvı ekle', alt: '+100 mL' }),
  azalt: () => ({ ad: 'Sıvı azalt', alt: '−100 mL' }),
  su: () => ({ ad: 'Su', alt: LIQ.su.formul }),
  etanol: () => ({ ad: 'Etanol', alt: LIQ.etanol.formul }),
  aseton: () => ({ ad: 'Aseton', alt: LIQ.aseton.formul }),
};

/** Görevlerin metinleri (sıra data/buhar.js içindeki TASKS ile aynı). */
export const GOREV = [
  { ad: 'Buharın basıncını ölç', text: 'Manometrenin iki kolu aynı seviyede. Buharın basıncı ölçülebilsin diye düzenekte neyi değiştirmelisin?' },
  { ad: 'Sıcaklık hipotezi', text: 'Hipotez: sıcaklık artarsa denge buhar basıncı artar. Sına: yalnızca sıcaklığı değiştirerek buhar basıncını artır.' },
  { ad: 'Sıcaklık hipotezi: ikinci ölçüm', text: 'Tek ölçüm yetmez. Sıcaklığı yine değiştir; buhar basıncı yine artsın.' },
  { ad: 'Etkisiz değişkeni bul', text: 'Denge buhar basıncını değiştirmeyen bir değişken var. Onu değiştir; fark aynı kalsın.' },
  { ad: 'Buhar basıncını düşür', text: 'Yalnızca sıcaklığı değiştirerek denge buhar basıncını düşür.' },
  { ad: 'Sıvının türü hipotezi', text: 'Hipotez: tanecikleri arasındaki etkileşim zayıf olan sıvının denge buhar basıncı daha yüksektir. Sına: sıcaklığı değiştirmeden buhar basıncını artır.' },
  { ad: 'Sıvının türü: tersini dene', text: 'Sıcaklığı değiştirmeden denge buhar basıncını düşür.' },
  { ad: 'Farkı sıfırla', text: 'Manometrenin iki kolunu yeniden aynı seviyeye getir.' },
  { ad: 'Dengeyi yeniden kur', text: 'Buharın basıncı yeniden ölçülebilsin.' },
  { ad: 'Serbest deneme', text: 'Denge buhar basıncını istediğin değişkenle artır.' },
];

const pTxt = (p) => `${Math.round(p)} mmHg`;
const degisim = (r) => `${pTxt(r.p0)} → ${pTxt(r.p1)}`;

export const PLAY = {
  baslik: 'Deney defteri',
  basla: { kind: 'info', title: 'Deney defteri', text: 'Görevi oku, raftan bir kart seç. Kart düzeneğe uygulanır; kurala uymuyorsa nedenini görür, geri alınır.' },
  surdur: { kind: 'info', title: 'Kaldığın yerden', text: 'Görevi oku, raftan bir kart seç.' },
  gorev: (i, n) => `Görev ${i + 1} / ${n}`,
  degisken: (t) => (t.degisken ? `Bağımsız değişken: ${KISA[t.degisken].toLocaleLowerCase('tr')} · bağımlı değişken: denge buhar basıncı` : 'Bağımsız değişkeni sen seç · bağımlı değişken: denge buhar basıncı'),
  sonraki: 'Sıradaki görev',
  ipucu: { kind: 'info', title: 'İpucu', text: 'Görevi yerine getiren kart rafta yanıp sönüyor.' },
  bekle: { kind: 'info', title: 'Düzenek değişiyor', text: 'Canlandırma bitince yeni kart seçebilirsin.' },
  /** Kart bu durumda bir şey değiştirmez. */
  dolu: (neden) =>
    ({
      sicak: { kind: 'info', title: 'En yüksek sıcaklık', text: 'Bu düzenekte sıcaklık 45 °C’ın üstüne çıkarılmıyor.' },
      soguk: { kind: 'info', title: 'En düşük sıcaklık', text: 'Bu düzenekte sıcaklık 15 °C’ın altına indirilmiyor.' },
      dolu: { kind: 'info', title: 'Kap doldu', text: 'Kaba en çok 300 mL sıvı konuyor.' },
      az: { kind: 'info', title: 'En az miktar', text: 'Kapta en az 100 mL sıvı kalmalı.' },
      ayni: { kind: 'info', title: 'Kapta zaten bu sıvı var', text: 'Başka bir sıvı seç.' },
      bitti: { kind: 'ok', title: 'Görevler tamam', text: 'Karneye bak ya da teste geç.' },
    })[neden] || { kind: 'info', title: 'Bu kart şimdi uygulanamıyor', text: '' },
  /** Kabul edilen hamle. r: kural motorunun yanıtı; s: yeni durum. */
  dogru(task, card, r) {
    const s = r.to;
    const ad = `${A(s.sivi)}, ${s.T} °C`;
    if (task.amac === 'kur') return { kind: 'ok', title: RULES.denge.ad, text: `Kap kapandı: buhar birikti, buharlaşma ve yoğuşma hızları eşitlendi. ${ad}: ${pTxt(r.p1)}.` };
    if (task.amac === 'sifir') return { kind: 'ok', title: RULES.buhar.ad, text: 'Kapak açılınca buhar uzaklaştı: basınç birikmiyor, iki kol aynı seviyede.' };
    if (task.amac === 'ayni') return { kind: 'ok', title: RULES.denge.ad, text: `Sıvının miktarı değişti (${s.ml} mL), fark aynı kaldı: denge buhar basıncı miktara bağlı değildir.` };
    if (r.v === 'T') return { kind: 'ok', title: RULES.sicaklik.ad, text: `${s.T} °C: ${degisim(r)}. ${r.p1 > r.p0 ? 'Sıcaklık arttı, sıvıdan ayrılabilen tanecik çoğaldı.' : 'Sıcaklık düştü, sıvıdan ayrılabilen tanecik azaldı.'}` };
    return { kind: 'ok', title: RULES.tur.ad, text: `${A(s.sivi)}: ${degisim(r)}. ${cap(LIQ[s.sivi].etkilesim)}.` };
  },
  /** Kurala aykırı hamle: fikrin adı ve somut neden. */
  aykiri(task, card, r) {
    const k = r.viol[0];
    const title = `${RULES[k].ad}: kurala aykırı`;
    const to = r.to;
    switch (r.tip) {
      case 'acik':
        return { kind: 'no', title, text: 'Kap açık: buhar uzaklaşıyor, basınç birikmiyor. Hangi kartı seçersen seç iki kol aynı seviyede kalır.' };
      case 'kacti':
        return { kind: 'no', title, text: `Kapak açılınca buhar kaçar: fark ${pTxt(r.p0)} iken sıfıra iner, denge bozulur.` };
      case 'degismez':
        return { kind: 'no', title, text: `Sıvının miktarı değişti (${to.ml} mL) ama fark ${pTxt(r.p1)} olarak kaldı: denge buhar basıncı miktara bağlı değildir.` };
      case 'yon':
        return r.v === 'T'
          ? { kind: 'no', title, text: `Sıcaklık ${to.T} °C oldu, buhar basıncı ${r.p1 > r.p0 ? 'arttı' : 'düştü'}: ${degisim(r)}. Görev tersini istiyor.` }
          : { kind: 'no', title, text: `${A(to.sivi)} seçildi, buhar basıncı ${r.p1 > r.p0 ? 'arttı' : 'düştü'}: ${degisim(r)}. Görev tersini istiyor.` };
      case 'kontrol':
        return { kind: 'no', title: `${KISA[r.v]}: kontrol değişkeni`, text: `Bu denemede yalnızca ${DEGISKEN[task.degisken]} değişmeli. ${cap(DEGISKEN[r.v])} da değişirse basıncı neyin değiştirdiği anlaşılmaz.` };
      case 'degisti':
        return { kind: 'no', title, text: `Basınç değişti: ${degisim(r)}. Görev, basıncı etkilemeyen değişkeni soruyor.` };
      default:
        return { kind: 'no', title, text: `Fark değişti ama sıfırlanmadı: ${degisim(r)}. Buharın kaptan çıkması gerek.` };
    }
  },
  geri: (i) => ({ kind: 'info', title: 'Son hamle geri alındı', text: `Görev ${i + 1} yeniden açık.` }),
  ornek: (ad) => ({ kind: 'info', title: 'Örnek durum', text: `${ad}. İlerlemen değişmedi.` }),
  don: 'Göreve dön',
  bitti: (n) => ({ kind: 'ok', title: 'Deney defteri tamam', text: `${n} görevin hepsini tamamladın.` }),
  defter: { baslik: 'Ölçümler', bos: 'Kabul edilen her hamle buraya bir satır olarak yazılır.', sut: ['#', 'Sıvı', '°C', 'mL', 'Kap', 'mmHg'] },
  mercek: 'Tanecik merceği',
};

/** Adadaki örnek menüsü (Uygula ve Test): hazır durumlar. */
export const ORNEK = [
  { id: 'acik', ad: 'Açık kap', alt: 'Su, 25 °C', s: { kap: 'acik', sivi: 'su', T: 25, ml: 200 } },
  { id: 'su25', ad: 'Su, 25 °C', alt: `${pShown('su', 25)} mmHg`, s: { kap: 'kapali', sivi: 'su', T: 25, ml: 200 } },
  { id: 'su45', ad: 'Su, 45 °C', alt: `${pShown('su', 45)} mmHg`, s: { kap: 'kapali', sivi: 'su', T: 45, ml: 200 } },
  { id: 'et25', ad: 'Etanol, 25 °C', alt: `${pShown('etanol', 25)} mmHg`, s: { kap: 'kapali', sivi: 'etanol', T: 25, ml: 200 } },
  { id: 'as25', ad: 'Aseton, 25 °C', alt: `${pShown('aseton', 25)} mmHg`, s: { kap: 'kapali', sivi: 'aseton', T: 25, ml: 200 } },
  { id: 'as45', ad: 'Aseton, 45 °C', alt: `${pShown('aseton', 45)} mmHg`, s: { kap: 'kapali', sivi: 'aseton', T: 45, ml: 200 } },
];

// ---------- Test ----------
// t: soru türü (tani, tahmin, uygulama, gosterim, aktarim). set: sahnedeki durum; mercek: tanecik görünümü açık mı.
// goster: yanıttan sonra düzenekte canlandırılan durum. fikir: sorunun ilgili olduğu fikir.
const K = (sivi, T, ml = 200) => ({ kap: 'kapali', sivi, T, ml });
const AC = (sivi, T, ml = 200) => ({ kap: 'acik', sivi, T, ml });
export const QUIZ = [
  {
    t: 'tani',
    fikir: 'buhar',
    set: AC('su', 25),
    mercek: true,
    q: 'Tanecik görünümünde yüzeyden ayrılan tanecikler kaba geri dönmüyor. Bu durum hangisini gösterir?',
    opts: ['Kap açık: buhar uzaklaşıyor', 'Kap kapalı: denge kurulmuş', 'Sıvı kaynıyor'],
    a: 0,
    why: 'Kap açıkken buhar tanecikleri ortama yayılır. Yoğuşma buharlaşmayı dengeleyemez; basınç birikmez, sıvı azalır.',
  },
  {
    t: 'tani',
    fikir: 'denge',
    set: K('su', 25),
    mercek: true,
    q: 'Kap kapalı ve manometredeki fark bir süredir sabit. Kapta şu an ne oluyor?',
    opts: ['Buharlaşma ve yoğuşma eşit hızda sürüyor', 'Buharlaşma da yoğuşma da durdu', 'Yalnızca yoğuşma sürüyor'],
    a: 0,
    why: 'Denge dinamiktir: tanecikler yüzeyden ayrılmayı ve yüzeye dönmeyi sürdürür. Hızlar eşit olduğu için buharın basıncı değişmez.',
  },
  {
    t: 'tani',
    fikir: 'buhar',
    set: AC('su', 25, 300),
    mercek: true,
    q: 'Açık kaptaki su buharlaşırken termometredeki değer biraz düşer. Nedeni hangisidir?',
    opts: ['Ayrılan tanecikler gereken enerjiyi sıvıdan alır', 'Buhar tanecikleri termometreyi soğutur', 'Su azaldıkça ısı açığa çıkar'],
    a: 0,
    why: 'Buharlaşma endotermiktir. Yüzeyden ayrılan tanecikler, etkileşimleri yenmek için gereken enerjiyi geride kalan sıvıdan alır; sıvı soğur.',
  },
  {
    t: 'tahmin',
    fikir: 'sicaklik',
    set: K('su', 25),
    q: 'Kapalı kaptaki su 25 °C’tan 45 °C’a ısıtılırsa manometredeki fark nasıl değişir?',
    opts: ['Artar', 'Azalır', 'Değişmez'],
    a: 0,
    goster: K('su', 45),
    why: `Sıcaklık arttıkça sıvıdan ayrılabilen tanecik çoğalır: ${pShown('su', 25)} mmHg olan denge buhar basıncı ${pShown('su', 45)} mmHg olur.`,
  },
  {
    t: 'tahmin',
    fikir: 'denge',
    set: K('su', 25, 100),
    q: 'Kapalı kapta 100 mL su var. Aynı sıcaklıkta kaba 200 mL su daha eklenirse denge buhar basıncı ne olur?',
    opts: ['Değişmez', 'Üç katına çıkar', 'Azalır'],
    a: 0,
    goster: K('su', 25, 300),
    why: `Denge buhar basıncı sıvının miktarına bağlı değildir: 100 mL’de de 300 mL’de de ${pShown('su', 25)} mmHg.`,
  },
  {
    t: 'uygulama',
    fikir: 'tur',
    set: K('etanol', 25),
    q: 'Kapta etanol var. Sıcaklığı değiştirmeden buhar basıncını artırmak için hangisi yapılmalı?',
    opts: ['Etanol yerine aseton kullanılmalı', 'Etanol yerine su kullanılmalı', 'Etanolün miktarı artırılmalı'],
    a: 0,
    goster: K('aseton', 25),
    why: `Asetonun tanecikleri arasındaki etkileşim etanolünkinden zayıftır: 25 °C’ta etanol ${pShown('etanol', 25)}, aseton ${pShown('aseton', 25)} mmHg.`,
  },
  {
    t: 'uygulama',
    fikir: 'sicaklik',
    set: K('su', 25),
    q: '“Sıcaklık arttıkça denge buhar basıncı artar” hipotezi sınanacak. Deneme boyunca hangisi değiştirilmeli?',
    opts: ['Yalnızca sıcaklık', 'Sıcaklık ve sıvının türü', 'Yalnızca sıvının miktarı'],
    a: 0,
    goster: K('su', 35),
    why: 'Bağımsız değişken sıcaklıktır; sıvının türü ve miktarı kontrol değişkenidir. Birden çok değişken değişirse sonucu hangisinin değiştirdiği anlaşılmaz.',
  },
  {
    t: 'gosterim',
    fikir: 'denge',
    set: K('etanol', 35),
    q: 'Manometrede havaya açık kol, kaba bağlı koldan daha yüksekte. İki kol arasındaki fark neyi gösterir?',
    opts: ['Kaptaki buharın basıncını', 'Sıvının sıcaklığını', 'Kaptaki sıvının hacmini'],
    a: 0,
    why: 'Buhar kaba bağlı koldaki cıvayı aşağı iter; açık koldaki cıva yükselir. Fark, buharın basıncı kadardır (mmHg).',
  },
  {
    t: 'aktarim',
    fikir: 'buhar',
    set: AC('su', 25),
    mercek: true,
    q: 'Islak çamaşır açık havada kurur, ağzı bağlı bir poşetin içinde ise kurumaz. Nedeni hangisidir?',
    opts: ['Poşette buharlaşma ve yoğuşma dengeye ulaşır; açık havada buhar uzaklaşır', 'Poşetin içinde su hiç buharlaşmaz', 'Açık havada su kaynar'],
    a: 0,
    goster: K('su', 25),
    why: 'Poşet kapalı kap gibidir: buhar birikir, yoğuşma hızı buharlaşma hızına eşitlenir ve sıvı azalmaz. Açık havada buhar uzaklaştığı için buharlaşma sürer.',
  },
  {
    t: 'aktarim',
    fikir: 'tur',
    set: K('su', 25),
    q: 'Ele dökülen kolonya (etanol içerir) aynı sıcaklıktaki sudan daha çabuk uçar. Buna göre hangisi doğrudur?',
    opts: ['Etanolün denge buhar basıncı suyunkinden yüksektir', 'Suyun denge buhar basıncı etanolünkinden yüksektir', 'İkisinin denge buhar basıncı eşittir'],
    a: 0,
    goster: K('etanol', 25),
    why: `Etanolün tanecikleri arasındaki etkileşim suyunkinden zayıftır; tanecikler yüzeyden daha kolay ayrılır. 25 °C’ta su ${pShown('su', 25)}, etanol ${pShown('etanol', 25)} mmHg.`,
  },
];
/** Bir testte sorulan soru sayısı. */
export const QUIZ_LEN = 8;
/** Her testte en az birer soru gelen türler. */
export const QUIZ_TYPES = ['tani', 'tahmin', 'uygulama', 'gosterim', 'aktarim'];
