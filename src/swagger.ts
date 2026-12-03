import swaggerJsdoc from 'swagger-jsdoc';

// junta essas infos com os comentários @openapi das rotas
export const especificacao = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API de Monitorias Acadêmicas',
      version: '1.0.0',
      description:
        'API REST da Plataforma de Monitorias Acadêmicas (UCPel - ADS). ' +
        'Módulo Acadêmico (alunos e disciplinas) e Módulo Monitorias (monitores, sessões, inscrições e avaliações). ' +
        'Datas sempre no formato YYYY-MM-DDTHH:MM:SS, sem fuso horário (hora local de Pelotas). ' +
        'Todos os erros seguem o formato do schema Erro. Além dos listados em cada rota: ' +
        'rota inexistente devolve 404 ROTA_NAO_ENCONTRADA, e corpo maior que 100 KB devolve 413 CORPO_MUITO_GRANDE.',
    },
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
            fim: { type: 'string', example: '2026-11-21T15:30:00' },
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
          required: ['monitorId', 'disciplinaId', 'inicio', 'fim', 'local', 'vagas'],
          properties: {
            monitorId: {
              type: 'integer',
              minimum: 1,
              maximum: 2147483647,
              example: 1,
              description: 'No PUT, precisa ser o mesmo monitor da sessão (não pode ser trocado).',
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
            fim: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$',
              example: '2026-11-21T15:30:00',
              description: 'Deve ser maior que inicio.',
            },
            local: { type: 'string', maxLength: 100, example: 'Sala 204, Bloco C' },
            vagas: { type: 'integer', minimum: 1, maximum: 2147483647, example: 10 },
          },
        },
        Erro: {
          type: 'object',
          properties: {
            erro: { type: 'string', example: 'CONFLITO_DE_HORARIO' },
            mensagem: { type: 'string', example: 'O monitor já possui uma sessão entre 14:00 e 15:30 nesta data.' },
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
      },
    },
  },
  apis: ['./src/routes/*.ts'],
});