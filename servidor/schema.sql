-- ===========================================================
-- Horta Feliz - schema.sql (PostgreSQL 13+)
-- Rode num banco NOVO, só do jogo (não use os bancos dbhero/postgres).
--
-- Antes, no DBeaver (conectado como postgres), crie o banco e um usuário
-- próprio do jogo, com uma senha forte e que só o servidor conhece:
--
--   CREATE ROLE horta_app LOGIN PASSWORD 'TROQUE_POR_UMA_SENHA_FORTE';
--   CREATE DATABASE horta_feliz OWNER horta_app ENCODING 'UTF8';
--
-- Depois conecte em "horta_feliz" e execute este arquivo.
-- A senha dos jogadores NÃO é guardada aqui em texto nem em SHA-256:
-- o servidor grava o hash Argon2id em usuarios.senha_hash.
-- ===========================================================

BEGIN;

-- ---------- contas ----------
CREATE TABLE usuarios (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  apelido          varchar(20)  NOT NULL,          -- nome público (nunca o nome real)
  email            varchar(254) NOT NULL,          -- login e recuperação
  senha_hash       text         NOT NULL,          -- Argon2id (gerado no servidor)
  email_confirmado boolean      NOT NULL DEFAULT false,
  perfil           char(1)      NOT NULL DEFAULT 'm' CHECK (perfil IN ('m','f')),
  codigo_amigo     varchar(8)   NOT NULL,          -- código para convidar amigos
  horta_visivel    boolean      NOT NULL DEFAULT true,
  tentativas_login smallint     NOT NULL DEFAULT 0,
  bloqueado_ate    timestamptz,
  criado_em        timestamptz  NOT NULL DEFAULT now(),
  ultimo_login     timestamptz,
  CONSTRAINT apelido_formato CHECK (apelido ~ '^[A-Za-z0-9_À-ÿ ]{3,20}$')
);
-- único sem diferenciar maiúsculas/minúsculas
CREATE UNIQUE INDEX usuarios_email_uq   ON usuarios (lower(email));
CREATE UNIQUE INDEX usuarios_apelido_uq ON usuarios (lower(apelido));
CREATE UNIQUE INDEX usuarios_codigo_uq  ON usuarios (codigo_amigo);

-- ---------- sessões (token que o aparelho guarda no lugar da senha) ----------
CREATE TABLE sessoes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash char(64)    NOT NULL UNIQUE,          -- SHA-256 do token (o token em si nunca é guardado)
  aparelho   varchar(80),
  criado_em  timestamptz NOT NULL DEFAULT now(),
  expira_em  timestamptz NOT NULL,
  revogada   boolean     NOT NULL DEFAULT false
);
CREATE INDEX sessoes_usuario_idx ON sessoes (usuario_id);

-- ---------- links de confirmar e-mail / recuperar senha ----------
CREATE TABLE tokens_email (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       varchar(20) NOT NULL CHECK (tipo IN ('confirmar_email','recuperar_senha')),
  token_hash char(64)    NOT NULL UNIQUE,
  expira_em  timestamptz NOT NULL,                 -- ex.: 30 min para recuperar senha
  usado_em   timestamptz,                          -- uso único
  criado_em  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tokens_email_usuario_idx ON tokens_email (usuario_id, tipo);

-- ---------- save do jogo (o objeto S inteiro) ----------
CREATE TABLE saves (
  usuario_id    uuid PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  dados         jsonb       NOT NULL,              -- conteúdo do S
  versao        integer     NOT NULL DEFAULT 1,    -- sobe a cada save (evita sobrescrever save mais novo)
  nivel         integer     NOT NULL DEFAULT 1,    -- cópias para o ranking não precisar abrir o JSON
  moedas        bigint      NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saves_nivel_idx ON saves (nivel DESC, moedas DESC);

-- ---------- amizades (por código de convite, sem chat livre) ----------
CREATE TABLE amizades (
  usuario_id uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  amigo_id   uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  status     varchar(10) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aceita')),
  criado_em  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, amigo_id),
  CHECK (usuario_id <> amigo_id)
);
CREATE INDEX amizades_amigo_idx ON amizades (amigo_id);

-- ---------- visitas (alimenta a missão "Visite X vizinhos" e limita abuso) ----------
CREATE TABLE visitas (
  id            bigserial PRIMARY KEY,
  visitante_id  uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  anfitriao_id  uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  CHECK (visitante_id <> anfitriao_id)
);
CREATE INDEX visitas_dia_idx ON visitas (visitante_id, criado_em);

-- ---------- correio: presentes e recados prontos ----------
CREATE TABLE correio (
  id         bigserial PRIMARY KEY,
  de_id      uuid REFERENCES usuarios(id) ON DELETE SET NULL,  -- null = mensagem do jogo
  para_id    uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       varchar(12) NOT NULL DEFAULT 'presente' CHECK (tipo IN ('presente','recado','sistema')),
  recado     varchar(30),                                      -- código de frase pronta (sem texto livre)
  moedas     integer     NOT NULL DEFAULT 0 CHECK (moedas >= 0),
  fert       integer     NOT NULL DEFAULT 0 CHECK (fert >= 0),
  lido       boolean     NOT NULL DEFAULT false,
  coletado   boolean     NOT NULL DEFAULT false,               -- o servidor impede coletar duas vezes
  criado_em  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX correio_para_idx ON correio (para_id, coletado, criado_em DESC);

-- ---------- ranking (só hortas visíveis) ----------
CREATE VIEW ranking AS
SELECT u.id, u.apelido, u.perfil, s.nivel, s.moedas
FROM usuarios u
JOIN saves s ON s.usuario_id = u.id
WHERE u.horta_visivel AND u.email_confirmado
ORDER BY s.nivel DESC, s.moedas DESC;

COMMIT;
