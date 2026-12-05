/* Roça Feliz - camera-pan.js
   Câmera: clicar/tocar e ARRASTAR move o cenário (cima, baixo, lados).
   Bônus: pinça com dois dedos (ou roda do mouse) dá zoom.
   - Toque curto continua funcionando normal (plantar, colher, etc.)
   - Só arrasta depois de mover ~8px, e nesse caso o "clique" é cancelado
   Requer o elemento #rfCam (o cenário) dentro do #app.
   Carregue no fim do <body>. NÃO use junto com outro camera.js que
   também mexa no transform do #rfCam. */
(function () {
  var MIN = 1,
    MAX = 2.5,
    LIMITE = 8,
    ATRITO = 0.92;
  /* zoom ao abrir o jogo. Com 1 o cenário já cabe inteiro na tela e não há
     para onde arrastar; com mais de 1 sobra espaço para mover a câmera. */
  var INICIAL = 1.5;

  function esperar(fn, n) {
    if (document.getElementById("app")) return fn();
    if (n > 0)
      setTimeout(function () {
        esperar(fn, n - 1);
      }, 100);
  }

  /* O jogo não tem #rfCam: criamos um e colocamos o cenário dentro dele.
     Tudo que é interface (HUD, menus, painéis) fica de fora e não se move. */
  var UI =
    ".hud, .menu, #tools, .tools, .overlay, .help, .toast, .tut, " +
    "#rfMenuBtn, #rotate, #btn-instalar, #aviso-ios, script, style, link";
  function criarCam(app) {
    var cam = document.getElementById("rfCam");
    if (cam) return cam;
    if (getComputedStyle(app).position === "static")
      app.style.position = "relative";
    cam = document.createElement("div");
    cam.id = "rfCam";
    cam.style.cssText = "position:absolute;inset:0;overflow:visible;";
    /* o fundo estava no #app: passa para o cenário, para ele se mover junto */
    var cs = getComputedStyle(app);
    if (cs.backgroundImage && cs.backgroundImage !== "none") {
      cam.style.backgroundImage = cs.backgroundImage;
      cam.style.backgroundSize = cs.backgroundSize;
      cam.style.backgroundPosition = cs.backgroundPosition;
      cam.style.backgroundRepeat = cs.backgroundRepeat;
      app.style.backgroundImage = "none";
    }
    app.insertBefore(cam, app.firstChild);
    function mover(el) {
      if (el !== cam && el.nodeType === 1 && !el.matches(UI))
        cam.appendChild(el);
    }
    Array.prototype.slice.call(app.children).forEach(mover);
    /* elementos que o jogo criar depois também entram no cenário */
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          if (n.parentNode === app) mover(n);
        });
      });
    }).observe(app, { childList: true });
    return cam;
  }

  function iniciar() {
    var app = document.getElementById("app");
    var cam = criarCam(app);
    var x = 0,
      y = 0,
      s = 1;
    var ptrs = {}; /* ponteiros ativos */
    var arrastando = false,
      bloquearClique = false;
    var inicio = null,
      ultimo = null,
      vx = 0,
      vy = 0,
      inercia = 0;
    var pinca = null;

    cam.style.transformOrigin = "0 0";
    cam.style.touchAction = "none";
    app.style.touchAction = "none";

    function limitar() {
      var W = app.clientWidth,
        H = app.clientHeight;
      var w = cam.offsetWidth * s,
        h = cam.offsetHeight * s;
      x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x));
      y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
    }
    function aplicar() {
      limitar();
      cam.style.transform =
        "translate(" + x + "px," + y + "px) scale(" + s + ")";
      app.classList.toggle("rf-zoomed", s > 1.01);
    }
    function zoomEm(cx, cy, novo) {
      novo = Math.min(MAX, Math.max(MIN, novo));
      var k = novo / s;
      x = cx - (cx - x) * k;
      y = cy - (cy - y) * k;
      s = novo;
    }
    function ponto(e) {
      var r = app.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function ignorar(el) {
      return el.closest(
        ".menu, .tools, .hud, .overlay, .panel, #rfMenuBtn, #btn-instalar, #aviso-ios, input, select, textarea",
      );
    }
    function contar() {
      return Object.keys(ptrs).length;
    }

    app.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (ignorar(e.target)) return;
      cancelAnimationFrame(inercia);
      ptrs[e.pointerId] = ponto(e);
      if (contar() === 1) {
        inicio = ultimo = ponto(e);
        arrastando = false;
        bloquearClique = false;
        vx = vy = 0;
      } else if (contar() === 2) {
        var p = Object.keys(ptrs).map(function (k) {
          return ptrs[k];
        });
        pinca = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s: s };
        arrastando = true;
        bloquearClique = true;
        app.classList.add("rf-gesto");
      }
    });

    window.addEventListener(
      "pointermove",
      function (e) {
        if (!ptrs[e.pointerId]) return;
        var p = ponto(e);
        ptrs[e.pointerId] = p;

        if (contar() >= 2 && pinca) {
          var q = Object.keys(ptrs).map(function (k) {
            return ptrs[k];
          });
          var d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y);
          zoomEm(
            (q[0].x + q[1].x) / 2,
            (q[0].y + q[1].y) / 2,
            (pinca.s * d) / pinca.d,
          );
          aplicar();
          return;
        }
        if (!inicio) return;
        if (!arrastando) {
          if (Math.hypot(p.x - inicio.x, p.y - inicio.y) < LIMITE) return;
          arrastando = true;
          bloquearClique = true;
          app.classList.add("rf-gesto");
        }
        vx = p.x - ultimo.x;
        vy = p.y - ultimo.y;
        x += vx;
        y += vy;
        ultimo = p;
        aplicar();
        e.preventDefault();
      },
      { passive: false },
    );

    function soltar(e) {
      if (!ptrs[e.pointerId]) return;
      delete ptrs[e.pointerId];
      if (contar() < 2) pinca = null;
      if (contar() === 0) {
        inicio = null;
        if (arrastando && (Math.abs(vx) > 1 || Math.abs(vy) > 1)) deslizar();
        else app.classList.remove("rf-gesto");
        arrastando = false;
        /* o clique que vem logo depois do arrasto é cancelado */
        setTimeout(function () {
          bloquearClique = false;
        }, 0);
      }
    }
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);

    /* continua deslizando um pouquinho ao soltar */
    function deslizar() {
      vx *= ATRITO;
      vy *= ATRITO;
      if (Math.abs(vx) < 0.4 && Math.abs(vy) < 0.4) {
        app.classList.remove("rf-gesto");
        return;
      }
      x += vx;
      y += vy;
      aplicar();
      inercia = requestAnimationFrame(deslizar);
    }

    /* cancela o clique/toque que terminaria o arrasto */
    app.addEventListener(
      "click",
      function (e) {
        if (bloquearClique) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );

    /* roda do mouse = zoom (computador) */
    app.addEventListener(
      "wheel",
      function (e) {
        if (ignorar(e.target)) return;
        e.preventDefault();
        var p = ponto(e);
        zoomEm(p.x, p.y, s * (e.deltaY < 0 ? 1.1 : 0.9));
        aplicar();
      },
      { passive: false },
    );

    window.addEventListener("resize", aplicar);
    s = Math.min(MAX, Math.max(MIN, INICIAL));
    x = (app.clientWidth - cam.offsetWidth * s) / 2;
    y = (app.clientHeight - cam.offsetHeight * s) / 2;
    aplicar();
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", function () {
      esperar(iniciar, 50);
    });
  else esperar(iniciar, 50);
})();
