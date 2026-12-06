import { Router } from 'express';
import { login, me } from '../controllers/auth.controller';
import { exigirLogin } from '../auth';

const router = Router();

/**
 * @openapi
 * /login:
 *   post:
 *     summary: Faz login e devolve o token de acesso
 *     description: >
 *       Confere e-mail e senha e devolve um token JWT que vale por 8 horas. Nas rotas protegidas,
 *       envie o header Authorization com a palavra Bearer, um espaço e o token; no Swagger, use o botão Authorize.
 *       O papel devolvido é o efetivo: quem tem cadastro na tabela de monitores entra como MONITOR,
 *       mesmo que o monitor esteja inativo. Nas outras rotas o usuário é relido do banco a cada requisição,
 *       então quem virar monitor depois de logar não precisa logar de novo.
 *       O e-mail não diferencia maiúsculas de minúsculas, e espaços em volta dele são ignorados.
 *     tags: [Autenticação]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, senha]
 *             properties:
 *               email: { type: string, maxLength: 254, example: ana.souza@exemplo.edu.br }
 *               senha: { type: string, maxLength: 200, example: senha123 }
 *           example:
 *             email: ana.souza@exemplo.edu.br
 *             senha: senha123
 *     responses:
 *       200:
 *         description: Login feito. Guarde o token e envie nas próximas requisições.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token: { type: string, example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... }
 *                 usuario:
 *                   type: object
 *                   properties:
 *                     id: { type: integer, example: 2 }
 *                     nome: { type: string, example: Ana Souza }
 *                     papel: { type: string, enum: [ALUNO, MONITOR, COORDENADOR, ADMIN], example: MONITOR }
 *                     alunoId: { type: integer, nullable: true, example: 1, description: 'null para COORDENADOR e ADMIN.' }
 *                     monitorId: { type: integer, nullable: true, example: 1, description: 'null para quem não é monitor.' }
 *             examples:
 *               monitor:
 *                 summary: Monitora (Ana)
 *                 value:
 *                   token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *                   usuario: { id: 2, nome: Ana Souza, papel: MONITOR, alunoId: 1, monitorId: 1 }
 *               coordenador:
 *                 summary: Coordenação
 *                 value:
 *                   token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *                   usuario: { id: 3, nome: Coordenação, papel: COORDENADOR, alunoId: null, monitorId: null }
 *       400:
 *         description: Corpo com formato inválido (todos os problemas são listados em detalhes).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: REQUISICAO_INVALIDA
 *               mensagem: Dados inválidos na requisição.
 *               detalhes:
 *                 - campo: senha
 *                   problema: obrigatório, texto de 1 a 200 caracteres
 *       401:
 *         description: E-mail inexistente ou senha errada (a mensagem é a mesma nos dois casos).
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Erro' }
 *             example:
 *               erro: LOGIN_INVALIDO
 *               mensagem: E-mail ou senha inválidos.
 *       413:
 *         $ref: '#/components/responses/CorpoMuitoGrande'
 */
router.post('/login', login);

/**
 * @openapi
 * /me:
 *   get:
 *     summary: Devolve o usuário logado
 *     description: >
 *       Devolve o usuário do token no mesmo formato do campo usuario do POST /login, mas lido do banco agora.
 *       O papel é o efetivo: quem tem cadastro na tabela de monitores vem como MONITOR (mesmo inativo), e quem
 *       deixou de ser monitor volta a vir como ALUNO, sem precisar logar de novo. O token não muda.
 *       Qualquer usuário logado pode chamar.
 *     tags: [Autenticação]
 *     responses:
 *       200:
 *         description: Usuário logado.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id: { type: integer, example: 2 }
 *                 nome: { type: string, example: Ana Souza }
 *                 papel: { type: string, enum: [ALUNO, MONITOR, COORDENADOR, ADMIN], example: MONITOR }
 *                 alunoId: { type: integer, nullable: true, example: 1, description: 'null para COORDENADOR e ADMIN.' }
 *                 monitorId: { type: integer, nullable: true, example: 1, description: 'null para quem não é monitor.' }
 *             example:
 *               id: 2
 *               nome: Ana Souza
 *               papel: MONITOR
 *               alunoId: 1
 *               monitorId: 1
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.get('/me', exigirLogin, me);

export default router;
