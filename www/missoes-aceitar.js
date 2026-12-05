/* ===========================================================
   Horta Feliz - missoes-aceitar.js
   As missões do dia viram um convite: o jogador ESCOLHE quais aceitar.
   Ao tocar numa missão, o fazendeiro (ou a fazendeira, se o perfil for
   "Menina") aparece e explica o que fazer. O progresso só conta depois
   de aceitar. Ao concluir, ele volta feliz para entregar a recompensa.

   Carregar DEPOIS do missoes-diarias.js:
     <script src="missoes-aceitar.js"></script>

   Imagens (todas opcionais; sem elas aparece um emoji no lugar):
     fazendeiro_explicando.png   fazendeiro_feliz.png
     fazendeira_explicando.png   fazendeira_feliz.png
   Procuradas em img/npc/, img/ e img/ui/ (nessa ordem).

   CORREÇÕES (v2):
   - a caixa do NPC ficava ATRÁS do painel de Missões e da barra do menu
     (z-index 60). Agora fica acima de tudo (z-index 9000).
   - o painel de Missões fecha quando o NPC aparece e REABRE ao
     aceitar, receber ou tocar em "Agora não".
   =========================================================== */
(function () {
  "use strict";
  if (typeof PANELS === "undefined" || !PANELS.missoes) return;

  /* ================= AJUSTES ================= */
  var MAX_ATIVAS = 3; /* quantas missões podem estar aceitas ao mesmo tempo */
  var NOME_M = "Seu Tião"; /* nome do fazendeiro */
  var NOME_F = "Dona Lia"; /* nome da fazendeira */
  var V = "1"; /* mude ao trocar um PNG (evita cache) */
  var AVKEY = "roca-feliz-avatar"; /* a escolha menino/menina (hud.js) */

  /* ================= FALAS ================= */
  var EXPLICA = {
    planted:
      "Vamos encher a terra de vida! Abra as Sementes, escolha uma e toque nos canteiros vazios para plantar.",
    harvested:
      "A horta está crescendo bem! Quando aparecer o aviso dourado, toque na planta para colher. Ela vai para o Armazém.",
    crop: "Hoje todo mundo está pedindo uma cultura especial. Plante a certa, espere amadurecer e toque para colher.",
    cleaned:
      "Ervas daninhas são traiçoeiras: elas param o crescimento das plantas. Toque nelas para limpar.",
    sold: "Está na hora de fazer dinheiro! Colha, abra o Armazém e venda o que juntou.",
    tfruit:
      "As árvores dão frutas várias vezes. Quando aparecer o aviso dourado na árvore, é só tocar para colher.",
    fertUsed:
      "Fertilizante adianta o crescimento pela metade do tempo. Escolha a ferramenta e toque numa planta que ainda está crescendo.",
    eggs: "As galinhas botam ovos sozinhas, é só dar tempo. Você precisa do galinheiro e de pelo menos uma galinha.",
    milk: "As vacas dão leite de tempos em tempos. Tenha paciência e cuide bem delas!",
    bfly: "Fique de olho no céu! De vez em quando passa uma borboleta dourada. Toque nela antes que vá embora.",
    bought:
      "Nossa terra pode crescer! Toque num canteiro com cadeado vizinho à sua terra. Toque duas vezes para confirmar a compra.",
    visit:
      "Os vizinhos adoram uma visita! Abra Amigos e visite um por um. Cada visita rende um presentinho.",
    xp: "Cada tarefa no sítio rende experiência. Plante, colha e limpe para ganhar XP e subir de nível.",
  };
  var FECHOS = ["Conto com você!", "Boa sorte!", "Vai dar tudo certo!"];

  /* ================= CSS ================= */
  var css =
    ".rf-faz{position:absolute;inset:0;z-index:9000;display:flex;align-items:flex-end;justify-content:center;" +
    "padding:0 10px 10px;background:rgba(20,14,6,.5);animation:rffaz-bg .18s ease-out}" +
    ".rf-faz-box{display:flex;align-items:flex-end;gap:8px;width:min(920px,100%)}" +
    ".rf-faz-img{flex:none;height:min(62vh,440px);width:auto;max-width:42%;object-fit:contain;" +
    "filter:drop-shadow(0 4px 3px rgba(0,0,0,.35));animation:rffaz-in .28s ease-out}" +
    ".rf-faz-emo{flex:none;font-size:min(26vh,140px);line-height:1;animation:rffaz-in .28s ease-out}" +
    ".rf-faz-bal{position:relative;flex:1;min-width:0;margin-bottom:12px;padding:14px 16px;" +
    "background:#fffdf2;color:#2c3a20;border:3px solid #3a2f2a;border-radius:18px;" +
    "box-shadow:0 4px 0 rgba(0,0,0,.25);font:600 15px/1.45 var(--font-body,sans-serif)}" +
    ".rf-faz-bal::before{content:'';position:absolute;left:-15px;bottom:28px;" +
    "border:9px solid transparent;border-right:12px solid #3a2f2a;border-left:0}" +
    ".rf-faz-bal::after{content:'';position:absolute;left:-9px;bottom:31px;z-index:1;" +
    "border:6px solid transparent;border-right:8px solid #fffdf2;border-left:0}" +
    ".rf-faz-nome{display:block;margin-bottom:4px;color:#7a4520;" +
    "font:400 18px/1 var(--font-display,var(--font-body,sans-serif))}" +
    ".rf-faz-txt{margin:0 0 10px;min-height:3.2em}" +
    ".rf-faz-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}" +
    "@keyframes rffaz-in{from{transform:translateY(30px);opacity:0}to{transform:none;opacity:1}}" +
    "@keyframes rffaz-bg{from{opacity:0}to{opacity:1}}" +
    "@media (orientation:landscape) and (max-height:520px){" +
    ".rf-faz-img{height:min(72vh,300px)}.rf-faz-emo{font-size:min(30vh,110px)}" +
    ".rf-faz-bal{font-size:13px;padding:10px 12px;margin-bottom:6px}.rf-faz-nome{font-size:16px}}" +
    "@media (prefers-reduced-motion:reduce){.rf-faz,.rf-faz-img,.rf-faz-emo{animation:none}}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* ================= IMAGENS ================= */
  var IMG = {};
  function probe(name, cb) {
    var list = [
      "img/npc/" + name + "?v=" + V,
      "img/" + name + "?v=" + V,
      "img/ui/" + name + "?v=" + V,
    ];
    (function next(i) {
      if (i >= list.length) return cb(null);
      var im = new Image();
      im.onload = function () {
        cb(list[i]);
      };
      im.onerror = function () {
        next(i + 1);
      };
      im.src = list[i];
    })(0);
  }
  ["fazendeiro", "fazendeira"].forEach(function (who) {
    ["explicando", "feliz"].forEach(function (pose) {
      probe(who + "_" + pose + ".png", function (u) {
        if (u) IMG[who + "_" + pose] = u;
      });
    });
  });

  /* ================= O FAZENDEIRO ================= */
  function fem() {
    try {
      return localStorage.getItem(AVKEY) === "f";
    } catch (e) {
      return false;
    }
  }

  var box = null,
    typer = null;
  /* fecha a conversa. fechar(true) também REABRE o painel de Missões. */
  function fechar(reabrir) {
    if (typer) {
      clearInterval(typer);
      typer = null;
    }
    if (box) {
      box.remove();
      box = null;
    }
    if (reabrir === true && typeof openPanel === "function")
      openPanel("missoes");
  }

  /* opts: { pose, texto, botoes: [{ t, main, fn }] } */
  function falar(opts) {
    fechar();
    var f = fem(),
      who = f ? "fazendeira" : "fazendeiro",
      url =
        IMG[who + "_" + opts.pose] ||
        IMG[who + "_explicando"] ||
        IMG[who + "_feliz"] ||
        null,
      nome = f ? NOME_F : NOME_M;
    box = document.createElement("div");
    box.className = "rf-faz";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Conversa com " + nome);
    box.innerHTML =
      '<div class="rf-faz-box">' +
      (url
        ? '<img class="rf-faz-img" src="' + url + '" alt="" draggable="false">'
        : '<div class="rf-faz-emo" aria-hidden="true">' +
          (f ? "👩‍🌾" : "🧑‍🌾") +
          "</div>") +
      '<div class="rf-faz-bal"><strong class="rf-faz-nome">' +
      nome +
      '</strong><p class="rf-faz-txt"></p><div class="rf-faz-acts"></div></div></div>';
    var acts = box.querySelector(".rf-faz-acts"),
      first = null;
    opts.botoes.forEach(function (b) {
      var el = document.createElement("button");
      el.type = "button";
      el.className = "btn" + (b.main ? " main" : "");
      el.textContent = b.t;
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        b.fn();
      });
      acts.appendChild(el);
      if (b.main || !first) first = el;
    });
    $("app").appendChild(box);
    if (first) first.focus({ preventScroll: true });

    /* texto com efeito de digitação; tocar no balão mostra tudo */
    var p = box.querySelector(".rf-faz-txt"),
      txt = opts.texto,
      i = 0;
    if (rm()) p.textContent = txt;
    else {
      p.textContent = "";
      typer = setInterval(function () {
        i += 2;
        p.textContent = txt.slice(0, i);
        if (i >= txt.length) {
          clearInterval(typer);
          typer = null;
        }
      }, 22);
      box.querySelector(".rf-faz-bal").addEventListener("click", function () {
        if (typer) {
          clearInterval(typer);
          typer = null;
        }
        p.textContent = txt;
      });
    }
  }
  /* Esc fecha a conversa e volta para a lista de Missões */
  document.addEventListener(
    "keydown",
    function (e) {
      if (e.key === "Escape" && box) {
        e.stopPropagation();
        fechar(true);
      }
    },
    true,
  );

  /* ================= MISSÕES: aceitar / progresso ================= */
  function achar(id) {
    return S.dq
      ? S.dq.list.filter(function (q) {
          return q.id === id;
        })[0]
      : null;
  }
  function ativas() {
    return S.dq.list.filter(function (q) {
      return !q.bonus && q.acc && !S.qdone[q.id];
    }).length;
  }

  /* o progresso só conta depois de aceitar: q.g() passa a valer
     (contador atual - contador no momento em que aceitou) */
  function wrapQ() {
    if (!S || !S.dq) return;
    S.dq.list.forEach(function (q) {
      if (!q.g || q.g._rf) return;
      var g0 = q.g,
        w = function () {
          return q.acc ? Math.max(0, g0() - (q.a0 || 0)) : 0;
        };
      w._rf = 1;
      q._g0 = g0;
      q.g = w;
    });
    /* uma vez só: missões que já estavam em andamento continuam valendo */
    if (!S.mqv) {
      S.dq.list.forEach(function (q) {
        if (q._g0 && (S.qdone[q.id] || q._g0() > 0)) {
          q.acc = true;
          q.a0 = 0;
        }
      });
      S.mqv = 1;
    }
    /* a missão final (resgatar todas) não precisa ser aceita */
    S.dq.list.forEach(function (q) {
      if (q.bonus) {
        q.acc = true;
        q.a0 = 0;
      }
    });
  }
  var _render = render;
  render = function () {
    wrapQ();
    _render.apply(this, arguments);
    wrapQ();
  };

  function fecho(q) {
    var n = 0,
      i;
    for (i = 0; i < q.id.length; i++) n += q.id.charCodeAt(i);
    return FECHOS[n % FECHOS.length];
  }
  function explica(q) {
    return (
      q.t +
      "! " +
      (EXPLICA[q.k] || "Dê o seu melhor e toque nas coisas do sítio.") +
      " Em troca, você ganha " +
      rewardTxt(q.r) +
      ". " +
      fecho(q)
    );
  }
  function parabens(q) {
    if (q.bonus)
      return (
        "Você fez todas as missões do dia! Eu estou muito " +
        (fem() ? "orgulhosa" : "orgulhoso") +
        ". Aqui está o seu prêmio: " +
        rewardTxt(q.r) +
        "."
      );
    return (
      "Que trabalho bonito! Você concluiu: " +
      q.t +
      ". Aqui está a sua recompensa: " +
      rewardTxt(q.r) +
      "."
    );
  }

  function aceitar(q) {
    wrapQ();
    if (q.acc || S.qdone[q.id]) return fechar(true);
    if (ativas() >= MAX_ATIVAS) {
      fechar(true);
      toast(
        "Você não tem vaga: termine uma missão antes (limite de " +
          MAX_ATIVAS +
          ").",
      );
      return;
    }
    q.acc = true;
    /* visitas já contam as do dia; nas demais, só vale o que vem depois */
    q.a0 = q.k === "visit" ? 0 : q._g0 ? q._g0() : 0;
    fechar(true);
    toast("Missão aceita: " + q.t + ".");
    log("Você aceitou a missão: " + q.t + ".");
    after();
  }
  function receber(q) {
    if (S.qdone[q.id] || q.g() < q.m) return fechar(true);
    S.qdone[q.id] = 1;
    S.coins += q.r.coins || 0;
    S.fert += q.r.fert || 0;
    fechar(true);
    toast("Missão cumprida: " + rewardTxt(q.r) + ".");
    log("Missão cumprida: " + q.t + ".");
    if (typeof confetti === "function") confetti();
    after();
  }

  /* botões do painel */
  var _deco = decoAct;
  decoAct = function (a, b) {
    if (a === "qacc") {
      var q = achar(b.dataset.id);
      wrapQ();
      if (!q || q.acc || S.qdone[q.id]) return true;
      if (ativas() >= MAX_ATIVAS) {
        toast(
          "Você não tem vaga: termine uma missão antes (limite de " +
            MAX_ATIVAS +
            ").",
        );
        return true;
      }
      closePanel(); /* o painel sai da frente para o NPC aparecer */
      falar({
        pose: "explicando",
        texto: explica(q),
        botoes: [
          {
            t: "Aceitar missão",
            main: true,
            fn: function () {
              aceitar(q);
            },
          },
          {
            t: "Agora não",
            fn: function () {
              fechar(true);
            },
          },
        ],
      });
      return true;
    }
    if (a === "qclaim") {
      var c = achar(b.dataset.id);
      wrapQ();
      if (!c || S.qdone[c.id] || c.g() < c.m) return true;
      closePanel(); /* o painel sai da frente para o NPC aparecer */
      falar({
        pose: "feliz",
        texto: parabens(c),
        botoes: [
          {
            t: "Pegar recompensa",
            main: true,
            fn: function () {
              receber(c);
            },
          },
        ],
      });
      return true;
    }
    return _deco(a, b);
  };

  /* ================= PAINEL ================= */
  function linha(q, estado, cheio) {
    var g = Math.min(q.g(), q.m),
      pronta = g >= q.m,
      btn;
    if (estado === "feita")
      btn = '<button class="btn" disabled>Recebida</button>';
    else if (estado === "andamento" || estado === "final")
      btn =
        '<button class="btn' +
        (pronta ? " main" : "") +
        '" data-act="qclaim" data-id="' +
        q.id +
        '"' +
        (pronta ? "" : " disabled") +
        ">" +
        (pronta ? "Receber" : "Em andamento") +
        "</button>";
    else
      btn =
        '<button class="btn main" data-act="qacc" data-id="' +
        q.id +
        '"' +
        (cheio ? " disabled" : "") +
        ">" +
        (cheio ? "Sem vaga" : "Ver missão") +
        "</button>";
    var info =
      "Recompensa: " +
      rewardTxt(q.r) +
      (estado === "disponivel" ? "" : " · " + g + "/" + q.m);
    var barra =
      estado === "andamento" || estado === "final"
        ? '<div class="pb"><i style="width:' + (100 * g) / q.m + '%"></i></div>'
        : "";
    return (
      '<div class="item"><div><strong>' +
      esc(q.t) +
      '</strong><span class="note">' +
      info +
      "</span>" +
      barra +
      '</div><div class="acts">' +
      btn +
      "</div></div>"
    );
  }
  function titulo(t) {
    return (
      '<p class="note" style="margin:12px 0 4px"><strong>' + t + "</strong></p>"
    );
  }

  var _pm = PANELS.missoes[1];
  PANELS.missoes[1] = function () {
    if (!S.dq) return _pm();
    wrapQ();
    var L = S.dq.list,
      d = new Date(),
      fim = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1),
      min = Math.max(1, Math.ceil((fim - d) / 60000)),
      h = Math.floor(min / 60),
      txt = (h ? h + " h " : "") + (min % 60) + " min",
      n = ativas(),
      cheio = n >= MAX_ATIVAS;
    function so(fn) {
      return L.filter(fn);
    }
    var andamento = so(function (q) {
        return !q.bonus && q.acc && !S.qdone[q.id];
      }),
      disp = so(function (q) {
        return !q.bonus && !q.acc && !S.qdone[q.id];
      }),
      feitas = so(function (q) {
        return !q.bonus && S.qdone[q.id];
      }),
      fin = so(function (q) {
        return q.bonus;
      })[0],
      s =
        '<p class="note" style="margin-bottom:6px">Escolha as missões que quer fazer. Você pode ter até ' +
        MAX_ATIVAS +
        " aceitas ao mesmo tempo (" +
        n +
        "/" +
        MAX_ATIVAS +
        "). Novas missões em " +
        txt +
        ".</p>";
    if (andamento.length)
      s +=
        titulo("Em andamento") +
        andamento
          .map(function (q) {
            return linha(q, "andamento");
          })
          .join("");
    if (disp.length)
      s +=
        titulo("Disponíveis") +
        disp
          .map(function (q) {
            return linha(q, "disponivel", cheio);
          })
          .join("");
    if (fin)
      s +=
        titulo("Missão final") +
        linha(fin, S.qdone[fin.id] ? "feita" : "final");
    if (feitas.length)
      s +=
        titulo("Concluídas") +
        feitas
          .map(function (q) {
            return linha(q, "feita");
          })
          .join("");
    return s;
  };

  /* fecha a conversa se o painel for fechado por outro caminho */
  var _close = closePanel;
  closePanel = function () {
    fechar();
    _close();
  };

  wrapQ();
  render();
})();
