/* Roça Feliz - mobile-compat.js
   Carregar no <head>, logo depois da <meta name="viewport">. */
(function () {
  var meta = document.querySelector('meta[name="viewport"]');
  var original = meta ? meta.getAttribute("content") : "";
  var toque = window.matchMedia("(pointer: coarse)").matches;
  var LARGURA_MIN = 780; /* o layout do jogo muda abaixo de 760px */

  /* Celular pequeno deitado: desenha o jogo com 780px de largura e
     o navegador encolhe para caber, igual aos celulares maiores. */
  function ajustarTela() {
    if (!meta || !toque) return;
    var lado = Math.max(screen.width, screen.height);
    var deitado = window.matchMedia("(orientation: landscape)").matches;
    var novo =
      deitado && lado < LARGURA_MIN
        ? "width=" + LARGURA_MIN + ", user-scalable=no, viewport-fit=cover"
        : original;
    if (meta.getAttribute("content") !== novo) {
      meta.setAttribute("content", novo);
    }
  }
  ajustarTela();

  /* depois de girar, o navegador demora um pouco para ter o tamanho certo */
  window.addEventListener("orientationchange", function () {
    setTimeout(ajustarTela, 100);
    setTimeout(function () {
      ajustarTela();
      window.dispatchEvent(new Event("resize"));
    }, 400);
  });
  /* ajustarTela só mexe no meta se o valor mudar, então não entra em loop */
  window.addEventListener("resize", ajustarTela);

  /* iPhone ignora user-scalable=no: bloqueia o zoom da página */
  document.addEventListener("gesturestart", function (e) {
    e.preventDefault();
  });

  /* segurar o dedo não abre o menu "salvar imagem" */
  document.addEventListener("contextmenu", function (e) {
    if (toque && !e.target.closest("input, textarea")) e.preventDefault();
  });

  /* aviso "gire o celular" (o visual está no mobile.css) */
  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("rotate")) return;
    var aviso = document.createElement("div");
    aviso.id = "rotate";
    aviso.setAttribute("role", "alert");
    aviso.innerHTML =
      '<div class="rot-ico" aria-hidden="true"></div><p>Gire o celular para jogar</p>';
    document.body.appendChild(aviso);
  });
})();
