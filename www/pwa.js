/* Roça Feliz - pwa.js
   1) registra o service worker (https, ou local com ?pwa=1)
   2) cria o aviso "Gire o celular" (o CSS está no mobile.css)
   3) botão "Instalar o jogo" (Android) e dica de instalação (iOS)
   4) tenta travar a tela na horizontal (bônus; o manifest é o principal)
   Carregue no fim do <body> ou com defer. */
(function () {
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var forcar = location.search.indexOf("pwa=1") !== -1;
  var ua = navigator.userAgent;
  var isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var jaInstalado =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  /* 1) service worker */
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" || local) &&
    (!local || forcar)
  ) {
    window.addEventListener("load", function () {
      navigator.serviceWorker
        .register("service-worker.js")
        .catch(function () {});
    });
  }

  /* o beforeinstallprompt pode disparar antes do DOM: captura já */
  var deferredPrompt = null;
  var btn = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (btn && !jaInstalado) btn.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    if (btn) btn.classList.add("hidden");
  });

  function iniciar() {
    /* 2) aviso de girar (não duplica se o mobile-compat.js já criou) */
    if (!document.getElementById("rotate")) {
      var r = document.createElement("div");
      r.id = "rotate";
      r.setAttribute("role", "alert");
      r.innerHTML =
        '<div class="rot-ico" aria-hidden="true"></div>' +
        "<p>Gire o celular para jogar</p>";
      document.body.appendChild(r);
    }

    /* 3) instalação */
    if (!jaInstalado) {
      btn = document.createElement("button");
      btn.id = "btn-instalar";
      btn.type = "button";
      btn.className = "hidden";
      btn.textContent = "Instalar o jogo";
      document.body.appendChild(btn);
      if (deferredPrompt) btn.classList.remove("hidden");

      btn.addEventListener("click", function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          deferredPrompt = null;
          btn.classList.add("hidden");
        });
      });

      if (isIOS) {
        var vista = false;
        try {
          vista = localStorage.getItem("iosDicaVista") === "1";
        } catch (e) {}
        if (!vista) {
          var dica = document.createElement("div");
          dica.id = "aviso-ios";
          dica.innerHTML =
            "Para instalar: toque em <b>Compartilhar</b> e depois em " +
            "<b>Adicionar à Tela de Início</b>. <button type='button'>OK</button>";
          dica.querySelector("button").addEventListener("click", function () {
            dica.remove();
            try {
              localStorage.setItem("iosDicaVista", "1");
            } catch (e) {}
          });
          document.body.appendChild(dica);
        }
      }
    }

    /* 4) trava na horizontal (precisa de um toque; falha em silêncio) */
    function travar() {
      try {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(function () {});
        }
      } catch (e) {}
    }
    document.addEventListener("click", travar, { once: true });
    document.addEventListener("touchend", travar, { once: true });
  }

  if (document.body) iniciar();
  else document.addEventListener("DOMContentLoaded", iniciar);
})();
