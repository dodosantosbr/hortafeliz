/* ===========================================================
   Roça Feliz - agua-som.js
   Troca o som de regar por um áudio de água de verdade
   (audio/agua.wav). Se o arquivo não existir, continua usando
   o som antigo. Respeita Config > Sons.

   Carregar POR ÚLTIMO no index.html, depois do regador.js e
   do regar.js:
     <script src="agua-som.js"></script>
   =========================================================== */
(function () {
  "use strict";
  if (typeof SFX === "undefined") return;

  var ARQUIVO = "audio/agua.wav?v=1"; /* mude o v ao trocar o áudio */
  var VOLUME = 0.3; /* 0 a 1 */
  var INTERVALO = 150; /* ms mínimos entre dois sons de água */

  var antigo = SFX.water; /* som antigo, usado se o arquivo faltar */
  var arquivoOk = null; /* null = ainda não sei, true/false = já testei */
  var pool = [];
  var ultimo = 0;

  /* testa uma vez se o arquivo existe */
  var teste = new Audio();
  teste.addEventListener("canplaythrough", function () {
    arquivoOk = true;
  });
  teste.addEventListener("error", function () {
    arquivoOk = false;
  });
  teste.preload = "auto";
  teste.src = ARQUIVO;

  function tocar() {
    var a = null,
      i;
    /* reaproveita um áudio que já terminou; senão cria outro */
    for (i = 0; i < pool.length; i++) {
      if (pool[i].paused || pool[i].ended) {
        a = pool[i];
        break;
      }
    }
    if (!a) {
      if (pool.length >= 6) a = pool[0];
      else {
        a = new Audio(ARQUIVO);
        pool.push(a);
      }
    }
    a.volume = VOLUME;
    a.currentTime = 0;
    var p = a.play();
    if (p && p.catch) p.catch(function () {});
  }

  SFX.water = function () {
    if (typeof S !== "undefined" && !S.snd) return;
    if (arquivoOk === false) {
      if (antigo) antigo.apply(this, arguments);
      return;
    }
    var agora = Date.now();
    if (agora - ultimo < INTERVALO) return;
    ultimo = agora;
    tocar();
  };
})();
