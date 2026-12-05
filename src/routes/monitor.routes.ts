import { Router } from 'express';
import { listarMonitores, buscarMonitor, criarMonitor, atualizarMonitor } from '../controllers/monitor.controller';
import { exigirLogin, exigirPapel } from '../auth';

const router = Router();

/**
 * @openapi
 * /monitores:
 *   get:
 *     summary: Lista os monitores
 *     description: >
 *       Devolve os monitores ordenados pelo nome do aluno, cada um com a lista de ids das
 *       disciplinas que atende. Os filtros são opcionais e podem ser combinados.
 *       Sem resultados, devolve uma lista vazia. Qualquer usuário logado pode chamar.
 *     tags: [Monitores]
 *     parameters:
 *       - in: query
 *         name: disciplina
 *         description: Só monitores que atendem esta disciplina (id).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *       - in: query
 *         name: ativo
 *         description: Só monitores ativos (true) ou inativos (false).
 *         schema: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Lista de monitores (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Monitor' }
 *             example:
 *               - id: 1
 *                 alunoId: 1
 *                 nome: Ana Souza
 *                 ativo: true
 *                 disciplinas: [1, 2]
 *               - id: 2
 *                 alunoId: 2
 *                 nome: Bruno Lima
 *                 ativo: true
 *                 disciplinas: [3]
 *       400:
 *         description: Algum filtro tem valor inválido.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: ativo
 *                   problema: deve ser true ou false
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.get('/monitores', exigirLogin, listarMonitores);

/**
 * @openapi
 * /monitores/{id}:
 *   get:
 *     summary: Busca um monitor pelo id
 *     description: >
 *       Devolve o monitor com o nome do aluno e os ids das disciplinas que atende.
 *       Qualquer usuário logado pode chamar.
 *     tags: [Monitores]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do monitor (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     responses:
 *       200:
 *         description: Monitor encontrado.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Monitor' }
 *             example:
 *               id: 1
 *               alunoId: 1
 *               nome: Ana Souza
 *               ativo: true
 *               disciplinas: [1, 2]
 *       400:
 *         description: O id não é um inteiro entre 1 e 2147483647.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - { campo: id, problema: deve ser um inteiro entre 1 e 2147483647 }
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         description: Não existe monitor com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: MONITOR_NAO_ENCONTRADO
 *               mensagem: Monitor 99 não encontrado.
 */
router.get('/monitores/:id', exigirLogin, buscarMonitor);

/**
 * @openapi
 * /monitores:
 *   post:
 *     summary: Cadastra um monitor
 *     description: >
 *       Transforma um aluno em monitor e define as disciplinas que ele atende. O monitor nasce ativo.
 *       O aluno e todas as disciplinas precisam existir, e o aluno não pode já ser monitor.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Monitores]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [alunoId, disciplinaIds]
 *             properties:
 *               alunoId: { type: integer, minimum: 1, maximum: 2147483647, example: 3 }
 *               disciplinaIds:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: integer, minimum: 1, maximum: 2147483647 }
 *                 example: [1, 2]
 *           example:
 *             alunoId: 3
 *             disciplinaIds: [1, 2]
 *     responses:
 *       201:
 *         description: Monitor cadastrado.
 *         headers:
 *           Location:
 *             description: Endereço do monitor criado.
 *             schema: { type: string, example: /monitores/3 }
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Monitor' }
 *             example:
 *               id: 3
 *               alunoId: 3
 *               nome: Carla Mendes
 *               ativo: true
 *               disciplinas: [1, 2]
 *       400:
 *         description: Corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: disciplinaIds
 *                   problema: obrigatório, lista com pelo menos uma disciplina (inteiros entre 1 e 2147483647)
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Aluno ou disciplina não encontrado.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               aluno:
 *                 summary: Aluno inexistente
 *                 value:
 *                   erro: ALUNO_NAO_ENCONTRADO
 *                   mensagem: Aluno 99 não encontrado.
 *               disciplina:
 *                 summary: Disciplina inexistente
 *                 value:
 *                   erro: DISCIPLINA_NAO_ENCONTRADA
 *                   mensagem: Disciplina 99 não encontrada.
 *       409:
 *         description: O aluno já é monitor.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: ALUNO_JA_E_MONITOR
 *               mensagem: O aluno já é monitor.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/monitores', exigirLogin, exigirPapel('COORDENADOR'), criarMonitor);

/**
 * @openapi
 * /monitores/{id}:
 *   put:
 *     summary: Ativa ou desativa um monitor
 *     description: >
 *       Muda o campo ativo do monitor. Monitor inativo não pode criar nem alterar sessões (RN-A).
 *       As sessões ABERTAS de um monitor desativado não são canceladas automaticamente: continuam
 *       existindo, recebendo inscrições e podendo ser canceladas ou concluídas. Assim os alunos já
 *       inscritos não são prejudicados, e o coordenador decide o que fazer com cada sessão.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Monitores]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do monitor (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ativo]
 *             properties:
 *               ativo: { type: boolean, example: false }
 *           example:
 *             ativo: false
 *     responses:
 *       200:
 *         description: Monitor atualizado.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Monitor' }
 *             example:
 *               id: 1
 *               alunoId: 1
 *               nome: Ana Souza
 *               ativo: false
 *               disciplinas: [1, 2]
 *       400:
 *         description: Id ou corpo com formato inválido (ativo precisa ser true ou false).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: ativo
 *                   problema: obrigatório, deve ser true ou false
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Não existe monitor com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: MONITOR_NAO_ENCONTRADO
 *               mensagem: Monitor 99 não encontrado.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.put('/monitores/:id', exigirLogin, exigirPapel('COORDENADOR'), atualizarMonitor);

export default router;