import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ErroNegocio } from './erros';
import * as authService from './services/auth.service';

// o que vai dentro do token e fica em req.usuario (o exigirLogin preenche req.usuario com o que está no banco)
// alunoId é null para COORDENADOR e ADMIN; monitorId é null para quem não é monitor
export type UsuarioLogado = {
  id: number;
  papel: string;
  alunoId: number | null;
  monitorId: number | null;
};

// avisa o TypeScript que o Request do Express pode ter o campo usuario
declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioLogado;
    }
  }
}

// o server.ts não sobe sem JWT_SECRET, então aqui ele sempre existe
// (o token é gerado no auth.service, no login; aqui ele só é conferido)
function segredo() {
  return process.env.JWT_SECRET as string;
}

function naoAutenticado(mensagem: string) {
  return new ErroNegocio(401, 'NAO_AUTENTICADO', mensagem);
}

// middleware: só deixa passar quem mandou um token válido no header Authorization: Bearer <token>
// o token diz quem é o usuário (id); papel, alunoId e monitorId são lidos do banco a cada requisição
export async function exigirLogin(req: Request, res: Response, next: NextFunction) {
  const cabecalho = req.headers.authorization;
  if (!cabecalho) {
    next(naoAutenticado('Token não informado. Faça login em POST /login e envie o header Authorization: Bearer <token>.'));
    return;
  }

  // "Bearer", "bearer" e "BEARER" valem (o esquema não diferencia maiúsculas)
  const partes = cabecalho.split(' ');
  if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer' || !partes[1]) {
    next(naoAutenticado('O header Authorization deve estar no formato: Bearer <token>.'));
    return;
  }

  let conteudo: UsuarioLogado;
  try {
    // verify confere a assinatura e a validade; se algo estiver errado ele lança erro
    conteudo = jwt.verify(partes[1], segredo(), { algorithms: ['HS256'] }) as UsuarioLogado;
  } catch (erro) {
    next(naoAutenticado('Token inválido ou expirado. Faça login novamente.'));
    return;
  }

  // todo token gerado pelo login tem o id; sem ele não dá pra saber quem é
  if (typeof conteudo.id !== 'number') {
    next(naoAutenticado('Token inválido ou expirado. Faça login novamente.'));
    return;
  }

  // relê o usuário no banco: se virou monitor (ou deixou de ser) depois do login, já vale agora
  let usuario: UsuarioLogado | undefined;
  try {
    usuario = await authService.buscarUsuarioLogado(conteudo.id);
  } catch (erro) {
    // erro de banco: vai pro tratarErros (500)
    next(erro);
    return;
  }

  if (!usuario) {
    next(naoAutenticado('Usuário não encontrado. Faça login novamente.'));
    return;
  }

  req.usuario = usuario;
  next();
}

// também usado no avaliacao.service
export function semPermissao() {
  return new ErroNegocio(403, 'SEM_PERMISSAO', 'Seu usuário não tem permissão para esta operação.');
}

// devolve um middleware que só deixa passar os papéis informados (ADMIN sempre passa)
// uso: router.get('/alunos', exigirLogin, exigirPapel('COORDENADOR'), listarAlunos)
// a checagem de "dono" (ex.: só as próprias sessões) é feita no service, com as funções lá embaixo
export function exigirPapel(...papeis: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    // se esqueceram o exigirLogin antes, trata como não logado
    if (!req.usuario) {
      next(naoAutenticado('Token não informado. Faça login em POST /login e envie o header Authorization: Bearer <token>.'));
      return;
    }

    const papel = req.usuario.papel;

    // ADMIN pode chamar todas as rotas
    if (papel === 'ADMIN' || papeis.includes(papel)) {
      next();
      return;
    }

    // monitor também é aluno: onde ALUNO pode, MONITOR pode
    if (papel === 'MONITOR' && papeis.includes('ALUNO')) {
      next();
      return;
    }

    next(semPermissao());
  };
}

// checagem de dono usada pelos services: se quem chamou é MONITOR, o monitorId precisa ser o dele
// (COORDENADOR e ADMIN passam direto)
export function garantirProprioMonitor(usuario: UsuarioLogado, monitorId: number) {
  if (usuario.papel === 'MONITOR' && monitorId !== usuario.monitorId) {
    throw semPermissao();
  }
}

// mesma ideia para o aluno: ALUNO e MONITOR só mexem no que é do próprio aluno
// (COORDENADOR e ADMIN passam direto)
export function garantirProprioAluno(usuario: UsuarioLogado, alunoId: number) {
  const ehAluno = usuario.papel === 'ALUNO' || usuario.papel === 'MONITOR';
  if (ehAluno && alunoId !== usuario.alunoId) {
    throw semPermissao();
  }
}
