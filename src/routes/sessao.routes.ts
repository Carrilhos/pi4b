import { Router } from 'express';
import {
  criarSessao,
  listarSessoes,
  buscarSessao,
  atualizarSessao,
  cancelarSessao,
  concluirSessao,
} from '../controllers/sessao.controller';
import { exigirLogin, exigirPapel } from '../auth';

// a documentação do Swagger fica nos comentários @openapi de cada rota, atualizar junto quando mudar a rota
const router = Router();

/**
 * @openapi
 * /sessoes:
 *   get:
 *     summary: Lista as sessões de monitoria
 *     description: >
 *       Devolve as sessões ordenadas por data de início. Os filtros são opcionais
 *       e podem ser combinados (todos precisam ser atendidos). Sem resultados, devolve uma lista vazia.
 *       Qualquer usuário logado pode chamar.
 *     tags: [Sessões]
 *     parameters:
 *       - in: query
 *         name: disciplina
 *         description: Id da disciplina.
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *       - in: query
 *         name: status
 *         description: Situação da sessão.
 *         schema: { type: string, enum: [ABERTA, CANCELADA, CONCLUIDA] }
 *       - in: query
 *         name: data
 *         description: Dia de início da sessão, no formato YYYY-MM-DD.
 *         schema: { type: string, format: date, example: '2026-11-21' }
 *     responses:
 *       200:
 *         description: Lista de sessões (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               - id: 1
 *                 monitorId: 1
 *                 monitorNome: Ana Souza
 *                 disciplinaId: 1
 *                 disciplinaNome: Banco de Dados
 *                 inicio: '2026-11-20T14:00:00'
 *                 fim: '2026-11-20T15:30:00'
 *                 duracaoMinutos: 90
 *                 local: Sala 204, Bloco C
 *                 vagas: 10
 *                 vagasDisponiveis: 8
 *                 status: ABERTA
 *       400:
 *         description: Algum filtro tem valor inválido.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: status
 *                   problema: deve ser ABERTA, CANCELADA ou CONCLUIDA
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.get('/sessoes', exigirLogin, listarSessoes);

/**
 * @openapi
 * /sessoes:
 *   post:
 *     summary: Cria uma sessão de monitoria
 *     description: >
 *       Cria a sessão com status ABERTA. O corpo traz o início e a duração (duracaoMinutos: 30, 60, 90, 120,
 *       150, 180, 210 ou 240); o fim é calculado (início + duração, pode cair no dia seguinte) e volta na resposta.
 *       O campo fim não é mais aceito no corpo (400). O monitor precisa existir, estar ativo,
 *       atender a disciplina (RN1) e não ter outra sessão no mesmo horário (RN2).
 *       Sessões que apenas se encostam (uma termina quando a outra começa) são permitidas.
 *       Só MONITOR (e ADMIN) pode chamar, e o MONITOR só cria sessões para si mesmo.
 *     tags: [Sessões]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/NovaSessao' }
 *           example:
 *             monitorId: 1
 *             disciplinaId: 1
 *             inicio: '2026-11-21T14:00:00'
 *             duracaoMinutos: 90
 *             local: Sala 204, Bloco C
 *             vagas: 10
 *     responses:
 *       201:
 *         description: Sessão criada.
 *         headers:
 *           Location:
 *             description: Endereço da sessão criada.
 *             schema: { type: string, example: /sessoes/42 }
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               id: 42
 *               monitorId: 1
 *               monitorNome: Ana Souza
 *               disciplinaId: 1
 *               disciplinaNome: Banco de Dados
 *               inicio: '2026-11-21T14:00:00'
 *               fim: '2026-11-21T15:30:00'
 *               duracaoMinutos: 90
 *               local: Sala 204, Bloco C
 *               vagas: 10
 *               vagasDisponiveis: 10
 *               status: ABERTA
 *       400:
 *         description: Corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: duracaoMinutos
 *                   problema: obrigatório, deve ser 30, 60, 90, 120, 150, 180, 210 ou 240 (minutos)
 *                 - campo: local
 *                   problema: obrigatório, texto de 1 a 100 caracteres
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Monitor ou disciplina não encontrado.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               monitor:
 *                 summary: Monitor inexistente
 *                 value:
 *                   erro: MONITOR_NAO_ENCONTRADO
 *                   mensagem: Monitor 99 não encontrado.
 *               disciplina:
 *                 summary: Disciplina inexistente
 *                 value:
 *                   erro: DISCIPLINA_NAO_ENCONTRADA
 *                   mensagem: Disciplina 99 não encontrada.
 *       409:
 *         description: O monitor já tem uma sessão nesse horário (RN2).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: CONFLITO_DE_HORARIO
 *               mensagem: O monitor já possui uma sessão de 21/11/2026 14:00 a 21/11/2026 15:30.
 *       422:
 *         description: Regra de negócio violada (monitor inativo, não atende a disciplina ou início no passado).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               passado:
 *                 summary: Início no passado
 *                 value:
 *                   erro: HORARIO_NO_PASSADO
 *                   mensagem: O início da sessão não pode estar no passado.
 *               naoAtende:
 *                 summary: Monitor não atende a disciplina (RN1)
 *                 value:
 *                   erro: MONITOR_NAO_ATENDE_DISCIPLINA
 *                   mensagem: O monitor não atende esta disciplina.
 *               inativo:
 *                 summary: Monitor inativo
 *                 value:
 *                   erro: MONITOR_INATIVO
 *                   mensagem: O monitor está inativo e não pode criar nem alterar sessões.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/sessoes', exigirLogin, exigirPapel('MONITOR'), criarSessao);

/**
 * @openapi
 * /sessoes/{id}:
 *   get:
 *     summary: Busca uma sessão pelo id
 *     description: >
 *       Devolve a sessão completa. É o endereço indicado no header Location do POST /sessoes.
 *       Qualquer usuário logado pode chamar.
 *     tags: [Sessões]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     responses:
 *       200:
 *         description: Sessão encontrada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               id: 1
 *               monitorId: 1
 *               monitorNome: Ana Souza
 *               disciplinaId: 1
 *               disciplinaNome: Banco de Dados
 *               inicio: '2026-11-20T14:00:00'
 *               fim: '2026-11-20T15:30:00'
 *               duracaoMinutos: 90
 *               local: Sala 204, Bloco C
 *               vagas: 10
 *               vagasDisponiveis: 10
 *               status: ABERTA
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
 *         description: Não existe sessão com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: SESSAO_NAO_ENCONTRADA
 *               mensagem: Sessão não encontrada.
 */
router.get('/sessoes/:id', exigirLogin, buscarSessao);

/**
 * @openapi
 * /sessoes/{id}:
 *   put:
 *     summary: Altera uma sessão de monitoria
 *     description: >
 *       Altera início, duração, local e vagas de uma sessão ABERTA que ainda não terminou, e o novo início não pode
 *       estar no passado. O corpo é o mesmo do POST /sessoes (início e duracaoMinutos, o fim é recalculado; mandar fim dá 400).
 *       Sessões antigas com duração fora da lista precisam receber uma das durações aceitas.
 *       monitorId e disciplinaId precisam ser os da sessão (não podem ser trocados; para isso, cancele e crie outra).
 *       As regras do monitor (ativo, atende a disciplina, sem horário sobreposto) são conferidas de novo;
 *       a própria sessão não conta como conflito. As vagas não podem ficar abaixo do número de inscrições ativas.
 *       Só MONITOR (e ADMIN) pode chamar, e o MONITOR só altera as próprias sessões.
 *       Para o MONITOR, mandar um monitorId diferente do próprio dá 403; o 422 CAMPO_NAO_ALTERAVEL vale
 *       para disciplinaId diferente da sessão e para monitorId diferente enviado pelo ADMIN.
 *     tags: [Sessões]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/NovaSessao' }
 *           example:
 *             monitorId: 1
 *             disciplinaId: 1
 *             inicio: '2026-11-20T16:00:00'
 *             duracaoMinutos: 90
 *             local: Sala 101, Bloco A
 *             vagas: 15
 *     responses:
 *       200:
 *         description: Sessão atualizada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               id: 1
 *               monitorId: 1
 *               monitorNome: Ana Souza
 *               disciplinaId: 1
 *               disciplinaNome: Banco de Dados
 *               inicio: '2026-11-20T16:00:00'
 *               fim: '2026-11-20T17:30:00'
 *               duracaoMinutos: 90
 *               local: Sala 101, Bloco A
 *               vagas: 15
 *               vagasDisponiveis: 13
 *               status: ABERTA
 *       400:
 *         description: Id ou corpo com formato inválido (todos os problemas do corpo são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: fim
 *                   problema: não é mais aceito; informe duracaoMinutos e o fim é calculado
 *                 - campo: vagas
 *                   problema: obrigatório, deve ser um inteiro entre 1 e 2147483647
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
 *       409:
 *         description: O monitor já tem outra sessão nesse horário (RN2).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: CONFLITO_DE_HORARIO
 *               mensagem: O monitor já possui uma sessão de 20/11/2026 16:00 a 20/11/2026 17:30.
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
 *                   mensagem: Só é possível alterar sessões com status ABERTA.
 *               jaTerminou:
 *                 summary: Sessão que já terminou
 *                 value:
 *                   erro: SESSAO_JA_TERMINOU
 *                   mensagem: Não é possível alterar uma sessão que já terminou; conclua-a.
 *               passado:
 *                 summary: Novo início no passado
 *                 value:
 *                   erro: HORARIO_NO_PASSADO
 *                   mensagem: O início da sessão não pode estar no passado.
 *               naoAlteravel:
 *                 summary: Tentou trocar a disciplina (ou o ADMIN tentou trocar o monitor)
 *                 value:
 *                   erro: CAMPO_NAO_ALTERAVEL
 *                   mensagem: O monitor e a disciplina de uma sessão não podem ser alterados. Cancele a sessão e crie outra.
 *               vagas:
 *                 summary: Vagas abaixo das inscrições ativas
 *                 value:
 *                   erro: VAGAS_MENOR_QUE_INSCRITOS
 *                   mensagem: A sessão já tem 5 inscrições ativas; as vagas não podem ser menos que isso.
 *               naoAtende:
 *                 summary: Monitor não atende a disciplina (RN1)
 *                 value:
 *                   erro: MONITOR_NAO_ATENDE_DISCIPLINA
 *                   mensagem: O monitor não atende esta disciplina.
 *               inativo:
 *                 summary: Monitor inativo (RN-A)
 *                 value:
 *                   erro: MONITOR_INATIVO
 *                   mensagem: O monitor está inativo e não pode criar nem alterar sessões.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.put('/sessoes/:id', exigirLogin, exigirPapel('MONITOR'), atualizarSessao);

/**
 * @openapi
 * /sessoes/{id}:
 *   delete:
 *     summary: Cancela uma sessão de monitoria
 *     description: >
 *       Não apaga a sessão: muda o status para CANCELADA. Só sessões ABERTAS que ainda não terminaram
 *       podem ser canceladas (sessão que já passou do horário de fim deve ser concluída em PUT /sessoes/{id}/concluir).
 *       As inscrições continuam no banco e o horário do monitor fica livre para outra sessão.
 *       MONITOR cancela só as próprias sessões; COORDENADOR (e ADMIN) cancela qualquer uma.
 *     tags: [Sessões]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     responses:
 *       200:
 *         description: Sessão cancelada (devolvida já com status CANCELADA).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               id: 1
 *               monitorId: 1
 *               monitorNome: Ana Souza
 *               disciplinaId: 1
 *               disciplinaNome: Banco de Dados
 *               inicio: '2026-11-20T14:00:00'
 *               fim: '2026-11-20T15:30:00'
 *               duracaoMinutos: 90
 *               local: Sala 204, Bloco C
 *               vagas: 10
 *               vagasDisponiveis: 10
 *               status: CANCELADA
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
 *         description: Não existe sessão com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: SESSAO_NAO_ENCONTRADA
 *               mensagem: Sessão não encontrada.
 *       422:
 *         description: A sessão não está ABERTA ou já terminou.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               naoAberta:
 *                 summary: Sessão que não está ABERTA
 *                 value:
 *                   erro: SESSAO_NAO_ABERTA
 *                   mensagem: Só é possível cancelar sessões com status ABERTA.
 *               jaTerminou:
 *                 summary: Sessão que já passou do horário de fim
 *                 value:
 *                   erro: SESSAO_JA_TERMINOU
 *                   mensagem: Não é possível cancelar uma sessão que já terminou; conclua-a.
 */
router.delete('/sessoes/:id', exigirLogin, exigirPapel('MONITOR', 'COORDENADOR'), cancelarSessao);

/**
 * @openapi
 * /sessoes/{id}/concluir:
 *   put:
 *     summary: Conclui uma sessão de monitoria
 *     description: >
 *       Muda o status para CONCLUIDA. Só sessões ABERTAS, e só depois do horário de fim.
 *       A avaliação da sessão depende de ela estar concluída.
 *       MONITOR conclui só as próprias sessões; COORDENADOR (e ADMIN) conclui qualquer uma.
 *     tags: [Sessões]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da sessão (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 1 }
 *     responses:
 *       200:
 *         description: Sessão concluída (devolvida já com status CONCLUIDA).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Sessao' }
 *             example:
 *               id: 1
 *               monitorId: 1
 *               monitorNome: Ana Souza
 *               disciplinaId: 1
 *               disciplinaNome: Banco de Dados
 *               inicio: '2026-11-20T14:00:00'
 *               fim: '2026-11-20T15:30:00'
 *               duracaoMinutos: 90
 *               local: Sala 204, Bloco C
 *               vagas: 10
 *               vagasDisponiveis: 10
 *               status: CONCLUIDA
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
 *         description: Não existe sessão com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: SESSAO_NAO_ENCONTRADA
 *               mensagem: Sessão não encontrada.
 *       422:
 *         description: A sessão não está ABERTA ou ainda não terminou.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               naoAberta:
 *                 summary: Sessão que não está ABERTA
 *                 value:
 *                   erro: SESSAO_NAO_ABERTA
 *                   mensagem: Só é possível concluir sessões com status ABERTA.
 *               naoTerminou:
 *                 summary: Sessão que ainda não terminou
 *                 value:
 *                   erro: SESSAO_NAO_TERMINOU
 *                   mensagem: A sessão só pode ser concluída depois do horário de fim.
 */
router.put('/sessoes/:id/concluir', exigirLogin, exigirPapel('MONITOR', 'COORDENADOR'), concluirSessao);

export default router;