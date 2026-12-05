import { Router } from 'express';
import { listarDisciplinas, listarAlunos } from '../controllers/academico.controller';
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
 */
router.get('/disciplinas', exigirLogin, listarDisciplinas);

/**
 * @openapi
 * /alunos:
 *   get:
 *     summary: Lista os alunos
 *     description: >
 *       Devolve todos os alunos ordenados pelo nome. Sem alunos, devolve uma lista vazia.
 *       Só COORDENADOR (e ADMIN) pode chamar.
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
 *               - id: 2
 *                 nome: Bruno Lima
 *                 matricula: '20230002'
 *                 curso: Análise e Desenvolvimento de Sistemas
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 */
router.get('/alunos', exigirLogin, exigirPapel('COORDENADOR'), listarAlunos);

export default router;