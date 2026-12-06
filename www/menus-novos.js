/* ===========================================================
   Roça Feliz - menus-novos.js  (versão compacta, tudo em um arquivo)
   Menus pequenos, altura fixa com barra de rolagem, grade de
   ícones com preço (estilo Colheita Feliz). PC e celular.

   Carregar POR ÚLTIMO, depois de todos os outros scripts:
     <script src="menus-novos.js"></script>
   (o menus-compacto.js não é mais necessário: pode remover)

   A Loja continua sendo a do loja.js (com cachorro, porco, burro,
   herbicida, casinhas): aqui só ganha o visual compacto.
   Ícones: tenta várias pastas e só mostra emoji se não achar PNG.
   =========================================================== */
(function () {
  "use strict";
  if (typeof PANELS === "undefined") return;

  /* ================= CSS ================= */
  var css =
    "#app .panel{--mn-bg:#f4faee;--mn-line:#cfe6bb;--mn-edge:#9fd07a;--mn-green:#6fbf4a;--mn-dark:#3f8f2a;--mn-pale:#e3f3d3;--mn-ink:#2f4a22;" +
    "background:var(--mn-bg);color:var(--mn-ink);border:2px solid var(--mn-edge);border-radius:14px;" +
    "box-shadow:0 12px 32px rgba(30,60,20,.38);overflow:hidden;display:flex;flex-direction:column}" +
    "#app .panel:not([data-p=entregas]){width:min(470px,94vw);height:min(430px,80vh);max-height:88vh}" +
    /* título */
    "#app .phead{flex:none;display:flex;align-items:center;gap:8px;padding:4px 10px 4px 40px;" +
    "background:linear-gradient(#bfe99a,#84cb5c);border-bottom:3px solid #5fae3f}" +
    "#app .phead h2,#app #ptitle{flex:1;margin:0;text-align:center;color:#fff;font-size:16px;letter-spacing:.3px;" +
    "text-shadow:0 2px 0 #3f8f2a,0 0 6px rgba(40,100,20,.35)}" +
    "#app #pclose{flex:none;width:26px;height:26px;min-height:0;padding:0;font-size:0;border-radius:50%;" +
    "border:2px solid #fff;background:linear-gradient(#f2705f,#d9382b);box-shadow:0 2px 0 rgba(120,20,10,.35);" +
    "display:grid;place-items:center;cursor:pointer}" +
    "#app #pclose::before{content:'\\2715';font-size:13px;line-height:1;color:#fff;font-weight:900}" +
    /* corpo com rolagem */
    "#app .pbody{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:6px 8px 8px;background:var(--mn-bg);" +
    "-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#6fbf4a #e3f3d3}" +
    "#app .pbody::-webkit-scrollbar{width:10px}" +
    "#app .pbody::-webkit-scrollbar-track{background:#e3f3d3;border-radius:6px}" +
    "#app .pbody::-webkit-scrollbar-thumb{background:#6fbf4a;border:2px solid #e3f3d3;border-radius:6px}" +
    /* abas */
    ".mn-tabs{display:flex;gap:3px;padding:0 2px;position:sticky;top:0;z-index:3;background:var(--mn-bg)}" +
    ".mn-tab{flex:1;max-width:110px;padding:5px 6px;border:2px solid var(--mn-line);border-bottom:0;" +
    "border-radius:9px 9px 0 0;background:#dcefc9;color:#6b8a58;font:800 12px/1.1 var(--font-body,sans-serif);cursor:pointer}" +
    ".mn-tab[aria-pressed=true]{background:#fff;color:var(--mn-dark);border-color:var(--mn-edge);padding-bottom:7px;margin-bottom:-2px;position:relative;z-index:1}" +
    ".mn-board{background:#fff;border:2px solid var(--mn-edge);border-radius:0 10px 10px 10px;padding:6px}" +
    ".mn-hint{background:#f1f8d8;border-radius:8px;padding:3px 7px;margin:0 0 6px;font-size:11px;color:#5b7a2a}" +
    ".mn-empty{margin:18px 0;text-align:center;color:#7a9068;font-size:13px}" +
    /* grade */
    ".mn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px}" +
    ".mn-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 3px;" +
    "background:#fff;border:2px solid var(--mn-line);border-radius:10px;box-shadow:0 2px 0 rgba(63,143,42,.12);" +
    "color:var(--mn-ink);font:inherit;text-align:center;cursor:pointer;transition:transform .12s,box-shadow .12s,border-color .12s}" +
    "div.mn-card{cursor:default}" +
    "@media (hover:hover){button.mn-card:not(:disabled):hover{transform:translateY(-2px);border-color:var(--mn-green);box-shadow:0 4px 0 rgba(63,143,42,.18)}}" +
    ".mn-card.sel{border-color:var(--mn-green);background:#f3fbe9;box-shadow:0 0 0 3px rgba(111,191,74,.35)}" +
    ".mn-card.done{border-color:var(--mn-edge);background:#f3fbe9}" +
    ".mn-card.off{opacity:.55;filter:grayscale(.5);cursor:not-allowed}" +
    ".mn-ico{position:relative;display:grid;place-items:center;width:40px;height:40px;border-radius:9px;background:linear-gradient(#f6fcee,#e3f3d3)}" +
    ".mn-ico img{max-width:88%;max-height:88%;object-fit:contain;-webkit-user-drag:none}" +
    ".mn-emo{display:none;font-size:22px;line-height:1}" +
    ".mn-ico.noimg img{display:none}.mn-ico.noimg .mn-emo{display:block}" +
    ".mn-name{min-height:22px;display:flex;align-items:center;justify-content:center;font:800 10.5px/1.15 var(--font-body,sans-serif)}" +
    ".mn-lv{position:absolute;z-index:2;white-space:nowrap;top:3px;left:3px;padding:1px 4px;border-radius:7px;background:var(--mn-green);color:#fff;font:800 9px/1.2 sans-serif}" +
    ".mn-qty{position:absolute;z-index:2;top:3px;right:3px;min-width:18px;padding:0 5px;border-radius:9px;background:#fff;border:2px solid var(--mn-edge);color:var(--mn-dark);font:800 10px/1.3 sans-serif}" +
    ".mn-price{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:9px;background:#fff6dc;color:#b9770e;font:800 11px/1.3 sans-serif}" +
    ".mn-coin{width:10px;height:10px;border-radius:50%;border:1px solid #9a6a00;background:radial-gradient(circle at 35% 30%,#fff2a8,#f2b400 60%,#b87a00)}" +
    ".mn-state{padding:2px 6px;border-radius:9px;background:var(--mn-pale);color:var(--mn-dark);font:800 10px/1.3 sans-serif}" +
    ".mn-sub{display:none}" /* descrições escondidas; apague esta linha para vê-las */ +
    ".mn-btns{display:flex;gap:3px;width:100%}" +
    ".mn-mini{flex:1;padding:3px 0;border:2px solid var(--mn-edge);border-radius:8px;background:#f3fbe9;color:var(--mn-dark);font:800 10px/1.2 sans-serif;cursor:pointer}" +
    ".mn-mini.all{background:var(--mn-green);color:#fff;border-color:var(--mn-dark)}" +
    ".mn-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px;padding:5px 8px;border-radius:10px;background:#e9f6dc;color:#3f6a2a;font:800 12px/1.2 sans-serif}" +
    ".mn-main{padding:5px 10px;border:2px solid #2f7a1f;border-radius:10px;background:linear-gradient(#8fd45f,#5fb03a);color:#fff;font:800 12px/1.2 sans-serif;box-shadow:0 2px 0 var(--mn-dark);cursor:pointer}" +
    ".mn-main:disabled{opacity:.5;cursor:not-allowed}" +
    /* Loja do loja.js (classes sh-*) no mesmo visual compacto */
    "#app .sh-tabs{display:flex;gap:3px;border-bottom:0;margin:0;padding:0 2px;flex-wrap:nowrap;position:sticky;top:0;z-index:3;background:var(--mn-bg)}" +
    "#app .sh-tab{flex:1;max-width:110px;padding:5px 6px;border:2px solid var(--mn-line);border-bottom:0;border-radius:9px 9px 0 0;background:#dcefc9;color:#6b8a58;font:800 12px/1.1 var(--font-body,sans-serif);margin:0;cursor:pointer}" +
    "#app .sh-tab.on{background:#fff;color:var(--mn-dark);border-color:var(--mn-edge);padding-bottom:7px;margin-bottom:-2px;position:relative;z-index:1}" +
    "#app .sh-grid{background:#fff;border:2px solid var(--mn-edge);border-radius:0 10px 10px 10px;padding:6px;display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px}" +
    "#app .sh-card{gap:2px;padding:5px 3px 6px;border:2px solid var(--mn-line);border-radius:10px;background:#fff;box-shadow:0 2px 0 rgba(63,143,42,.12)}" +
    "#app .sh-name{font-size:10.5px;min-height:22px;color:var(--mn-ink)}" +
    "#app .sh-ico{width:44px;height:44px;border-radius:9px;background:linear-gradient(#f6fcee,#e3f3d3)}" +
    "#app .sh-house{width:100%;height:44px;background:none}" +
    "#app .sh-emo{font-size:26px}" +
    "#app .sh-buy{min-width:0;padding:2px 8px;font-size:11px;border:2px solid var(--mn-edge);border-radius:9px;background:#fff6dc;color:#b9770e;font-weight:800;box-shadow:none}" +
    "#app .sh-buy.main{background:linear-gradient(#8fd45f,#5fb03a);color:#fff;border-color:var(--mn-dark)}" +
    "#app .sh-buy:disabled{opacity:.6}" +
    "#app .sh-sep{grid-column:1/-1;font-size:12px;color:var(--mn-dark);border-top:2px solid var(--mn-line);padding-top:6px;margin-top:2px}" +
    /* diálogo do Seu Tião: no centro da tela e acima de todas as barras */
    ".rf-faz{align-items:center !important;z-index:99999 !important;padding:10px !important;overflow:auto}" +
    ".rf-faz-box{max-height:96%}" +
    ".rf-faz-bal{max-height:70vh;overflow-y:auto}" +
    "@media (orientation:portrait) and (max-width:600px){" +
    ".rf-faz-box{flex-direction:column;align-items:center;gap:0}" +
    ".rf-faz-img{height:min(34vh,260px) !important;max-width:70% !important}" +
    ".rf-faz-emo{font-size:min(16vh,90px) !important}" +
    ".rf-faz-bal{width:100%;flex:none;margin-bottom:0}" +
    ".rf-faz-bal::before,.rf-faz-bal::after{display:none}}" +
    /* demais painéis */
    "#app .panel .item{background:#fff;border:2px solid var(--mn-line);border-radius:10px;box-shadow:none;padding:5px 8px;margin-bottom:5px;font-size:13px}" +
    "#app .panel .item.me{border-color:var(--mn-green);background:#f3fbe9}" +
    "#app .panel .btn{border:2px solid var(--mn-edge);border-radius:10px;background:#f3fbe9;color:var(--mn-dark);box-shadow:0 2px 0 rgba(63,143,42,.25);font-weight:800;padding:5px 10px;font-size:12px;min-height:0}" +
    "#app .panel .btn.main{background:linear-gradient(#8fd45f,#5fb03a);color:#fff;border-color:var(--mn-dark);box-shadow:0 2px 0 var(--mn-dark)}" +
    "#app .panel .btn[aria-pressed=true]{background:var(--mn-green);color:#fff;border-color:var(--mn-dark)}" +
    "#app .panel .btn:disabled{opacity:.55}" +
    "#app .panel .note,#app .panel .txt{color:#5f7d4c}" +
    "#app .panel .pb{background:var(--mn-pale);border-radius:6px}" +
    "#app .panel .pb i{background:linear-gradient(#a8e07a,#5fb03a);border-radius:6px}" +
    "#app .panel .seg{display:flex;gap:6px;flex-wrap:wrap}" +
    /* celular deitado */
    "@media (orientation:landscape) and (max-height:520px){" +
    "#app .panel:not([data-p=entregas]){width:min(440px,70vw);height:92vh}" +
    ".mn-grid{grid-template-columns:repeat(auto-fill,minmax(68px,1fr))}.mn-ico{width:34px;height:34px}}" +
    /* celular em pé */
    "@media (orientation:portrait) and (max-width:520px){" +
    "#app .panel:not([data-p=entregas]){width:96vw;height:72vh}}";
  var st = document.createElement("style");
  st.id = "menus-novos-css";
  st.textContent = css;
  document.head.appendChild(st);

  /* ================= AUXILIARES ================= */
  var SLUG = {
    Cenoura: "cenoura",
    Beterraba: "beterraba",
    Milho: "milho",
    Tomate: "tomate",
    Morango: "morango",
    Abóbora: "abobora",
    Girassol: "girassol",
    Laranjeira: "laranjeira",
    Mangueira: "mangueira",
    Macieira: "macieira",
    Maçã: "maca",
    Laranja: "laranja",
    Manga: "manga",
    Ovo: "ovo",
    Leite: "leite",
  };

  var CX = {
    Cenoura: "cenouras",
    Milho: "milhos",
    Tomate: "tomate",
    Morango: "morango",
    Abóbora: "abobora",
    Girassol: "girassol",
    Laranja: "laranja",
    Maçã: "macas",
    Manga: "manga",
  };
  function pslug(n) {
    return (
      SLUG[n] ||
      n
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
    );
  }
  function boxImg(n) {
    return "img/caixote_" + (CX[n] || pslug(n)) + ".png";
  }
  /* se a imagem falha, tenta o próximo caminho da lista; no fim, emoji */
  window.mnImgErr = function (img) {
    var l = JSON.parse(img.getAttribute("data-c")),
      n = (+img.getAttribute("data-t") || 0) + 1;
    if (n < l.length) {
      img.setAttribute("data-t", n);
      img.src = l[n];
    } else img.parentNode.classList.add("noimg");
  };
  function ico(src, emo, extra) {
    var list = [];
    if (src) {
      list.push(src);
      if (src.indexOf("img/") !== 0) list.push("img/" + src);
      var m =
        src.match(/^img\/[^/]+\/(.+)\.png$/) || src.match(/^img\/(.+)\.png$/);
      var base = m ? m[1] : src;
      var names = [
        base,
        base.replace(/^(semente|prod)_/, ""),
        base.replace("herbicida", "inseticida"),
      ];
      var dirs = [
        src.replace(/\/[^/]+$/, ""),
        "img/icones",
        "img/ui",
        "img/plantas",
        "img/sementes",
        "img/itens",
        "img/produtos",
        "img/frutas",
        "img",
      ];
      dirs.forEach(function (d) {
        names.forEach(function (n) {
          var p = d + "/" + n + ".png";
          if (list.indexOf(p) < 0) list.push(p);
        });
      });
    }
    return (
      '<span class="mn-ico' +
      (src ? "" : " noimg") +
      '">' +
      (src
        ? "<img src='" +
          list[0] +
          "' data-t='0' data-c='" +
          JSON.stringify(list) +
          "' alt='' draggable='false' onerror='mnImgErr(this)'>"
        : "") +
      '<b class="mn-emo" aria-hidden="true">' +
      emo +
      "</b>" +
      (extra || "") +
      "</span>"
    );
  }
  /* herbicida (precos iguais aos do inseticida.js) */
  var HERB_1 = 50,
    HERB_5 = 200,
    HERB_IMG = "img/tool_inseticida.png";
  function herbQtd() {
    return S.insect || 0;
  }
  function herbCard(n, preco) {
    return (
      '<button type="button" class="mn-card" data-act="buyinset" data-n="' +
      n +
      '" data-p="' +
      preco +
      '">' +
      ico(
        HERB_IMG,
        "🧴",
        n > 1 ? '<span class="mn-qty">×' + n + "</span>" : "",
      ) +
      '<span class="mn-name">' +
      (n > 1 ? "Pacote com " + n + " herbicidas" : "Herbicida") +
      "</span>" +
      coin(preco) +
      "</button>"
    );
  }
  function coin(n) {
    return '<span class="mn-price"><i class="mn-coin"></i>' + n + "</span>";
  }
  function tabBar(list, attrs) {
    return (
      '<div class="mn-tabs">' +
      list
        .map(function (x) {
          return (
            '<button type="button" class="mn-tab" ' +
            attrs(x) +
            ">" +
            x[1] +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function board(inner, hint) {
    return (
      '<div class="mn-board">' +
      (hint ? '<p class="mn-hint">' + hint + "</p>" : "") +
      inner +
      "</div>"
    );
  }

  /* ================= SEMENTES ================= */
  function pSementes() {
    var t = tabBar(
      [
        ["cult", "Culturas"],
        ["arv", "Árvores"],
      ],
      function (x) {
        return (
          'data-act="seedtab" data-v="' +
          x[0] +
          '" aria-pressed="' +
          (seedTab === x[0]) +
          '"'
        );
      },
    );
    var cards;
    if (seedTab === "arv") {
      cards = TREES.map(function (c, i) {
        var lock = S.lvl < c.lvl,
          on = S.sel === 10 + i;
        return (
          '<button type="button" class="mn-card' +
          (on ? " sel" : "") +
          (lock ? " off" : "") +
          '" data-act="pickt" data-i="' +
          i +
          '"' +
          (lock ? " disabled" : "") +
          ">" +
          '<span class="mn-lv">Nv. ' +
          c.lvl +
          "</span>" +
          ico("img/semente_" + pslug(c.nome) + ".png", lock ? "🔒" : "🌳") +
          '<span class="mn-name">' +
          esc(c.nome) +
          "</span>" +
          coin(c.custo) +
          (on ? '<span class="mn-state">Escolhida</span>' : "") +
          "</button>"
        );
      }).join("");
    } else {
      cards = CROPS.map(function (c, i) {
        var lock = S.lvl < c.lvl,
          on = S.sel === i;
        return (
          '<button type="button" class="mn-card' +
          (on ? " sel" : "") +
          (lock ? " off" : "") +
          '" data-act="pick" data-i="' +
          i +
          '"' +
          (lock ? " disabled" : "") +
          ">" +
          '<span class="mn-lv">Nv. ' +
          c.lvl +
          "</span>" +
          ico("img/semente_" + pslug(c.nome) + ".png", lock ? "🔒" : "🌱") +
          '<span class="mn-name">' +
          esc(c.nome) +
          "</span>" +
          coin(c.custo) +
          (on ? '<span class="mn-state">Escolhida</span>' : "") +
          "</button>"
        );
      }).join("");
    }
    return (
      t +
      board(
        '<div class="mn-grid">' + cards + "</div>",
        "Toque numa semente e depois num canteiro vazio.",
      )
    );
  }

  /* ================= FERTILIZANTES ================= */
  function pFert() {
    var inner =
      '<div class="mn-grid">' +
      '<button type="button" class="mn-card' +
      (S.fert ? "" : " off") +
      '" data-act="usefert"' +
      (S.fert ? "" : " disabled") +
      ">" +
      ico(
        "img/tool_fertilizante.png",
        "🧪",
        '<span class="mn-qty">×' + S.fert + "</span>",
      ) +
      '<span class="mn-name">Usar fertilizante</span><span class="mn-state">Você tem ' +
      S.fert +
      "</span></button>" +
      '<button type="button" class="mn-card" data-act="buy" data-i="0">' +
      ico("img/tool_fertilizante.png", "🧪") +
      '<span class="mn-name">Comprar 1</span>' +
      coin(SHOP[0].custo) +
      "</button>" +
      '<button type="button" class="mn-card' +
      (herbQtd() ? "" : " off") +
      '" data-act="useinset"' +
      (herbQtd() ? "" : " disabled") +
      ">" +
      ico(HERB_IMG, "🧴", '<span class="mn-qty">×' + herbQtd() + "</span>") +
      '<span class="mn-name">Usar herbicida</span><span class="mn-state">Você tem ' +
      herbQtd() +
      "</span></button>" +
      herbCard(1, HERB_1) +
      "</div>";
    return board(
      inner,
      "Escolha a ferramenta e toque numa planta que ainda está crescendo. O herbicida protege o canteiro por 1 hora.",
    );
  }

  /* ================= ARMAZÉM ================= */
  var armTab = "col";
  function pArmazem() {
    var groups = {
      col: CROPS.map(function (c, i) {
        return {
          n: c.nome,
          q: S.inv[i],
          v: c.venda,
          act: "sell",
          i: i,
          src: boxImg(c.nome),
          e: "🥕",
        };
      }),
      fru: TREES.map(function (c, i) {
        return {
          n: c.fruto,
          q: S.tinv[i],
          v: c.venda,
          act: "sellt",
          i: i,
          src: boxImg(c.fruto),
          e: "🍎",
        };
      }),
      pro: PRODS.map(function (c, i) {
        return {
          n: c.nome,
          q: S.prod[i],
          v: c.venda,
          act: "sellp",
          i: i,
          src: "img/prod_" + pslug(c.nome) + ".png",
          e: i === 1 ? "🥛" : "🥚",
        };
      }),
    };
    /* carne de porco (porco.js: S.pork, 700 moedas) */
    if (S.pork)
      groups.pro.push({
        n: "Carne de porco",
        q: S.pork,
        v: 700,
        act: "sellpork",
        i: 0,
        src: "img/carne_porco.png",
        e: "🥩",
      });
    /* leite de cabra (cabra.js: S.leiteCabra, 200 moedas) */
    if (S.leiteCabra)
      groups.pro.push({
        n: "Leite de cabra",
        q: S.leiteCabra,
        v: 200,
        act: "sellleitecabra",
        i: 0,
        src: "img/prod_leite.png" /* provisório: troque por img/leite_cabra.png */,
        e: "🥛",
      });
    var total = 0;
    Object.keys(groups).forEach(function (k) {
      groups[k].forEach(function (x) {
        total += x.q * x.v;
      });
    });
    var t = tabBar(
      [
        ["col", "Colheita"],
        ["fru", "Frutas"],
        ["pro", "Produtos"],
      ],
      function (x) {
        return (
          'data-mtab="' + x[0] + '" aria-pressed="' + (armTab === x[0]) + '"'
        );
      },
    );
    var list = groups[armTab].filter(function (x) {
      return x.q > 0;
    });
    var inner = list.length
      ? '<div class="mn-grid">' +
        list
          .map(function (x) {
            return (
              '<div class="mn-card">' +
              ico(x.src, x.e, "") +
              '<span class="mn-qty">×' +
              x.q +
              "</span>" +
              '<span class="mn-name">' +
              esc(x.n) +
              "</span>" +
              coin(x.v) +
              '<span class="mn-btns"><button type="button" class="mn-mini" data-act="' +
              x.act +
              '" data-i="' +
              x.i +
              '" data-n="1">Vender 1</button>' +
              '<button type="button" class="mn-mini all" data-act="' +
              x.act +
              '" data-i="' +
              x.i +
              '" data-n="all">Tudo</button></span></div>'
            );
          })
          .join("") +
        "</div>"
      : '<p class="mn-empty">Nada guardado aqui ainda. Colha para vender depois.</p>';
    return (
      t +
      board(inner) +
      '<div class="mn-foot"><span>Valor total <span class="mn-price"><i class="mn-coin"></i>' +
      total +
      "</span></span>" +
      '<button type="button" class="mn-main" data-act="sellall"' +
      (total ? "" : " disabled") +
      ">Vender tudo</button></div>"
    );
  }

  /* ================= REGISTRA E AMARRA ================= */
  PANELS.sementes[1] = pSementes;
  PANELS.fert[1] = pFert;
  PANELS.armazem[1] = pArmazem;

  /* moeda: usa img/ui/hud_moeda.png (ou img/hud_moeda.png), como o loja.js */
  (function () {
    var l = ["img/hud_moeda.png", "img/ui/hud_moeda.png"],
      im = new Image();
    im.onload = function () {
      var sc = document.createElement("style");
      sc.textContent =
        "#app .mn-coin,#app .sh-coin{width:14px;height:14px;border:0;border-radius:0;background:url(" +
        im.src +
        ") center/contain no-repeat}";
      document.head.appendChild(sc);
    };
    im.onerror = function () {
      var n = l.shift();
      if (n) im.src = n + "?v=2";
    };
    im.onerror();
  })();

  /* abas do Armazém */
  $("pbody").addEventListener("click", function (e) {
    var b = e.target.closest("[data-mtab]");
    if (!b) return;
    armTab = b.dataset.mtab;
    renderPanel();
  });

  /* marca o painel aberto (data-p) para o CSS */
  var _rp = renderPanel;
  renderPanel = function () {
    _rp.apply(this, arguments);
    var p = $("pbody").closest(".panel");
    if (p && open) p.setAttribute("data-p", open);
  };
  if (typeof open !== "undefined" && open) renderPanel();
})();
