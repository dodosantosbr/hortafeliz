/* ===========================================================
   Roça Feliz - barra-transparente.js
   - Deixa a barra de menus (Amigos, Sementes, Loja...) e a barra
     de ferramentas (semente, mão, regador...) mais transparentes.
   - Põe um brilho branco suave em volta dos ícones, para
     destacarem sobre o fundo transparente.

   Carregar POR ÚLTIMO no index.html:
     <script src="barra-transparente.js"></script>

   AJUSTES:
   =========================================================== */
(function () {
  "use strict";

  var BARRA = 0.3; /* fundo da barra de menus (0 = invisível, 1 = sólido) */
  var BOTOES = 0.35; /* fundo dos botões de ferramentas */
  var DESFOQUE = 2; /* desfoque do cenário atrás da barra, em px (0 = sem) */

  var BRILHO = 0.6; /* força do brilho branco nos ícones (0 = sem brilho, 1 = forte) */
  var BRILHO_RAIO = 8; /* quão espalhado e ofuscado é o brilho, em px */

  var COR = "70,60,55"; /* cor base da barra (marrom acinzentado) */
  var blur = DESFOQUE
    ? "backdrop-filter:blur(" +
      DESFOQUE +
      "px);-webkit-backdrop-filter:blur(" +
      DESFOQUE +
      "px);"
    : "";

  /* brilho em duas camadas: um núcleo pequeno e um halo largo e suave */
  function glow(k) {
    var a1 = Math.min(1, BRILHO * k),
      a2 = Math.min(1, BRILHO * 0.6 * k),
      r1 = Math.max(1, BRILHO_RAIO * 0.4),
      r2 = BRILHO_RAIO * 1.2;
    return (
      "drop-shadow(0 0 " +
      r1 +
      "px rgba(255,255,255," +
      a1.toFixed(2) +
      ")) drop-shadow(0 0 " +
      r2 +
      "px rgba(255,255,255," +
      a2.toFixed(2) +
      "))"
    );
  }
  var iconesSel =
    "#menu .mi img,#menu .mi svg,#tools .tb img.tico,#tools .tb svg.tico";
  var iconesHover =
    "#menu .mi:hover img,#menu .mi:hover svg,#tools .tb:hover img.tico,#tools .tb:hover svg.tico";

  var st = document.createElement("style");
  st.id = "barra-transparente-css";
  st.textContent =
    "#menu{background:rgba(" +
    COR +
    "," +
    BARRA +
    ") !important;" +
    blur +
    "}" +
    "#tools .tb{background:rgba(" +
    COR +
    "," +
    BOTOES +
    ") !important;" +
    blur +
    "}" +
    /* texto dos menus continua legível sobre o céu claro */
    "#menu .mi span{text-shadow:0 1px 3px rgba(0,0,0,.8),0 0 2px rgba(0,0,0,.6)}" +
    "#tools .tb{text-shadow:0 1px 3px rgba(0,0,0,.8)}" +
    /* brilho branco ofuscado nos ícones (só se BRILHO > 0) */
    (BRILHO > 0
      ? iconesSel +
        "{filter:" +
        glow(1) +
        " !important;transition:filter .15s}" +
        iconesHover +
        "{filter:" +
        glow(1.4) +
        " !important}"
      : "");
  document.head.appendChild(st);

  /* se o fundo estiver numa caixa que envolve o menu, deixa ela transparente também */
  function pais() {
    var m = document.getElementById("menu"),
      app = document.getElementById("app");
    if (!m || !app) return;
    var el = m.parentElement,
      limite = app.clientHeight * 0.4;
    while (el && el !== app && el !== document.body) {
      var cs = getComputedStyle(el),
        c = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/.exec(
          cs.backgroundColor,
        );
      if (c && (c[4] === undefined || +c[4] > 0.05) && el.offsetHeight < limite)
        el.style.setProperty(
          "background-color",
          "rgba(" + c[1] + "," + c[2] + "," + c[3] + "," + BARRA + ")",
          "important",
        );
      el = el.parentElement;
    }
  }
  pais();
})();
