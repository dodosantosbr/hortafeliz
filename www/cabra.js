(function () {
  if (
    typeof S === "undefined" ||
    typeof PANELS === "undefined" ||
    typeof openPanel !== "function"
  )
    return;

  /* ================= AJUSTES ================= */
  var CABRA_PRICE = 400;
  var CABRA_LVL = 3; /* nível para liberar (ajuste) */
  var CABRA_MS = 90 * 60 * 1000; /* teste: 20000 = 20 s */
  var LEITE_PRICE = 200; /* valor de 1 leite no Armazém */
  var CABRA_XP = 40;
  var SOM_ARQUIVO = "som/cabra.mp3";
  var PLANTA_SEL = ".canteiro .planta, .plot .plant";

  var FRASE_MIN = 20000,
    FRASE_MAX = 40000;
  var PULO_MIN = 15000,
    PULO_MAX = 30000;
  var GAG_CHANCE = 0.01;

  var FRASES = {
    aleatorias: [
      "Méééé! Quem é o chefe aqui? EU!",
      "Comi a cerca. Tava boa.",
      "Não fui eu. Foi a ovelha.",
      "Tô só pastando e julgando você.",
      "Me chamaram de bode ontem. Nunca esqueci.",
      "Posso comer essa placa? Só uma mordidinha.",
      "Eu sou a estrela dessa fazenda e ninguém me avisou?",
    ],
    pronto: [
      "Tá cheio! Me ordenha logo que eu tô explodindo!",
      "Leite fresquinho, direto do talento.",
    ],
    recolher: [
      "Aí sim! Agora me paga um feno!",
      "Obrigada, pode voltar amanhã.",
    ],
    comprada: ["Cheguei! Podem aplaudir.", "Quem manda aqui agora sou eu."],
    cabecada: [
      "Ainda não! Volta depois!",
      "Tá me apressando? Não vou fazer mais rápido.",
    ],
    bronca: "Isso não é pra comer?! Ué.",
    acordou: "MÉÉÉ!",
  };

  /* ================= CSS ================= */
  var st = document.createElement("style");
  st.textContent =
    '.pi[data-id="cabra"]{display:none}' +
    '.app.has-cabra .pi[data-id="cabra"]{display:block}' +
    ".cbadge{position:absolute;top:-16%;left:calc(50% - 10px);width:20px;height:20px;border-radius:50%;" +
    "background:var(--coin);color:#5a3d00;border:2px solid #fff;font:700 12px/16px var(--font-body);" +
    "text-align:center;pointer-events:none;z-index:2}" +
    "@keyframes cabra-pulo{0%{translate:0 0}40%{translate:0 -14px}70%{translate:0 -5px}100%{translate:0 0}}" +
    "@keyframes cabra-cabecada{0%{translate:0 0;rotate:0deg}30%{translate:-10px 0;rotate:-10deg}60%{translate:8px 0;rotate:6deg}100%{translate:0 0;rotate:0deg}}" +
    "@keyframes cabra-mastiga{0%,100%{scale:1 1}25%{scale:1.04 .97}50%{scale:.98 1.03}75%{scale:1.03 .98}}" +
    ".cabra-a-pulo{animation:cabra-pulo .6s ease-in-out 1}" +
    ".cabra-a-cabecada{animation:cabra-cabecada .5s ease-in-out 1}" +
    ".cabra-cv{position:absolute;left:50%;bottom:0;pointer-events:none;transform-origin:50% 100%;filter:drop-shadow(0 3px 2px rgba(0,0,0,.28))}" +
    ".cabra-a-sono{rotate:8deg;filter:brightness(.8)}" +
    "#cabra-bal{position:fixed;display:none;z-index:9990;max-width:200px;padding:6px 10px;border-radius:12px;" +
    "background:#fffdf2;color:#2c3a20;border:2px solid #3a2f2a;font:700 12px/1.25 var(--font-body,sans-serif);" +
    "text-align:center;pointer-events:none;box-shadow:0 2px 0 rgba(0,0,0,.25)}";
  document.head.appendChild(st);

  var balao = document.createElement("div");
  balao.id = "cabra-bal";
  document.body.appendChild(balao);

  /* ================= AUXILIARES ================= */
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function pick(l) {
    return l[Math.floor(Math.random() * l.length)];
  }
  function elCabra() {
    return document.querySelector('.pi[data-id="cabra"]');
  }
  function ready() {
    return !!S.cabra && Date.now() >= (S.cabra.next || 0);
  }
  function tocarSom() {
    try {
      new Audio(SOM_ARQUIVO).play().catch(function () {});
    } catch (e) {}
  }
  function anim(cls, ms) {
    var e = elCabra();
    if (!e) return;
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
    setTimeout(function () {
      e.classList.remove(cls);
    }, ms || 700);
  }
  var balaoT = 0;
  function falar(txt, ms) {
    var e = elCabra();
    if (!e || !S.cabra || document.hidden) return;
    balao.textContent = txt;
    balao.style.display = "block";
    var r = e.getBoundingClientRect(),
      w = balao.offsetWidth;
    balao.style.left =
      Math.max(
        4,
        Math.min(window.innerWidth - w - 4, r.left + r.width / 2 - w / 2),
      ) + "px";
    balao.style.top = Math.max(4, r.top - balao.offsetHeight - 8) + "px";
    clearTimeout(balaoT);
    balaoT = setTimeout(function () {
      balao.style.display = "none";
    }, ms || 3500);
  }
  function sellLeite(n) {
    n = Math.min(n, S.leiteCabra || 0);
    if (n <= 0) return 0;
    var g = n * LEITE_PRICE;
    S.coins += g;
    S.stats.sold += g;
    S.leiteCabra -= n;
    return g;
  }

  /* ================= APARÊNCIA / SYNC ================= */
  var jaAvisou = false;
  function sync() {
    var app = $("app"),
      has = !!S.cabra;
    app.classList.toggle("has-cabra", has);
    if (!has) return;
    var el = elCabra();
    if (!el) return;
    var bd = el.querySelector(".cbadge");
    if (ready() && !bd) {
      bd = document.createElement("div");
      bd.className = "cbadge";
      bd.textContent = "!";
      el.appendChild(bd);
    } else if (!ready() && bd) bd.remove();
    if (ready() && !jaAvisou) {
      jaAvisou = true;
      falar(pick(FRASES.pronto));
    }
    if (!ready()) jaAvisou = false;
  }

  /* tocar na cabra abre o painel */
  document.addEventListener(
    "click",
    function (e) {
      if (/editar/.test(location.hash)) return;
      var el = e.target.closest && e.target.closest('.pi[data-id="cabra"]');
      if (!el || !S.cabra) return;
      e.stopPropagation();
      tocarSom();
      if (!ready()) {
        anim("cabra-a-cabecada", 600);
        falar(pick(FRASES.cabecada));
      }
      openPanel("cabra");
    },
    true,
  );

  /* ================= PAINEL ================= */
  function pCabra() {
    if (!S.cabra)
      return '<p class="txt">Você não tem uma cabra. Compre na Loja.</p>';
    var r = ready(),
      left = ((S.cabra.next || 0) - Date.now()) / 1000,
      f = r ? 1 : Math.max(0, Math.min(1, 1 - (left * 1000) / CABRA_MS));
    return (
      '<p class="txt">' +
      (r
        ? "O leite está pronto! Ao recolher, você ganha <strong>1 leite de cabra</strong> no Armazém (vale <strong>" +
          LEITE_PRICE +
          " moedas</strong>)."
        : "O leite está sendo produzido. Faltam <strong>" +
          fmt(left) +
          "</strong>.") +
      "</p>" +
      '<div class="pb"><i style="width:' +
      f * 100 +
      '%"></i></div>' +
      '<div class="acts" style="margin-top:12px;justify-content:flex-start">' +
      '<button class="btn main" data-act="cabracollect"' +
      (r ? "" : " disabled") +
      ">" +
      (r ? "Recolher leite" : "Leite sendo produzido") +
      "</button></div>"
    );
  }
  PANELS.cabra = ["Cabra", pCabra];

  /* ================= LOJA ================= */
  function shopCabra() {
    var has = !!S.cabra,
      lock = S.lvl < CABRA_LVL;
    return (
      '<div class="item"><div><strong>Cabra</strong><span class="note">Recolha o leite a cada ' +
      fmt(CABRA_MS / 1000) +
      ". Cada leite vale " +
      LEITE_PRICE +
      " moedas no Armazém. " +
      (lock ? "Libera no nível " + CABRA_LVL + "." : "") +
      '</span></div><div class="acts"><button class="btn" data-act="buycabra"' +
      (has || lock ? " disabled" : "") +
      ">" +
      (has
        ? "Comprada"
        : lock
          ? "Nível " + CABRA_LVL
          : CABRA_PRICE + " moedas") +
      "</button></div></div>"
    );
  }
  var _loja = PANELS.loja[1];
  PANELS.loja[1] = function () {
    var box = document.createElement("div");
    box.innerHTML = _loja();
    var novo = document.createElement("div");
    novo.innerHTML = shopCabra();
    novo = novo.firstChild;
    var achou = false;
    box.querySelectorAll(".item").forEach(function (it) {
      var s = it.querySelector("strong");
      if (!achou && s && /^cabra/i.test(s.textContent.trim())) {
        it.parentNode.replaceChild(novo, it);
        achou = true;
      }
    });
    if (!achou) box.appendChild(novo);
    return box.innerHTML;
  };

  /* ================= CLIQUES ================= */
  $("pbody").addEventListener(
    "click",
    function (e) {
      var b = e.target.closest("[data-act]");
      if (!b || b.disabled) return;
      var a = b.dataset.act;

      if (a === "buycabra") {
        if (S.cabra) toast("Você já tem uma cabra.");
        else if (S.lvl < CABRA_LVL)
          toast("Cabra libera no nível " + CABRA_LVL + ".");
        else if (S.coins < CABRA_PRICE)
          toast("Faltam " + (CABRA_PRICE - S.coins) + " moedas.");
        else {
          S.coins -= CABRA_PRICE;
          S.cabra = { next: Date.now() + CABRA_MS };
          toast("Compra feita: cabra.");
          log("Você comprou uma cabra.");
          setTimeout(function () {
            falar(pick(FRASES.comprada));
            anim("cabra-a-pulo", 700);
            tocarSom();
          }, 600);
        }
      } else if (a === "cabracollect") {
        if (!ready()) return;
        S.cabra.next = Date.now() + CABRA_MS;
        S.leiteCabra = (S.leiteCabra || 0) + 1;
        addXp(CABRA_XP);
        sfx("h4");
        toast("Leite recolhido! 1 leite de cabra guardado no Armazém.");
        log("Você recolheu o leite da cabra.");
        falar(pick(FRASES.recolher));
        anim("cabra-a-pulo", 700);
        closePanel();
      } else if (a === "sellleitecabra") {
        var g = sellLeite(b.dataset.n === "all" ? S.leiteCabra || 0 : 1);
        if (g) toast("Vendido por " + g + " moedas.");
      } else if (a === "sellall") {
        /* não paro o evento: quem vende o resto também roda */
        var t = sellLeite(S.leiteCabra || 0);
        if (t) toast("Leite vendido por " + t + " moedas.");
        after();
        sync();
        return;
      } else return;

      e.stopPropagation();
      after();
      sync();
    },
    true,
  );

  /* ================= SPRITE (canvas) ================= */
  /* Folha img/cabra_pastar.png: 6 quadros iguais lado a lado.
     1 em pé, 2 abaixando, 3 comendo, 4 grama na boca, 5 mastigando, 6 em pé sorrindo.
     Cada quadro é recortado com drawImage pelo retângulo exato, então não
     "vaza" pedaço do quadro vizinho. O quadro 1 também faz o papel de "parado". */
  var SP_ARQ = "img/cabra_pastar.png?v=6";
  var SP_N = 6;
  var SP_ESCALA = 1; /* tamanho do sprite vs imagem parada (1.1 = 10% maior) */
  var PASTO_MIN = 12000,
    PASTO_MAX = 25000; /* a cada quanto tempo ela pasta */
  var PASTO_SEQ = [
    /* [quadro 0-5, duração em ms] */ [0, 250],
    [1, 250],
    [2, 450],
    [3, 450],
    [4, 300],
    [3, 300],
    [4, 300],
    [3, 300],
    [4, 300],
    [5, 500],
  ];
  var REDUZ =
    window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var sheet = null;
  var sp = {
    el: null,
    cv: null,
    ctx: null,
    img: null,
    cw: 0,
    ch: 0,
    nome: "parado",
    i: 0,
    t: 0,
    tempo: 0,
    pulo: 0,
    flip: false,
    fc: 0,
    desenhado: -1,
    prox: 0,
  };
  var spImg = new Image();
  spImg.onload = function () {
    sheet = spImg;
  };
  spImg.onerror = function () {
    console.warn("[cabra] não achei " + SP_ARQ);
  };
  spImg.src = SP_ARQ;

  function spProx() {
    sp.prox = Date.now() + rand(PASTO_MIN, PASTO_MAX);
  }
  spProx();

  function spMonta(el) {
    var img = el.querySelector("img:not(.lama)");
    if (!img) return;
    var cv = document.createElement("canvas");
    cv.className = "cabra-cv";
    sp.cw = Math.round(sheet.naturalWidth / SP_N);
    sp.ch = sheet.naturalHeight;
    cv.width = sp.cw;
    cv.height = sp.ch;
    el.appendChild(cv);
    img.classList.remove("wander");
    img.classList.remove("idle");
    img.style.animation = "none";
    img.style.visibility = "hidden"; /* mantém o tamanho e o clique do .pi */
    sp.el = el;
    sp.cv = cv;
    sp.img = img;
    sp.ctx = cv.getContext("2d");
    sp.desenhado = -1;
    el.dataset.cb = "1";
    if (!el._cbL) {
      el._cbL = 1;
      el.addEventListener("pointerdown", function () {
        if (sp.pulo > 0) return;
        sp.pulo = 0.45;
        try {
          appPop(el, "♥");
        } catch (e) {}
      });
    }
  }
  function spVerifica() {
    if (!sheet || !S.cabra) return;
    var el = elCabra();
    if (!el) return;
    if (el.dataset.cb && el.querySelector("canvas.cabra-cv")) return;
    delete el.dataset.cb;
    spMonta(el);
  }
  function pastar() {
    if (!sp.cv) return;
    sp.nome = "pastar";
    sp.i = 0;
    sp.t = 0;
  }
  var spUlt = 0;
  function spLoop(agora) {
    requestAnimationFrame(spLoop);
    var dt = Math.min(0.1, (agora - spUlt) / 1000 || 0);
    spUlt = agora;
    var el = sp.el,
      cv = sp.cv;
    if (!el || !cv || !document.body.contains(el) || !el.contains(cv)) return;
    var app = $("app"),
      noite = !!app && app.getAttribute("data-phase") === "night";

    /* tamanho: mesma altura da imagem parada */
    var h = sp.img.offsetHeight * SP_ESCALA;
    if (h > 0) {
      cv.style.height = h + "px";
      cv.style.width = (h * sp.cw) / sp.ch + "px";
    }

    /* qual quadro */
    var q = 0;
    if (sp.nome === "pastar") {
      sp.t += dt * 1000;
      var passo = PASTO_SEQ[sp.i];
      while (sp.t >= passo[1]) {
        sp.t -= passo[1];
        sp.i++;
        if (sp.i >= PASTO_SEQ.length) {
          sp.nome = "parado";
          sp.i = 0;
          sp.t = 0;
          spProx();
          break;
        }
        passo = PASTO_SEQ[sp.i];
      }
      q = sp.nome === "pastar" ? PASTO_SEQ[sp.i][0] : 0;
    } else if (!noite && !REDUZ && !document.hidden && Date.now() >= sp.prox) {
      pastar();
      q = PASTO_SEQ[0][0];
    }
    if (q !== sp.desenhado) {
      sp.ctx.clearRect(0, 0, sp.cw, sp.ch);
      sp.ctx.drawImage(sheet, q * sp.cw, 0, sp.cw, sp.ch, 0, 0, sp.cw, sp.ch);
      sp.desenhado = q;
    }

    /* espelhamento da imagem original (se o jogo virou a cabra) */
    sp.fc += dt;
    if (sp.fc > 0.5) {
      sp.fc = 0;
      var t = getComputedStyle(sp.img).transform,
        m;
      sp.flip = !!(
        t &&
        t !== "none" &&
        (m = t.match(/matrix\(([^)]+)\)/)) &&
        parseFloat(m[1].split(",")[0]) < 0
      );
    }

    /* respiração, sono e pulo ao tocar */
    sp.tempo += dt;
    var sy = noite
      ? 0.94 + 0.015 * Math.sin(sp.tempo * 1.2)
      : 1 + 0.012 * Math.sin(sp.tempo * 2.2);
    var hop = 0;
    if (sp.pulo > 0) {
      sp.pulo -= dt;
      hop =
        Math.sin(Math.PI * (1 - Math.max(0, sp.pulo) / 0.45)) *
        0.3 *
        el.offsetWidth;
    }
    cv.style.transform =
      "translateX(-50%) translateY(" +
      (-hop).toFixed(1) +
      "px) scaleY(" +
      sy.toFixed(3) +
      ")" +
      (sp.flip ? " scaleX(-1)" : "");

    /* quem está mais embaixo na tela fica na frente */
    if (app) {
      var ar = app.getBoundingClientRect(),
        r = el.getBoundingClientRect();
      el.style.zIndex = Math.round(((r.bottom - ar.top) / ar.height) * 100);
    }
  }
  setInterval(spVerifica, 500);
  requestAnimationFrame(spLoop);

  /* ================= PERSONALIDADE ================= */
  function gagPlanta() {
    var alvo = document.querySelector(PLANTA_SEL);
    anim("cabra-a-cabecada", 600);
    falar(alvo ? "Hmm... essa plantinha parece gostosa." : FRASES.bronca, 2500);
    if (alvo)
      setTimeout(function () {
        falar(FRASES.bronca, 3000);
      }, 2600);
  }
  function gagSono() {
    var e = elCabra();
    if (!e) return;
    e.classList.add("cabra-a-sono");
    falar("Zzz...", 3500);
    setTimeout(function () {
      e.classList.remove("cabra-a-sono");
      falar(FRASES.acordou, 2500);
      anim("cabra-a-pulo", 700);
      tocarSom();
    }, 4000);
  }
  function ciclFrase() {
    setTimeout(
      function () {
        var app = $("app");
        var noite = app && app.getAttribute("data-phase") === "night";
        if (!document.hidden && !noite && S.cabra && elCabra()) {
          if (Math.random() < GAG_CHANCE) {
            if (Math.random() < 0.5) gagPlanta();
            else gagSono();
          } else if (ready()) falar(pick(FRASES.pronto));
          else falar(pick(FRASES.aleatorias));
        }
        ciclFrase();
      },
      rand(FRASE_MIN, FRASE_MAX),
    );
  }
  function ciclPulo() {
    setTimeout(
      function () {
        if (!document.hidden && S.cabra && !ready()) anim("cabra-a-pulo", 700);
        ciclPulo();
      },
      rand(PULO_MIN, PULO_MAX),
    );
  }

  /* o fome.js dispara este evento ao alimentar */
  document.addEventListener("cabra:alimentada", function () {
    falar("Nhom nhom nhom...", 2500);
    pastar();
  });

  sync();
  setInterval(sync, 1000);
  ciclFrase();
  ciclPulo();

  /* API para loja.js / fome.js (compat) */
  window.HFCabra = {
    price: CABRA_PRICE,
    leitePrice: LEITE_PRICE,
    leiteNome: "Leite de cabra",
    pastar: pastar,
    recolher: function () {
      var b = document.querySelector('[data-act="cabracollect"]');
      if (b) b.click();
    },
    alimentada: function () {
      document.dispatchEvent(new Event("cabra:alimentada"));
    },
  };
})();
