-- usuarios_teste.sql: os 5 usuários usados na coleção do Insomnia (todos com a senha senha123)
--
--   admin@exemplo.edu.br         ADMIN
--   coordenacao@exemplo.edu.br   COORDENADOR
--   ana.souza@exemplo.edu.br     aluna Ana Souza (matrícula 20230001), monitora 1
--   carla.mendes@exemplo.edu.br  aluna Carla Mendes (matrícula 20230003), vira monitora na pasta 03 do Insomnia
--   diego.rocha@exemplo.edu.br   aluno Diego Rocha (matrícula 20240004)
--
-- precisa: 004 e 005 já rodados (tabela usuario aceitando ADMIN) e os alunos de exemplo cadastrados.
-- o aluno_id é buscado pela matrícula, então funciona mesmo que os ids dos alunos tenham mudado.
-- pode rodar de novo: se o e-mail já existe, o usuário volta para os valores de teste (senha123 inclusive).
-- quem é MONITOR é decidido pela tabela monitor, não pela coluna papel (por isso a Carla fica como ALUNO aqui).

BEGIN;

-- COORDENADOR e ADMIN não são alunos (aluno_id NULL)
INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id) VALUES
  ('Administrador', 'admin@exemplo.edu.br',
   'b0afa561cc33291843612b8428ce8d82:8a84de937335f9f9e0e052e3e0d53bd023de49aaa1146cee422965d77ab8d5b2fb649bcde876cfe73530cfa26782e4be80769e77a9660fa97cf9d4e6567b5872',
   'ADMIN', NULL),
  ('Coordenação', 'coordenacao@exemplo.edu.br',
   'a877602a4cdad9bba979c5048ea68074:11ee2857c592e786e4497bda58f34cdd37f5c2ff8f86580f27a0c26b247518af0a1318534f7a361e58d4956a26e33166e1144599d4e8d49b5838dbb59f03b05f',
   'COORDENADOR', NULL)
ON CONFLICT (email) DO UPDATE
  SET nome = EXCLUDED.nome, senha_hash = EXCLUDED.senha_hash, papel = EXCLUDED.papel, aluno_id = EXCLUDED.aluno_id;

-- alunos: o aluno_id vem da matrícula
INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id)
SELECT u.nome, u.email, u.senha_hash, u.papel, a.id
FROM (VALUES
  ('Ana Souza', 'ana.souza@exemplo.edu.br',
   '7e178601d059932ea2ead8dc7738e3b8:be06ab86fd4ce32cec0d43763b5d06169e3862fc3be2b57d9349a724929707269905601e8c77447634249da6a8a3d882404a332148f4be21fb9c9e5bda7beec5',
   'MONITOR', '20230001'),
  ('Carla Mendes', 'carla.mendes@exemplo.edu.br',
   'b19a30e3651614f5844b1dc937d7be9c:d045f02f2c9023f5e084bd9951ea21d8342bb7cdec5b109fb2d14dccdbcd90a87f85efac1cade2f1a5d5ec551f8f9195507cdf8fd0bc730fe29d77c271d58ce5',
   'ALUNO', '20230003'),
  ('Diego Rocha', 'diego.rocha@exemplo.edu.br',
   '3766a751c2b22070bdd73e5f532672ad:fcc78da89b39ed115553671f9a6efbe6369dffcfc491fc2cee63832f89e65c4b2efc2cfca92b829767be7c9756beead33d2415dd9ae6480f5266f3f4463381fd',
   'ALUNO', '20240004')
) AS u (nome, email, senha_hash, papel, matricula)
JOIN aluno a ON a.matricula = u.matricula
ON CONFLICT (email) DO UPDATE
  SET nome = EXCLUDED.nome, senha_hash = EXCLUDED.senha_hash, papel = EXCLUDED.papel, aluno_id = EXCLUDED.aluno_id;

-- o login compara o e-mail sem diferenciar maiúsculas, e o índice impede Ana@x e ana@x ao mesmo tempo (mesmo do 006)
CREATE UNIQUE INDEX IF NOT EXISTS usuario_email_minusculo ON usuario (LOWER(email));

COMMIT;

-- conferência: tem que aparecer 5 linhas (aluno sem matrícula cadastrada não entra, porque o JOIN não acha)
SELECT u.id, u.nome, u.email, u.papel, u.aluno_id, m.id AS monitor_id
FROM usuario u
LEFT JOIN monitor m ON m.aluno_id = u.aluno_id
WHERE u.email IN ('admin@exemplo.edu.br', 'coordenacao@exemplo.edu.br', 'ana.souza@exemplo.edu.br',
                  'carla.mendes@exemplo.edu.br', 'diego.rocha@exemplo.edu.br')
ORDER BY u.id;
