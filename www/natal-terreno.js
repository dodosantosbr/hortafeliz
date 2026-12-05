/* ===========================================================
   NATAL - terra, grama e moldura de pedras com cara de inverno
   Só código sobre as imagens que já existem
   (terra.png, terra-seca.png, grama.png, borda-horta.png).

   Como usar: no index.html, depois do natal.js:
   <script src="natal-terreno.js"></script>

   Depende da função isNatal() do jogo.js (1/dez a 6/jan, ou ?natal=1).
   =========================================================== */
(function () {
  if (typeof isNatal !== "function" || !isNatal()) return;

  /* ---------- AJUSTES (mexa nestes números para acertar o visual) ---------- */

  /* grama dos lotes bloqueados: vira neve (cinza muito claro com toque azulado).
     Neve pouco branca: suba o brightness (2.3 -> 2.8).
     Neve muito azul: diminua o hue-rotate (180deg -> 160deg). */
  var GRAMA =
    "grayscale(1) brightness(2.3) contrast(.75) sepia(.15) hue-rotate(180deg)";
  var GRAMA_HOVER =
    "grayscale(1) brightness(2.5) contrast(.75) sepia(.15) hue-rotate(180deg)";

  /* terra: um pouco mais fria e menos saturada */
  var TERRA = "saturate(.7) brightness(.95) hue-rotate(-8deg)";
  var TERRA_HOVER = "saturate(.7) brightness(1.1) hue-rotate(-8deg)";

  /* neve nas bordas de cada canteiro de terra. false = desliga */
  var NEVE_BORDA = true;
  var NEVE_COMECA = 38; /* % do centro onde a neve começa (maior = menos neve) */
  var NEVE_FORCA = 0.85; /* 0 a 1: quão branca fica a borda */

  /* moldura de pedras: mais clara, como se tivesse neve em cima */
  var PEDRAS = "brightness(1.4) saturate(.5) hue-rotate(170deg)";

  /* canteiro "armado" (toque para confirmar compra/uso): realce */
  var ARMADO = "brightness(1.3) saturate(1.5)";

  var s = document.createElement("style");
  s.id = "natal-terreno";
  s.textContent =
    /* GRAMA: filtro no lote inteiro (.pw), que ganha de regras no .tile.
       O lote bloqueado só tem a grama e o selo escondido, então é seguro. */
    "#app .pw:not(.bed){filter:" +
    GRAMA +
    " !important}" +
    "#app .pw:not(.bed):hover{filter:" +
    GRAMA_HOVER +
    " !important}" +
    /* TERRA: filtro só no canteiro, para não pintar as plantas */
    "#app .tile:not(.lock){filter:" +
    TERRA +
    " !important}" +
    "#app .tile:not(.lock):hover{filter:" +
    TERRA_HOVER +
    " !important}" +
    /* MOLDURA de pedras (metade de trás e metade da frente) */
    "#app #field.field::before,#app #field.field::after{filter:" +
    PEDRAS +
    " !important}" +
    /* ARMADO: por último, para ganhar dos outros */
    "#app .tile.armed:not(.lock){filter:" +
    ARMADO +
    " !important}" +
    "#app .pw:not(.bed):has(.tile.armed){filter:" +
    ARMADO +
    " !important}" +
    (NEVE_BORDA
      ? /* neve nas bordas do losango da terra; o centro marrom continua visível */
        "#app .tile:not(.lock)::after{content:'';position:absolute;inset:0;" +
        "pointer-events:none;clip-path:polygon(50% 2%,98% 50%,50% 98%,2% 50%);" +
        "background:radial-gradient(ellipse at 50% 50%,rgba(255,255,255,0) " +
        NEVE_COMECA +
        "%,rgba(240,248,255," +
        NEVE_FORCA +
        ") 100%)}"
      : "");
  document.head.appendChild(s);
})();
