import { Router } from 'express';
import {
  criarInscricao,
  listarInscricoesDaSessao,
  listarInscricoesDoAluno,
  cancelarInscricao,
} from '../controllers/inscricao.controller';
import { exigirLogin, exigirPapel } from '../auth';

const router = Router();

/**
 * @openapi
 * /sessoes/{id}/inscricoes:
 *   post:
 *     summary: Inscreve um aluno em uma sessão
 *     description: >
 *       Cria uma inscrição ATIVA. A sessão precisa estar ABERTA, não pode ter terminado e precisa ter vaga;
 *       o aluno não pode ser o monitor da sessão nem já estar inscrito.
 *       ALUNO e MONITOR (e ADMIN) podem chamar; o aluno logado é quem fica inscrito.
 *     tags: [Inscrições]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               alunoId:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 2147483647
 *                 example: 3
 *                 description: >
 *                   Opcional para ALUNO e MONITOR: se não vier, usa o aluno logado; se vier, precisa ser o próprio.
 *                   Obrigatório para ADMIN.
 *           examples:
 *             alunoLogado:
 *               summary: ALUNO ou MONITOR (usa o aluno do token)
 *               value: {}
 *             admin:
 *               summary: ADMIN (informa o aluno)
 *               value:
 *                 alunoId: 3
 *     responses:
 *       201:
 *         description: Inscrição criada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Inscricao' }
 *             example:
 *               id: 1
 *               sessaoId: 1
 *               alunoId: 3
 *               status: ATIVA
 *               criadaEm: '2026-11-24T15:30:00'
 *       400:
 *         description: Id da sessão ou corpo com formato inválido.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: alunoId
 *                   problema: obrigatório, deve ser um inteiro entre 1 e 2147483647
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Sessão ou aluno não encontrado.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               sessao:
 *                 summary: Sessão inexistente
 *                 value:
 *                   erro: SESSAO_NAO_ENCONTRADA
 *                   mensagem: Sessão não encontrada.
 *               aluno:
 *                 summary: Aluno inexistente
 *                 value:
 *                   erro: ALUNO_NAO_ENCONTRADO
 *                   mensagem: Aluno 99 não encontrado.
 *       409:
 *         description: O aluno já está inscrito ou a sessão não tem mais vagas.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               jaInscrito:
 *                 summary: Aluno já inscrito
 *                 value:
 *                   erro: JA_INSCRITO
 *                   mensagem: O aluno já está inscrito nesta sessão.
 *               semVagas:
 *                 summary: Sem vagas
 *                 value:
 *                   erro: SEM_VAGAS
 *                   mensagem: A sessão não tem mais vagas disponíveis.
 *       422:
 *         description: Regra de negócio violada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               naoAberta:
 *                 summary: Sessão que não está ABERTA
 *                 value:
 *                   erro: SESSAO_NAO_ABERTA
 *                   mensagem: Só é possível se inscrever em sessões com status ABERTA.
 *               jaTerminou:
 *                 summary: Sessão cujo horário de fim já passou
 *                 value:
 *                   erro: SESSAO_JA_TERMINOU
 *                   mensagem: Não é possível se inscrever em uma sessão que já terminou.
 *               monitor:
 *                 summary: Aluno é o monitor da sessão
 *                 value:
 *                   erro: MONITOR_NA_PROPRIA_SESSAO
 *                   mensagem: O monitor da sessão não pode se inscrever nela.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/sessoes/:id/inscricoes', exigirLogin, exigirPapel('ALUNO'), criarInscricao);

/**
 * @openapi
 * /alunos/{id}/inscricoes:
 *   get:
 *     summary: Lista as inscrições de um aluno
 *     description: >
 *       Base da tela "minhas inscrições". Cada inscrição (de qualquer status) vem com a sessão completa
 *       no campo sessao, ordenadas pelo início da sessão. Sem inscrições, devolve uma lista vazia.
 *       ALUNO e MONITOR só podem pedir o próprio id; COORDENADOR (e ADMIN) pode pedir de qualquer aluno.
 *     tags: [Inscrições]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do aluno (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 3 }
 *     responses:
 *       200:
 *         description: Lista de inscrições do aluno (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 allOf:
 *                   - $ref: '#/components/schemas/Inscricao'
 *                   - type: object
 *                     properties:
 *                       sessao: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               - id: 1
 *                 sessaoId: 1
 *                 alunoId: 3
 *                 status: ATIVA
 *                 criadaEm: '2026-11-24T15:30:00'
 *                 sessao:
 *                   id: 1
 *                   monitorId: 1
 *                   monitorNome: Ana Souza
 *                   disciplinaId: 1
 *                   disciplinaNome: Banco de Dados
 *                   inicio: '2026-11-20T14:00:00'
 *                   fim: '2026-11-20T15:30:00'
 *                   duracaoMinutos: 90
 *                   local: Sala 204, Bloco C
 *                   vagas: 10
 *                   vagasDisponiveis: 9
 *                   status: ABERTA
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
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Não existe aluno com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: ALUNO_NAO_ENCONTRADO
 *               mensagem: Aluno 99 não encontrado.
 */
router.get('/alunos/:id/inscricoes', exigirLogin, exigirPapel('ALUNO', 'COORDENADOR'), listarInscricoesDoAluno);

/**
 * @openapi
 * /inscricoes/{id}:
 *   delete:
 *     summary: Cancela uma inscrição
 *     description: >
 *       Não apaga a inscrição: muda o status para CANCELADA e libera a vaga (vagasDisponiveis da sessão sobe 1).
 *       Só funciona se a sessão ainda estiver ABERTA e não tiver passado do horário de fim.
 *       Depois de cancelar, o aluno pode se inscrever de novo.
 *       ALUNO e MONITOR (e ADMIN) podem chamar, e só cancelam as próprias inscrições.
 *     tags: [Inscrições]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da inscrição (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     responses:
 *       200:
 *         description: Inscrição cancelada (devolvida já com status CANCELADA).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Inscricao' }
 *             example:
 *               id: 1
 *               sessaoId: 1
 *               alunoId: 3
 *               status: CANCELADA
 *               criadaEm: '2026-11-24T15:30:00'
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
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Não existe inscrição com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: INSCRICAO_NAO_ENCONTRADA
 *               mensagem: Inscrição não encontrada.
 *       422:
 *         description: A inscrição já está cancelada, a sessão não está ABERTA ou a sessão já terminou.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               jaCancelada:
 *                 summary: Inscrição já cancelada
 *                 value:
 *                   erro: INSCRICAO_JA_CANCELADA
 *                   mensagem: A inscrição já está cancelada.
 *               sessaoNaoAberta:
 *                 summary: Sessão que não está ABERTA
 *                 value:
 *                   erro: SESSAO_NAO_ABERTA
 *                   mensagem: Só é possível cancelar inscrição em sessões com status ABERTA.
 *               jaTerminou:
 *                 summary: Sessão que já passou do horário de fim
 *                 value:
 *                   erro: SESSAO_JA_TERMINOU
 *                   mensagem: Não é possível cancelar a inscrição em uma sessão que já terminou.
 */
router.delete('/inscricoes/:id', exigirLogin, exigirPapel('ALUNO'), cancelarInscricao);

/**
 * @openapi
 * /sessoes/{id}/inscricoes:
 *   get:
 *     summary: Lista os inscritos de uma sessão
 *     description: >
 *       O monitor vê quem vai à sessão: cada inscrição vem com o id, o aluno (id, nome e matrícula) e o status,
 *       ordenadas pelo nome do aluno. O filtro de status é opcional. Sem inscritos, devolve uma lista vazia.
 *       MONITOR vê só as próprias sessões; COORDENADOR (e ADMIN) vê de qualquer sessão.
 *     tags: [Inscrições]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *       - in: query
 *         name: status
 *         description: Só inscrições com este status.
 *         schema: { type: string, enum: [ATIVA, CANCELADA] }
 *     responses:
 *       200:
 *         description: Lista de inscritos (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: integer, example: 1 }
 *                   alunoId: { type: integer, example: 3 }
 *                   nome: { type: string, example: Carla Mendes }
 *                   matricula: { type: string, example: '20230003' }
 *                   status: { type: string, enum: [ATIVA, CANCELADA], example: ATIVA }
 *             example:
 *               - id: 1
 *                 alunoId: 3
 *                 nome: Carla Mendes
 *                 matricula: '20230003'
 *                 status: ATIVA
 *               - id: 2
 *                 alunoId: 4
 *                 nome: Diego Rocha
 *                 matricula: '20240004'
 *                 status: ATIVA
 *       400:
 *         description: O id não é um inteiro entre 1 e 2147483647 ou o filtro de status é inválido.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: status
 *                   problema: deve ser ATIVA ou CANCELADA
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Não existe sessão com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: SESSAO_NAO_ENCONTRADA
 *               mensagem: Sessão não encontrada.
 */
router.get('/sessoes/:id/inscricoes', exigirLogin, exigirPapel('MONITOR', 'COORDENADOR'), listarInscricoesDaSessao);

export default router;