// Test: sorular karıştırılır; her soru düzeneğin bir durumuyla sorulur, yanıttan sonra doğrusu düzenekte canlandırılır.
// Seçeneklerin sırası her soruda karışır. Sonuç bir halkayla verilir.
import * as tw from '../core/tween.js';
import { sfx } from '../core/audio.js';
import { PARCA, QUIZ, QUIZ_LEN, QUIZ_TYPES, RULE_KEYS } from '../data/content.js';
import * as K from '../ui/kit.js';
import { camOf, caption, clearCaptions, mix, sync } from './common.js';

export function buildQuiz(app) {
  const { D, H } = app;
  let items = [];
  let idx = 0;
  let score = 0;
  let answered = false;
  let ui = null;
  let opts = null;
  let shuffled = null;
  let note = null;

  function setScene(it) {
    tw.clearScope('quiz');
    clearCaptions();
    D.setState(it.set);
    // tanecik görünümü her soruda açıktır: düzeneğin o anki durumunu gösterir
    app.lensCtl.set({ avail: true, want: true }, true);
    sync(app);
  }

  /** Yanıttan sonra doğrusu gösterilir: düzenek sorunun anlattığı duruma canlanarak geçer. */
  function reveal(it) {
    if (!it.goster) return;
    tw.after(0.9, () => {
      const dur = D.accept(it.goster);
      sfx.play('etiket', 1, false);
      tw.after(Math.max(0.4, dur), () => {
        sync(app, { lights: { [it.fikir]: 'ok' }, blink: [it.fikir] });
        D.flash('ok');
      }, 'quiz');
    }, 'quiz');
  }

  function ask() {
    answered = false;
    const it = items[idx];
    setScene(it);
    shuffled = mix(it.opts, it.a);
    opts = K.options(shuffled.items, answer);
    note = K.callout();
    ui.head({ caption: `Soru ${idx + 1} / ${items.length}`, accessory: K.progress(idx, items.length) });
    ui.peek(K.h('p', 'pk-title', it.q), { compactOnly: true });
    ui.body(K.h('p', 'q big', it.q), opts.el, note.el);
    ui.foot();
  }

  function answer(v) {
    if (answered) return;
    answered = true;
    const it = items[idx];
    const ok = v === shuffled.a;
    if (ok) {
      score++;
      sfx.play('dogru');
    } else {
      sfx.play('yanlis');
      opts.mark(v, 'no');
    }
    opts.mark(shuffled.a, 'ok');
    opts.lock();
    // sorunun fikri adada işaretlenir
    H.lights({ [it.fikir]: ok ? 'ok' : 'bad' }, [it.fikir]);
    note.set({ kind: ok ? 'ok' : 'no', title: ok ? 'Doğru' : `Doğru yanıt: ${it.opts[it.a]}`, text: it.why });
    const noteEl = note.el;
    requestAnimationFrame(() => noteEl.scrollIntoView({ block: 'nearest', behavior: tw.isQuick() ? 'auto' : 'smooth' }));
    reveal(it);
    const last = idx === items.length - 1;
    ui.head({ caption: `Soru ${idx + 1} / ${items.length}`, accessory: K.progress(idx + 1, items.length) });
    ui.foot(
      K.button({
        label: last ? 'Sonucu gör' : 'Sonraki soru',
        kind: 'prominent',
        id: 'c-nextq',
        on: () => {
          tw.clearScope('quiz');
          if (last) result();
          else {
            idx++;
            ask();
          }
        },
      }),
    );
    if (!ui.isSide() && ui.getDetent() === 'compact') ui.detent('medium');
  }

  function result() {
    setScene({ set: { kap: 'kapali', sivi: 'su', T: 25, ml: 200 }, mercek: true });
    const n = items.length;
    let text = 'Öğren bölümündeki anlatımı yeniden izle, sonra tekrar dene.';
    if (score >= Math.ceil(n * 0.85)) {
      text = 'Konuyu kavramışsın.';
      ui.celebrate();
      sfx.play('kutlama');
    } else if (score >= Math.ceil(n * 0.6)) {
      text = 'İyi gidiyorsun. Yanlış yaptığın soruların fikirlerine Öğren bölümünde bir kez daha göz at.';
    }
    const box = K.h('div', 'result');
    box.append(K.ring(score, n), K.h('h1', 'title', `${n} sorudan ${score} doğru`), K.h('p', 'lead', text));
    ui.head({ caption: 'Sonuç' });
    ui.peek(K.h('p', 'pk-title', `${n} sorudan ${score} doğru`), { compactOnly: true });
    ui.body(box);
    ui.foot(K.button({ label: 'Yeniden dene', kind: 'prominent', id: 'c-again', on: start }));
    answered = true;
  }

  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  function start() {
    // her türden bir soru kesin gelir; kalanlar havuzdan rastgele tamamlanır, sonra sıra karıştırılır
    const pool = shuffle(QUIZ.slice());
    const chosen = QUIZ_TYPES.map((t) => pool.find((q) => q.t === t)).filter(Boolean);
    for (const q of pool) if (chosen.length < QUIZ_LEN && !chosen.includes(q)) chosen.push(q);
    items = shuffle(chosen);
    idx = 0;
    score = 0;
    ask();
  }

  if (window.__TEST__) {
    app._quiz = (order) => {
      items = order.map((i) => QUIZ[i]);
      idx = 0;
      score = 0;
      ask();
    };
    /** Sınama: doğru (true) ya da yanlış (false) seçeneğin karışık sıradaki yeri. */
    app._quizPick = (right) => (right ? shuffled.a : (shuffled.a + 1) % shuffled.items.length);
    app._quizState = () => ({ idx, score, n: items.length, answered });
  }

  return {
    detent: 'medium',
    steps: [
      {
        title: 'Test',
        cam: camOf('near'),
        enter(u) {
          ui = u;
          for (const k of RULE_KEYS) H.lock(k, false);
          start();
        },
        exit() {
          tw.clearScope('quiz');
          clearCaptions();
          ui = null;
        },
        /** Dokunulan parçanın adı görünür. */
        tap(part) {
          caption(app, part, PARCA[part] || '', 2.4);
        },
        update() {},
      },
    ],
  };
}
