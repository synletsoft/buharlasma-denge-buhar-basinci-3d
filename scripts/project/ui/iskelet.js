// Oyunun sayfa iskeleti. Sayfayı (index.html) Construct ürettiği için oyunun öğeleri betikle kurulur:
// 3B sahnenin tuvali, üst şerit, durum adası (Öğren'de oynatıcı), altyazı, bilgi paneli, menü ve bildirimler tek bir
// #stage öğesinin içindedir. Tanecik merceğinin öğelerini scene/mercek.js ekler.
// #stage bütün pencereyi kaplar ve Construct'ın tuvalinin üstünde durur; "game" yerleşimi açılana dek görünmez
// (oyun.css: html.oyunda #stage).

const HTML = `
  <canvas id="gl" aria-label="Üç boyutlu sahne: sürükleyerek döndür, iki parmakla yakınlaştır"></canvas>

  <header id="topbar">
    <div id="seg-slot"></div>
    <div id="tools" class="glass">
      <button id="theme" class="tb" type="button" role="switch" aria-checked="true" aria-label="Koyu görünüm"></button>
      <button id="more" class="tb" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Diğer seçenekler" title="Diğer seçenekler"></button>
    </div>
  </header>

  <div id="island-wrap" hidden></div>
  <button id="lens-chip" class="glass" type="button" hidden></button>
  <div id="caption" hidden><p></p></div>

  <aside id="sheet" class="glass" data-detent="medium" aria-label="Bilgi paneli">
    <div id="grab" role="button" tabindex="0" aria-controls="sh-body" aria-expanded="true" aria-label="Paneli büyüt ya da küçült"><i></i></div>
    <header id="sh-head" hidden>
      <button id="sh-back" class="ib" type="button" aria-label="Önceki adım" title="Önceki adım" hidden></button>
      <span id="sh-cap"></span>
      <div id="sh-acc"></div>
    </header>
    <div id="sh-peek" hidden></div>
    <div id="sh-body"><h1 class="title">Sahne hazırlanıyor…</h1></div>
    <footer id="sh-foot" hidden></footer>
  </aside>

  <div id="menu" class="menu glass" role="menu" aria-label="Diğer seçenekler" hidden></div>
  <div id="pop" class="pop glass" role="dialog" aria-label="Fikrin tanımı" hidden></div>
  <div id="about" class="scrim" hidden></div>
  <div id="toast" class="glass" role="status"></div>
  <div id="live" class="vh" role="status" aria-live="polite"></div>
  <div id="lost" class="glass" role="alert">3B görüntü yeniden hazırlanıyor… <button class="btn tinted" type="button" id="reload">Yenile</button></div>
`;

/** Sayfa üst bilgisinde adı verilen meta etiketini bulur; yoksa oluşturur. */
function meta(name, content) {
  let m = document.querySelector(`meta[name="${name}"]`);
  if (!m) {
    m = document.createElement('meta');
    m.name = name;
    document.head.appendChild(m);
  }
  if (content !== undefined) m.content = content;
  return m;
}

/** #stage öğesini kurar ve sayfaya ekler. Dönen: #stage. */
export function kurIskelet() {
  const root = document.documentElement;
  root.lang = 'tr';
  // çentikli telefonlarda sahne ekranın tamamına yayılır (güvenli alan boşluklarını oyun.css bırakır)
  const vp = meta('viewport');
  if (!/viewport-fit/.test(vp.content)) vp.content = `${vp.content ? vp.content + ', ' : 'width=device-width, initial-scale=1, '}viewport-fit=cover`;
  // tarayıcı çubuğunun rengi: Synlet açılışında beyaz; oyun açılınca etkin görünümün zemin rengi olur
  meta('theme-color', '#ffffff');

  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.innerHTML = HTML;
  document.body.appendChild(stage);
  return stage;
}
