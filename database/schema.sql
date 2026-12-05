-- schema.sql: estrutura do banco, só como documentação.
-- não rodar no banco em uso (Supabase), ele já tem as tabelas e os dados.
-- tabelas novas vão nos scripts numerados (002_inscricao.sql, 003_avaliacao.sql,
-- 004_usuario.sql, 005_usuario_admin.sql e 006_usuario_aluno.sql).

-- precisa do btree_gist pra usar "=" no monitor_id dentro do EXCLUDE da sessao
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- módulo acadêmico

CREATE TABLE aluno (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  matricula  TEXT NOT NULL UNIQUE,
  curso      TEXT NOT NULL
);

CREATE TABLE disciplina (
  id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo  TEXT NOT NULL UNIQUE,
  nome    TEXT NOT NULL
);

-- módulo monitorias

-- Um monitor é um aluno (relação 1 para 0..1).
CREATE TABLE monitor (
  id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id  INTEGER NOT NULL UNIQUE REFERENCES aluno(id),
  ativo     BOOLEAN NOT NULL DEFAULT TRUE
);

-- disciplinas que cada monitor atende (RN1)
CREATE TABLE monitor_disciplina (
  monitor_id     INTEGER NOT NULL REFERENCES monitor(id),
  disciplina_id  INTEGER NOT NULL REFERENCES disciplina(id),
  PRIMARY KEY (monitor_id, disciplina_id)
);

CREATE TABLE sessao (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  monitor_id     INTEGER   NOT NULL REFERENCES monitor(id),
  disciplina_id  INTEGER   NOT NULL REFERENCES disciplina(id),
  inicio         TIMESTAMP NOT NULL,
  fim            TIMESTAMP NOT NULL,
  local          TEXT      NOT NULL,
  vagas          INTEGER   NOT NULL,
  status         TEXT      NOT NULL DEFAULT 'ABERTA',
  CONSTRAINT sessao_fim_depois_do_inicio CHECK (fim > inicio),
  CONSTRAINT sessao_vagas_positivas      CHECK (vagas > 0),
  CONSTRAINT sessao_status_valido        CHECK (status IN ('ABERTA', 'CANCELADA', 'CONCLUIDA')),
  -- RN2: monitor não pode ter sessões sobrepostas (canceladas não contam).
  -- tsrange é [inicio, fim), então uma sessão pode começar na hora que a outra termina
  CONSTRAINT sessao_sem_sobreposicao EXCLUDE USING gist (
    monitor_id WITH =,
    tsrange(inicio, fim) WITH &&
  ) WHERE (status <> 'CANCELADA')
);

-- criada pelo 002_inscricao.sql
CREATE TABLE inscricao (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sessao_id  INTEGER   NOT NULL REFERENCES sessao(id),
  aluno_id   INTEGER   NOT NULL REFERENCES aluno(id),
  status     TEXT      NOT NULL DEFAULT 'ATIVA',
  criada_em  TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT inscricao_status_valido CHECK (status IN ('ATIVA', 'CANCELADA'))
);

-- só vale para ATIVA, assim o aluno pode se inscrever de novo depois de cancelar
CREATE UNIQUE INDEX inscricao_unica_ativa
  ON inscricao (sessao_id, aluno_id)
  WHERE status = 'ATIVA';

-- criada pelo 003_avaliacao.sql (uma avaliação por inscrição)
CREATE TABLE avaliacao (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inscricao_id  INTEGER   NOT NULL REFERENCES inscricao(id),
  nota          INTEGER   NOT NULL,
  comentario    TEXT,
  criada_em     TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT avaliacao_inscricao_unica UNIQUE (inscricao_id),
  CONSTRAINT avaliacao_nota_valida     CHECK (nota BETWEEN 1 AND 5)
);

-- login: criada pelo 004_usuario.sql, com o ADMIN acrescentado pelo 005_usuario_admin.sql
-- e o índice de e-mail em minúsculas pelo 006_usuario_aluno.sql.
-- quem é MONITOR é decidido pela tabela monitor (pelo aluno_id), não pela coluna papel
CREATE TABLE usuario (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome        TEXT NOT NULL,
  email       TEXT NOT NULL,
  senha_hash  TEXT NOT NULL, -- "<salt>:<hash>" do scrypt, em hex
  papel       TEXT NOT NULL,
  aluno_id    INTEGER,
  CONSTRAINT usuario_email_key    UNIQUE (email),
  CONSTRAINT usuario_aluno_id_key UNIQUE (aluno_id),
  CONSTRAINT usuario_aluno_id_fkey FOREIGN KEY (aluno_id) REFERENCES aluno(id),
  CONSTRAINT usuario_papel_valido CHECK (papel IN ('ALUNO', 'MONITOR', 'COORDENADOR', 'ADMIN')),
  -- COORDENADOR e ADMIN não são alunos; os outros papéis precisam ter aluno
  CONSTRAINT usuario_aluno_conforme_papel CHECK (
    (papel IN ('COORDENADOR', 'ADMIN') AND aluno_id IS NULL) OR
    (papel NOT IN ('COORDENADOR', 'ADMIN') AND aluno_id IS NOT NULL)
  )
);

-- o login compara o e-mail sem diferenciar maiúsculas; o índice impede "Ana@x" e "ana@x" ao mesmo tempo
CREATE UNIQUE INDEX usuario_email_minusculo ON usuario (LOWER(email));

-- dados de exemplo (já estão no banco)
-- Alunos 1 a 4; disciplinas 1 a 3; monitor 1 (Ana: disciplinas 1 e 2);
-- monitor 2 (Bruno: disciplina 3); sessão 1 em 20/11/2026, das 14:00 às 15:30.
--
-- INSERT INTO aluno (nome, email, matricula, curso) VALUES
--   ('Ana Souza',    'ana.souza@exemplo.edu.br',    '20230001', 'Análise e Desenvolvimento de Sistemas'),
--   ('Bruno Lima',   'bruno.lima@exemplo.edu.br',   '20230002', 'Análise e Desenvolvimento de Sistemas'),
--   ('Carla Mendes', 'carla.mendes@exemplo.edu.br', '20230003', 'Análise e Desenvolvimento de Sistemas'),
--   ('Diego Rocha',  'diego.rocha@exemplo.edu.br',  '20240004', 'Análise e Desenvolvimento de Sistemas');
-- INSERT INTO disciplina (codigo, nome) VALUES
--   ('ADS101', 'Banco de Dados'), ('ADS102', 'POO'), ('ADS103', 'Arquitetura de Sistemas');
-- INSERT INTO monitor (aluno_id) VALUES (1), (2);
-- INSERT INTO monitor_disciplina (monitor_id, disciplina_id) VALUES (1, 1), (1, 2), (2, 3);
-- INSERT INTO sessao (monitor_id, disciplina_id, inicio, fim, local, vagas)
--   VALUES (1, 1, '2026-11-20 14:00:00', '2026-11-20 15:30:00', 'Sala 204, Bloco C', 10);
--
-- usuários (004, 005 e 006), todos com a senha senha123. A Carla (aluna 3) está gravada como ALUNO,
-- mas no banco ela também é a monitora 3 (cadastrada depois), então loga como MONITOR.
-- O Diego (aluno 4) não é monitor, então loga como ALUNO.
-- INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id) VALUES
--   ('Carla Mendes',  'carla.mendes@exemplo.edu.br', 'b19a30e3651614f5844b1dc937d7be9c:d045f02f2c9023f5e084bd9951ea21d8342bb7cdec5b109fb2d14dccdbcd90a87f85efac1cade2f1a5d5ec551f8f9195507cdf8fd0bc730fe29d77c271d58ce5', 'ALUNO', 3),
--   ('Ana Souza',     'ana.souza@exemplo.edu.br',    '7e178601d059932ea2ead8dc7738e3b8:be06ab86fd4ce32cec0d43763b5d06169e3862fc3be2b57d9349a724929707269905601e8c77447634249da6a8a3d882404a332148f4be21fb9c9e5bda7beec5', 'MONITOR', 1),
--   ('Coordenação',   'coordenacao@exemplo.edu.br',  'a877602a4cdad9bba979c5048ea68074:11ee2857c592e786e4497bda58f34cdd37f5c2ff8f86580f27a0c26b247518af0a1318534f7a361e58d4956a26e33166e1144599d4e8d49b5838dbb59f03b05f', 'COORDENADOR', NULL),
--   ('Administrador', 'admin@exemplo.edu.br',        'b0afa561cc33291843612b8428ce8d82:8a84de937335f9f9e0e052e3e0d53bd023de49aaa1146cee422965d77ab8d5b2fb649bcde876cfe73530cfa26782e4be80769e77a9660fa97cf9d4e6567b5872', 'ADMIN', NULL),
--   ('Diego Rocha',   'diego.rocha@exemplo.edu.br',  '3766a751c2b22070bdd73e5f532672ad:fcc78da89b39ed115553671f9a6efbe6369dffcfc491fc2cee63832f89e65c4b2efc2cfca92b829767be7c9756beead33d2415dd9ae6480f5266f3f4463381fd', 'ALUNO', 4);
