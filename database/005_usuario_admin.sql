-- 005_usuario_admin.sql: papel ADMIN e o usuário administrador
-- rodar uma vez, depois do 004; pode rodar de novo sem erro (não duplica nada)
-- o ADMIN, como o COORDENADOR, não é aluno (aluno_id fica NULL)
-- senha do admin de exemplo: senha123
-- tudo numa transação: se der erro no meio, nada fica pela metade

BEGIN;

-- papel passa a aceitar ADMIN
ALTER TABLE usuario DROP CONSTRAINT IF EXISTS usuario_papel_valido;
ALTER TABLE usuario ADD CONSTRAINT usuario_papel_valido
  CHECK (papel IN ('ALUNO', 'MONITOR', 'COORDENADOR', 'ADMIN'));

-- COORDENADOR e ADMIN não têm aluno; os outros papéis precisam ter
ALTER TABLE usuario DROP CONSTRAINT IF EXISTS usuario_aluno_conforme_papel;
ALTER TABLE usuario ADD CONSTRAINT usuario_aluno_conforme_papel CHECK (
  (papel IN ('COORDENADOR', 'ADMIN') AND aluno_id IS NULL) OR
  (papel NOT IN ('COORDENADOR', 'ADMIN') AND aluno_id IS NOT NULL)
);

INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id) VALUES
  ('Administrador', 'admin@exemplo.edu.br',
   'b0afa561cc33291843612b8428ce8d82:8a84de937335f9f9e0e052e3e0d53bd023de49aaa1146cee422965d77ab8d5b2fb649bcde876cfe73530cfa26782e4be80769e77a9660fa97cf9d4e6567b5872',
   'ADMIN', NULL)
ON CONFLICT (email) DO NOTHING;

COMMIT;
