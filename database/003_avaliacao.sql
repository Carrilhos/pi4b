-- 003_avaliacao.sql: tabela de avaliações
-- só tem CREATE; rodar depois do 002, porque depende da tabela inscricao

CREATE TABLE IF NOT EXISTS avaliacao (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inscricao_id  INTEGER   NOT NULL REFERENCES inscricao(id),
  nota          INTEGER   NOT NULL,
  comentario    TEXT,
  criada_em     TIMESTAMP NOT NULL DEFAULT now(),
  -- uma avaliação por inscrição
  CONSTRAINT avaliacao_inscricao_unica UNIQUE (inscricao_id),
  CONSTRAINT avaliacao_nota_valida     CHECK (nota BETWEEN 1 AND 5)
);
