/* ===========================================================
   Roça Feliz - pato.js
   O pato bota OVO DOURADO (vale 1300 moedas) e o ovo vai para o Armazém.
   Carregar DEPOIS do jogo.js (pode ser antes ou depois do andar.js):
     <script src="pato.js"></script>
   Precisa de: img/icones/prod_ovo_dourado.png
   Não precisa editar o jogo.js nem o assets.js.
   =========================================================== */
(function () {
  "use strict";

  /* ================= CONFIGURAÇÃO ================= */
  var DUCK_COINS = true; /* true = compra com moedas (para testar); false = travado como premium ("Em breve") */
  var DUCK_PRICE = 5000; /* preço do pato, em moedas */
  var DUCK_MAX = 1; /* quantos patos o jogador pode ter */
  var DUCK_MS = 45 * 60000; /* tempo para cada ovo dourado (45 min). Para testar: 10000 (10 s) */
  var EGG_VALUE = 1300; /* quanto vale cada ovo dourado */
  var ICON = "img/icones/prod_ovo_dourado.png?v=1"; /* mude o v= ao trocar o PNG */

  /* ================= PRODUTO: OVO DOURADO ================= */
  var EGG_IDX = -1;
  PRODS.forEach(function (p, i) {
    if (p.nome === "Ovo dourado") EGG_IDX = i;
  });
  if (EGG_IDX < 0)
    EGG_IDX = PRODS.push({ nome: "Ovo dourado", venda: EGG_VALUE, cor: "#ffc21a" }) - 1;

  /* garante os campos novos (jogos salvos antigos não têm) */
  function ensure() {
    if (!S) return;
    if (S.ducks === undefined) {
      S.ducks = 0;
      S.duckT = 0;
    }
    if (!S.prod) S.prod = [];
    while (S.prod.length < PRODS.length) S.prod.push(0);
  }
  ensure();

  /* jogo novo / "Recomeçar do zero" também começam com os campos */
  var _fresh = fresh;
  fresh = function () {
    var o = _fresh();
    o.ducks = 0;
    o.duckT = 0;
    while (o.prod.length < PRODS.length) o.prod.push(0);
    return o;
  };

  /* ================= PRODUÇÃO ================= */
  var _animals = animals;
  animals = function (dt) {
    _animals(dt);
    if (dt <= 0) return;
    ensure();
    if (S.ducks < 1) return;
    S.duckT += dt * S.ducks;
    var n = Math.floor(S.duckT / DUCK_MS);
    S.duckT -= n * DUCK_MS;
    if (!n) return;
    S.prod[EGG_IDX] += n;
    if (dt < 5000) {
      var el = document.querySelector('.pi[data-id="pato"]');
      if (el && el.offsetWidth)
        appPop(el, "+" + n + (n > 1 ? " ovos dourados" : " ovo dourado"));
      toast("O pato botou um ovo dourado!");
      log(
        "O pato botou " +
          (n > 1 ? n + " ovos dourados." : "um ovo dourado."),
      );
      sfx("sell");
    }
  };

  /* ================= LOJA ================= */
  function duckItem() {
    var full = S.ducks >= DUCK_MAX;
    return (
      '<div class="item"><div><strong>Pato (' +
      S.ducks +
      "/" +
      DUCK_MAX +
      ')</strong><span class="note">Bota 1 ovo dourado a cada ' +
      Math.round(DUCK_MS / 60000) +
      " min e cada ovo vale " +
      EGG_VALUE +
      " moedas. Limite de " +
      DUCK_MAX +
      '.</span></div><div class="acts"><button class="btn" data-act="buyduck"' +
      (full ? " disabled" : "") +
      ">" +
      (full ? "Limite" : DUCK_PRICE + " moedas") +
      "</button></div></div>"
    );
  }
  var _pAnimais = pAnimais;
  pAnimais = function () {
    ensure();
    return _pAnimais() + (DUCK_COINS ? duckItem() : "");
  };

  /* Premium: o pato sai daqui quando é comprável com moedas */
  pPremium = function () {
    var P = [["Ovelha", "Produz lã valiosa. Animal premium, só com dinheiro real."]];
    if (!DUCK_COINS)
      P.push(["Pato", "Bota ovos dourados. Animal premium, só com dinheiro real."]);
    return (
      '<p class="note" style="margin:14px 0 0"><strong>Premium</strong></p>' +
      P.map(function (a) {
        return (
          '<div class="item"><div><strong>' +
          a[0] +
          '</strong><span class="note">' +
          a[1] +
          '</span></div><div class="acts"><button class="btn" disabled>Em breve</button></div></div>'
        );
      }).join("")
    );
  };

  /* compra do pato (o clique dos painéis já chama decoAct primeiro) */
  var _decoAct = decoAct;
  decoAct = function (a, b) {
    if (a !== "buyduck") return _decoAct(a, b);
    ensure();
    if (!DUCK_COINS) return true;
    if (S.ducks >= DUCK_MAX) toast("Limite atingido.");
    else if (S.coins < DUCK_PRICE)
      toast("Faltam " + (DUCK_PRICE - S.coins) + " moedas.");
    else {
      S.coins -= DUCK_PRICE;
      S.ducks++;
      toast("Compra feita: pato.");
      log("Você comprou um pato.");
    }
    after();
    return true;
  };

  /* ================= ARMAZÉM: ÍCONE DO OVO DOURADO ================= */
  var iconOk = false,
    probe = new Image();
  probe.onload = function () {
    iconOk = true;
    if (typeof open !== "undefined" && open === "armazem") renderPanel();
  };
  probe.src = ICON;

  var _renderPanel = renderPanel;
  renderPanel = function () {
    _renderPanel();
    if (open !== "armazem" || !iconOk) return;
    $("pbody")
      .querySelectorAll(".chead")
      .forEach(function (h) {
        var s = h.querySelector("strong"),
          dot = h.querySelector(".dot");
        if (!s || !dot || s.textContent.indexOf("Ovo dourado") !== 0) return;
        var im = document.createElement("img");
        im.className = "ico";
        im.src = ICON;
        im.alt = "";
        im.style.cssText = "width:28px;height:28px;object-fit:contain;flex:none";
        h.replaceChild(im, dot);
      });
  };

  /* ================= O PATO SÓ APARECE QUANDO COMPRADO ================= */
  var st = document.createElement("style");
  st.textContent = '.pi[data-id="pato"]:not(.tem){display:none !important}';
  document.head.appendChild(st);

  function mostra() {
    ensure();
    var el = document.querySelector('.pi[data-id="pato"]');
    if (el)
      el.classList.toggle("tem", S.ducks > 0 || /editar/.test(location.hash));
  }
  setInterval(mostra, 400);
  mostra();

  /* tocar no pato mostra quanto falta para o próximo ovo */
  document.addEventListener(
    "click",
    function (e) {
      if (/editar/.test(location.hash)) return;
      var el = e.target.closest && e.target.closest('.pi[data-id="pato"]');
      if (!el || !S || !(S.ducks > 0)) return;
      e.stopPropagation();
      ensure();
      toast(
        "Quá! Próximo ovo dourado em " +
          fmt((DUCK_MS - S.duckT) / S.ducks / 1000) +
          ".",
      );
    },
    true,
  );
})();
