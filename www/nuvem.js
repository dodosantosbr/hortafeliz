/* ===========================================================
   Horta Feliz - nuvem.js
   Conta online (cadastro, login, esqueci a senha) e save na nuvem.

   Carregar POR ÚLTIMO no index.html (depois do barra.js):
     <script src="config.js"></script>      <- no começo, antes do jogo.js
     ...
     <script src="nuvem.js"></script>       <- no fim, depois do barra.js

   Como funciona:
   - O jogo continua salvando no aparelho (localStorage), como sempre.
   - Se a pessoa estiver logada, o save também vai para o servidor
     (a cada SYNC_MS, e ao fechar/esconder o app).
   - Sem internet o jogo segue normal e sincroniza quando voltar.
   - Se o servidor tiver um save diferente (outro aparelho), aparece
     uma tela perguntando qual progresso manter.
   - Entrar: Config > "Entrar ou criar conta".
   =========================================================== */
(function () {
  "use strict";
  if (typeof PANELS === "undefined" || typeof S === "undefined") return;
  var CFG = window.HF_CONFIG || {};
  if (!CFG.API_URL) {
    console.warn("[nuvem] config.js sem API_URL: o jogo segue só offline.");
    return;
  }

  /* ================= AJUSTES ================= */
  var SYNC_MS = 45000; /* de quanto em quanto tempo envia o save (ms) */
  var AVKEY = "roca-feliz-avatar"; /* escolha menino/menina (hud.js) */
  var K = {
    tok: "hf-token",
    user: "hf-user",
    ver: "hf-ver" /* versão do save na nuvem em que este aparelho se baseou */,
    uid: "hf-uid" /* de quem é o progresso guardado neste aparelho */,
    at: "hf-at" /* hora do último envio com sucesso */,
  };

  /* ================= ESTADO ================= */
  var nv = {
    modo: "login" /* login | registrar | esqueci */,
    msg: "",
    ok: true,
    busy: false,
    form: { apelido: "", email: "", senha: "", idade: false },
    conflito: null /* resposta do servidor quando há dois progressos */,
    status: "" /* "" | ok | offline */,
    timer: null,
    inflight: false,
    pronto: false /* já decidimos qual save vale? */,
    travado: false /* trocando o save: não enviar nada */,
  };

  /* ================= UTILIDADES ================= */
  function lsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, String(v));
    } catch (e) {}
  }
  function lsDel(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  }
  function tok() {
    return lsGet(K.tok);
  }
  function user() {
    try {
      return JSON.parse(lsGet(K.user) || "null");
    } catch (e) {
      return null;
    }
  }
  function ver() {
    return parseInt(lsGet(K.ver) || "0", 10) || 0;
  }
  function fem() {
    return lsGet(AVKEY) === "f";
  }
  function hora(ms) {
    var d = new Date(ms);
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function api(method, path, body, opt) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null,
      t = ctl
        ? setTimeout(function () {
            ctl.abort();
          }, CFG.TIMEOUT || 10000)
        : 0,
      h = { "Content-Type": "application/json" };
    if (tok()) h.Authorization = "Bearer " + tok();
    return fetch(CFG.API_URL.replace(/\/$/, "") + path, {
      method: method,
      headers: h,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined,
      keepalive: !!(opt && opt.keepalive),
    }).then(
      function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (j) {
            clearTimeout(t);
            if (!res.ok) {
              var e = new Error(j.erro || "Erro " + res.status);
              e.status = res.status;
              throw e;
            }
            return j;
          });
      },
      function () {
        clearTimeout(t);
        var e = new Error("Sem conexão com o servidor. Confira a internet.");
        e.status = 0;
        throw e;
      },
    );
  }

  /* o save deste aparelho ainda é "novo"? (nada jogado) */
  function localFresh() {
    return S.lvl <= 1 && !S.stats.planted && !S.stats.harvested;
  }
  function resumo(d) {
    return {
      nivel: d.lvl || 1,
      moedas: d.coins || 0,
      xp: totalXp(d.lvl || 1, d.xp || 0),
      nome: d.name || "Meu Sítio",
    };
  }

  /* ================= SAVE NA NUVEM ================= */
  var _save = save;
  save = function () {
    _save.apply(this, arguments);
    agendar();
  };

  function agendar() {
    if (!tok() || nv.timer || nv.travado) return;
    nv.timer = setTimeout(function () {
      nv.timer = null;
      enviar();
    }, SYNC_MS);
  }

  function enviar(opt) {
    if (!tok() || !nv.pronto || nv.inflight || nv.travado || nv.conflito)
      return Promise.resolve();
    nv.inflight = true;
    return api("PUT", "/save", { dados: S, versao_base: ver() }, opt)
      .then(
        function (r) {
          lsSet(K.ver, r.versao);
          lsSet(K.uid, (user() || {}).id || "");
          lsSet(K.at, Date.now());
          nv.status = "ok";
        },
        function (e) {
          if (e.status === 409) return buscarConflito();
          if (e.status === 401) return sessaoExpirou();
          nv.status = "offline";
        },
      )
      .then(function () {
        nv.inflight = false;
        refresh();
      });
  }
  function enviarAgora() {
    if (!tok() || !nv.pronto || nv.travado || nv.conflito) return;
    if (nv.timer) {
      clearTimeout(nv.timer);
      nv.timer = null;
    }
    enviar({ keepalive: true });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) enviarAgora();
  });
  window.addEventListener("pagehide", enviarAgora);

  /* outro aparelho salvou depois: busca o save de lá e pergunta */
  function buscarConflito() {
    return api("GET", "/save").then(
      function (r) {
        if (!r.dados) {
          lsSet(K.ver, 0);
          setTimeout(enviar, 1000);
          return;
        }
        nv.conflito = r;
        abrirConta();
      },
      function () {
        nv.status = "offline";
      },
    );
  }

  /* troca o save deste aparelho pelo da nuvem e recarrega o jogo */
  function aplicarNuvem(r) {
    nv.travado = true;
    save = function () {}; /* impede o jogo de regravar o save antigo */
    try {
      localStorage.setItem(KEY, JSON.stringify(r.dados));
    } catch (e) {}
    lsSet(K.ver, r.versao);
    lsSet(K.uid, (user() || {}).id || "");
    location.reload();
  }

  /* decide qual save vale (ao abrir o jogo logado, ou logo após entrar) */
  function iniciarSync() {
    nv.pronto = false;
    if (!tok()) {
      nv.pronto = true;
      return;
    }
    api("GET", "/save").then(
      function (r) {
        var u = user() || {},
          outra = lsGet(K.uid) && lsGet(K.uid) !== u.id;
        if (!r.dados) {
          /* nuvem vazia: este aparelho vira o save da conta */
          lsSet(K.ver, 0);
          nv.pronto = true;
          enviar();
          return;
        }
        if (r.versao === ver() && !outra) {
          nv.pronto = true;
          nv.status = "ok";
          refresh();
          return;
        }
        if (localFresh()) return aplicarNuvem(r);
        nv.conflito = r;
        nv.pronto = true;
        abrirConta();
      },
      function (e) {
        if (e.status === 401) sessaoExpirou();
        else nv.status = "offline";
        nv.pronto = true;
        refresh();
      },
    );
  }

  function sessaoExpirou() {
    lsDel(K.tok);
    lsDel(K.user);
    nv.status = "";
    nv.conflito = null;
    nv.modo = "login";
    nv.msg = "Sua sessão expirou. Entre de novo.";
    nv.ok = false;
    toast("Sessão expirada. Entre de novo.");
    refresh();
  }

  /* ================= PAINEL "MINHA CONTA" ================= */
  function msgHtml() {
    return nv.msg
      ? '<p class="note" role="status" style="margin:0 0 10px;color:' +
          (nv.ok ? "var(--leaf)" : "var(--accent)") +
          '"><strong>' +
          esc(nv.msg) +
          "</strong></p>"
      : "";
  }
  function campo(id, rotulo, tipo, valor, extra) {
    return (
      '<div class="field-row"><label for="nv-' +
      id +
      '"><strong>' +
      rotulo +
      '</strong></label><input id="nv-' +
      id +
      '" type="' +
      tipo +
      '" value="' +
      esc(valor) +
      '" ' +
      (extra || "") +
      "></div>"
    );
  }
  function btn(txt, act, main, v) {
    return (
      '<button class="btn' +
      (main ? " main" : "") +
      '" data-act="' +
      act +
      '"' +
      (v ? ' data-v="' + v + '"' : "") +
      (nv.busy ? " disabled" : "") +
      ">" +
      txt +
      "</button>"
    );
  }
  function htmlForm() {
    var f = nv.form,
      s = msgHtml();
    if (nv.modo === "registrar")
      return (
        s +
        campo("apelido", "Apelido (não use o nome real)", "text", f.apelido, 'maxlength="20" autocomplete="nickname"') +
        campo("email", "E-mail", "email", f.email, 'maxlength="254" autocomplete="email"') +
        campo("senha", "Senha (mínimo 8 caracteres)", "password", f.senha, 'maxlength="100" autocomplete="new-password"') +
        '<label class="note" style="display:flex;gap:8px;align-items:flex-start;margin-bottom:12px"><input type="checkbox" id="nv-idade"' +
        (f.idade ? " checked" : "") +
        ' style="margin-top:3px"> Tenho 18 anos ou mais, ou um responsável autorizou meu cadastro.</label>' +
        '<p class="note" style="margin-bottom:12px">Guardamos só seu apelido, e-mail e o progresso do jogo. O e-mail serve para confirmar a conta e recuperar a senha.</p>' +
        '<div class="acts" style="justify-content:flex-start">' +
        btn("Criar conta", "nv-registrar", true) +
        btn("Já tenho conta", "nv-modo", false, "login") +
        "</div>"
      );
    if (nv.modo === "esqueci")
      return (
        s +
        '<p class="txt">Digite o e-mail da sua conta. Vamos enviar um link para criar uma senha nova.</p>' +
        campo("email", "E-mail", "email", f.email, 'maxlength="254" autocomplete="email"') +
        '<div class="acts" style="justify-content:flex-start">' +
        btn("Enviar link", "nv-esqueci", true) +
        btn("Voltar", "nv-modo", false, "login") +
        "</div>"
      );
    return (
      s +
      '<p class="txt">Entre para guardar seu progresso na nuvem e jogar em outros aparelhos.</p>' +
      campo("email", "E-mail", "email", f.email, 'maxlength="254" autocomplete="email"') +
      campo("senha", "Senha", "password", f.senha, 'maxlength="100" autocomplete="current-password"') +
      '<div class="acts" style="justify-content:flex-start;margin-bottom:10px">' +
      btn("Entrar", "nv-login", true) +
      btn("Criar conta", "nv-modo", false, "registrar") +
      "</div>" +
      btn("Esqueci a senha", "nv-modo", false, "esqueci") +
      '<div style="margin-top:14px">' +
      btn("Voltar às configurações", "nv-voltar", false) +
      "</div>"
    );
  }
  function statusTxt() {
    if (nv.conflito) return "Há dois progressos diferentes. Toque em Minha conta para escolher.";
    if (nv.status === "offline")
      return "Sem conexão agora. O jogo segue normal e sincroniza quando voltar.";
    var at = parseInt(lsGet(K.at) || "0", 10);
    return at ? "Salvo na nuvem às " + hora(at) + "." : "Ainda não salvo na nuvem.";
  }
  function htmlLogado() {
    var u = user() || {};
    return (
      msgHtml() +
      '<p class="txt">Conectado como <strong>' +
      esc(u.apelido || "") +
      "</strong>.</p>" +
      '<p class="note" style="margin-bottom:6px">' +
      statusTxt() +
      "</p>" +
      '<p class="note" style="margin-bottom:6px">Seu código de amigo: <strong>' +
      esc(u.codigo_amigo || "") +
      "</strong></p>" +
      (u.email_confirmado === false
        ? '<p class="note" style="margin-bottom:6px">Seu e-mail ainda não foi confirmado. Abra o link que enviamos.</p>'
        : "") +
      '<div class="acts" style="justify-content:flex-start;margin:12px 0">' +
      btn("Salvar agora", "nv-salvar", true) +
      btn("Sair da conta", "nv-sair", false) +
      "</div>" +
      btn("Voltar às configurações", "nv-voltar", false)
    );
  }
  function cardResumo(titulo, d, extra) {
    var r = resumo(d);
    return (
      '<div class="card" style="margin-bottom:10px;width:100%"><strong>' +
      titulo +
      '</strong><p class="meta">Sítio: ' +
      esc(r.nome) +
      "<br>Nível " +
      r.nivel +
      " · " +
      r.moedas +
      " moedas · " +
      r.xp +
      " XP no total" +
      (extra ? "<br>" + extra : "") +
      "</p></div>"
    );
  }
  function htmlConflito() {
    var c = nv.conflito,
      quando = c.atualizado_em ? "Salvo em " + new Date(c.atualizado_em).toLocaleString("pt-BR") : "";
    return (
      '<p class="txt">Encontramos dois progressos diferentes para esta conta. Qual você quer manter? O que você não escolher será substituído.</p>' +
      cardResumo("Neste aparelho", S) +
      cardResumo("Na nuvem", c.dados, quando) +
      '<div class="acts" style="justify-content:flex-start">' +
      btn("Usar o da nuvem", "nv-nuvem", true) +
      btn("Manter o deste aparelho", "nv-local", false) +
      "</div>"
    );
  }
  function pConta() {
    if (nv.conflito) return htmlConflito();
    return tok() ? htmlLogado() : htmlForm();
  }
  PANELS.nuvem = ["Minha conta", pConta];

  /* bloco "Conta online" dentro da Config */
  var _pc = PANELS.config[1];
  PANELS.config[1] = function () {
    var u = user();
    return (
      _pc() +
      '<div class="field-row"><strong>Conta online</strong><span class="note">' +
      (tok() && u
        ? "Conectado como <b>" + esc(u.apelido) + "</b>. " + statusTxt()
        : "Entre para guardar seu progresso na nuvem e jogar em outros aparelhos.") +
      '</span><div><button class="btn main" data-act="nv-abrir">' +
      (tok() ? "Minha conta" : "Entrar ou criar conta") +
      "</button></div></div>"
    );
  };

  function refresh() {
    if (open === "nuvem" || open === "config") renderPanel();
  }
  function abrirConta() {
    if (open) {
      open = "nuvem";
      renderPanel();
    } else openPanel("nuvem");
  }
  function grab() {
    var p = $("pbody"),
      f = nv.form;
    ["apelido", "email", "senha"].forEach(function (k) {
      var e = p.querySelector("#nv-" + k);
      if (e) f[k] = e.value;
    });
    var c = p.querySelector("#nv-idade");
    if (c) f.idade = c.checked;
  }
  function aviso(txt, ok) {
    nv.msg = txt;
    nv.ok = ok !== false;
    refresh();
  }
  function ocupado(on) {
    nv.busy = on;
    refresh();
  }
  function emailOk(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;
  }

  /* ================= AÇÕES DOS BOTÕES ================= */
  function entrar(r) {
    lsSet(K.tok, r.token);
    lsSet(K.user, JSON.stringify(r.usuario));
    nv.form.senha = "";
    nv.msg = "";
    nv.busy = false;
    toast("Bem-vindo, " + r.usuario.apelido + "!");
    iniciarSync();
    refresh();
  }
  function fazerLogin(email, senha) {
    return api("POST", "/auth/login", { email: email, senha: senha, aparelho: navigator.userAgent.slice(0, 70) });
  }
  var _deco = decoAct;
  decoAct = function (a, b) {
    if (String(a).indexOf("nv-") !== 0) return _deco(a, b);
    grab();
    var f = nv.form;
    f.email = f.email.trim();
    if (a === "nv-abrir") {
      nv.msg = "";
      abrirConta();
    } else if (a === "nv-voltar") {
      open = "config";
      renderPanel();
    } else if (a === "nv-modo") {
      nv.modo = b.dataset.v;
      nv.msg = "";
      refresh();
    } else if (a === "nv-login") {
      if (!emailOk(f.email) || !f.senha) return aviso("Informe o e-mail e a senha.", false), true;
      ocupado(true);
      fazerLogin(f.email, f.senha).then(entrar, function (e) {
        nv.busy = false;
        aviso(e.message, false);
      });
    } else if (a === "nv-registrar") {
      var ap = f.apelido.trim();
      if (!/^[A-Za-z0-9_À-ÿ ]{3,20}$/.test(ap))
        return aviso("O apelido precisa ter de 3 a 20 letras, números ou espaços.", false), true;
      if (!emailOk(f.email)) return aviso("Digite um e-mail válido.", false), true;
      if (f.senha.length < 8) return aviso("A senha precisa ter pelo menos 8 caracteres.", false), true;
      if (!f.idade) return aviso("Marque a caixinha de autorização para continuar.", false), true;
      ocupado(true);
      api("POST", "/auth/registrar", { apelido: ap, email: f.email, senha: f.senha, perfil: fem() ? "f" : "m" })
        .then(function () {
          return fazerLogin(f.email, f.senha);
        })
        .then(entrar, function (e) {
          nv.busy = false;
          if (e.status === 401) {
            nv.modo = "login";
            aviso("Cadastro feito. Se esse e-mail já tinha conta, entre com a senha dela.", true);
          } else aviso(e.message, false);
        });
    } else if (a === "nv-esqueci") {
      if (!emailOk(f.email)) return aviso("Digite o e-mail da sua conta.", false), true;
      ocupado(true);
      api("POST", "/auth/esqueci", { email: f.email }).then(
        function (r) {
          nv.busy = false;
          aviso(r.mensagem || "Pronto! Veja seu e-mail.", true);
        },
        function (e) {
          nv.busy = false;
          aviso(e.message, false);
        },
      );
    } else if (a === "nv-salvar") {
      ocupado(true);
      _save();
      enviar().then(function () {
        nv.busy = false;
        aviso(nv.status === "ok" ? "Progresso salvo na nuvem." : "Não deu para salvar agora. Tentamos de novo depois.", nv.status === "ok");
      });
    } else if (a === "nv-sair") {
      api("POST", "/auth/sair").then(null, function () {});
      lsDel(K.tok);
      lsDel(K.user);
      nv.status = "";
      nv.conflito = null;
      nv.modo = "login";
      nv.msg = "";
      toast("Você saiu. O jogo continua neste aparelho.");
      refresh();
    } else if (a === "nv-nuvem") {
      if (nv.conflito) aplicarNuvem(nv.conflito);
    } else if (a === "nv-local") {
      if (nv.conflito) {
        lsSet(K.ver, nv.conflito.versao);
        lsSet(K.uid, (user() || {}).id || "");
        nv.conflito = null;
        ocupado(true);
        enviar().then(function () {
          nv.busy = false;
          aviso(nv.status === "ok" ? "Pronto! A nuvem agora tem o progresso deste aparelho." : "Não deu para enviar agora. Tentamos de novo depois.", nv.status === "ok");
        });
      }
    }
    return true;
  };

  /* Enter envia o formulário; teclas digitadas não vazam para o jogo */
  $("pbody").addEventListener("keydown", function (e) {
    if (e.target.tagName !== "INPUT" || e.key === "Escape") return;
    e.stopPropagation();
    if (e.key === "Enter") {
      var b = $("pbody").querySelector(".btn.main[data-act^='nv-']");
      if (b && !b.disabled) b.click();
    }
  });

  var st = document.createElement("style");
  st.textContent =
    "#pbody input{-webkit-user-select:text;user-select:text}" +
    "#pbody input[type=checkbox]{width:18px;height:18px;flex:none}";
  document.head.appendChild(st);

  /* ================= INÍCIO ================= */
  window.HF_NUVEM = { estado: nv, enviar: enviar };
  setTimeout(iniciarSync, 600);
})();
