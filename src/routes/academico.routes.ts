import { Router } from 'express';
import {
  listarDisciplinas,
  criarDisciplina,
  atualizarDisciplina,
  removerDisciplina,
  listarAlunos,
} from '../controllers/academico.controller';
import { exigirLogin, exigirPapel } from '../auth';

const router = Router();

/**
 * @openapi
 * /disciplinas:
 *   get:
 *     summary: Lista as disciplinas
 *     description: >
 *       Devolve todas as disciplinas ordenadas pelo código. Sem disciplinas, devolve uma lista vazia.
 *       Qualquer usuário logado pode chamar.
 *     tags: [Acadêmico]
 *     responses:
 *       200:
 *         description: Lista de disciplinas (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Disciplina' }
 *             example:
 *               - id: 1
 *                 codigo: ADS101
 *                 nome: Banco de Dados
 *               - id: 2
 *                 codigo: ADS102
 *                 nome: Programação Orientada a Objetos
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *   post:
 *     summary: Cadastra uma disciplina
 *     description: >
 *       Cria a disciplina com código e nome. Espaços em volta dos textos são ignorados e o código é guardado
 *       em maiúsculas ("ads-105" vira "ADS-105"). O código só aceita letras sem acento e números, com hífen
 *       só entre eles ("ADS-105" sim; "-", "ADS-", "-ADS" e "ADS--105" não), de 1 a 20 caracteres contados
 *       já em maiúsculas, e não pode repetir, sem diferenciar maiúsculas;
 *       o nome pode (duas disciplinas de cursos diferentes podem ter o mesmo nome).
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Acadêmico]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nome]
 *             properties:
 *               codigo:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 20
 *                 pattern: '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$'
 *                 description: Letras sem acento e números, com hífen só entre eles; guardado em maiúsculas.
 *                 example: ADS105
 *               nome: { type: string, minLength: 1, maxLength: 100, example: Engenharia de Software }
 *           example:
 *             codigo: ADS105
 *             nome: Engenharia de Software
 *     responses:
 *       201:
 *         description: Disciplina cadastrada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Disciplina' }
 *             example:
 *               id: 5
 *               codigo: ADS105
 *               nome: Engenharia de Software
 *       400:
 *         description: Corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: codigo
 *                   problema: 'obrigatório, de 1 a 20 caracteres: letras sem acento e números, com hífen só entre eles'
 *                 - campo: nome
 *                   problema: obrigatório, texto de 1 a 100 caracteres
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       409:
 *         description: Já existe uma disciplina com esse código (sem diferenciar maiúsculas).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: DISCIPLINA_JA_CADASTRADA
 *               mensagem: Já existe uma disciplina com esse código.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.get('/disciplinas', exigirLogin, listarDisciplinas);
router.post('/disciplinas', exigirLogin, exigirPapel('COORDENADOR'), criarDisciplina);

/**
 * @openapi
 * /disciplinas/{id}:
 *   put:
 *     summary: Altera o código e o nome de uma disciplina
 *     description: >
 *       Troca o código e o nome, com as mesmas regras do cadastro: espaços em volta ignorados, código em
 *       maiúsculas, letras sem acento e números com hífen só entre eles (de 1 a 20 caracteres). O código não pode ser o de
 *       outra disciplina (sem diferenciar maiúsculas); manter o próprio código vale. Os monitores e as sessões
 *       da disciplina continuam ligados a ela e passam a mostrar o código e o nome novos.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Acadêmico]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da disciplina (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 5 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nome]
 *             properties:
 *               codigo:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 20
 *                 pattern: '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$'
 *                 description: Letras sem acento e números, com hífen só entre eles; guardado em maiúsculas.
 *                 example: ADS105
 *               nome: { type: string, minLength: 1, maxLength: 100, example: Engenharia de Software II }
 *           example:
 *             codigo: ADS105
 *             nome: Engenharia de Software II
 *     responses:
 *       200:
 *         description: Disciplina alterada.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Disciplina' }
 *             example:
 *               id: 5
 *               codigo: ADS105
 *               nome: Engenharia de Software II
 *       400:
 *         description: Id ou corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: codigo
 *                   problema: 'obrigatório, de 1 a 20 caracteres: letras sem acento e números, com hífen só entre eles'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Não existe disciplina com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: DISCIPLINA_NAO_ENCONTRADA
 *               mensagem: Disciplina 99 não encontrada.
 *       409:
 *         description: Outra disciplina já tem esse código (sem diferenciar maiúsculas).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: DISCIPLINA_JA_CADASTRADA
 *               mensagem: Já existe uma disciplina com esse código.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 *   delete:
 *     summary: Exclui uma disciplina
 *     description: >
 *       Apaga a disciplina. Só é possível se nenhum monitor a atende e se ela nunca teve sessão, de nenhum
 *       status (ABERTA, CANCELADA ou CONCLUIDA): o histórico de sessões, inscrições e avaliações não pode ser
 *       apagado. Para os monitores, tire a disciplina deles antes em PUT /monitores/{id}/disciplinas.
 *       Devolve a disciplina apagada. Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Acadêmico]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador da disciplina (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 5 }
 *     responses:
 *       200:
 *         description: Disciplina apagada (devolvida como estava).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Disciplina' }
 *             example:
 *               id: 5
 *               codigo: ADS105
 *               nome: Engenharia de Software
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
 *         description: Não existe disciplina com esse id.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: DISCIPLINA_NAO_ENCONTRADA
 *               mensagem: Disciplina 99 não encontrada.
 *       422:
 *         description: A disciplina é atendida por algum monitor ou tem sessões (de qualquer status).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: DISCIPLINA_EM_USO
 *               mensagem: >-
 *                 A disciplina ADS101 não pode ser excluída porque é atendida por 1 monitor e tem 3 sessões
 *                 registradas (contando as canceladas e as concluídas). Para excluir, tire a disciplina dos
 *                 monitores antes. O histórico de sessões não pode ser apagado.
 */
router.put('/disciplinas/:id', exigirLogin, exigirPapel('COORDENADOR'), atualizarDisciplina);
router.delete('/disciplinas/:id', exigirLogin, exigirPapel('COORDENADOR'), removerDisciplina);

/**
 * @openapi
 * /alunos:
 *   get:
 *     summary: Lista os alunos
 *     description: >
 *       Devolve todos os alunos ordenados pelo nome, cada um com o monitorId (null se não é monitor).
 *       Sem alunos, devolve uma lista vazia. Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Acadêmico]
 *     responses:
 *       200:
 *         description: Lista de alunos (pode ser vazia).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Aluno' }
 *             example:
 *               - id: 1
 *                 nome: Ana Souza
 *                 matricula: '20230001'
 *                 curso: Análise e Desenvolvimento de Sistemas
 *                 monitorId: 1
 *               - id: 4
 *                 nome: Diego Rocha
 *                 matricula: '20240004'
 *                 curso: Análise e Desenvolvimento de Sistemas
 *                 monitorId: null
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 */
router.get('/alunos', exigirLogin, exigirPapel('COORDENADOR'), listarAlunos);

export default router;