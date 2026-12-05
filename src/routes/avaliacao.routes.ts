import { Router } from 'express';
import { criarAvaliacao, relatorioDeAvaliacoes } from '../controllers/avaliacao.controller';
import { exigirLogin, exigirPapel } from '../auth';

const router = Router();

/**
 * @openapi
 * /inscricoes/{id}/avaliacao:
 *   post:
 *     summary: Registra a avaliação de uma sessão
 *     description: >
 *       O aluno avalia uma sessão em que estava inscrito, com uma nota de 1 a 5 e um comentário opcional.
 *       A inscrição precisa estar ATIVA, a sessão precisa estar CONCLUIDA e cada inscrição só pode ser avaliada uma vez.
 *       ALUNO e MONITOR podem chamar, e só avaliam as próprias inscrições.
 *       Ninguém avalia em nome de outro aluno: nem COORDENADOR, nem ADMIN (o ADMIN recebe 403 aqui).
 *     tags: [Avaliações]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da inscrição (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nota]
 *             properties:
 *               nota: { type: integer, minimum: 1, maximum: 5, example: 5 }
 *               comentario: { type: string, maxLength: 500, example: Explicou muito bem os joins. }
 *           example:
 *             nota: 5
 *             comentario: Explicou muito bem os joins.
 *     responses:
 *       201:
 *         description: Avaliação registrada.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id: { type: integer, example: 1 }
 *                 inscricaoId: { type: integer, example: 1 }
 *                 nota: { type: integer, example: 5 }
 *                 comentario: { type: string, nullable: true, example: Explicou muito bem os joins. }
 *                 criadaEm: { type: string, example: '2026-11-30T19:00:00' }
 *             example:
 *               id: 1
 *               inscricaoId: 1
 *               nota: 5
 *               comentario: Explicou muito bem os joins.
 *               criadaEm: '2026-11-30T19:00:00'
 *       400:
 *         description: Id ou corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: nota
 *                   problema: obrigatório, deve ser um inteiro de 1 a 5
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         description: >
 *           O papel não pode usar esta rota (COORDENADOR), ou a inscrição não é do aluno logado.
 *           O ADMIN também recebe 403, porque não é aluno.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: SEM_PERMISSAO
 *               mensagem: Seu usuário não tem permissão para esta operação.
 *       404:
 *         description: Não existe inscrição com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: INSCRICAO_NAO_ENCONTRADA
 *               mensagem: Inscrição não encontrada.
 *       409:
 *         description: A inscrição já foi avaliada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: JA_AVALIADA
 *               mensagem: Esta inscrição já foi avaliada.
 *       422:
 *         description: Inscrição cancelada ou sessão que ainda não está CONCLUIDA.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               inscricaoCancelada:
 *                 summary: Inscrição cancelada
 *                 value:
 *                   erro: INSCRICAO_JA_CANCELADA
 *                   mensagem: Uma inscrição cancelada não pode ser avaliada.
 *               sessaoNaoConcluida:
 *                 summary: Sessão que não está CONCLUIDA
 *                 value:
 *                   erro: SESSAO_NAO_CONCLUIDA
 *                   mensagem: Só é possível avaliar sessões com status CONCLUIDA.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/inscricoes/:id/avaliacao', exigirLogin, exigirPapel('ALUNO'), criarAvaliacao);

/**
 * @openapi
 * /relatorios/avaliacoes:
 *   get:
 *     summary: Relatório de avaliações por monitor e disciplina
 *     description: >
 *       Dá à coordenação a média (uma casa decimal) e a quantidade de avaliações de cada monitor em cada disciplina,
 *       ordenadas pelo nome do monitor. Sem avaliações, devolve uma lista vazia.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Avaliações]
 *     responses:
 *       200:
 *         description: Relatório (pode ser vazio).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   monitorId: { type: integer, example: 1 }
 *                   monitorNome: { type: string, example: Ana Souza }
 *                   disciplinaId: { type: integer, example: 1 }
 *                   disciplinaNome: { type: string, example: Banco de Dados }
 *                   media: { type: number, format: float, example: 4.5 }
 *                   quantidade: { type: integer, example: 2 }
 *             example:
 *               - monitorId: 1
 *                 monitorNome: Ana Souza
 *                 disciplinaId: 1
 *                 disciplinaNome: Banco de Dados
 *                 media: 4.5
 *                 quantidade: 2
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 */
router.get('/relatorios/avaliacoes', exigirLogin, exigirPapel('COORDENADOR'), relatorioDeAvaliacoes);

export default router;