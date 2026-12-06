import swaggerJsdoc from 'swagger-jsdoc';

// junta essas infos com os comentários @openapi das rotas
export const especificacao = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API de Monitorias Acadêmicas',
      version: '2.0.0',
      description:
        'API REST da Plataforma de Monitorias Acadêmicas (UCPel - ADS). ' +
        'Módulo Acadêmico (alunos e disciplinas) e Módulo Monitorias (monitores, sessões, inscrições e avaliações). ' +
        'Datas sempre no formato YYYY-MM-DDTHH:MM:SS, sem fuso horário (hora local de Pelotas). ' +
        'Todos os erros seguem o formato do schema Erro. Além dos listados em cada rota: ' +
        'rota inexistente devolve 404 ROTA_NAO_ENCONTRADA, e corpo maior que 100 KB devolve 413 CORPO_MUITO_GRANDE.',
    },
    // todas as rotas pedem o token, menos as que dizem security: [] (o POST /login)
    security: [{ bearerAuth: [] }],
    // schemas usados nas rotas via $ref
    components: {
      schemas: {
        Sessao: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 42 },
            monitorId: { type: 'integer', example: 1 },
            monitorNome: { type: 'string', example: 'Ana Souza' },
            disciplinaId: { type: 'integer', example: 1 },
            disciplinaNome: { type: 'string', example: 'Banco de Dados' },
            inicio: { type: 'string', example: '2026-11-21T14:00:00' },
            fim: { type: 'string', example: '2026-11-21T15:30:00', description: 'inicio + duracaoMinutos.' },
            duracaoMinutos: {
              type: 'integer',
              example: 90,
              description:
                'fim - inicio, em minutos. Sessões criadas antes da lista fixa de durações podem ter outro valor.',
            },
            local: { type: 'string', example: 'Sala 204, Bloco C' },
            vagas: { type: 'integer', example: 10 },
            vagasDisponiveis: {
              type: 'integer',
              example: 8,
              description: 'Vagas menos as inscrições ATIVAS da sessão.',
            },
            status: { type: 'string', enum: ['ABERTA', 'CANCELADA', 'CONCLUIDA'], example: 'ABERTA' },
          },
        },
        NovaSessao: {
          type: 'object',
          required: ['disciplinaId', 'inicio', 'duracaoMinutos', 'local', 'vagas'],
          properties: {
            monitorId: {
              type: 'integer',
              minimum: 1,
              maximum: 2147483647,
              example: 1,
              description:
                'Opcional para MONITOR: se não vier, usa o monitor logado; se vier, precisa ser o próprio. ' +
                'Obrigatório para ADMIN. No PUT, precisa ser o mesmo monitor da sessão (não pode ser trocado).',
            },
            disciplinaId: {
              type: 'integer',
              minimum: 1,
              maximum: 2147483647,
              example: 1,
              description: 'No PUT, precisa ser a mesma disciplina da sessão (não pode ser trocada).',
            },
            inicio: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$',
              example: '2026-11-21T14:00:00',
              description: 'Sem fuso horário e sem milissegundos.',
            },
            duracaoMinutos: {
              type: 'integer',
              enum: [30, 60, 90, 120, 150, 180, 210, 240],
              example: 90,
              description:
                'Duração da sessão, de 30 min a 4 h, de meia em meia hora. O fim é calculado (inicio + duração). ' +
                'O campo fim não é mais aceito no corpo: mandar fim dá 400.',
            },
            local: { type: 'string', maxLength: 100, example: 'Sala 204, Bloco C' },
            vagas: { type: 'integer', minimum: 1, maximum: 2147483647, example: 10 },
          },
        },
        Erro: {
          type: 'object',
          properties: {
            erro: { type: 'string', example: 'CONFLITO_DE_HORARIO' },
            mensagem: { type: 'string', example: 'O monitor já possui uma sessão de 21/11/2026 14:00 a 21/11/2026 15:30.' },
            detalhes: {
              type: 'array',
              description: 'Presente apenas nos erros 400.',
              items: {
                type: 'object',
                properties: {
                  campo: { type: 'string', example: 'vagas' },
                  problema: { type: 'string', example: 'deve ser um inteiro entre 1 e 2147483647' },
                },
              },
            },
          },
        },
        Inscricao: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            sessaoId: { type: 'integer', example: 1 },
            alunoId: { type: 'integer', example: 3 },
            status: { type: 'string', enum: ['ATIVA', 'CANCELADA'], example: 'ATIVA' },
            criadaEm: { type: 'string', example: '2026-11-24T15:30:00' },
          },
        },
        Disciplina: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            codigo: { type: 'string', example: 'ADS101' },
            nome: { type: 'string', example: 'Banco de Dados' },
          },
        },
        Aluno: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            nome: { type: 'string', example: 'Ana Souza' },
            matricula: { type: 'string', example: '20230001' },
            curso: { type: 'string', example: 'Análise e Desenvolvimento de Sistemas' },
            monitorId: {
              type: 'integer',
              nullable: true,
              example: 1,
              description: 'Id do cadastro de monitor do aluno; null se ele não é monitor.',
            },
          },
        },
        Monitor: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            alunoId: { type: 'integer', example: 1 },
            nome: { type: 'string', example: 'Ana Souza' },
            ativo: { type: 'boolean', example: true },
            disciplinas: { type: 'array', items: { type: 'integer' }, example: [1, 2] },
          },
        },
      },
      // respostas repetidas em várias rotas
      responses: {
        CorpoMuitoGrande: {
          description: 'O corpo da requisição passou do limite de 100 KB.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Erro' },
              example: {
                erro: 'CORPO_MUITO_GRANDE',
                mensagem: 'O corpo da requisição passou do limite de 100 KB.',
              },
            },
          },
        },
        NaoAutenticado: {
          description: 'Token ausente, inválido ou expirado, ou o usuário do token não existe mais. Faça login em POST /login.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Erro' },
              examples: {
                semToken: {
                  summary: 'Sem o header Authorization',
                  value: {
                    erro: 'NAO_AUTENTICADO',
                    mensagem:
                      'Token não informado. Faça login em POST /login e envie o header Authorization: Bearer <token>.',
                  },
                },
                formatoInvalido: {
                  summary: 'Header Authorization sem o formato Bearer <token>',
                  value: {
                    erro: 'NAO_AUTENTICADO',
                    mensagem: 'O header Authorization deve estar no formato: Bearer <token>.',
                  },
                },
                tokenInvalido: {
                  summary: 'Token inválido ou expirado',
                  value: {
                    erro: 'NAO_AUTENTICADO',
                    mensagem: 'Token inválido ou expirado. Faça login novamente.',
                  },
                },
                usuarioNaoEncontrado: {
                  summary: 'Token válido, mas o usuário não existe mais no banco',
                  value: {
                    erro: 'NAO_AUTENTICADO',
                    mensagem: 'Usuário não encontrado. Faça login novamente.',
                  },
                },
              },
            },
          },
        },
        SemPermissao: {
          description: 'O papel do usuário logado não pode usar esta rota, ou o recurso é de outro usuário.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Erro' },
              example: {
                erro: 'SEM_PERMISSAO',
                mensagem: 'Seu usuário não tem permissão para esta operação.',
              },
            },
          },
        },
      },
      // token do POST /login; aparece no botão Authorize do Swagger
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
});