# API de Monitorias Acadêmicas

API REST da Plataforma de Monitorias Acadêmicas (UCPel - ADS), feita em Node.js + TypeScript, Express e PostgreSQL.

## Endpoints

| Método e rota | O que faz |
|---|---|
| `GET /disciplinas` | Lista as disciplinas |
| `GET /alunos` | Lista os alunos |
| `GET /monitores` | Lista os monitores (filtros `disciplina` e `ativo`) |
| `GET /monitores/{id}` | Busca um monitor |
| `POST /monitores` | Cadastra um monitor (aluno + disciplinas que atende) |
| `PUT /monitores/{id}` | Ativa ou desativa um monitor |
| `GET /sessoes` | Lista as sessões (filtros `disciplina`, `status` e `data`) |
| `POST /sessoes` | Cria uma sessão |
| `GET /sessoes/{id}` | Busca uma sessão |
| `PUT /sessoes/{id}` | Altera horário, local e vagas (monitor e disciplina não podem ser trocados) |
| `DELETE /sessoes/{id}` | Cancela a sessão (status `CANCELADA`, nada é apagado) |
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
`400` formato inválido, `404` recurso ou rota inexistente, `409` conflito (horário, já inscrito, sem vagas, já avaliada),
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
```

`PORT` é opcional (o padrão é `3000`). O `.env` **não** deve ser versionado (já está no `.gitignore`).

## Banco de dados

O banco já existe na nuvem, com as tabelas e os dados de exemplo. A API não cria nem altera tabelas.

- `database/schema.sql`: estrutura completa do banco, só como documentação. **Não execute no banco em uso.**
- Scripts para rodar uma vez, nesta ordem, quando uma tabela nova é criada:
  1. `database/002_inscricao.sql` (tabela `inscricao`)
  2. `database/003_avaliacao.sql` (tabela `avaliacao`)

Os dois só têm `CREATE ... IF NOT EXISTS`, então não apagam dados.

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
├── routes/          # URLs + documentação @openapi
├── controllers/     # valida o formato da requisição
├── services/        # regras de negócio
└── repositories/    # SQL
```
