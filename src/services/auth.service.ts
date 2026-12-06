import jwt from 'jsonwebtoken';
import { ErroNegocio } from '../erros';
import { senhaConfere } from '../senha';
import type { UsuarioLogado } from '../auth';
import * as usuarioRepository from '../repositories/usuario.repository';
import { UsuarioDoBanco } from '../repositories/usuario.repository';

// assina o token com o JWT_SECRET do .env; depois de 8h ele vence e precisa logar de novo
// (o server.ts não sobe sem JWT_SECRET; quem confere o token é o exigirLogin, em src/auth.ts)
function gerarToken(usuario: UsuarioLogado) {
  return jwt.sign(usuario, process.env.JWT_SECRET as string, { expiresIn: '8h' });
}

// hash de uma senha qualquer, usado quando o e-mail não existe (explicado no login)
const HASH_FALSO =
  '00000000000000000000000000000000:' +
  '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';

// a coluna papel só separa aluno de COORDENADOR/ADMIN;
// quem é monitor é decidido pela tabela monitor (mesmo que esteja inativo)
function papelEfetivo(papel: string, monitorId: number | null) {
  if (papel === 'COORDENADOR' || papel === 'ADMIN') {
    return papel;
  }
  if (monitorId !== null) {
    return 'MONITOR';
  }
  return 'ALUNO';
}

// só o que vai no token e em req.usuario (o senhaHash e o nome ficam de fora)
// usado no login e no exigirLogin, pra regra do papel ficar num lugar só
export function montarUsuarioLogado(usuario: UsuarioDoBanco): UsuarioLogado {
  return {
    id: usuario.id,
    papel: papelEfetivo(usuario.papel, usuario.monitorId),
    alunoId: usuario.alunoId,
    monitorId: usuario.monitorId,
  };
}

// chamado pelo exigirLogin a cada requisição: o que vale é o banco agora, não o que estava no token
// (se o aluno virou monitor depois do login, já entra como MONITOR); undefined se o usuário não existe mais
export async function buscarUsuarioLogado(id: number) {
  const usuario = await usuarioRepository.buscarUsuarioPorId(id);
  if (!usuario) {
    return undefined;
  }
  return montarUsuarioLogado(usuario);
}

export async function login(email: string, senha: string) {
  const usuario = await usuarioRepository.buscarUsuarioPorEmail(email);

  // com e-mail inexistente confere a senha mesmo assim, pra resposta demorar o mesmo tanto
  // e ninguém descobrir quais e-mails existem pelo tempo
  const confere = await senhaConfere(senha, usuario ? usuario.senhaHash : HASH_FALSO);

  // mesma mensagem nos dois casos, pelo mesmo motivo
  if (!usuario || !confere) {
    throw new ErroNegocio(401, 'LOGIN_INVALIDO', 'E-mail ou senha inválidos.');
  }

  const logado = montarUsuarioLogado(usuario);

  return {
    token: gerarToken(logado),
    usuario: dadosDoUsuario(usuario),
  };
}

// o "usuario" da resposta do login e do GET /me: mesmo formato nos dois, com o papel efetivo
function dadosDoUsuario(usuario: UsuarioDoBanco) {
  const logado = montarUsuarioLogado(usuario);
  return {
    id: logado.id,
    nome: usuario.nome,
    papel: logado.papel,
    alunoId: logado.alunoId,
    monitorId: logado.monitorId,
  };
}

// GET /me: o usuário do token como está no banco agora (se virou monitor ou deixou de ser, já aparece)
export async function buscarMe(id: number) {
  const usuario = await usuarioRepository.buscarUsuarioPorId(id);
  // o exigirLogin já conferiu que existe; só se for apagado no meio da requisição
  if (!usuario) {
    throw new ErroNegocio(401, 'NAO_AUTENTICADO', 'Usuário não encontrado. Faça login novamente.');
  }
  return dadosDoUsuario(usuario);
}
