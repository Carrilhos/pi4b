import { ErroNegocio } from '../erros';
import * as inscricaoRepository from '../repositories/inscricao.repository';
import * as sessaoRepository from '../repositories/sessao.repository';
import * as avaliacaoRepository from '../repositories/avaliacao.repository';

export async function criarAvaliacao(inscricaoId: number, nota: number, comentario: string | null) {
  const inscricao = await inscricaoRepository.buscarInscricaoPorId(inscricaoId);
  if (!inscricao) {
    throw new ErroNegocio(404, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  }

  // inscrição cancelada não avalia, o aluno não foi na sessão
  if (inscricao.status === 'CANCELADA') {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'Uma inscrição cancelada não pode ser avaliada.');
  }

  const sessao = await sessaoRepository.buscarSessaoPorId(inscricao.sessaoId);
  if (!sessao || sessao.status !== 'CONCLUIDA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_CONCLUIDA', 'Só é possível avaliar sessões com status CONCLUIDA.');
  }

  const jaAvaliada = await avaliacaoRepository.buscarAvaliacaoPorInscricao(inscricaoId);
  if (jaAvaliada) {
    throw new ErroNegocio(409, 'JA_AVALIADA', 'Esta inscrição já foi avaliada.');
  }

  try {
    return await avaliacaoRepository.inserirAvaliacao(inscricaoId, nota, comentario);
  } catch (erro) {
    // 23505 = UNIQUE de inscricao_id (já tem avaliação)
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'JA_AVALIADA', 'Esta inscrição já foi avaliada.');
    }
    throw erro;
  }
}

export async function relatorioDeAvaliacoes() {
  return avaliacaoRepository.relatorioDeAvaliacoes();
}
