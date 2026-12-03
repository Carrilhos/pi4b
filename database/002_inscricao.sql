-- 002_inscricao.sql: tabela de inscrições
-- só tem CREATE, roda uma vez no banco sem apagar nada

CREATE TABLE IF NOT EXISTS inscricao (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sessao_id  INTEGER   NOT NULL REFERENCES sessao(id),
  aluno_id   INTEGER   NOT NULL REFERENCES aluno(id),
  status     TEXT      NOT NULL DEFAULT 'ATIVA',
  criada_em  TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT inscricao_status_valido CHECK (status IN ('ATIVA', 'CANCELADA'))
);

-- só vale para ATIVA, assim o aluno pode se inscrever de novo depois de cancelar
CREATE UNIQUE INDEX IF NOT EXISTS inscricao_unica_ativa
  ON inscricao (sessao_id, aluno_id)
  WHERE status = 'ATIVA';