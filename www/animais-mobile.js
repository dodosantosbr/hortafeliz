/* ===========================================================
   Roça Feliz - animais-mobile.js  (posições estáveis)
   Em telas pequenas (largura < 760 ou altura <= 520, já descontado o zoom):
   - GALINHEIRO: colado na ponta esquerda da horta, longe do curral, do
     lago, dos cantos (HUD/botões), do espantalho e das casinhas.
   - cachorro, porco, burro, ovelha, cabra e pato: cada um no espaço livre
     mais perto do lugar original, FORA da horta, do curral, das casinhas, do
     galinheiro e das barras de baixo. Se não couber, o bicho ENCOLHE.
   No computador (ou com zoom do navegador) não faz nada: volta tudo ao normal.

   NOVO: a posição de cada bicho é calculada UMA vez e guardada em FRAÇÕES
   da cena (x/largura, y/altura, largura/altura). Zoom, resize, barra do
   navegador aparecendo/sumindo e cliques só REAPLICAM as frações: nada é
   recalculado, então os bichos não trocam de lugar. Só recalcula:
   - para um bicho NOVO (comprado): ele acha lugar sem mexer nos outros;
   - se a horta crescer, o galinheiro/casinhas mudarem, ou a orientação
     (retrato/paisagem) mudar de verdade.

   Carregar DEPOIS de todos os outros:
     <script src="animais-mobile.js"></script>
   =========================================================== */
(function () {
  "use strict";

  /* ================= AJUSTES ================= */
  var IDS = ["cachorro", "porco", "burro", "ovelha", "cabra", "pato"];
  var HOUSES = ["casinha_cachorro", "casinha_cabra"];
  var COOP_SEL = "svg.coop, .coop";
  var SEL_ESCALA =
    "#flock .cow, .hen, .chick, .galinha, .pinto, .pintinho, .chicken";

  /* Tamanho no celular: largura máx. = altura da cena x MAXH x fator do bicho.
     Para deixar todos menores, diminua o MAXH; para um só, o fator dele. */
  var MAXH = 0.12; /* celular normal (ex.: Galaxy, iPhone grande) */
  var MAXH_PEQ = 0.085; /* aparelho pequeno (ex.: iPhone SE) */
  var PEQ_LADO = 740; /* lado maior menor que isto (px) = aparelho pequeno */
  var ESCALA_ANIMAL = {
    cachorro: 0.85,
    porco: 0.85,
    burro: 1,
    ovelha: 0.95,
    cabra: 0.9,
    pato: 0.65,
  };
  var ESC_MIN = 0.45; /* quanto o bicho pode encolher para caber (45%) */
  var ESCALA_PEQ = 0.65; /* vaca, galinha e pintinho em aparelho pequeno */

  /* folga lateral de cada bicho, em larguras dele (só o cachorro anda de lado) */
  var FOLGA_LADO = { cachorro: 0.6 };
  var FOLGA_PADRAO = 0.06;

  var MAXHOUSE = 0.18; /* largura máx. da casinha = altura da cena x este valor */
  var MAXHOUSE_PEQ = 0.12; /* idem, em aparelho pequeno (ex.: iPhone SE) */
  var COOP_GAP = 3; /* folga (px) entre o galinheiro e qualquer obstáculo */
  /* quanto puxar o galinheiro (e as galinhas junto) para a ESQUERDA, em
     fração da largura da cena. 0 = como antes; 0.04 = ~30px num celular
     de 800px. Aumente para ir mais à esquerda, diminua para voltar. */
  var COOP_ESQ = 0.045;
  var HORTA_ESC_PEQ = 0.8; /* horta: tamanho máx. em aparelho MUITO pequeno */
  var HORTA_TOPO = 0.34; /* a horta não sobe acima desta fração da altura */
  var HORTA_MIN = 0.5; /* a horta nunca encolhe abaixo disto */
  var HORTA_GANHO = 0.9; /* só mexe na horta se precisar encolher mais que isso
                            (celular grande: fica como o jogo desenha) */
  var HORTA_SEL = ""; /* opcional: seletor CSS do elemento que contém a horta */
  var TOPO_PEQ = 0.27; /* aparelho pequeno: bichos só abaixo desta fração da altura */
  var HIST = 0.12; /* histerese retrato/paisagem (evita virar por 1px) */

  window.rfCoopMobile = true; /* avisa que este arquivo cuida do galinheiro */

  /* ================= TELA, IGNORANDO O ZOOM ================= */
  var DPR0 = window.devicePixelRatio || 1;
  function zk() {
    return (window.devicePixelRatio || 1) / DPR0;
  }
  function vw() {
    return window.innerWidth * zk();
  }
  function vh() {
    return window.innerHeight * zk();
  }
  function small() {
    return vw() < 760 || vh() <= 520;
  }
  function pequeno() {
    return Math.max(vw(), vh()) < PEQ_LADO;
  }

  /* ================= CACHE DAS POSIÇÕES ================= */
  /* { base: assinatura do layout, paisagem: bool,
       pos: { id: {fx, fy, fw} }, coop: {fx, fy} | null } */
  var cache = null;

  function folgaDe(id) {
    return FOLGA_LADO[id] != null ? FOLGA_LADO[id] : FOLGA_PADRAO;
  }

  /* ================= GEOMETRIA ================= */
  function hit(a, b, m) {
    if (b.dia) {
      /* losango (horta) */
      var nx = Math.min(Math.max(b.cx, a.l - m), a.r + m) - b.cx,
        ny = Math.min(Math.max(b.cy, a.t - m), a.b + m) - b.cy;
      return Math.abs(nx) / b.hw + Math.abs(ny) / b.hh < 1;
    }
    return a.l < b.r + m && a.r > b.l - m && a.t < b.b + m && a.b > b.t - m;
  }

  /* Acha o lugar livre mais perto do ponto desejado, em 3 fases:
     1) livre de obstáculos E de outros bichos, encolhendo um pouco se precisar;
     2) livre de obstáculos (pode encostar em outro bicho), encolhendo mais;
     3) livre só do que é "duro" (horta, curral, HUD, galinheiro).
     O bicho NUNCA é colocado dentro da horta ou do curral. */
  function pack(B, hard, obst, items, pre) {
    var placed = (pre || []).slice(),
      out = {};
    items.forEach(function (it) {
      var res = null;
      var fases = [
        { lista: obst, juntos: true, n: 5 },
        { lista: obst, juntos: false, n: 7 },
        { lista: hard, juntos: false, n: 7 },
      ];
      fases.some(function (fz) {
        for (var tr = 0; tr < fz.n; tr++) {
          var f = Math.pow(0.88, tr);
          if (f < ESC_MIN) break;
          var cw = it.w * f,
            ch = it.h * f,
            pad = it.pad * f,
            bd = 1e18,
            best = null;
          for (var y = B.t; y + ch <= B.b; y += 5) {
            for (var x = B.l + pad; x + cw + pad <= B.r; x += 5) {
              var rc = { l: x - pad, t: y, r: x + cw + pad, b: y + ch };
              if (
                fz.lista.some(function (o) {
                  return hit(rc, o, 2);
                })
              )
                continue;
              if (
                fz.juntos &&
                placed.some(function (o) {
                  return hit(rc, o, 2);
                })
              )
                continue;
              var d = (x - it.px) * (x - it.px) + (y - it.py) * (y - it.py);
              if (d < bd) {
                bd = d;
                best = { x: x, y: y, w: cw, h: ch };
              }
            }
          }
          if (best) {
            res = best;
            return true;
          }
        }
        return false;
      });
      if (!res) {
        /* sem nenhum lugar: menor tamanho, encostado na borda de baixo */
        var sw = it.w * ESC_MIN,
          sh = it.h * ESC_MIN;
        res = {
          x: Math.min(
            Math.max(it.px, B.l + it.pad),
            Math.max(B.l, B.r - sw - it.pad),
          ),
          y: Math.max(B.t, B.b - sh),
          w: sw,
          h: sh,
        };
      }
      placed.push({
        l: res.x - it.pad,
        t: res.y,
        r: res.x + res.w + it.pad,
        b: res.y + res.h,
      });
      out[it.id] = res;
    });
    return out;
  }
  window.rfPackAnimais = pack; /* só para teste */

  /* cachorro: sempre colado na casinha (direita, esquerda ou embaixo) */
  function anchorDog(B, hard, casa, w, h, pad) {
    var c = [
      { x: casa.r + 3, y: casa.b - h },
      { x: casa.l - w - 3, y: casa.b - h },
      { x: casa.l, y: casa.b + 2 },
      { x: casa.r - w, y: casa.b + 2 },
    ];
    var pick = null;
    c.some(function (q) {
      var rc = { l: q.x - pad, t: q.y, r: q.x + w + pad, b: q.y + h };
      if (rc.l < B.l || rc.r > B.r || rc.t < B.t || rc.b > B.b) return false;
      if (
        hard.some(function (o) {
          return hit(rc, o, 0);
        })
      )
        return false;
      pick = q;
      return true;
    });
    if (!pick) {
      pick = {
        x: Math.min(Math.max(c[0].x, B.l + pad), Math.max(B.l, B.r - w - pad)),
        y: Math.min(Math.max(c[0].y, B.t), Math.max(B.t, B.b - h)),
      };
    }
    return { x: pick.x, y: pick.y, w: w, h: h };
  }
  window.rfAnchorDog = anchorDog; /* só para teste */

  /* galinheiro: lugar livre mais perto da ponta esquerda da horta */
  function placeCoop(B, obst, hard, g, cw, ch, pw, ph) {
    var wx = g ? g.l - cw - 6 - pw * COOP_ESQ : pw * 0.05;
    var wy = g ? (g.t + g.b) / 2 - ch * 0.5 : ph * 0.5;
    var gcx = g ? (g.l + g.r) / 2 : pw / 2;
    function scan(list, needLeft) {
      var best = null,
        bd = 1e18;
      for (var y = B.t; y + ch <= B.b; y += 3) {
        for (var x = B.l; x + cw <= B.r; x += 3) {
          if (needLeft && x + cw / 2 > gcx - 10) continue;
          var rc = { l: x, t: y, r: x + cw, b: y + ch };
          if (
            list.some(function (o) {
              return hit(rc, o, COOP_GAP);
            })
          )
            continue;
          var d = (x - wx) * (x - wx) + (y - wy) * (y - wy);
          if (d < bd) {
            bd = d;
            best = { x: x, y: y };
          }
        }
      }
      return best;
    }
    var p =
      scan(obst, true) ||
      scan(hard, true) ||
      scan(obst, false) ||
      scan(hard, false);
    if (!p) {
      p = {
        x: Math.min(Math.max(wx, B.l), Math.max(B.l, B.r - cw)),
        y: Math.min(Math.max(wy, B.t), Math.max(B.t, B.b - ch)),
      };
    }
    return p;
  }
  window.rfPlaceCoop = placeCoop; /* só para teste */

  /* ================= DOM ================= */
  function get(id) {
    return document.querySelector('#placed .pi[data-id="' + id + '"]');
  }
  function getCoop() {
    return document.querySelector(COOP_SEL);
  }
  function parentOf(el) {
    var p = el.offsetParent;
    if (p) return p;
    p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      if (window.getComputedStyle(p).position !== "static") return p;
      p = p.parentElement;
    }
    return (
      document.getElementById("placed") ||
      document.getElementById("app") ||
      document.body
    );
  }
  function coopVisible(c) {
    if (!c) return false;
    var r = c.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }
  function escala(on) {
    Array.prototype.forEach.call(
      document.querySelectorAll(SEL_ESCALA),
      function (el) {
        if (on) {
          el.style.setProperty("scale", String(ESCALA_PEQ), "important");
          el.style.setProperty("transform-origin", "50% 100%", "important");
          el.dataset.rfS = "1";
        } else if (el.dataset.rfS) {
          el.style.removeProperty("scale");
          el.style.removeProperty("transform-origin");
          delete el.dataset.rfS;
        }
      },
    );
  }
  /* acha o elemento que contém TODOS os canteiros (e só a horta) */
  var hortaEl = null;
  function acharHorta() {
    if (HORTA_SEL) return document.querySelector(HORTA_SEL);
    var tiles = Array.prototype.slice.call(
      document.querySelectorAll("#app .tile"),
    );
    if (!tiles.length) return null;
    var a = tiles[0].parentElement;
    while (
      a &&
      !tiles.every(function (t) {
        return a.contains(t);
      })
    )
      a = a.parentElement;
    if (!a || a === document.body || a === document.documentElement)
      return null;
    var tb = document.getElementById("tools"),
      pl = document.getElementById("placed");
    /* seguro: não pode conter a barra, os bichos, nem ser a cena inteira */
    if ((tb && a.contains(tb)) || (pl && (a === pl || a.contains(pl))))
      return null;
    var ref = pl || document.getElementById("app");
    if (
      ref &&
      a.offsetWidth > ref.offsetWidth * 0.95 &&
      a.offsetHeight > ref.offsetHeight * 0.95
    )
      return null;
    return a;
  }
  /* tira o encolhimento da horta (para medir o tamanho natural) */
  function hortaReset() {
    if (hortaEl && document.contains(hortaEl)) {
      hortaEl.style.removeProperty("scale");
      hortaEl.style.removeProperty("translate");
      hortaEl.style.removeProperty("transform-origin");
      delete hortaEl.dataset.rfH;
    }
  }
  /* retângulo (em px de tela) que envolve todos os canteiros */
  function medirHorta() {
    var L = 1e9,
      T = 1e9,
      R = -1e9,
      Bt = -1e9;
    Array.prototype.forEach.call(
      document.querySelectorAll("#app .tile"),
      function (t) {
        var r = t.getBoundingClientRect();
        if (!r.width) return;
        L = Math.min(L, r.left);
        T = Math.min(T, r.top);
        R = Math.max(R, r.right);
        Bt = Math.max(Bt, r.bottom);
      },
    );
    return L < 1e9 ? { left: L, top: T, right: R, bottom: Bt } : null;
  }
  /* encolhe a horta (em volta do próprio centro) e sobe/desce o necessário
     para ela caber entre a cabana e a barra de ferramentas, em qualquer
     tamanho de celular. Mede o tamanho NATURAL, então não acumula. */
  function hortaFit(pr, k, pw, ph, bottom) {
    hortaReset();
    if (!hortaEl || !document.contains(hortaEl)) hortaEl = acharHorta();
    if (!hortaEl) return;
    var m = medirHorta();
    if (!m) return;
    var gt = (m.top - pr.top) / k,
      gb = (m.bottom - pr.top) / k,
      gl = (m.left - pr.left) / k,
      gr = (m.right - pr.left) / k;
    var gh = gb - gt,
      gw = gr - gl;
    if (gh < 10 || gw < 10) return;
    var topLimit = ph * HORTA_TOPO;
    var smax = pequeno() ? HORTA_ESC_PEQ : 1;
    var s = Math.min(smax, (bottom - topLimit) / gh, (pw * 0.56) / gw);
    s = Math.max(HORTA_MIN, s);
    dbg.horta = {
      gh: Math.round(gh),
      gw: Math.round(gw),
      bottom: Math.round(bottom),
      s: s,
    };
    if (s > HORTA_GANHO) {
      /* já cabe: deixa como o jogo desenha */
      hortaEl.dataset.rfH = "1";
      return;
    }
    var cy = (gt + gb) / 2,
      half = (s * gh) / 2;
    var ty = Math.min(Math.max(cy, topLimit + half), bottom - half);
    var dy = ty - cy;
    /* origem da escala = centro da horta, em px do próprio elemento */
    var hr = hortaEl.getBoundingClientRect(),
      ke = (hortaEl.offsetWidth && hr.width / hortaEl.offsetWidth) || k;
    var ox = ((m.left + m.right) / 2 - hr.left) / ke,
      oy = ((m.top + m.bottom) / 2 - hr.top) / ke;
    hortaEl.style.setProperty(
      "transform-origin",
      ox + "px " + oy + "px",
      "important",
    );
    hortaEl.style.setProperty("scale", String(s), "important");
    hortaEl.style.setProperty(
      "translate",
      "0px " + dy * (k / ke) + "px",
      "important",
    );
    hortaEl.dataset.rfH = "1";
  }
  function saveOrig(el) {
    if (el.dataset.rfO) return;
    el.dataset.rfO = "1";
    el.dataset.rfL = el.style.left;
    el.dataset.rfT = el.style.top;
    el.dataset.rfW = el.style.width;
  }
  function restore(el) {
    if (!el.dataset.rfO) return;
    ["left", "top", "width"].forEach(function (p) {
      el.style.removeProperty(p);
    });
    el.style.left = el.dataset.rfL;
    el.style.top = el.dataset.rfT;
    el.style.width = el.dataset.rfW;
    delete el.dataset.rfX;
  }
  function restoreCoop(c) {
    if (!c || !c.dataset.rfC) return;
    c.style.removeProperty("left");
    c.style.removeProperty("top");
    delete c.dataset.rfX;
    delete c.dataset.rfC;
  }
  /* põe o galinheiro com o canto de cima à esquerda em (sx, sy), em px de TELA */
  function setCoop(c, sx, sy) {
    var par = parentOf(c);
    var pcr = par.getBoundingClientRect(),
      kc = (par.offsetWidth && pcr.width / par.offsetWidth) || 1;
    var l = (sx - pcr.left) / kc,
      t = (sy - pcr.top) / kc;
    function put() {
      c.style.setProperty("left", l + "px", "important");
      c.style.setProperty("top", t + "px", "important");
    }
    put();
    for (var i = 0; i < 3; i++) {
      var r = c.getBoundingClientRect(),
        dx = sx - r.left,
        dy = sy - r.top;
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) break;
      l += dx / kc;
      t += dy / kc;
      put();
    }
    c.dataset.rfX = c.style.left;
  }

  /* ================= O TRABALHO ================= */
  var lastState = "";
  var dbg =
    {}; /* diagnóstico: no console, rode  copy(JSON.stringify(rfDebug()))  */
  function nome(e) {
    return e
      ? e.tagName +
          (e.id ? "#" + e.id : "") +
          (e.className && e.className.baseVal === undefined
            ? "." + String(e.className).replace(/\s+/g, ".")
            : e.className && e.className.baseVal
              ? "." + e.className.baseVal.replace(/\s+/g, ".")
              : "")
      : null;
  }
  window.rfDebug = function () {
    var c = getCoop(),
      cr = c && c.getBoundingClientRect();
    return {
      tela: {
        vw: vw(),
        vh: vh(),
        zk: zk(),
        small: small(),
        pequeno: pequeno(),
      },
      horta: {
        el: nome(hortaEl),
        scale: hortaEl && hortaEl.style.scale,
        translate: hortaEl && hortaEl.style.translate,
        ancestrais: hortaEl && nome(hortaEl.parentElement),
        info: dbg.horta,
      },
      galinheiro: {
        el: nome(c),
        pai: c && nome(c.parentElement),
        offsetParent: c && nome(c.offsetParent),
        rect: cr && [cr.left, cr.top, cr.right, cr.bottom].map(Math.round),
        left: c && c.style.left,
        top: c && c.style.top,
        dentroDaHorta: !!(c && hortaEl && hortaEl.contains(c)),
        calculo: dbg.coop,
        cache: cache && cache.coop,
      },
      cena: dbg.cena,
      cache: cache,
    };
  };

  function run() {
    if (/editar/.test(location.hash)) return;
    var coop = getCoop();
    var all = IDS.map(get).filter(Boolean);
    var houses = HOUSES.map(get).filter(Boolean);
    var mov = all.concat(houses);
    mov.forEach(saveOrig);

    if (!small()) {
      mov.forEach(restore);
      restoreCoop(coop);
      escala(false);
      hortaReset();
      lastState = "";
      return;
    }
    escala(pequeno()); /* antes de medir os obstáculos */
    hortaReset();
    if (!mov.length && !coop) return;
    mov.forEach(restore); /* mede sempre a partir do original */

    var vis = all.filter(function (el) {
      return el.offsetWidth > 0;
    });
    var P =
      (vis.length && vis[0].offsetParent) ||
      document.getElementById("placed") ||
      (coop && parentOf(coop));
    if (!P || !P.offsetWidth) return;

    var ready = !vis.some(function (el) {
      return el.offsetHeight < 2;
    });
    if (!ready) setTimeout(run, 700); /* imagem ainda carregando */
    var animals = ready ? vis : [];

    var pr = P.getBoundingClientRect(),
      k = pr.width / P.offsetWidth || 1,
      pw = P.offsetWidth,
      ph = P.offsetHeight;

    /* retrato/paisagem com histerese: perto do limite, mantém o que já era */
    var ratio = pw / ph;
    var paisagem = ratio >= 1.4;
    if (cache && Math.abs(ratio - 1.4) < HIST) paisagem = cache.paisagem;

    var coopOn = coopVisible(coop);
    var tiles = document.querySelectorAll("#app .tile").length;

    /* assinatura do layout (NÃO inclui tamanho de tela nem lista de bichos) */
    var baseKey = [
      paisagem ? 1 : 0,
      pequeno() ? 1 : 0,
      tiles,
      coopOn ? 1 : 0,
      houses
        .map(function (h) {
          return h.offsetWidth > 0 ? h.dataset.id : "";
        })
        .join(","),
    ].join("|");
    if (!cache || cache.base !== baseKey) {
      cache = { base: baseKey, paisagem: paisagem, pos: {}, coop: null };
    }

    var capHouse = pequeno()
      ? Math.max(32, ph * MAXHOUSE_PEQ)
      : Math.max(44, ph * MAXHOUSE);
    houses.forEach(function (h) {
      if (h.offsetWidth > capHouse) {
        h.style.setProperty("width", Math.round(capHouse) + "px", "important");
        h.dataset.rfX = h.style.left;
      }
    });
    function rel(r) {
      return {
        l: (r.left - pr.left) / k,
        t: (r.top - pr.top) / k,
        r: (r.right - pr.left) / k,
        b: (r.bottom - pr.top) / k,
      };
    }

    /* limites: abaixo do HUD e acima da barra de ferramentas */
    var tb = document.getElementById("tools"),
      bottom = ph * 0.78;
    if (tb) {
      var tr = tb.getBoundingClientRect();
      if (tr.height) bottom = (tr.top - pr.top) / k - 6;
    }
    /* aparelho pequeno: não usa a faixa de cima (atrás de cerca/árvores) */
    var topo = pequeno()
      ? Math.max(58, ph * TOPO_PEQ)
      : Math.max(58, ph * 0.12);
    var B = { l: 4, t: topo, r: pw - 4, b: bottom };

    /* horta: cabe entre a cabana e a barra, antes de medir qualquer obstáculo */
    hortaFit(pr, k, pw, ph, bottom - ph * 0.1); /* 10%: fileira de botões */
    /* assinatura da horta (em frações da cena): se ela mudou de verdade, tudo
       que foi guardado (galinheiro, bichos, casinhas) foi calculado para outra
       horta e precisa ser refeito UMA vez. Zoom não muda essas frações. */
    var gm = medirHorta();
    var gsig = gm
      ? [
          ((gm.left - pr.left) / k / pw) * 50,
          ((gm.top - pr.top) / k / ph) * 50,
          ((gm.right - pr.left) / k / pw) * 50,
          ((gm.bottom - pr.top) / k / ph) * 50,
        ]
          .map(Math.round)
          .join(",")
      : "";
    if (cache.gsig !== gsig) {
      cache.pos = {};
      cache.coop = null;
      cache.gsig = gsig;
    }
    dbg.cena = {
      pw: Math.round(pw),
      ph: Math.round(ph),
      k: k,
      bottom: Math.round(bottom),
    };

    /* casinhas visíveis (também têm posição própria e guardada) */
    var housesVis = houses.filter(function (h) {
      return h.offsetWidth > 0 && h.offsetHeight >= 2;
    });

    /* ---------- tudo já calculado? só reaplica as frações ---------- */
    var allCached =
      animals.concat(housesVis).every(function (el) {
        return cache.pos[el.dataset.id];
      }) &&
      (!coopOn || cache.coop);
    if (allCached && (animals.length || coopOn || housesVis.length)) {
      aplicar(animals.concat(housesVis), coop, coopOn, pr, k, pw, ph);
      lastState = stateOf();
      return;
    }

    /* obstáculos */
    var obst = [],
      hard = [];
    function addHard(o) {
      obst.push(o);
      hard.push(o);
    }

    /* horta (losango) */
    var L = 1e9,
      T = 1e9,
      R = -1e9,
      Bt = -1e9;
    Array.prototype.forEach.call(
      document.querySelectorAll("#app .tile"),
      function (t) {
        var r = t.getBoundingClientRect();
        if (!r.width) return;
        L = Math.min(L, r.left);
        T = Math.min(T, r.top);
        R = Math.max(R, r.right);
        Bt = Math.max(Bt, r.bottom);
      },
    );
    var gard = null,
      gardObs = null;
    if (L < 1e9) {
      var fr = rel({ left: L, top: T, right: R, bottom: Bt });
      gard = fr;
      gardObs = {
        dia: true,
        cx: (fr.l + fr.r) / 2,
        cy: (fr.t + fr.b) / 2,
        hw: ((fr.r - fr.l) / 2) * 1.12 + 18,
        hh: ((fr.b - fr.t) / 2) * 1.14 + 12,
      };
      addHard(gardObs);
    }

    /* curral (o cercado é desenhado no fundo) e lago */
    var curral = paisagem
      ? { l: pw * 0.66, t: ph * 0.25, r: pw, b: ph * 0.72 }
      : { l: pw * 0.5, t: ph * 0.2, r: pw, b: ph * 0.5 };
    addHard(curral);
    if (paisagem) addHard({ l: 0, t: ph * 0.1, r: pw * 0.37, b: ph * 0.46 });

    /* cantos com HUD/botões */
    addHard({ l: 0, t: 0, r: Math.min(190, pw * 0.3), b: 130 });
    addHard({ l: pw - 70, t: 0, r: pw, b: 100 });
    addHard({ l: pw - 70, t: ph - 110, r: pw, b: ph });

    /* vacas (só entram no cálculo de um bicho NOVO; os já fixados não mudam) */
    var cl = 1e9,
      ct = 1e9,
      cr = -1e9,
      cb = -1e9;
    Array.prototype.forEach.call(
      document.querySelectorAll("#flock .cow"),
      function (c) {
        var r = rel(c.getBoundingClientRect());
        if (r.r - r.l < 2) return;
        cl = Math.min(cl, r.l);
        ct = Math.min(ct, r.t);
        cr = Math.max(cr, r.r);
        cb = Math.max(cb, r.b);
      },
    );
    if (cl < 1e9) addHard({ l: cl - 24, t: ct - 24, r: cr + 24, b: cb + 24 });

    /* casinhas, espantalho e demais itens (obstáculos "macios") */
    Array.prototype.forEach.call(
      document.querySelectorAll(
        "#placed .pi, svg.coop, .coop, #flock .cow, .scare, svg.house",
      ),
      function (el) {
        if (all.indexOf(el) >= 0) return;
        if (houses.indexOf(el) >= 0) return; /* casinhas: posicionadas abaixo */
        if (coop && (el === coop || coop.contains(el) || el.contains(coop)))
          return; /* o galinheiro é posicionado abaixo */
        var r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) obst.push(rel(r));
      },
    );

    /* galinheiro: colado na ponta esquerda da horta, nunca no curral */
    if (coopOn) {
      var cbx = coop.getBoundingClientRect();
      var cw = cbx.width / k,
        ch = cbx.height / k;
      var cpx, cpy;
      if (cache.coop) {
        cpx = cache.coop.fx * pw;
        cpy = cache.coop.fy * ph;
      } else {
        var cObst = obst,
          cHard = hard;
        if (gardObs && gard) {
          var tight = {
            dia: true,
            cx: gardObs.cx,
            cy: gardObs.cy,
            hw: ((gard.r - gard.l) / 2) * 1.06 + 14,
            hh: ((gard.b - gard.t) / 2) * 1.08 + 10,
          };
          cObst = obst
            .filter(function (o) {
              return o !== gardObs;
            })
            .concat([tight]);
          cHard = hard
            .filter(function (o) {
              return o !== gardObs;
            })
            .concat([tight]);
        }
        /* curral ampliado só para o galinheiro: nem encostado na cerca */
        var curralAmp = paisagem
          ? { l: pw * 0.6, t: ph * 0.1, r: pw, b: ph * 0.76 }
          : { l: pw * 0.45, t: ph * 0.1, r: pw, b: ph * 0.55 };
        cObst = cObst.concat([curralAmp]);
        cHard = cHard.concat([curralAmp]);
        var cp = placeCoop(B, cObst, cHard, gard, cw, ch, pw, ph);
        cpx = cp.x;
        cpy = cp.y;
        cache.coop = { fx: cpx / pw, fy: cpy / ph };
      }
      setCoop(coop, pr.left + cpx * k, pr.top + cpy * k);
      coop.dataset.rfC = "1";
      var rr = coop.getBoundingClientRect();
      dbg.coop = {
        alvo: [Math.round(cpx), Math.round(cpy)],
        cw: Math.round(cw),
        ch: Math.round(ch),
        obtido: [
          Math.round((rr.left - pr.left) / k),
          Math.round((rr.top - pr.top) / k),
        ],
      };
      addHard({ l: cpx, t: cpy, r: cpx + cw, b: cpy + ch });
    }

    /* casinhas (cachorro e cabra): achadas FORA da horta, curral, galinheiro,
       HUD e barras. Só a casinha nova é calculada; as demais ficam. */
    var hRect = {};
    var hItems = housesVis.map(function (h) {
      return {
        id: h.dataset.id,
        el: h,
        w: h.offsetWidth,
        h: h.offsetHeight,
        pad: 0,
        px: h.offsetLeft,
        py: h.offsetTop,
      };
    });
    var hNovas = hItems.filter(function (it) {
      return !cache.pos[it.id];
    });
    var hPre = hItems
      .filter(function (it) {
        return cache.pos[it.id];
      })
      .map(function (it) {
        var c = cache.pos[it.id],
          w = c.fw * ph;
        return {
          l: c.fx * pw,
          t: c.fy * ph,
          r: c.fx * pw + w,
          b: c.fy * ph + it.h * (w / it.w || 1),
        };
      });
    if (hNovas.length) {
      var hp = pack(B, hard, obst, hNovas, hPre);
      hNovas.forEach(function (it) {
        var p = hp[it.id];
        cache.pos[it.id] = { fx: p.x / pw, fy: p.y / ph, fw: p.w / ph };
        if (it.id === "casinha_cachorro") delete cache.pos.cachorro;
      });
    }
    hItems.forEach(function (it) {
      var c = cache.pos[it.id],
        w = c.fw * ph;
      var r = {
        l: c.fx * pw,
        t: c.fy * ph,
        r: c.fx * pw + w,
        b: c.fy * ph + it.h * (w / it.w || 1),
      };
      hRect[it.id] = r;
      obst.push(r); /* macio: o cachorro pode encostar nela */
    });

    if (!animals.length) {
      aplicar(housesVis, coop, false, pr, k, pw, ph);
      lastState = stateOf();
      return;
    }

    /* tamanho (reduzido) e ponto desejado de cada bicho */
    var peq = pequeno();
    var baseW = ph * (peq ? MAXH_PEQ : MAXH);
    var casaR = hRect.casinha_cachorro || null;
    var items = animals.map(function (el) {
      var id = el.dataset.id,
        w = el.offsetWidth,
        h = el.offsetHeight;
      var maxW = Math.max(peq ? 22 : 30, baseW * (ESCALA_ANIMAL[id] || 1));
      var s = Math.min(1, maxW / w),
        fw = w * s;
      var it = {
        id: id,
        el: el,
        w: fw,
        h: h * s,
        pad: fw * folgaDe(id),
        px: el.offsetLeft,
        py: el.offsetTop,
      };
      if (id === "cachorro" && casaR) {
        it.px = casaR.r + 4;
        it.py = casaR.b - it.h;
      }
      return it;
    });

    /* bichos que JÁ tinham lugar ficam onde estão; só os novos são calculados */
    var fixos = items.filter(function (it) {
      return cache.pos[it.id];
    });
    var novos = items.filter(function (it) {
      return !cache.pos[it.id];
    });

    var pre = fixos.map(function (it) {
      var c = cache.pos[it.id],
        w = c.fw * ph,
        pad = w * folgaDe(it.id);
      return {
        l: c.fx * pw - pad,
        t: c.fy * ph,
        r: c.fx * pw + w + pad,
        b: c.fy * ph + it.h * (w / it.w || 1),
      };
    });

    var dogPos = null;
    var dogIt = novos.filter(function (it) {
      return it.id === "cachorro";
    })[0];
    if (dogIt && casaR) {
      dogPos = anchorDog(B, hard, casaR, dogIt.w, dogIt.h, dogIt.pad);
      pre.push({
        l: dogPos.x - dogIt.pad,
        t: dogPos.y,
        r: dogPos.x + dogPos.w + dogIt.pad,
        b: dogPos.y + dogPos.h,
      });
    }
    var pos = pack(
      B,
      hard,
      obst,
      novos.filter(function (it) {
        return !(dogPos && it === dogIt);
      }),
      pre,
    );
    if (dogPos) pos.cachorro = dogPos;

    /* guarda em frações: a partir daqui o zoom não recalcula mais nada */
    novos.forEach(function (it) {
      var p = pos[it.id];
      cache.pos[it.id] = { fx: p.x / pw, fy: p.y / ph, fw: p.w / ph };
    });

    aplicar(animals.concat(housesVis), coop, coopOn, pr, k, pw, ph);
    lastState = stateOf();
  }

  /* aplica as posições guardadas, escaladas para o tamanho atual da cena */
  function aplicar(animals, coop, coopOn, pr, k, pw, ph) {
    animals.forEach(function (el) {
      var p = cache.pos[el.dataset.id];
      if (!p) return;
      el.style.setProperty("left", Math.round(p.fx * pw) + "px", "important");
      el.style.setProperty("top", Math.round(p.fy * ph) + "px", "important");
      el.style.setProperty("width", Math.round(p.fw * ph) + "px", "important");
      el.dataset.rfX = el.style.left;
    });
    if (coopOn && coop && cache.coop) {
      setCoop(
        coop,
        pr.left + cache.coop.fx * pw * k,
        pr.top + cache.coop.fy * ph * k,
      );
      coop.dataset.rfC = "1";
    }
  }

  /* estado "lógico" (sem tamanhos de tela): só muda se o jogo mudar de verdade */
  function stateOf() {
    var c = getCoop();
    return (
      IDS.concat(HOUSES)
        .filter(function (id) {
          var e = get(id);
          return e && e.offsetWidth > 0;
        })
        .join(",") +
      "|" +
      (coopVisible(c) ? 1 : 0) +
      "|" +
      small()
    );
  }

  /* o jogo pode redesenhar os bichos/galinheiro: confere de tempos em tempos */
  setInterval(function () {
    if (!small()) return;
    var redo = stateOf() !== lastState;
    if (pequeno()) {
      Array.prototype.forEach.call(
        document.querySelectorAll(SEL_ESCALA),
        function (el) {
          if (!el.dataset.rfS) redo = true;
        },
      );
    }
    IDS.concat(HOUSES).forEach(function (id) {
      var e = get(id);
      if (e && e.dataset.rfX && e.style.left !== e.dataset.rfX) redo = true;
      if (e && !e.dataset.rfO && e.offsetWidth > 0) redo = true;
    });
    if (hortaEl && !hortaEl.dataset.rfH) redo = true;
    if (hortaEl && !document.contains(hortaEl)) redo = true;
    var c = getCoop();
    if (coopVisible(c)) {
      if (!c.dataset.rfC) redo = true;
      if (c.dataset.rfX && c.style.left !== c.dataset.rfX) redo = true;
    }
    if (redo) run();
  }, 2000);

  var t = 0;
  function later() {
    clearTimeout(t);
    t = setTimeout(run, 350);
  }
  window.addEventListener("load", function () {
    [200, 900, 2000, 4000].forEach(function (ms) {
      setTimeout(run, ms);
    });
  });
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", function () {
    cache = null; /* girou o aparelho: recalcula uma vez */
    later();
  });
  document.addEventListener(
    "click",
    later,
  ); /* comprou um animal: encaixa o novo */
})();
