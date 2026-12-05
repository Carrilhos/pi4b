# API de Monitorias Acadêmicas

API REST da Plataforma de Monitorias Acadêmicas (UCPel - ADS), feita em Node.js + TypeScript, Express e PostgreSQL.

## Endpoints

| Método e rota | O que faz |
|---|---|
| `POST /login` | Confere e-mail e senha e devolve o token de acesso |
| `GET /disciplinas` | Lista as disciplinas |
| `GET /alunos` | Lista os alunos |
| `GET /monitores` | Lista os monitores (filtros `disciplina` e `ativo`) |
| `GET /monitores/{id}` | Busca um monitor |
| `POST /monitores` | Cadastra um monitor (aluno + disciplinas que atende) |
| `PUT /monitores/{id}` | Ativa ou desativa um monitor |
| `GET /sessoes` | Lista as sessões (filtros `disciplina`, `status` e `data`) |
| `POST /sessoes` | Cria uma sessão (início não pode estar no passado) |
| `GET /sessoes/{id}` | Busca uma sessão |
| `PUT /sessoes/{id}` | Altera horário, local e vagas de sessão que ainda não terminou (monitor e disciplina não podem ser trocados; novo início não pode estar no passado) |
| `DELETE /sessoes/{id}` | Cancela a sessão (status `CANCELADA`, nada é apagado; só antes do horário de fim) |
| `PUT /sessoes/{id}/concluir` | Conclui a sessão (só depois do horário de fim) |
| `POST /sessoes/{id}/inscricoes` | Inscreve um aluno (sessão aberta, que ainda não terminou e com vaga) |
| `GET /sessoes/{id}/inscricoes` | Lista os inscritos da sessão |
| `GET /alunos/{id}/inscricoes` | Lista as inscrições de um aluno, com a sessão |
| `DELETE /inscricoes/{id}` | Cancela uma inscrição e libera a vaga |
| `POST /inscricoes/{id}/avaliacao` | Avalia uma sessão concluída (nota de 1 a 5) |
| `GET /relatorios/avaliacoes` | Média e quantidade de avaliações por monitor e disciplina |

No objeto `Sessao`, `vagasDisponiveis` é `vagas` menos as inscrições ativas.
Os horários são a hora local de Pelotas, no formato `YYYY-MM-DDTHH:MM:SS`, sem fuso.

Todos os erros vêm em JSON no formato `{ "erro": "...", "mensagem": "..." }` (o `400` traz também `detalhes`):
`400` formato inválido, `401` não autenticado ou login inválido, `403` sem permissão, `404` recurso ou rota inexistente, `409` conflito (horário, já inscrito, sem vagas, já avaliada),
`413` corpo maior que 100 KB, `422` regra de negócio violada e `500` erro interno (sem detalhes).

## Requisitos

- Node.js 20 ou superior
- Acesso ao banco PostgreSQL na nuvem (já criado, com tabelas e dados de exemplo)

## Instalação

```bash
npm install
```

## Configuração do `.env`

Copie o `.env.example` para `.env` e preencha com os dados do banco:

```
DATABASE_URL=postgresql://usuario:senha@host:5432/banco
PORT=3000
JWT_SECRET=um-texto-aleatorio-e-longo
```

`PORT` é opcional (o padrão é `3000`). `JWT_SECRET` é obrigatório: é o segredo que assina os tokens do login,
e sem ele a API não sobe. Para gerar um: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

O `.env` **não** deve ser versionado (já está no `.gitignore`).

## Banco de dados

O banco já existe na nuvem, com as tabelas e os dados de exemplo. A API não cria nem altera tabelas.

- `database/schema.sql`: estrutura completa do banco, só como documentação. **Não execute no banco em uso.**
- Scripts para rodar uma vez, nesta ordem, quando uma tabela nova é criada:
  1. `database/002_inscricao.sql` (tabela `inscricao`)
  2. `database/003_avaliacao.sql` (tabela `avaliacao`)
  3. `database/004_usuario.sql` (tabela `usuario` e os usuários de exemplo; **já executado** no banco)
  4. `database/005_usuario_admin.sql` (papel `ADMIN` e o usuário administrador)
  5. `database/006_usuario_aluno.sql` (usuário de exemplo `ALUNO` e índice que impede e-mail repetido sem diferenciar maiúsculas)

Nenhum deles apaga dados: o 002 e o 003 só têm `CREATE ... IF NOT EXISTS`, e o 004, o 005 e o 006 usam
`ON CONFLICT DO NOTHING` (o 005 só troca os `CHECK` da tabela `usuario`; o 006 cria o índice com `IF NOT EXISTS`).

- `database/usuarios_teste.sql`: cria ou restaura os 5 usuários usados na coleção do Insomnia (admin, coordenação,
  Ana, Carla e Diego, todos com `senha123`). Pode rodar quantas vezes quiser, por exemplo depois de limpar o banco:
  ele busca o aluno pela matrícula e, se o e-mail já existe, volta o usuário para os valores de teste. Precisa do
  004 e do 005 já rodados (e dos alunos de exemplo cadastrados). Substitui o 006.
O 005 e o 006 rodam dentro de `BEGIN; ... COMMIT;` (se algo falhar, nada fica pela metade). Todos podem ser rodados de novo sem erro.

Para cadastrar um usuário com outra senha, gere o `senha_hash` com `npm run hash-senha -- minhaSenha` e use no `INSERT`.
Cadastre os e-mails sempre em minúsculas: o login não diferencia maiúsculas, e o índice `usuario_email_minusculo`
(do 006) não deixa existir `Ana@x` e `ana@x` ao mesmo tempo.

## Autenticação e papéis

O login devolve um token **JWT**. A biblioteca `jsonwebtoken` foi adicionada para assinar e conferir o token
sem precisar de uma tabela de sessões no banco: a API confere a assinatura com o `JWT_SECRET` e sabe qual é o usuário.

1. Faça `POST /login` com `{ "email": "...", "senha": "..." }`. A resposta traz `token` e `usuario` (`id`, `nome`, `papel`, `alunoId`, `monitorId`).
2. Envie o token nas outras requisições no header `Authorization: Bearer <token>` (no Swagger, botão **Authorize**).
   O `Bearer` pode vir em maiúsculas ou minúsculas.
3. O token vale por **8 horas**. Depois disso, ou com token inválido, a API responde `401 NAO_AUTENTICADO`.

A cada requisição, a API pega o `id` do token e relê o usuário no banco (com a mesma consulta do login): o papel,
o `alunoId` e o `monitorId` que valem são os do banco naquele momento, não os que estavam no token. Assim, quem virou
monitor (ou deixou de ser) depois do login já é tratado do jeito novo. Se o usuário não existe mais, a resposta é
`401 NAO_AUTENTICADO` ("Usuário não encontrado. Faça login novamente.").

Limitações: trocar a senha não invalida os tokens já emitidos (eles continuam valendo até vencer, em 8 horas), e não há
logout no servidor (para "sair", o cliente descarta o token).

E-mail inexistente e senha errada dão a mesma resposta (`401 LOGIN_INVALIDO`, "E-mail ou senha inválidos."),
para não revelar quais e-mails existem. As senhas ficam no banco só como hash (scrypt com salt).

**Papéis:** `ALUNO`, `MONITOR`, `COORDENADOR` e `ADMIN`.

- Quem é `MONITOR` é decidido pela tabela `monitor`, não pela coluna `papel`: se o aluno do usuário tem
  cadastro de monitor (ativo ou não), ele entra como `MONITOR`, com o `monitorId` (no login e a cada requisição). A coluna `papel` serve
  para separar aluno de `COORDENADOR`/`ADMIN`. Monitor inativo continua `MONITOR` (mas não pode criar nem alterar sessões).
- O `MONITOR` pode tudo que o `ALUNO` pode (um monitor é um aluno).
- O `ADMIN` pode chamar todas as rotas e não precisa ser "dono" do recurso, mas as regras de negócio valem para ele também.
  Como não é aluno nem monitor, ele informa `alunoId`/`monitorId` no corpo quando a rota precisa saber "para quem".

**Usuários de exemplo** (todos com a senha `senha123`):

| E-mail | Papel no login |
|---|---|
| `ana.souza@exemplo.edu.br` | `MONITOR` (aluna 1, monitora 1) |
| `carla.mendes@exemplo.edu.br` | `MONITOR` (aluna 3, monitora 3) |
| `coordenacao@exemplo.edu.br` | `COORDENADOR` |
| `admin@exemplo.edu.br` | `ADMIN` (depois de rodar o `005_usuario_admin.sql`) |
| `diego.rocha@exemplo.edu.br` | `ALUNO` (aluno 4; depois de rodar o `006_usuario_aluno.sql`) |

A Carla está gravada na tabela `usuario` com papel `ALUNO`, mas entra como `MONITOR` porque é a monitora 3.

**Permissões** (o `ADMIN` pode tudo):

| Rota | ALUNO | MONITOR | COORDENADOR |
|---|---|---|---|
| POST /login | público | público | público |
| GET /disciplinas, GET /monitores, GET /monitores/{id}, GET /sessoes, GET /sessoes/{id} | sim | sim | sim |
| GET /alunos | não | não | sim |
| POST /monitores, PUT /monitores/{id} | não | não | sim |
| POST /sessoes | não | só para si mesmo | não |
| PUT /sessoes/{id} | não | só as próprias | não |
| PUT /sessoes/{id}/concluir, DELETE /sessoes/{id} | não | só as próprias | qualquer |
| GET /sessoes/{id}/inscricoes | não | só as próprias sessões | qualquer |
| POST /sessoes/{id}/inscricoes | como o aluno logado | como o aluno logado | não |
| GET /alunos/{id}/inscricoes | só o próprio | só o próprio | qualquer |
| DELETE /inscricoes/{id} | só as próprias | só as próprias | não |
| POST /inscricoes/{id}/avaliacao | só as próprias | só as próprias | não (nem o `ADMIN`) |
| GET /relatorios/avaliacoes | não | não | sim |

O `ADMIN` não avalia em nome de alunos: em `POST /inscricoes/{id}/avaliacao` só o aluno da inscrição avalia, e o
`ADMIN` (que não é aluno) recebe `403 SEM_PERMISSAO`.

Sessão `ABERTA` que já passou do horário de fim não pode ser cancelada (`422 SESSAO_JA_TERMINOU`, "Não é possível
cancelar uma sessão que já terminou; conclua-a."): ela aconteceu, então o certo é concluí-la em `PUT /sessoes/{id}/concluir`.
Pelo mesmo motivo ela também não pode ser alterada (`PUT /sessoes/{id}` → `422 SESSAO_JA_TERMINOU`).

Em `POST /sessoes` e `PUT /sessoes/{id}`, o início não pode estar no passado (`422 HORARIO_NO_PASSADO`), comparando
com a hora de Pelotas. Sem isso, daria para criar ou mover uma sessão para o passado e concluí-la na hora, registrando
uma monitoria que não aconteceu.

A documentação (`/docs` e `/docs.json`) continua pública.

**"Para quem" no corpo:** em `POST /sessoes` e `PUT /sessoes/{id}`, o `MONITOR` pode omitir o `monitorId` (vale o
monitor logado); em `POST /sessoes/{id}/inscricoes`, o `ALUNO`/`MONITOR` pode omitir o `alunoId` (vale o aluno logado).
Se mandar o id de outra pessoa, recebe `403 SEM_PERMISSAO`. O `ADMIN` precisa informar o id (senão, `400`).
Cancelar e avaliar inscrição não recebem `alunoId`: o dono é o aluno da inscrição.

A ordem das respostas é: `401` (sem token) → `403` (papel) → `400` (formato) → depois depende de onde está o id:

- **id no caminho** (ex.: `/sessoes/{id}`, `/inscricoes/{id}`): `404` (não existe) → `403` (não é o dono) → `422`/`409`.
  Primeiro é preciso buscar o recurso para saber quem é o dono.
- **id no corpo** (`monitorId` em `POST /sessoes` e `PUT /sessoes/{id}`, `alunoId` em `POST /sessoes/{id}/inscricoes`): o `403` vem antes
  do `404`, porque dá para comparar com o usuário logado sem ir ao banco. Ex.: um `MONITOR` mandando `monitorId: 99`
  recebe `403`, não `404`.
- **`GET /alunos/{id}/inscricoes`**: `ALUNO`/`MONITOR` pedindo outro id recebe `403` direto, mesmo que o aluno não exista.

## Como rodar

```bash
npm run dev     # modo desenvolvimento (reinicia ao salvar)
npm start       # modo normal
```

A API sobe em `http://localhost:3000`.

## Documentação (Swagger)

- Interface interativa: `http://localhost:3000/docs` (use *Try it out* para testar)
- Especificação em JSON: `http://localhost:3000/docs.json`

## Estrutura

```
src/
├── server.ts        # carrega o .env e sobe o servidor
├── app.ts           # monta o Express: json, rotas, swagger, erros
├── db.ts            # conexão (Pool) com o PostgreSQL
├── swagger.ts       # configuração do Swagger
├── erros.ts         # ErroNegocio e o middleware tratarErros
├── auth.ts          # token JWT, middlewares exigirLogin/exigirPapel e checagens de dono
├── senha.ts         # hash e conferência de senha (scrypt)
├── scripts/         # gerar-hash.ts (npm run hash-senha)
├── routes/          # URLs + documentação @openapi
├── controllers/     # valida o formato da requisição
├── services/        # regras de negócio
└── repositories/    # SQL
```
