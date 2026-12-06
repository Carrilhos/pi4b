import { ErroNegocio } from '../erros';
import * as sessaoRepository from '../repositories/sessao.repository';
import * as alunoRepository from '../repositories/aluno.repository';
import * as inscricaoRepository from '../repositories/inscricao.repository';
import { UsuarioLogado, garantirProprioAluno, garantirProprioMonitor } from '../auth';

export async function criarInscricao(sessaoId: number, alunoId: number, usuario: UsuarioLogado) {
  const sessao = await sessaoRepository.buscarSessaoPorId(sessaoId);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // o aluno só inscreve a si mesmo
  garantirProprioAluno(usuario, alunoId);

  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  if (sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível se inscrever em sessões com status ABERTA.');
  }

  // pode estar ABERTA só porque ninguém concluiu ainda
  if (await sessaoRepository.sessaoJaTerminou(sessaoId)) {
    throw new ErroNegocio(422, 'SESSAO_JA_TERMINOU', 'Não é possível se inscrever em uma sessão que já terminou.');
  }

  if (await inscricaoRepository.alunoEhMonitorDaSessao(sessaoId, alunoId)) {
    throw new ErroNegocio(422, 'MONITOR_NA_PROPRIA_SESSAO', 'O monitor da sessão não pode se inscrever nela.');
  }

  if (await inscricaoRepository.existeInscricaoAtiva(sessaoId, alunoId)) {
    throw new ErroNegocio(409, 'JA_INSCRITO', 'O aluno já está inscrito nesta sessão.');
  }

  // limitação: duas inscrições ao mesmo tempo ainda podem pegar a última vaga; resolver isso exigiria transação
  try {
    const inscricao = await inscricaoRepository.inserirInscricaoSeHouverVaga(sessaoId, alunoId);
    if (!inscricao) {
      throw new ErroNegocio(409, 'SEM_VAGAS', 'A sessão não tem mais vagas disponíveis.');
    }
    return inscricao;
  } catch (erro) {
    // 23505 = índice único inscricao_unica_ativa (aluno já inscrito)
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'JA_INSCRITO', 'O aluno já está inscrito nesta sessão.');
    }
    throw erro;
  }
}

export async function listarInscricoesDoAluno(alunoId: number, usuario: UsuarioLogado) {
  // o aluno só vê as próprias inscrições; se pediu outro id, nem precisa ir ao banco: já é 403
  garantirProprioAluno(usuario, alunoId);

  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  return inscricaoRepository.listarInscricoesDoAluno(alunoId);
}

// cancelar não apaga a inscrição, só muda o status
export async function cancelarInscricao(id: number, usuario: UsuarioLogado) {
  const inscricao = await inscricaoRepository.buscarInscricaoPorId(id);
  if (!inscricao) {
    throw new ErroNegocio(404, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  }

  // o aluno só cancela as próprias inscrições
  garantirProprioAluno(usuario, inscricao.alunoId);

  if (inscricao.status === 'CANCELADA') {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'A inscrição já está cancelada.');
  }

  const sessao = await sessaoRepository.buscarSessaoPorId(inscricao.sessaoId);
  if (!sessao || sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível cancelar inscrição em sessões com status ABERTA.');
  }

  // pode estar ABERTA só porque ninguém concluiu ainda; a sessão já aconteceu
  if (await sessaoRepository.sessaoJaTerminou(inscricao.sessaoId)) {
    throw new ErroNegocio(422, 'SESSAO_JA_TERMINOU', 'Não é possível cancelar a inscrição em uma sessão que já terminou.');
  }

  // undefined aqui = outro pedido cancelou antes
  const cancelada = await inscricaoRepository.cancelarInscricao(id);
  if (!cancelada) {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'A inscrição já está cancelada.');
  }
  return cancelada;
}

export async function listarInscricoesDaSessao(sessaoId: number, status: string | undefined, usuario: UsuarioLogado) {
  const sessao = await sessaoRepository.buscarSessaoPorId(sessaoId);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // MONITOR só vê os inscritos das próprias sessões; COORDENADOR vê de qualquer uma
  garantirProprioMonitor(usuario, sessao.monitorId);

  return inscricaoRepository.listarInscricoesDaSessao(sessaoId, status);
}