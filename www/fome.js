/* ===========================================================
   Roça Feliz - fome.js (v3.1)
   Fome de galinha, vaca, pato, ovelha, cabra, porco, burro e cachorro.
   Alimentar: tocar no animal (gasta RAÇÃO do estoque S.racao).
   Rações: milho (galinha, pato) | feno (vaca, burro, ovelha, cabra)
           normal (cachorro) | verdura (porco)
   Compra: botão "Ração" na barra de menus (ou rfRacao.comprar("feno", 3)).

   Carregar POR ÚLTIMO no index.html (depois de pato, porco,
   burro, ovelha, cabra e cachorro):  <script src="fome.js"></script>
   =========================================================== */
(function () {
  "use strict";
  if (
    typeof S === "undefined" ||
    typeof animals !== "function" ||
    typeof animalInfo !== "function" ||
    typeof fresh !== "function"
  )
    return;

  /* ================= AJUSTES ================= */
  var FED_MS = 30 * 60000; /* 100% de produção (teste: 20000 = 20 s) */
  var STARVE_MS = 60 * 60000; /* a partir daqui para tudo (teste: 40000) */
  var HUNGRY_MULT = 0.5; /* ritmo entre FED_MS e STARVE_MS */
  var TOPUP = 0.5; /* tocar alimenta depois dessa fração de FED_MS */
  var DOG_STARVE_DEFENSE = true; /* cachorro faminto não defende a horta */
  var SHOW_BUTTON = true; /* se não achar a barra de menus, usa botão flutuante */
  /* manter IGUAIS aos de porco.js e burro.js */
  var PORCO_MS = 60 * 60 * 1000;
  var BURRO_MS = 150 * 60 * 1000;

  /* ================= RAÇÕES ================= */
  var RACOES = {
    milho: { nome: "Ração de milho", preco: 40, quem: "galinha e pato" },
    feno: {
      nome: "Feno",
      preco: 60,
      quem: "vaca, burro, ovelha e cabra",
    },
    normal: { nome: "Ração normal", preco: 80, quem: "cachorro" },
    verdura: { nome: "Ração de verduras", preco: 50, quem: "porco" },
  };

  /* ================= ESPÉCIES =================
     food: chave de RACOES
     x: multiplica os tempos (ex.: cachorro come menos vezes)
     timer: acumulador do jogo (produção) | kind: timestamp */
  var SP = {
    hen: {
      pl: 1,
      label: "as galinhas",
      food: "milho",
      n: function () {
        return S.hens | 0;
      },
      timer: "eggT",
      sel: "#hen, .flock .hen",
    },
    cow: {
      pl: 1,
      label: "as vacas",
      food: "feno",
      n: function () {
        return S.cows | 0;
      },
      timer: "milkT",
      sel: ".cow",
    },
    duck: {
      label: "o pato",
      food: "milho",
      id: "pato",
      n: function () {
        return S.ducks | 0;
      },
      timer: "duckT",
      sel: '.pi[data-id="pato"]',
    },
    ovelha: {
      label: "a ovelha",
      food: "feno",
      id: "ovelha",
      n: function () {
        return S.ovelha ? 1 : 0;
      },
      kind: "next",
      sel: '.pi[data-id="ovelha"]',
    },
    cabra: {
      label: "a cabra",
      food: "feno",
      id: "cabra",
      n: function () {
        return S.cabra ? 1 : 0;
      },
      kind: "next",
      sel: '.pi[data-id="cabra"]',
    },
    porco: {
      label: "o porco",
      food: "verdura",
      id: "porco",
      n: function () {
        return S.porco ? 1 : 0;
      },
      kind: "born",
      sel: '.pi[data-id="porco"]',
    },
    burro: {
      label: "o burro",
      food: "feno",
      id: "burro",
      n: function () {
        return S.burro ? 1 : 0;
      },
      kind: "born",
      sel: '.pi[data-id="burro"]',
    },
    cachorro: {
      label: "o cachorro",
      food: "normal",
      x: 2,
      id: "cachorro",
      n: function () {
        return S.cachorro ? 1 : 0;
      },
      sel: '.pi[data-id="cachorro"]',
    },
  };
  var KEYS = Object.keys(SP);
  var BYID = {};
  KEYS.forEach(function (k) {
    if (SP[k].id) BYID[SP[k].id] = k;
  });

  /* ---------- estado (saves antigos não têm) ---------- */
  function ensure() {
    var t = Date.now();
    if (!S.fome || typeof S.fome !== "object") S.fome = {};
    KEYS.forEach(function (k) {
      if (typeof S.fome[k] !== "number") S.fome[k] = t;
    });
    if (!S.racao || typeof S.racao !== "object") S.racao = {};
    Object.keys(RACOES).forEach(function (r) {
      if (typeof S.racao[r] !== "number") S.racao[r] = 0;
    });
  }
  ensure();

  var _fresh = fresh;
  fresh = function () {
    var o = _fresh(),
      t = Date.now();
    o.fome = {};
    KEYS.forEach(function (k) {
      o.fome[k] = t;
    });
    o.racao = {};
    Object.keys(RACOES).forEach(function (r) {
      o.racao[r] = 0;
    });
    return o;
  };

  /* ---------- auxiliares ---------- */
  function mult(k) {
    return SP[k].x || 1;
  }
  function age(k) {
    return Date.now() - S.fome[k];
  }
  function state(k) {
    var a = age(k),
      x = mult(k);
    return a < FED_MS * x ? 0 : a < STARVE_MS * x ? 1 : 2;
  }
  /* tempo produtivo dentro de [t0,t1] */
  function weight(k, t0, t1) {
    var fa = S.fome[k],
      x = mult(k);
    function ov(a, b) {
      return Math.max(0, Math.min(b, t1) - Math.max(a, t0));
    }
    return (
      ov(0, fa + FED_MS * x) +
      ov(fa + FED_MS * x, fa + STARVE_MS * x) * HUNGRY_MULT
    );
  }
  function foodName(k) {
    return RACOES[SP[k].food].nome;
  }
  function have(k) {
    return S.racao[SP[k].food] || 0;
  }
  function spend(k, n) {
    S.racao[SP[k].food] -= n;
  }
  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function verb(k) {
    return SP[k].pl ? " estão" : " está";
  }
  /* avisa o cabra.js que a cabra foi alimentada (animação de mastigar) */
  function avisaAlimentou(k) {
    if (k !== "cabra") return;
    try {
      document.dispatchEvent(new Event("cabra:alimentada"));
    } catch (e) {}
  }

  /* ---------- API de ração (loja / console) ---------- */
  window.rfRacao = {
    tipos: RACOES,
    qtd: function (r) {
      ensure();
      return S.racao[r] || 0;
    },
    dar: function (r, n) {
      if (!RACOES[r]) return;
      ensure();
      S.racao[r] += n || 1;
      save();
    },
    comprar: function (r, n) {
      ensure();
      n = n || 1;
      var d = RACOES[r];
      if (!d) return false;
      var custo = d.preco * n;
      if (S.coins < custo) {
        toast("Faltam " + (custo - S.coins) + " moedas.");
        return false;
      }
      S.coins -= custo;
      S.racao[r] += n;
      save();
      toast("Comprou " + n + "x " + d.nome + ".");
      return true;
    },
  };

  /* ---------- produção / crescimento reduzidos pela fome ---------- */
  var _animals = animals;
  animals = function (dt) {
    ensure();
    var t1 = Date.now();
    /* sem o animal, o relógio fica parado (quem compra começa alimentado) */
    KEYS.forEach(function (k) {
      if (!SP[k].n()) S.fome[k] = t1;
    });
    if (!(dt > 0)) return _animals(dt);
    var t0 = t1 - dt;
    KEYS.forEach(function (k) {
      var sp = SP[k],
        n = sp.n();
      if (!n) return;
      var un = dt - weight(k, t0, t1); /* tempo improdutivo */
      if (un <= 0) return;
      if (sp.timer) {
        /* o jogo soma dt*n depois; tiramos antes a parte da fome.
           Nunca fica negativo: o saldo final é eggT + n*weight >= 0 */
        S[sp.timer] = (S[sp.timer] || 0) - un * n;
      } else if (sp.kind === "next") {
        /* ovelha e cabra: cada uma estende só o próprio relógio (S[k].next) */
        if (S[k] && (S[k].next || 0) > t0) S[k].next += un;
      } else if (sp.kind === "born") {
        var ms = k === "porco" ? PORCO_MS : BURRO_MS,
          o = S[k];
        if (o && t0 - o.born < ms) o.born += un; /* adulto não regride */
      }
    });
    _animals(dt);
  };

  /* ---------- alimentar ---------- */
  function feed(k) {
    var sp = SP[k],
      n = sp.n();
    if (!n) return false;
    if (age(k) < FED_MS * mult(k) * TOPUP) return false; /* sem fome ainda */
    if (have(k) >= n) {
      spend(k, n);
      S.fome[k] = Date.now();
      save();
      toast(
        "Você alimentou " + sp.label + " (-" + n + " " + foodName(k) + ").",
      );
      avisaAlimentou(k);
    } else {
      toast(
        cap(sp.label) +
          verb(k) +
          " com fome! Precisa de " +
          n +
          " " +
          foodName(k) +
          ". Compre no botão Ração.",
      );
    }
    return true;
  }

  /* galinha e vaca: o jogo já chama animalInfo ao tocar */
  var _info = animalInfo;
  animalInfo = function (k) {
    var key = k === "cow" ? "cow" : "hen";
    ensure();
    if (feed(key)) return;
    _info(k);
  };

  /* demais: toque em .pi[data-id], sem atrapalhar o painel original */
  document.addEventListener(
    "click",
    function (e) {
      var el = e.target && e.target.closest && e.target.closest(".pi[data-id]");
      if (!el) return;
      var k = BYID[el.getAttribute("data-id")];
      if (k) {
        ensure();
        feed(k);
      }
    },
    true,
  );

  /* ---------- cachorro faminto não defende ---------- */
  if (DOG_STARVE_DEFENSE && typeof window.rfTemCachorro === "function") {
    var _tem = window.rfTemCachorro;
    window.rfTemCachorro = function () {
      ensure();
      return _tem.apply(this, arguments) && state("cachorro") < 2;
    };
  }

  /* ---------- CSS: fome + painel de ração (usa as classes mn-* do menus-novos.js) ---------- */
  var st = document.createElement("style");
  st.textContent =
    ".fome-1{filter:saturate(.55)}.fome-2{filter:grayscale(1) brightness(.8)}" +
    "#rf-racao-btn{position:fixed;left:10px;bottom:70px;z-index:9998;border:2px solid #fff;" +
    "border-radius:20px;background:#e8a317;color:#4a3000;font:700 14px/1 sans-serif;" +
    "padding:10px 14px;box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer}" +
    ".rf-bar{width:100%;height:6px;border-radius:4px;background:#e3f3d3;overflow:hidden}" +
    ".rf-bar i{display:block;height:100%;border-radius:4px;background:#6fbf4a;transition:width .4s}" +
    ".rf-bar.s1 i{background:#f0a21b}.rf-bar.s2 i{background:#d9382b}" +
    ".mn-state.s1{background:#fff0d0;color:#a86a00}.mn-state.s2{background:#fde0dc;color:#b3261e}" +
    ".mn-mini:disabled{opacity:.5;cursor:not-allowed}" +
    ".rf-rc{width:52px !important;height:52px !important}" +
    ".rf-an{width:54px !important;height:54px !important;background:linear-gradient(#cfe7ad,#a8d584) !important}" +
    ".rf-an img{max-width:100% !important;max-height:100% !important;filter:drop-shadow(0 1px 1px rgba(0,0,0,.4))}";
  document.head.appendChild(st);

  /* ---------- painel "Rações" no estilo dos menus novos ---------- */
  var INFO = {
    hen: ["Galinhas", "🐔", "galinha"],
    cow: ["Vacas", "🐄", "vaca"],
    duck: ["Pato", "🦆", "pato"],
    ovelha: ["Ovelha", "🐑", "ovelha"],
    cabra: ["Cabra", "🐐", "cabra"],
    porco: ["Porco", "🐖", "porco"],
    burro: ["Burro", "🐴", "burro"],
    cachorro: ["Cachorro", "🐕", "cachorro"],
  };
  var REMO = { milho: "🌽", feno: "🌾", normal: "🥣", verdura: "🥬" };
  var rTab = "rac";

  /* imagem com emoji de reserva (se o PNG não existir) */
  window.rfImgErr = function (img) {
    var alt = (img.getAttribute("data-alt") || "").split("|").filter(Boolean);
    if (alt.length) {
      var next = alt.shift();
      if (alt.length) img.setAttribute("data-alt", alt.join("|"));
      else img.removeAttribute("data-alt");
      img.src = next;
    } else if (img.parentNode) img.parentNode.classList.add("noimg");
  };
  function icoH(src, emo, extra, alt, cls) {
    return (
      '<span class="mn-ico' +
      (cls ? " " + cls : "") +
      '"><img src="' +
      src +
      '"' +
      (alt ? ' data-alt="' + alt + '"' : "") +
      ' alt="" draggable="false" onerror="rfImgErr(this)">' +
      '<b class="mn-emo" aria-hidden="true">' +
      emo +
      "</b>" +
      (extra || "") +
      "</span>"
    );
  }
  function coinH(n) {
    return '<span class="mn-price"><i class="mn-coin"></i>' + n + "</span>";
  }
  /* pega a imagem que o jogo já está usando para o animal na tela */
  function sprite(k) {
    var els;
    try {
      els = document.querySelectorAll(SP[k].sel);
    } catch (e) {
      return "";
    }
    for (var j = 0; j < els.length; j++) {
      var im = els[j].tagName === "IMG" ? els[j] : els[j].querySelector("img");
      if (im && (im.currentSrc || im.src)) return im.currentSrc || im.src;
    }
    return "";
  }
  function canFeed(k) {
    return SP[k].n() > 0 && age(k) >= FED_MS * mult(k) * TOPUP;
  }
  function pRacao() {
    ensure();
    var tabs = [
      ["rac", "Rações"],
      ["ani", "Animais"],
    ];
    var t =
      '<div class="mn-tabs">' +
      tabs
        .map(function (x) {
          return (
            '<button type="button" class="mn-tab" data-rftab="' +
            x[0] +
            '" aria-pressed="' +
            (rTab === x[0]) +
            '">' +
            x[1] +
            "</button>"
          );
        })
        .join("") +
      "</div>";
    var inner, hint;
    if (rTab === "ani") {
      var list = KEYS.filter(function (k) {
        return SP[k].n() > 0;
      });
      hint =
        "Quem passa fome produz menos. Alimente aqui ou tocando no animal.";
      inner = list.length
        ? '<div class="mn-grid">' +
          list
            .map(function (k) {
              var i = INFO[k],
                s = state(k),
                n = SP[k].n(),
                full = FED_MS * mult(k),
                lim = STARVE_MS * mult(k),
                pct = Math.max(
                  0,
                  Math.min(100, Math.round((1 - age(k) / lim) * 100)),
                ),
                txt = ["Alimentado", "Com fome", "Faminto"][s],
                ok = canFeed(k),
                sem = ok && have(k) < n;
              return (
                '<div class="mn-card">' +
                icoH(
                  "img/ui/animal_" + i[2] + ".png",
                  i[1],
                  n > 1 ? '<span class="mn-qty">×' + n + "</span>" : "",
                  sprite(k) || "img/animais/" + i[2] + ".png",
                  "rf-an",
                ) +
                '<span class="mn-name">' +
                i[0] +
                "</span>" +
                '<span class="rf-bar s' +
                s +
                '"><i style="width:' +
                pct +
                '%"></i></span>' +
                '<span class="mn-state s' +
                s +
                '">' +
                txt +
                "</span>" +
                '<span class="mn-btns"><button type="button" class="mn-mini all" data-rf="feed" data-k="' +
                k +
                '"' +
                (ok ? "" : " disabled") +
                ">" +
                (!ok ? "Satisfeito" : sem ? "Sem ração" : "Alimentar") +
                "</button></span></div>"
              );
            })
            .join("") +
          "</div>"
        : '<p class="mn-empty">Você ainda não tem animais para alimentar.</p>';
    } else {
      hint =
        "Compre a ração e toque no animal (ou use a aba Animais) para alimentar.";
      inner =
        '<div class="mn-grid">' +
        Object.keys(RACOES)
          .map(function (r) {
            var d = RACOES[r];
            return (
              '<div class="mn-card" title="' +
              d.quem +
              '">' +
              icoH(
                "img/racao_" + r + ".png",
                REMO[r],
                '<span class="mn-qty">×' + (S.racao[r] | 0) + "</span>",
                "img/ui/racao_" + r + ".png|img/icones/racao_" + r + ".png",
                "rf-rc",
              ) +
              '<span class="mn-name">' +
              d.nome +
              "</span>" +
              coinH(d.preco) +
              '<span class="mn-state">' +
              d.quem +
              "</span>" +
              '<span class="mn-btns">' +
              '<button type="button" class="mn-mini" data-rf="buy" data-r="' +
              r +
              '" data-n="1">+1</button>' +
              '<button type="button" class="mn-mini all" data-rf="buy" data-r="' +
              r +
              '" data-n="5">+5</button>' +
              "</span></div>"
            );
          })
          .join("") +
        "</div>";
    }
    var foot =
      '<div class="mn-foot"><span>Moedas ' +
      coinH(S.coins | 0) +
      "</span>" +
      (rTab === "ani"
        ? '<button type="button" class="mn-main" data-rf="feedall">Alimentar todos</button>'
        : "") +
      "</div>";
    return (
      t +
      '<div class="mn-board"><p class="mn-hint">' +
      hint +
      "</p>" +
      inner +
      "</div>" +
      foot
    );
  }
  var regOk = false;
  function registrar() {
    if (regOk) return true;
    if (typeof PANELS === "undefined" || typeof openPanel !== "function")
      return false;
    PANELS.racao = ["Rações", pRacao];
    var pb = document.getElementById("pbody");
    if (pb) {
      pb.addEventListener("click", function (e) {
        var tb = e.target.closest && e.target.closest("[data-rftab]");
        if (tb) {
          rTab = tb.getAttribute("data-rftab");
          renderPanel();
          return;
        }
        var b = e.target.closest && e.target.closest("[data-rf]");
        if (!b) return;
        var a = b.getAttribute("data-rf");
        if (a === "buy")
          window.rfRacao.comprar(
            b.getAttribute("data-r"),
            +b.getAttribute("data-n"),
          );
        else if (a === "feed") feed(b.getAttribute("data-k"));
        else if (a === "feedall") {
          var c = 0;
          KEYS.forEach(function (k) {
            var n = SP[k].n();
            if (canFeed(k) && have(k) >= n) {
              spend(k, n);
              S.fome[k] = Date.now();
              avisaAlimentou(k);
              c++;
            }
          });
          save();
          toast(
            c
              ? "Você alimentou " +
                  c +
                  (c > 1 ? " grupos de animais." : " animal.")
              : "Ninguém precisa de ração agora (ou falta ração).",
          );
        }
        renderPanel();
      });
      regOk = true;
    }
    return regOk;
  }
  function openBox() {
    if (!registrar()) {
      toast("Menu de ração indisponível.");
      return;
    }
    openPanel("racao");
  }
  window.rfRacao.abrir = openBox;

  /* ---------- botão "Ração" na barra de menus (junto da Loja) ----------
     Clona o botão da Loja (mesmo visual) e troca nome e ícone.
     Se a barra for redesenhada por outro script, o botão volta sozinho.
     Se não achar a barra, usa o botão flutuante (SHOW_BUTTON). */
  var tries = 0;
  function leaf(txt) {
    var all = document.body.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length === 0 && el.textContent.trim() === txt) return el;
    }
    return null;
  }
  function itemOf(l) {
    var it = l;
    while (it.parentElement && it.parentElement.children.length < 5)
      it = it.parentElement;
    return it.parentElement ? it : null;
  }
  function addToBar() {
    if (document.getElementById("rf-racao-item")) return true;
    /* o jogo usa botões .mi[data-p="loja"]; se não achar, procura pelo texto */
    var base = document.querySelector('.mi[data-p="loja"]');
    if (!base) {
      var l = leaf("Loja") || leaf("Armazém");
      if (!l) return false;
      base = itemOf(l);
    }
    if (!base || !base.parentNode) return false;
    var clone = base.cloneNode(true);
    /* tira id, data-... e onclick para não disparar a Loja */
    [clone]
      .concat([].slice.call(clone.querySelectorAll("*")))
      .forEach(function (n) {
        [].slice.call(n.attributes).forEach(function (a) {
          if (a.name === "id" || /^data-/.test(a.name) || /^on/.test(a.name))
            n.removeAttribute(a.name);
        });
        n.classList.remove("on", "active", "sel", "selected");
      });
    clone.id = "rf-racao-item";
    clone.title = "Comprar ração";
    /* texto: o último elemento folha com texto é o nome do botão */
    var cl = null;
    [].slice.call(clone.querySelectorAll("*")).forEach(function (n) {
      if (n.children.length === 0 && n.textContent.trim() !== "") cl = n;
    });
    if (cl) cl.textContent = "Ração";
    /* ícone: troca o svg/imagem do clone por menu_racao.png (classe .mico, igual aos outros) */
    var old =
      clone.querySelector("img.mico") ||
      clone.querySelector("svg") ||
      clone.querySelector("img");
    var im = document.createElement("img");
    im.className = "mico";
    im.alt = "";
    im.src = "img/ui/menu_racao.png";
    im.onerror = function () {
      var e = document.createElement("span");
      e.textContent = "🌾";
      e.style.cssText =
        "font-size:26px;line-height:1;display:block;text-align:center";
      if (im.parentNode) im.parentNode.replaceChild(e, im);
    };
    if (old) old.parentNode.replaceChild(im, old);
    else clone.insertBefore(im, clone.firstChild);
    clone.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openBox();
    });
    base.parentNode.insertBefore(clone, base.nextSibling);
    return true;
  }
  function addButton() {
    if (addToBar()) return;
    tries++;
    if (tries < 8) {
      setTimeout(addButton, 1000);
    } else if (SHOW_BUTTON && !document.getElementById("rf-racao-btn")) {
      var b = document.createElement("button");
      b.id = "rf-racao-btn";
      b.type = "button";
      b.textContent = "🌾 Ração";
      b.addEventListener("click", openBox);
      document.body.appendChild(b);
    }
  }
  if (document.body) addButton();
  else document.addEventListener("DOMContentLoaded", addButton);
  /* se a barra for redesenhada, recoloca o botão */
  setInterval(function () {
    if (!document.getElementById("rf-racao-btn")) addToBar();
  }, 2000);

  /* ---------- balões de fome sobre os animais ----------
     Mostra o saco da ração do animal + símbolo de fome, com animação,
     e de tempos em tempos uma fala ("Tô com fome!"). Tocar no balão alimenta.
     Símbolo opcional: img/ui/fome.png (se não existir, usa "!").
     FALAS pode ter um texto ou uma lista (sorteia uma). */
  var FALAS = {
    hen: "Có có! Tô com fome!",
    cow: "Muuu! Quero comer!",
    duck: "Quá! Tô com fome!",
    ovelha: "Béé! Tô com fome!",
    cabra: [
      "Méééé! Tô com tanta fome que vou comer o espantalho!",
      "Se não tiver feno eu como o seu chapéu.",
    ],
    porco: "Oinc! Tô com fome!",
    burro: "Iô! Tô com fome!",
    cachorro: "Au au! Tô com fome!",
  };
  var FALAS2 = " Tô faminto!";
  var BSTYLE = document.createElement("style");
  BSTYLE.textContent =
    "#rf-fome-layer{position:fixed;left:0;top:0;width:0;height:0;z-index:30;pointer-events:none}" +
    ".rf-fb{position:fixed;left:0;top:0;pointer-events:auto;cursor:pointer;will-change:transform}" +
    ".rf-fi{position:relative;display:flex;flex-direction:column;align-items:center;" +
    "animation:rfpop .35s ease-out,rfbob 1.6s ease-in-out .35s infinite}" +
    ".rf-fb.s2 .rf-fi{animation:rfpop .35s ease-out,rfshake .7s ease-in-out .35s infinite}" +
    ".rf-say{max-width:150px;margin-bottom:3px;padding:3px 8px;border-radius:10px;border:2px solid #fff;" +
    "background:#fff8e6;color:#4a3000;font:800 11px/1.2 var(--font-body,sans-serif);text-align:center;" +
    "box-shadow:0 2px 5px rgba(0,0,0,.3);display:none;position:relative}" +
    ".rf-say::after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-5px;border:5px solid transparent;" +
    "border-top-color:#fff}" +
    ".rf-fb.talk .rf-say{display:block;animation:rfpop .25s ease-out}" +
    ".rf-bub{position:relative;width:46px;height:46px;border-radius:50%;background:#fff8e6;border:3px solid #f0a21b;" +
    "box-shadow:0 0 0 0 rgba(240,162,27,.6),0 3px 6px rgba(0,0,0,.3);display:grid;place-items:center;" +
    "animation:rfglow 1.6s ease-out infinite}" +
    ".rf-fb.s2 .rf-bub{border-color:#d9382b;animation-name:rfglow2;animation-duration:1s}" +
    ".rf-sack{display:grid;place-items:center;width:34px;height:34px}" +
    ".rf-sack img{max-width:100%;max-height:100%;object-fit:contain;-webkit-user-drag:none}" +
    ".rf-sack b{display:none;font-size:22px;line-height:1}" +
    ".rf-sack.noimg img{display:none}.rf-sack.noimg b{display:block}" +
    ".rf-sym{position:absolute;right:-7px;top:-7px;min-width:20px;height:20px;border-radius:50%;border:2px solid #fff;" +
    "background:#f0a21b;color:#fff;font:900 13px/16px sans-serif;text-align:center;display:grid;place-items:center;overflow:hidden}" +
    ".rf-fb.s2 .rf-sym{background:#d9382b}" +
    ".rf-sym img{width:100%;height:100%;object-fit:contain}.rf-sym.has .t{display:none}" +
    "@keyframes rfpop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}" +
    "@keyframes rfbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}" +
    "@keyframes rfshake{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-3px) rotate(-6deg)}" +
    "40%{transform:translateX(3px) rotate(6deg)}60%{transform:translateX(-2px) rotate(-3deg)}80%{transform:translateX(2px) rotate(3deg)}}" +
    "@keyframes rfglow{0%{box-shadow:0 0 0 0 rgba(240,162,27,.65),0 3px 6px rgba(0,0,0,.3)}" +
    "70%,100%{box-shadow:0 0 0 12px rgba(240,162,27,0),0 3px 6px rgba(0,0,0,.3)}}" +
    "@keyframes rfglow2{0%{box-shadow:0 0 0 0 rgba(217,56,43,.75),0 3px 6px rgba(0,0,0,.3)}" +
    "70%,100%{box-shadow:0 0 0 14px rgba(217,56,43,0),0 3px 6px rgba(0,0,0,.3)}}" +
    "@media (prefers-reduced-motion:reduce){.rf-fi,.rf-bub{animation:none !important}}";
  document.head.appendChild(BSTYLE);

  var layer = null,
    BUB = {};
  function getLayer() {
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "rf-fome-layer";
      document.body.appendChild(layer);
    }
    return layer;
  }
  function target(k) {
    var els;
    try {
      els = document.querySelectorAll(SP[k].sel);
    } catch (e) {
      return null;
    }
    for (var j = 0; j < els.length; j++)
      if (els[j].getClientRects && els[j].getClientRects().length)
        return els[j];
    return null;
  }
  function makeBubble(k) {
    var d = RACOES[SP[k].food],
      r = SP[k].food,
      el = document.createElement("div");
    el.className = "rf-fb";
    el.title = "Toque para alimentar";
    el.innerHTML =
      '<div class="rf-fi"><div class="rf-say"></div><div class="rf-bub">' +
      '<span class="rf-sack"><img src="img/racao_' +
      r +
      '.png" data-alt="img/ui/racao_' +
      r +
      ".png|img/icones/racao_" +
      r +
      '.png" alt="" draggable="false" onerror="rfImgErr(this)">' +
      '<b aria-hidden="true">' +
      (REMO[r] || "🌾") +
      "</b></span>" +
      '<i class="rf-sym"><img src="img/ui/fome.png" alt="" onload="this.parentNode.classList.add(\'has\')" ' +
      'onerror="this.remove()"><span class="t">!</span></i></div></div>';
    el.addEventListener("click", function (e) {
      e.stopPropagation();
      e.preventDefault();
      ensure();
      feed(k);
    });
    getLayer().appendChild(el);
    var now = Date.now();
    return {
      el: el,
      say: el.querySelector(".rf-say"),
      tgt: null,
      tgtAt: 0,
      nextSay: now + 1200,
      sayUntil: 0,
      s: -1,
      d: d,
    };
  }
  function dropBubble(k) {
    if (BUB[k]) {
      if (BUB[k].el.parentNode) BUB[k].el.parentNode.removeChild(BUB[k].el);
      delete BUB[k];
    }
  }
  function bubbles() {
    var now = Date.now();
    KEYS.forEach(function (k) {
      var s = SP[k].n() > 0 ? state(k) : 0;
      if (!s) return dropBubble(k);
      var b = BUB[k] || (BUB[k] = makeBubble(k));
      if (b.s !== s) {
        b.s = s;
        b.el.classList.toggle("s1", s === 1);
        b.el.classList.toggle("s2", s === 2);
        b.nextSay = now + 400; /* fala logo ao mudar de fase */
      }
      if (now - b.tgtAt > 500) {
        b.tgt = target(k);
        b.tgtAt = now;
      }
      if (!b.tgt || !b.tgt.getClientRects().length) {
        b.el.style.display = "none";
        return;
      }
      /* fala de tempos em tempos */
      if (now >= b.nextSay) {
        var fl = FALAS[k];
        if (Array.isArray(fl)) fl = fl[Math.floor(Math.random() * fl.length)];
        b.say.textContent = fl + (s === 2 ? FALAS2 : "");
        b.sayUntil = now + 4000;
        b.nextSay = now + 20000 + Math.random() * 8000;
      }
      b.el.classList.toggle("talk", now < b.sayUntil);
      var r = b.tgt.getBoundingClientRect(),
        x = r.left + r.width / 2,
        y = Math.max(80, r.top + 4);
      b.el.style.display = "";
      b.el.style.transform =
        "translate(" +
        Math.round(x) +
        "px," +
        Math.round(y) +
        "px) translate(-50%,-100%)";
    });
  }
  window.rfFomeBalaoTick = bubbles;
  if (typeof requestAnimationFrame === "function") {
    (function loop() {
      try {
        bubbles();
      } catch (e) {}
      requestAnimationFrame(loop);
    })();
  } else setInterval(bubbles, 100);

  /* ---------- visual + avisos ---------- */
  var last = {};
  KEYS.forEach(function (k) {
    last[k] = 0;
  });
  setInterval(function () {
    ensure();
    KEYS.forEach(function (k) {
      var sp = SP[k];
      if (!sp.n()) {
        last[k] = 0;
      } else {
        var s = state(k);
        if (s > last[k]) {
          if (s === 1)
            toast(cap(sp.label) + verb(k) + " com fome. Toque para alimentar.");
          else if (k === "cachorro")
            toast("O cachorro está faminto e parou de proteger a horta!");
          else
            toast(
              cap(sp.label) +
                verb(k) +
                " sem comer e " +
                (sp.pl ? "pararam" : "parou") +
                " de render!",
            );
        }
        last[k] = s;
      }
      document.querySelectorAll(sp.sel).forEach(function (el) {
        el.classList.remove("fome-1", "fome-2");
        if (last[k]) el.classList.add("fome-" + last[k]);
      });
    });
  }, 2000);
})();
