/* ===========================================================
   Roça Feliz - borboleta-anim.js
   Faz a borboleta dourada bater as asas usando uma folha de
   6 quadros em fila (cada quadro quadrado, ex.: 2580 x 430).

   Salve a folha em um destes lugares (o primeiro que existir):
     img/objetos/borboleta_dourada_voo.png
     img/borboleta_dourada_voo.png
   Se a folha não existir, nada muda: o jogo usa a imagem parada
   (borboleta_dourada.png) ou a borboleta desenhada em código.

   Carregar POR ÚLTIMO no index.html:
     <script src="borboleta-anim.js"></script>
   =========================================================== */
(function () {
  "use strict";
  if (typeof bflySpawn !== "function") return;

  var QUADROS = 6; /* quantos quadros a folha tem */
  var DURACAO = 0.5; /* segundos para um ciclo completo de batida */
  var V = "1"; /* mude ao trocar o PNG (evita cache) */

  var folha = null; /* endereço da folha, quando existir */

  var st = document.createElement("style");
  st.textContent =
    ".bfly .bfsheet{width:100%;aspect-ratio:1/1;margin:0 auto;" +
    "background-repeat:no-repeat;background-size:" +
    QUADROS * 100 +
    "% 100%;" +
    "animation:bfframes " +
    DURACAO +
    "s steps(" +
    QUADROS +
    ") infinite;" +
    "filter:drop-shadow(0 0 6px #ffd93a);pointer-events:none}" +
    "@keyframes bfframes{from{background-position:0 0}" +
    "to{background-position:" +
    (QUADROS / (QUADROS - 1)) * 100 +
    "% 0}}" +
    "@media (prefers-reduced-motion:reduce){.bfly .bfsheet{animation:none}}";
  document.head.appendChild(st);

  /* procura a folha nos dois lugares possíveis */
  var lista = [
    "img/objetos/borboleta_dourada_voo.png?v=" + V,
    "img/borboleta_dourada_voo.png?v=" + V,
  ];
  (function proximo(i) {
    if (i >= lista.length) return;
    var im = new Image();
    im.onload = function () {
      folha = lista[i];
    };
    im.onerror = function () {
      proximo(i + 1);
    };
    im.src = lista[i];
  })(0);

  /* depois que o jogo cria a borboleta, troca o desenho pela folha */
  var _spawn = bflySpawn;
  bflySpawn = function () {
    var antes = document.querySelector(".bfly");
    _spawn.apply(this, arguments);
    var b = document.querySelector(".bfly");
    if (!b || b === antes || !folha) return;
    b.innerHTML =
      '<div class="bfsheet" style="background-image:url(\'' +
      folha +
      "')\"></div>";
  };
})();
