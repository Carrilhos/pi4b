import { ErroNegocio } from '../erros';
import * as inscricaoRepository from '../repositories/inscricao.repository';
import * as sessaoRepository from '../repositories/sessao.repository';
import * as avaliacaoRepository from '../repositories/avaliacao.repository';

// Registra a avaliação de uma sessão feita por um aluno inscrito (T18).
// Aplica as regras na ordem definida e para no primeiro problema encontrado.
export async function criarAvaliacao(inscricaoId: number, nota: number, comentario: string | null) {
  // 1. A inscrição existe?
  const inscricao = await inscricaoRepository.buscarInscricaoPorId(inscricaoId);
  if (!inscricao) {
    throw new ErroNegocio(404, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  }

  // 2. Inscrição cancelada não avalia: o aluno desistiu e não foi à sessão.
  if (inscricao.status === 'CANCELADA') {
    throw new ErroNegocio(422, 'INSCRICAO_JA_CANCELADA', 'Uma inscrição cancelada não pode ser avaliada.');
  }

  // 3. A sessão precisa estar CONCLUIDA (é o que a T08 faz depois do horário de fim).
  const sessao = await sessaoRepository.buscarSessaoPorId(inscricao.sessaoId);
  if (!sessao || sessao.status !== 'CONCLUIDA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_CONCLUIDA', 'Só é possível avaliar sessões com status CONCLUIDA.');
  }

  // 4. Cada inscrição tem no máximo uma avaliação.
  const jaAvaliada = await avaliacaoRepository.buscarAvaliacaoPorInscricao(inscricaoId);
  if (jaAvaliada) {
    throw new ErroNegocio(409, 'JA_AVALIADA', 'Esta inscrição já foi avaliada.');
  }

  // 5. Tudo certo: grava e devolve a avaliação.
  try {
    return await avaliacaoRepository.inserirAvaliacao(inscricaoId, nota, comentario);
  } catch (erro) {
    // 23505 = violação do UNIQUE de inscricao_id: duas avaliações da mesma inscrição chegaram juntas.
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'JA_AVALIADA', 'Esta inscrição já foi avaliada.');
    }
    throw erro;
  }
}

// Relatório de avaliações por monitor e disciplina (T19).
// Não há regra de negócio aqui por enquanto, o service só repassa a consulta.
export async function relatorioDeAvaliacoes() {
  return avaliacaoRepository.relatorioDeAvaliacoes();
}
