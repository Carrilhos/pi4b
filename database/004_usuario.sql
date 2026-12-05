-- 004_usuario.sql: tabela de usuários (login)
-- JÁ FOI EXECUTADO no banco; fica aqui como documentação.
-- a senha dos usuários de exemplo é senha123
-- senha_hash = "<salt>:<hash>" (scrypt, em hex); para gerar um novo: npm run hash-senha -- minhaSenha

CREATE TABLE IF NOT EXISTS usuario (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome        TEXT NOT NULL,
  email       TEXT NOT NULL,
  senha_hash  TEXT NOT NULL,
  papel       TEXT NOT NULL,
  aluno_id    INTEGER,
  CONSTRAINT usuario_email_key    UNIQUE (email),
  -- um aluno tem no máximo um usuário
  CONSTRAINT usuario_aluno_id_key UNIQUE (aluno_id),
  CONSTRAINT usuario_aluno_id_fkey FOREIGN KEY (aluno_id) REFERENCES aluno(id),
  CONSTRAINT usuario_papel_valido CHECK (papel IN ('ALUNO', 'MONITOR', 'COORDENADOR')),
  -- coordenador não é aluno; os outros papéis precisam apontar para um aluno
  CONSTRAINT usuario_aluno_conforme_papel CHECK (
    (papel = 'COORDENADOR' AND aluno_id IS NULL) OR
    (papel <> 'COORDENADOR' AND aluno_id IS NOT NULL)
  )
);

-- usuários de exemplo (já estão no banco)
-- a Carla está gravada como ALUNO, mas é a monitora 3, então loga como MONITOR
-- (quem é monitor é decidido pela tabela monitor, não pela coluna papel)
INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id) VALUES
  ('Carla Mendes', 'carla.mendes@exemplo.edu.br',
   'b19a30e3651614f5844b1dc937d7be9c:d045f02f2c9023f5e084bd9951ea21d8342bb7cdec5b109fb2d14dccdbcd90a87f85efac1cade2f1a5d5ec551f8f9195507cdf8fd0bc730fe29d77c271d58ce5',
   'ALUNO', 3),
  ('Ana Souza', 'ana.souza@exemplo.edu.br',
   '7e178601d059932ea2ead8dc7738e3b8:be06ab86fd4ce32cec0d43763b5d06169e3862fc3be2b57d9349a724929707269905601e8c77447634249da6a8a3d882404a332148f4be21fb9c9e5bda7beec5',
   'MONITOR', 1),
  ('Coordenação', 'coordenacao@exemplo.edu.br',
   'a877602a4cdad9bba979c5048ea68074:11ee2857c592e786e4497bda58f34cdd37f5c2ff8f86580f27a0c26b247518af0a1318534f7a361e58d4956a26e33166e1144599d4e8d49b5838dbb59f03b05f',
   'COORDENADOR', NULL)
ON CONFLICT (email) DO NOTHING;
