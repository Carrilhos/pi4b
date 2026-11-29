import { ErroNegocio } from '../erros';
import * as sessaoRepository from '../repositories/sessao.repository';
import * as alunoRepository from '../repositories/aluno.repository';
import * as inscricaoRepository from '../repositories/inscricao.repository';

// Inscreve um aluno em uma sessão aplicando as regras na ordem definida.
// Para no primeiro problema encontrado.
export async function criarInscricao(sessaoId: number, alunoId: number) {
  // 1. A sessão existe?
  const sessao = await sessaoRepository.buscarSessaoPorId(sessaoId);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // 2. O aluno existe?
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  // 3. A sessão precisa estar ABERTA.
  if (sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível se inscrever em sessões com status ABERTA.');
  }

  // 4. O monitor da sessão não pode se inscrever nela.
  if (await inscricaoRepository.alunoEhMonitorDaSessao(sessaoId, alunoId)) {
    throw new ErroNegocio(422, 'MONITOR_NA_PROPRIA_SESSAO', 'O monitor da sessão não pode se inscrever nela.');
  }

  // 5. O aluno já está inscrito (inscrição ATIVA)?
  if (await inscricaoRepository.existeInscricaoAtiva(sessaoId, alunoId)) {
    throw new ErroNegocio(409, 'JA_INSCRITO', 'O aluno já está inscrito nesta sessão.');
  }

  // 6. Grava só se ainda houver vaga (a conta de vagas é feita dentro do próprio INSERT).
  // Limitação conhecida: o INSERT condicional reduz muito, mas não elimina por completo, o risco de
  // duas inscrições simultâneas ficarem com a última vaga. Para eliminar, seria preciso travar a linha da sessão.
  try {
    const inscricao = await inscricaoRepository.inserirInscricaoSeHouverVaga(sessaoId, alunoId);
    if (!inscricao) {
      throw new ErroNegocio(409, 'SEM_VAGAS', 'A sessão não tem mais vagas disponíveis.');
    }
    return inscricao;
  } catch (erro) {
    // 23505 = violação do índice único: duas inscrições do mesmo aluno chegaram ao mesmo tempo.
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'JA_INSCRITO', 'O aluno já está inscrito nesta sessão.');
    }
    throw erro;
  }
}

// Lista as inscrições de um aluno, cada uma com a sessão (T17).
export async function listarInscricoesDoAluno(alunoId: number) {
  // O aluno existe?
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  return inscricaoRepository.listarInscricoesDoAluno(alunoId);
}

// Cancela uma inscrição (T15). Não apaga a linha: muda o status para CANCELADA.
export async function cancelarInscricao(id: number) {
  // 1. A inscrição existe?
  const inscricao = await inscricaoRepository.buscarInscricaoPorId(id);
  if (!inscricao) {
    throw new ErroNegocio(404, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  }

  // 2. Já está cancelada?
  if (inscricao.status === 'CANCELADA') {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'A inscrição já está cancelada.');
  }

  // 3. A sessão ainda precisa estar ABERTA (não dá para cancelar em sessão concluída ou cancelada).
  const sessao = await sessaoRepository.buscarSessaoPorId(inscricao.sessaoId);
  if (!sessao || sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível cancelar inscrição em sessões com status ABERTA.');
  }

  // 4. Tudo certo: cancela. Se ninguém mais cancelou no meio do caminho, devolve a inscrição atualizada.
  const cancelada = await inscricaoRepository.cancelarInscricao(id);
  if (!cancelada) {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'A inscrição já está cancelada.');
  }
  return cancelada;
}

// Lista os inscritos de uma sessão (T16): é o que o monitor vê para saber quem vai à sessão.
export async function listarInscricoesDaSessao(sessaoId: number, status?: string) {
  // A sessão existe?
  const sessao = await sessaoRepository.buscarSessaoPorId(sessaoId);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  return inscricaoRepository.listarInscricoesDaSessao(sessaoId, status);
}