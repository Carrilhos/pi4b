import { Router } from 'express';
import { criarAluno, tornarMonitor, voltarASerAluno } from '../controllers/aluno.controller';
import { exigirLogin, exigirPapel } from '../auth';

// cadastro de alunos e troca entre aluno e monitor (o GET /alunos fica em academico.routes.ts)
const router = Router();

/**
 * @openapi
 * /alunos:
 *   post:
 *     summary: Cadastra um aluno (ou monitor) com o login dele
 *     description: >
 *       Cria o aluno e o usuário de login dele (papel ALUNO, com a senha guardada como hash), tudo de uma vez:
 *       se algo falhar, nada é gravado. Com monitor = true, o aluno já nasce também como monitor, ativo e
 *       sem disciplinas (as disciplinas são vinculadas depois); no login ele entra como MONITOR.
 *       O e-mail não pode repetir (sem diferenciar maiúsculas, contando também os usuários da coordenação e
 *       do admin) e é guardado em minúsculas. A matrícula também não pode repetir.
 *       Espaços em volta dos textos são ignorados; a senha vai do jeito que veio.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Acadêmico]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, email, matricula, curso, senha]
 *             properties:
 *               nome: { type: string, maxLength: 100, example: Eduarda Prado }
 *               email: { type: string, maxLength: 254, example: eduarda.prado@exemplo.edu.br }
 *               matricula: { type: string, maxLength: 20, example: '20250005' }
 *               curso: { type: string, maxLength: 100, example: Análise e Desenvolvimento de Sistemas }
 *               senha: { type: string, minLength: 6, maxLength: 200, example: senha123 }
 *               monitor:
 *                 type: boolean
 *                 default: false
 *                 example: false
 *                 description: true = cadastra também como monitor (ativo, sem disciplinas).
 *           example:
 *             nome: Eduarda Prado
 *             email: eduarda.prado@exemplo.edu.br
 *             matricula: '20250005'
 *             curso: Análise e Desenvolvimento de Sistemas
 *             senha: senha123
 *             monitor: false
 *     responses:
 *       201:
 *         description: Aluno cadastrado (monitorId vem preenchido se foi cadastrado como monitor).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Aluno' }
 *             example:
 *               id: 5
 *               nome: Eduarda Prado
 *               matricula: '20250005'
 *               curso: Análise e Desenvolvimento de Sistemas
 *               monitorId: null
 *       400:
 *         description: Corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: email
 *                   problema: deve ser um e-mail válido, como nome@exemplo.edu.br
 *                 - campo: senha
 *                   problema: obrigatório, texto de 6 a 200 caracteres
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       409:
 *         description: E-mail ou matrícula já cadastrados.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               email:
 *                 summary: E-mail repetido
 *                 value:
 *                   erro: EMAIL_JA_CADASTRADO
 *                   mensagem: Já existe um cadastro com esse e-mail.
 *               matricula:
 *                 summary: Matrícula repetida
 *                 value:
 *                   erro: MATRICULA_JA_CADASTRADA
 *                   mensagem: Já existe um aluno com essa matrícula.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/alunos', exigirLogin, exigirPapel('COORDENADOR'), criarAluno);

/**
 * @openapi
 * /alunos/{id}/monitor:
 *   post:
 *     summary: Torna um aluno monitor
 *     description: >
 *       Cria o cadastro de monitor do aluno, ativo e sem disciplinas (as disciplinas são vinculadas depois).
 *       Não tem corpo. A partir da próxima requisição, o usuário do aluno (se tiver) já é tratado como MONITOR.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Monitores]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do aluno (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 4 }
 *     responses:
 *       201:
 *         description: Monitor criado.
 *         headers:
 *           Location:
 *             description: Endereço do monitor criado.
 *             schema: { type: string, example: /monitores/6 }
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Monitor' }
 *             example:
 *               id: 6
 *               alunoId: 4
 *               nome: Diego Rocha
 *               ativo: true
 *               disciplinas: []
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
 *       409:
 *         description: O aluno já é monitor.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: ALUNO_JA_E_MONITOR
 *               mensagem: O aluno já é monitor.
 *   delete:
 *     summary: Faz um monitor voltar a ser só aluno
 *     description: >
 *       Apaga o cadastro de monitor do aluno e as disciplinas que ele atendia (o aluno e o login continuam).
 *       Só é possível se o monitor nunca teve sessão, de nenhum status (ABERTA, CANCELADA ou CONCLUIDA):
 *       as sessões, inscrições e avaliações dependem dele e o histórico não pode ser apagado. Nesse caso,
 *       o caminho é desativar o monitor em PUT /monitores/{id}.
 *       A partir da próxima requisição, o usuário do aluno (se tiver) já é tratado como ALUNO.
 *       Só COORDENADOR (e ADMIN) pode chamar.
 *     tags: [Monitores]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do aluno (inteiro entre 1 e 2147483647).
 *         schema: { type: integer, minimum: 1, maximum: 2147483647, example: 4 }
 *     responses:
 *       200:
 *         description: Monitor apagado; devolve o aluno, agora com monitorId null.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Aluno' }
 *             example:
 *               id: 4
 *               nome: Diego Rocha
 *               matricula: '20240004'
 *               curso: Análise e Desenvolvimento de Sistemas
 *               monitorId: null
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
 *         description: O aluno não existe ou não é monitor.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             examples:
 *               aluno:
 *                 summary: Aluno inexistente
 *                 value:
 *                   erro: ALUNO_NAO_ENCONTRADO
 *                   mensagem: Aluno 99 não encontrado.
 *               naoMonitor:
 *                 summary: O aluno não é monitor
 *                 value:
 *                   erro: ALUNO_NAO_E_MONITOR
 *                   mensagem: O aluno 4 não é monitor.
 *       422:
 *         description: O monitor já tem sessões registradas (de qualquer status).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: MONITOR_TEM_SESSOES
 *               mensagem: >-
 *                 Ana Souza não pode voltar a ser só aluno porque já tem 3 sessões registradas como monitor
 *                 (contando as canceladas e as concluídas), e esse histórico não pode ser apagado.
 *                 Para que não atenda mais, desative o monitor.
 */
router.post('/alunos/:id/monitor', exigirLogin, exigirPapel('COORDENADOR'), tornarMonitor);
router.delete('/alunos/:id/monitor', exigirLogin, exigirPapel('COORDENADOR'), voltarASerAluno);

export default router;
