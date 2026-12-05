-- 006_usuario_aluno.sql: usuário de exemplo com papel ALUNO e e-mail único sem diferenciar maiúsculas
-- rodar uma vez, depois do 005; pode rodar de novo sem erro (não duplica nada)
-- senha do Diego: senha123 (hash gerado com npm run hash-senha -- senha123)
--
-- conferido antes de escrever o script (só leitura):
--   SELECT a.id, a.nome, m.id AS monitor_id FROM aluno a LEFT JOIN monitor m ON m.aluno_id = a.id WHERE a.id = 4;
--     -> Diego Rocha, monitor_id NULL (não é monitor, então loga como ALUNO)
--   SELECT LOWER(email), COUNT(*) FROM usuario GROUP BY LOWER(email) HAVING COUNT(*) > 1;
--     -> nenhuma linha (não há e-mails repetidos ignorando maiúsculas, então o índice pode ser criado)

BEGIN;

-- o Diego (aluno 4) não é monitor, então é o exemplo de usuário ALUNO
INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id) VALUES
  ('Diego Rocha', 'diego.rocha@exemplo.edu.br',
   '3766a751c2b22070bdd73e5f532672ad:fcc78da89b39ed115553671f9a6efbe6369dffcfc491fc2cee63832f89e65c4b2efc2cfca92b829767be7c9756beead33d2415dd9ae6480f5266f3f4463381fd',
   'ALUNO', 4)
ON CONFLICT (email) DO NOTHING;

-- o login compara o e-mail sem diferenciar maiúsculas (LOWER nos dois lados);
-- este índice impede ter "Ana@x" e "ana@x" ao mesmo tempo, que deixaria o login ambíguo
CREATE UNIQUE INDEX IF NOT EXISTS usuario_email_minusculo ON usuario (LOWER(email));

COMMIT;
