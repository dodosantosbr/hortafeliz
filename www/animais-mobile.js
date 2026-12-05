/* ===========================================================
   Roça Feliz - animais-mobile.js
   Em telas pequenas (largura < 760 ou altura <= 520):
   - GALINHEIRO: fica colado na ponta esquerda da horta, fora do lago,
     dos cantos (HUD/botões), do espantalho, das casinhas e do curral.
     (substitui o coop-fix.js: REMOVA o <script src="coop-fix.js">)
   - cachorro, porco, burro, ovelha, cabra e pato: espalhados em espaços
     livres, fora da horta, das casinhas, do curral, do galinheiro e das
     barras de baixo, sem ficarem um em cima do outro. Limita o tamanho deles.
   No computador não faz nada (volta tudo ao normal).

   Carregar DEPOIS de todos os outros (pode ser antes do menus-novos.js):
     <script src="animais-mobile.js"></script>
   Não usa nada do jogo além do HTML: #placed .pi[data-id], #tools, .tile,
   .coop, .scare, #flock .cow.
   =========================================================== */
(function () {
  "use strict";
  var IDS = ["cachorro", "porco", "burro", "ovelha", "cabra", "pato"];
  var WANDER = {
    cachorro: 1.5,
    porco: 3,
    burro: 4,
    ovelha: 3,
    cabra: 3,
    pato: 4,
  }; /* vw que cada um anda */
  var MAXH = 0.13; /* largura máxima do bicho = altura da cena x este valor (telas normais) */
  var MAXH_PEQ = 0.085; /* idem, para aparelhos pequenos (ex.: iPhone SE) */
  var PEQ_LADO = 740; /* aparelho com o lado maior menor que isto (px) = pequeno */
  var ESCALA_PEQ = 0.65; /* vaca, galinha e pintinho: escala em aparelhos pequenos */
  var SEL_ESCALA =
    "#flock .cow, .hen, .chick, .galinha, .pinto, .pintinho, .chicken";
  function pequeno() {
    return Math.max(window.innerWidth, window.innerHeight) < PEQ_LADO;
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
  var HOUSES = ["casinha_cachorro", "casinha_cabra"];
  var MAXHOUSE = 0.18; /* largura máxima da casinha = altura da cena x este valor */
  var COOP_GAP = 3; /* folga (px) entre o galinheiro e qualquer obstáculo */
  var COOP_SEL = "svg.coop, .coop";

  window.rfCoopMobile = true; /* avisa que este arquivo cuida do galinheiro */

  function small() {
    return window.innerWidth < 760 || window.innerHeight <= 520;
  }
  function hit(a, b, m) {
    if (b.dia) {
      /* losango (horta): menor |dx|/hw + |dy|/hh do retângulo até o centro */
      var nx = Math.min(Math.max(b.cx, a.l - m), a.r + m) - b.cx,
        ny = Math.min(Math.max(b.cy, a.t - m), a.b + m) - b.cy;
      return Math.abs(nx) / b.hw + Math.abs(ny) / b.hh < 1;
    }
    return a.l < b.r + m && a.r > b.l - m && a.t < b.b + m && a.b > b.t - m;
  }

  /* procura o lugar livre mais perto do ponto desejado (px.py) para cada bicho */
  function pack(B, obst, items, pre) {
    var placed = (pre || []).slice(),
      out = {};
    items.forEach(function (it) {
      var res = null;
      for (var tr = 0; tr < 4 && !res; tr++) {
        var f = Math.pow(0.85, tr),
          cw = it.w * f,
          ch = it.h * f,
          pad = it.pad,
          bd = 1e18;
        for (var y = B.t; y + ch <= B.b; y += 6) {
          for (var x = B.l + pad; x + cw + pad <= B.r; x += 6) {
            var rc = { l: x - pad, t: y, r: x + cw + pad, b: y + ch };
            if (
              obst.some(function (o) {
                return hit(rc, o, 2);
              })
            )
              continue;
            if (
              placed.some(function (o) {
                return hit(rc, o, 2);
              })
            )
              continue;
            var d = (x - it.px) * (x - it.px) + (y - it.py) * (y - it.py);
            if (d < bd) {
              bd = d;
              res = { x: x, y: y, w: cw, h: ch };
            }
          }
        }
      }
      if (!res) {
        res = {
          x: Math.min(
            Math.max(it.px, B.l + it.pad),
            Math.max(B.l, B.r - it.w - it.pad),
          ),
          y: Math.min(Math.max(it.py, B.t), Math.max(B.t, B.b - it.h)),
          w: it.w,
          h: it.h,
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
  /* cachorro: sempre colado na casinha (direita, esquerda ou embaixo), em lugar permitido */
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

  window.rfPackAnimais = pack; /* só para teste */

  /* galinheiro: lugar livre mais perto da ponta esquerda da horta.
     g = caixa da horta {l,t,r,b} (ou null); obst/hard já com a horta "apertada". */
  function placeCoop(B, obst, hard, g, cw, ch, pw, ph) {
    var wx = g
      ? g.l - cw - 6
      : pw * 0.05; /* desejado: logo à esquerda da ponta */
    var wy = g ? (g.t + g.b) / 2 - ch * 0.5 : ph * 0.5; /* na altura da ponta */
    var gcx = g ? (g.l + g.r) / 2 : pw / 2;
    function scan(list, needLeft) {
      var best = null,
        bd = 1e18;
      for (var y = B.t; y + ch <= B.b; y += 3) {
        for (var x = B.l; x + cw <= B.r; x += 3) {
          if (needLeft && x + cw / 2 > gcx - 10)
            continue; /* metade esquerda da horta */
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

  function get(id) {
    return document.querySelector('#placed .pi[data-id="' + id + '"]');
  }
  function getCoop() {
    return document.querySelector(COOP_SEL);
  }
  /* elemento SVG não tem offsetParent: acha o ancestral posicionado "na mão" */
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
      /* confere onde ele realmente ficou e corrige (transform, margem, position) */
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

  var lastState = "";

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
      lastState = "";
      return;
    }
    escala(pequeno()); /* antes de medir os obstáculos */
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
    var capHouse = Math.max(44, ph * MAXHOUSE);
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
    var B = { l: 4, t: Math.max(58, ph * 0.12), r: pw - 4, b: bottom };

    /* obstáculos: horta, casinhas, curral, lago, cantos, vacas, espantalho */
    var obst = [],
      hard = [];
    function addHard(o) {
      obst.push(o);
      hard.push(o);
    }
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
    var gard = null /* caixa da horta */,
      gardObs = null; /* losango (folgado) da horta */
    if (L < 1e9) {
      var fr = rel({ left: L, top: T, right: R, bottom: Bt });
      gard = fr;
      gardObs = {
        dia: true,
        cx: (fr.l + fr.r) / 2,
        cy: (fr.t + fr.b) / 2,
        hw: ((fr.r - fr.l) / 2) * 1.08 + 8,
        hh: ((fr.b - fr.t) / 2) * 1.12 + 10,
      };
      addHard(gardObs);
    }
    /* curral: o cercado é desenhado no fundo (cerca ~ 68%-100% da largura, 29%-71% da altura);
       também cobre a região das vacas, que serve para telas de outro formato */
    if (pw / ph >= 1.4) {
      addHard({ l: pw * 0.68, t: ph * 0.29, r: pw, b: ph * 0.71 }); /* curral */
      addHard({ l: 0, t: ph * 0.1, r: pw * 0.37, b: ph * 0.46 }); /* lago */
    }
    /* cantos com botões/HUD: avatar e moedas, botão "?", botão da câmera */
    addHard({ l: 0, t: 0, r: Math.min(190, pw * 0.3), b: 130 });
    addHard({ l: pw - 70, t: 0, r: pw, b: 100 });
    addHard({ l: pw - 70, t: ph - 110, r: pw, b: ph });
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
    Array.prototype.forEach.call(
      document.querySelectorAll(
        "#placed .pi, svg.coop, .coop, #flock .cow, .scare, svg.house",
      ),
      function (el) {
        if (all.indexOf(el) >= 0) return;
        if (coop && (el === coop || coop.contains(el) || el.contains(coop)))
          return; /* o galinheiro é posicionado abaixo */
        var r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) obst.push(rel(r));
      },
    );

    /* galinheiro: colado na ponta esquerda da horta */
    if (coopVisible(coop)) {
      var cbx = coop.getBoundingClientRect();
      var cw = cbx.width / k,
        ch = cbx.height / k;
      var cObst = obst,
        cHard = hard;
      if (gardObs && gard) {
        /* para o galinheiro a horta é um losango bem justo (ele fica colado) */
        var tight = {
          dia: true,
          cx: gardObs.cx,
          cy: gardObs.cy,
          hw: (gard.r - gard.l) / 2 + 4,
          hh: (gard.b - gard.t) / 2 + 4,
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
      var cp = placeCoop(B, cObst, cHard, gard, cw, ch, pw, ph);
      setCoop(coop, pr.left + cp.x * k, pr.top + cp.y * k);
      coop.dataset.rfC = "1";
      addHard({
        l: cp.x,
        t: cp.y,
        r: cp.x + cw,
        b: cp.y + ch,
      }); /* bichos desviam dele */
    }

    if (!animals.length) {
      lastState = stateOf();
      return;
    }

    /* tamanho (limitado) e ponto desejado de cada bicho */
    var peq = Math.max(window.innerWidth, window.innerHeight) < PEQ_LADO;
    var maxW = Math.max(peq ? 24 : 36, ph * (peq ? MAXH_PEQ : MAXH));
    var casa = get("casinha_cachorro"),
      casaR =
        casa && casa.offsetWidth ? rel(casa.getBoundingClientRect()) : null;
    var items = animals.map(function (el) {
      var w = el.offsetWidth,
        h = el.offsetHeight,
        s = Math.min(1, maxW / w);
      var id = el.dataset.id;
      var it = {
        id: id,
        el: el,
        w: w * s,
        h: h * s,
        pad: ((WANDER[id] || 0) * pw) / 100,
        px: el.offsetLeft,
        py: el.offsetTop,
      };
      if (id === "cachorro" && casaR) {
        it.px = casaR.r + 4;
        it.py = casaR.b - it.h;
      }
      return it;
    });

    var pre = [],
      dogPos = null;
    var dogIt = items.filter(function (it) {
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
      items = items.filter(function (it) {
        return it !== dogIt;
      });
      items.unshift(dogIt); /* para aplicar o estilo abaixo */
    }
    var pos = pack(
      B,
      obst,
      items.filter(function (it) {
        return !(dogPos && it === dogIt);
      }),
      pre,
    );
    if (dogPos) pos.cachorro = dogPos;
    items.forEach(function (it) {
      var p = pos[it.id],
        el = it.el;
      el.style.setProperty("left", Math.round(p.x) + "px", "important");
      el.style.setProperty("top", Math.round(p.y) + "px", "important");
      el.style.setProperty("width", Math.round(p.w) + "px", "important");
      el.dataset.rfX = el.style.left;
    });
    lastState = stateOf();
  }

  function stateOf() {
    var P = document.getElementById("placed");
    var c = getCoop();
    var cr = c ? c.getBoundingClientRect() : null;
    return (
      IDS.filter(function (id) {
        var e = get(id);
        return e && e.offsetWidth > 0;
      }).join(",") +
      "|" +
      (P ? P.offsetWidth + "x" + P.offsetHeight : "") +
      "|" +
      (cr ? Math.round(cr.width) + "x" + Math.round(cr.height) : "") +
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
          if (!el.dataset.rfS) redo = true; /* o jogo redesenhou */
        },
      );
    }
    IDS.concat(HOUSES).forEach(function (id) {
      var e = get(id);
      if (e && e.dataset.rfX && e.style.left !== e.dataset.rfX) redo = true;
      if (e && !e.dataset.rfO && e.offsetWidth > 0) redo = true;
    });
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
    t = setTimeout(run, 250);
  }
  window.addEventListener("load", function () {
    [200, 900, 2000, 4000].forEach(function (ms) {
      setTimeout(run, ms);
    });
  });
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  document.addEventListener(
    "click",
    later,
  ); /* comprou um animal/terreno: reorganiza */
})();
