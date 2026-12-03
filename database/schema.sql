-- schema.sql: estrutura do banco, só como documentação.
-- não rodar no banco em uso (Supabase), ele já tem as tabelas e os dados.
-- tabelas novas vão nos scripts numerados (002_inscricao.sql, 003_avaliacao.sql).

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
