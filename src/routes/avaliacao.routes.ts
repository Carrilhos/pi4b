import { Router } from 'express';
import { criarAvaliacao, relatorioDeAvaliacoes } from '../controllers/avaliacao.controller';

// Liga cada URL à função do controller.
// A documentação do Swagger fica no comentário @openapi logo acima de cada rota:
// ao alterar uma rota, atualize o comentário dela na mesma alteração.
const router = Router();

/**
 * @openapi
 * /inscricoes/{id}/avaliacao:
 *   post:
 *     summary: Registra a avaliação de uma sessão
 *     description: >
 *       O aluno avalia uma sessão em que estava inscrito, com uma nota de 1 a 5 e um comentário opcional.
 *       A inscrição precisa estar ATIVA, a sessão precisa estar CONCLUIDA e cada inscrição só pode ser avaliada uma vez.
 *     tags: [Avaliações]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da inscrição (inteiro positivo).
 *         schema: { type: integer, minimum: 1, example: 1 }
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
 */
router.post('/inscricoes/:id/avaliacao', criarAvaliacao);

/**
 * @openapi
 * /relatorios/avaliacoes:
 *   get:
 *     summary: Relatório de avaliações por monitor e disciplina
 *     description: >
 *       Dá à coordenação a média (uma casa decimal) e a quantidade de avaliações de cada monitor em cada disciplina,
 *       ordenadas pelo nome do monitor. Sem avaliações, devolve uma lista vazia.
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
 */
router.get('/relatorios/avaliacoes', relatorioDeAvaliacoes);

export default router;