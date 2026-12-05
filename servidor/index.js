/* ===========================================================
   Horta Feliz - servidor (Node.js + Express + PostgreSQL)
   Etapa 1: cadastro, login, confirmação de e-mail, recuperação de
   senha, save na nuvem e hora oficial do servidor.
   Configuração: arquivo .env (copie de .env.example).
   =========================================================== */
"use strict";
require("dotenv").config();

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { Pool } = require("pg");
const argon2 = require("argon2");

/* ================= CONFIG ================= */
const env = process.env;
const PORT = Number(env.PORT || 3000);
const HOST = env.HOST || "127.0.0.1";
const APP_URL = (env.APP_URL || "http://localhost:" + PORT).replace(/\/$/, "");
const SESSAO_DIAS = Number(env.SESSAO_DIAS || 30);
const MAIL_MODE = env.MAIL_MODE || "console"; /* console | smtp */
const EXIGIR_CONFIRMACAO = env.EXIGIR_CONFIRMACAO === "sim";
const ORIGENS = (env.CORS_ORIGINS || "")
  .split(",")
  .map(function (s) {
    return s.trim();
  })
  .filter(Boolean);

if (!env.DB_PASSWORD) {
  console.error("Falta DB_PASSWORD no arquivo .env");
  process.exit(1);
}

const pool = new Pool({
  host: env.DB_HOST || "localhost",
  port: Number(env.DB_PORT || 5432),
  database: env.DB_NAME || "horta_feliz",
  user: env.DB_USER || "horta_app",
  password: env.DB_PASSWORD,
  max: 10,
});

/* Argon2id com os parâmetros mínimos recomendados pela OWASP */
const ARGON = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
let HASH_FALSO = null; /* usado para gastar o mesmo tempo quando o e-mail não existe */

/* ================= UTILIDADES ================= */
function sha(s) {
  return crypto.createHash("sha256").update(s).digest("hex");
}
function novoToken() {
  return crypto.randomBytes(32).toString("base64url");
}
function codigoAmigo() {
  var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",
    s = "",
    i;
  for (i = 0; i < 8; i++) s += A[crypto.randomInt(A.length)];
  return s;
}
function clampInt(v, a, b) {
  v = Math.floor(Number(v));
  if (!isFinite(v)) v = a;
  return Math.max(a, Math.min(b, v));
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function emailOk(e) {
  return typeof e === "string" && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}
function apelidoOk(a) {
  return typeof a === "string" && /^[A-Za-z0-9_À-ÿ ]{3,20}$/.test(a.trim());
}
function senhaOk(s) {
  return typeof s === "string" && s.length >= 8 && s.length <= 100;
}
function ah(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/* ================= E-MAIL ================= */
var transporter = null;
if (MAIL_MODE === "smtp") {
  transporter = require("nodemailer").createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === "sim",
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}
async function enviarEmail(para, assunto, texto) {
  if (!transporter) {
    console.log(
      "\n----- E-MAIL (modo console) -----\nPara: " +
        para +
        "\nAssunto: " +
        assunto +
        "\n\n" +
        texto +
        "\n---------------------------------\n",
    );
    return;
  }
  await transporter.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to: para, subject: assunto, text: texto });
}

async function criarTokenEmail(client, usuarioId, tipo, minutos) {
  var token = novoToken();
  /* invalida os anteriores do mesmo tipo */
  await client.query(
    "UPDATE tokens_email SET usado_em = now() WHERE usuario_id = $1 AND tipo = $2 AND usado_em IS NULL",
    [usuarioId, tipo],
  );
  await client.query(
    "INSERT INTO tokens_email (usuario_id, tipo, token_hash, expira_em) VALUES ($1, $2, $3, now() + ($4 || ' minutes')::interval)",
    [usuarioId, tipo, sha(token), String(minutos)],
  );
  return token;
}

/* ================= APP ================= */
const app = express();
if (env.TRUST_PROXY === "sim") app.set("trust proxy", 1); /* atrás de nginx/Cloudflare */
app.use(helmet());
app.use(
  cors({
    origin: function (origin, cb) {
      /* sem origin = app nativo, curl, teste local */
      if (!origin || ORIGENS.indexOf(origin) >= 0) return cb(null, true);
      cb(null, false);
    },
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

const limiteGeral = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false });
const limiteAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: "Muitas tentativas. Espere alguns minutos." },
});
app.use(limiteGeral);

/* ---------- middleware de sessão ---------- */
const auth = ah(async function (req, res, next) {
  var h = req.headers.authorization || "",
    m = /^Bearer (.+)$/.exec(h);
  if (!m) return res.status(401).json({ erro: "Faça login." });
  var r = await pool.query(
    "SELECT u.id, u.apelido, u.perfil, u.codigo_amigo, u.email_confirmado, s.id AS sessao_id " +
      "FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id " +
      "WHERE s.token_hash = $1 AND NOT s.revogada AND s.expira_em > now()",
    [sha(m[1])],
  );
  if (!r.rows.length) return res.status(401).json({ erro: "Sessão expirada. Entre de novo." });
  req.user = r.rows[0];
  next();
});

function dadosPublicos(u) {
  return {
    id: u.id,
    apelido: u.apelido,
    perfil: u.perfil,
    codigo_amigo: u.codigo_amigo,
    email_confirmado: u.email_confirmado,
  };
}

/* ================= ROTAS ================= */
app.get("/saude", function (req, res) {
  res.json({ ok: true });
});

/* hora oficial: as missões do dia devem usar esta data, não a do aparelho */
app.get("/hora", function (req, res) {
  var d = new Date(),
    dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
  res.json({ agora: d.toISOString(), dia: dia });
});

/* ---------- cadastro ---------- */
app.post(
  "/auth/registrar",
  limiteAuth,
  ah(async function (req, res) {
    var b = req.body || {},
      apelido = typeof b.apelido === "string" ? b.apelido.trim() : "",
      email = typeof b.email === "string" ? b.email.trim() : "",
      perfil = b.perfil === "f" ? "f" : "m";
    if (!apelidoOk(apelido))
      return res.status(400).json({ erro: "Apelido de 3 a 20 letras, números ou espaços." });
    if (!emailOk(email)) return res.status(400).json({ erro: "E-mail inválido." });
    if (!senhaOk(b.senha)) return res.status(400).json({ erro: "A senha precisa ter de 8 a 100 caracteres." });

    var hash = await argon2.hash(b.senha, ARGON),
      tentativa,
      u = null;
    for (tentativa = 0; tentativa < 5 && !u; tentativa++) {
      try {
        var r = await pool.query(
          "INSERT INTO usuarios (apelido, email, senha_hash, perfil, codigo_amigo) VALUES ($1,$2,$3,$4,$5) RETURNING id, email",
          [apelido, email, hash, perfil, codigoAmigo()],
        );
        u = r.rows[0];
      } catch (e) {
        if (e.code !== "23505") throw e;
        if (e.constraint === "usuarios_apelido_uq") return res.status(409).json({ erro: "Esse apelido já está em uso." });
        if (e.constraint === "usuarios_email_uq") {
          /* não revela que o e-mail já existe */
          return res.status(201).json({ ok: true, mensagem: "Cadastro feito. Veja seu e-mail para confirmar." });
        }
        /* colisão de codigo_amigo: tenta outro */
      }
    }
    if (!u) throw new Error("Não foi possível gerar o código de amigo.");

    var token = await criarTokenEmail(pool, u.id, "confirmar_email", 60 * 24);
    await enviarEmail(
      u.email,
      "Confirme seu e-mail - Horta Feliz",
      "Olá, " + apelido + "!\n\nPara confirmar seu e-mail, abra este link (vale por 24 horas):\n" +
        APP_URL + "/auth/confirmar?token=" + token + "\n\nSe não foi você, ignore esta mensagem.",
    );
    res.status(201).json({ ok: true, mensagem: "Cadastro feito. Veja seu e-mail para confirmar." });
  }),
);

/* ---------- confirmar e-mail (o link abre uma página simples) ---------- */
function pagina(titulo, corpo) {
  return (
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(titulo) + "</title>" +
    "<style>body{font-family:system-ui,sans-serif;background:#e8f5d8;color:#2c3a20;display:flex;" +
    "justify-content:center;padding:32px 16px}main{max-width:420px;width:100%;background:#fffdf2;" +
    "border:3px solid #3a2f2a;border-radius:18px;padding:24px}h1{font-size:22px;margin-top:0}" +
    "input,button{font:inherit;width:100%;box-sizing:border-box;padding:10px;margin:6px 0;border-radius:10px;" +
    "border:2px solid #3a2f2a}button{background:#4caf50;color:#fff;font-weight:700;cursor:pointer}</style></head><body><main>" +
    "<h1>" + esc(titulo) + "</h1>" + corpo + "</main></body></html>"
  );
}
app.get(
  "/auth/confirmar",
  limiteAuth,
  ah(async function (req, res) {
    var t = typeof req.query.token === "string" ? req.query.token : "";
    var r = await pool.query(
      "UPDATE tokens_email SET usado_em = now() WHERE token_hash = $1 AND tipo = 'confirmar_email' " +
        "AND usado_em IS NULL AND expira_em > now() RETURNING usuario_id",
      [sha(t)],
    );
    if (!r.rows.length)
      return res.status(400).send(pagina("Link inválido", "<p>Esse link já foi usado ou expirou. Peça um novo no jogo.</p>"));
    await pool.query("UPDATE usuarios SET email_confirmado = true WHERE id = $1", [r.rows[0].usuario_id]);
    res.send(pagina("E-mail confirmado!", "<p>Tudo certo! Pode voltar para o jogo.</p>"));
  }),
);

/* ---------- login ---------- */
app.post(
  "/auth/login",
  limiteAuth,
  ah(async function (req, res) {
    var b = req.body || {},
      email = typeof b.email === "string" ? b.email.trim() : "",
      senha = typeof b.senha === "string" ? b.senha : "";
    if (!email || !senha || senha.length > 100) return res.status(400).json({ erro: "Informe e-mail e senha." });

    var r = await pool.query("SELECT * FROM usuarios WHERE lower(email) = lower($1)", [email]),
      u = r.rows[0],
      ok = false;
    if (!u) {
      await argon2.verify(HASH_FALSO, senha).catch(function () {}); /* gasta o mesmo tempo */
      return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    }
    if (u.bloqueado_ate && new Date(u.bloqueado_ate) > new Date())
      return res.status(429).json({ erro: "Muitas tentativas erradas. Tente de novo em alguns minutos." });

    ok = await argon2.verify(u.senha_hash, senha).catch(function () {
      return false;
    });
    if (!ok) {
      await pool.query(
        "UPDATE usuarios SET tentativas_login = tentativas_login + 1, " +
          "bloqueado_ate = CASE WHEN tentativas_login + 1 >= 5 THEN now() + interval '15 minutes' ELSE bloqueado_ate END " +
          "WHERE id = $1",
        [u.id],
      );
      await pool.query("UPDATE usuarios SET tentativas_login = 0 WHERE id = $1 AND tentativas_login >= 5", [u.id]);
      return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    }
    if (EXIGIR_CONFIRMACAO && !u.email_confirmado)
      return res.status(403).json({ erro: "Confirme seu e-mail antes de entrar." });

    var token = novoToken();
    await pool.query(
      "INSERT INTO sessoes (usuario_id, token_hash, aparelho, expira_em) VALUES ($1,$2,$3, now() + ($4 || ' days')::interval)",
      [u.id, sha(token), typeof b.aparelho === "string" ? b.aparelho.slice(0, 80) : null, String(SESSAO_DIAS)],
    );
    await pool.query("UPDATE usuarios SET tentativas_login = 0, bloqueado_ate = NULL, ultimo_login = now() WHERE id = $1", [u.id]);
    res.json({ token: token, usuario: dadosPublicos(u) });
  }),
);

app.post(
  "/auth/sair",
  auth,
  ah(async function (req, res) {
    await pool.query("UPDATE sessoes SET revogada = true WHERE id = $1", [req.user.sessao_id]);
    res.json({ ok: true });
  }),
);

app.get("/me", auth, function (req, res) {
  res.json({ usuario: dadosPublicos(req.user) });
});

/* ---------- recuperar senha ---------- */
app.post(
  "/auth/esqueci",
  limiteAuth,
  ah(async function (req, res) {
    var email = typeof (req.body || {}).email === "string" ? req.body.email.trim() : "";
    /* resposta sempre igual: não revela se o e-mail existe */
    var resposta = { ok: true, mensagem: "Se esse e-mail tiver cadastro, enviamos um link para criar uma senha nova." };
    if (!emailOk(email)) return res.json(resposta);
    var r = await pool.query("SELECT id, apelido, email FROM usuarios WHERE lower(email) = lower($1)", [email]);
    if (r.rows.length) {
      var u = r.rows[0],
        token = await criarTokenEmail(pool, u.id, "recuperar_senha", 30);
      await enviarEmail(
        u.email,
        "Recuperar senha - Horta Feliz",
        "Olá, " + u.apelido + "!\n\nPara criar uma senha nova, abra este link (vale por 30 minutos e só funciona uma vez):\n" +
          APP_URL + "/auth/redefinir?token=" + token + "\n\nSe não foi você, ignore esta mensagem.",
      );
    }
    res.json(resposta);
  }),
);

async function trocarSenha(token, senha) {
  var client = await pool.connect();
  try {
    await client.query("BEGIN");
    var r = await client.query(
      "UPDATE tokens_email SET usado_em = now() WHERE token_hash = $1 AND tipo = 'recuperar_senha' " +
        "AND usado_em IS NULL AND expira_em > now() RETURNING usuario_id",
      [sha(token)],
    );
    if (!r.rows.length) {
      await client.query("ROLLBACK");
      return false;
    }
    var id = r.rows[0].usuario_id;
    await client.query("UPDATE usuarios SET senha_hash = $1, tentativas_login = 0, bloqueado_ate = NULL WHERE id = $2", [
      await argon2.hash(senha, ARGON),
      id,
    ]);
    await client.query("UPDATE sessoes SET revogada = true WHERE usuario_id = $1", [id]); /* sai de todos os aparelhos */
    await client.query("COMMIT");
    return true;
  } catch (e) {
    await client.query("ROLLBACK").catch(function () {});
    throw e;
  } finally {
    client.release();
  }
}
/* página aberta pelo link do e-mail */
app.get("/auth/redefinir", limiteAuth, function (req, res) {
  var t = typeof req.query.token === "string" ? req.query.token : "";
  res.send(
    pagina(
      "Criar senha nova",
      '<form method="post" action="/auth/redefinir-form"><input type="hidden" name="token" value="' + esc(t) + '">' +
        '<input type="password" name="senha" placeholder="Senha nova (mínimo 8 caracteres)" minlength="8" maxlength="100" required autocomplete="new-password">' +
        "<button type=\"submit\">Salvar senha</button></form>",
    ),
  );
});
app.post(
  "/auth/redefinir-form",
  limiteAuth,
  ah(async function (req, res) {
    var b = req.body || {};
    if (!senhaOk(b.senha)) return res.status(400).send(pagina("Senha inválida", "<p>A senha precisa ter de 8 a 100 caracteres. Volte e tente de novo.</p>"));
    var ok = typeof b.token === "string" && (await trocarSenha(b.token, b.senha));
    if (!ok) return res.status(400).send(pagina("Link inválido", "<p>Esse link já foi usado ou expirou. Peça um novo no jogo.</p>"));
    res.send(pagina("Senha alterada!", "<p>Pronto! Volte para o jogo e entre com a senha nova.</p>"));
  }),
);
/* mesma ação, para quem preferir uma tela própria dentro do jogo */
app.post(
  "/auth/redefinir",
  limiteAuth,
  ah(async function (req, res) {
    var b = req.body || {};
    if (!senhaOk(b.senha)) return res.status(400).json({ erro: "A senha precisa ter de 8 a 100 caracteres." });
    var ok = typeof b.token === "string" && (await trocarSenha(b.token, b.senha));
    if (!ok) return res.status(400).json({ erro: "Link inválido ou expirado." });
    res.json({ ok: true });
  }),
);

/* ---------- save na nuvem ---------- */
app.get(
  "/save",
  auth,
  ah(async function (req, res) {
    var r = await pool.query("SELECT dados, versao, atualizado_em FROM saves WHERE usuario_id = $1", [req.user.id]);
    if (!r.rows.length) return res.json({ dados: null, versao: 0 });
    res.json(r.rows[0]);
  }),
);

/* versao_base = versão que o aparelho tinha ao carregar (0 = primeiro save).
   Se outro aparelho salvou depois, responde 409 e o jogo decide qual manter. */
app.put(
  "/save",
  auth,
  ah(async function (req, res) {
    var b = req.body || {},
      d = b.dados;
    if (!d || typeof d !== "object" || Array.isArray(d)) return res.status(400).json({ erro: "Save inválido." });
    var base = Number.isInteger(b.versao_base) && b.versao_base >= 0 ? b.versao_base : 0,
      nivel = clampInt(d.lvl, 1, 100000),
      moedas = clampInt(d.coins, 0, Number.MAX_SAFE_INTEGER),
      json = JSON.stringify(d),
      r;
    if (base === 0) {
      r = await pool.query(
        "INSERT INTO saves (usuario_id, dados, versao, nivel, moedas) VALUES ($1,$2::jsonb,1,$3,$4) " +
          "ON CONFLICT (usuario_id) DO NOTHING RETURNING versao",
        [req.user.id, json, nivel, moedas],
      );
    } else {
      r = await pool.query(
        "UPDATE saves SET dados = $2::jsonb, versao = versao + 1, nivel = $3, moedas = $4, atualizado_em = now() " +
          "WHERE usuario_id = $1 AND versao = $5 RETURNING versao",
        [req.user.id, json, nivel, moedas, base],
      );
    }
    if (r.rows.length) return res.json({ ok: true, versao: r.rows[0].versao });
    var atual = await pool.query("SELECT versao FROM saves WHERE usuario_id = $1", [req.user.id]);
    res.status(409).json({
      erro: "Há um save mais novo na nuvem (outro aparelho).",
      versao_atual: atual.rows.length ? atual.rows[0].versao : 0,
    });
  }),
);

/* ---------- erros ---------- */
app.use(function (req, res) {
  res.status(404).json({ erro: "Não encontrado." });
});
app.use(function (err, req, res, next) {
  if (err && err.type === "entity.parse.failed") return res.status(400).json({ erro: "JSON inválido." });
  if (err && err.type === "entity.too.large") return res.status(413).json({ erro: "Dados grandes demais." });
  console.error(err);
  res.status(500).json({ erro: "Erro interno." });
});

/* ================= INÍCIO ================= */
(async function () {
  HASH_FALSO = await argon2.hash("senha-falsa-para-igualar-o-tempo", ARGON);
  await pool.query("SELECT 1"); /* testa o banco antes de abrir a porta */
  app.listen(PORT, HOST, function () {
    console.log("Horta Feliz - servidor em http://" + HOST + ":" + PORT + "  (e-mail: " + MAIL_MODE + ")");
  });
})().catch(function (e) {
  console.error("Não foi possível iniciar:", e.message);
  process.exit(1);
});
