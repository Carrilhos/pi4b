import { ErroNegocio } from '../erros';
import * as monitorRepository from '../repositories/monitor.repository';
import * as disciplinaRepository from '../repositories/disciplina.repository';
import * as sessaoRepository from '../repositories/sessao.repository';
import { NovaSessao, FiltrosSessao } from '../repositories/sessao.repository';
import { UsuarioLogado, garantirProprioMonitor } from '../auth';

// regras do POST e do PUT; no PUT, sessaoIgnorada é a própria sessão, pra não dar conflito com ela mesma
async function verificarRegras(dados: NovaSessao, sessaoIgnorada: number | null) {
  const monitor = await monitorRepository.buscarMonitorPorId(dados.monitorId);
  if (!monitor) {
    throw new ErroNegocio(404, 'MONITOR_NAO_ENCONTRADO', `Monitor ${dados.monitorId} não encontrado.`);
  }

  const disciplina = await disciplinaRepository.buscarDisciplinaPorId(dados.disciplinaId);
  if (!disciplina) {
    throw new ErroNegocio(404, 'DISCIPLINA_NAO_ENCONTRADA', `Disciplina ${dados.disciplinaId} não encontrada.`);
  }

  // RN-A: só monitor ativo cria ou altera sessão
  if (!monitor.ativo) {
    throw new ErroNegocio(422, 'MONITOR_INATIVO', 'O monitor está inativo e não pode criar nem alterar sessões.');
  }

  // RN1: o monitor precisa atender a disciplina
  const atende = await monitorRepository.monitorAtendeDisciplina(dados.monitorId, dados.disciplinaId);
  if (!atende) {
    throw new ErroNegocio(422, 'MONITOR_NAO_ATENDE_DISCIPLINA', 'O monitor não atende esta disciplina.');
  }

  // o início não pode estar no passado: senão daria pra registrar (e concluir na hora) uma monitoria que não aconteceu
  if (await sessaoRepository.horarioJaPassou(dados.inicio)) {
    throw new ErroNegocio(422, 'HORARIO_NO_PASSADO', 'O início da sessão não pode estar no passado.');
  }

  // RN2: monitor não pode ter duas sessões no mesmo horário (o banco também barra, mas aqui a mensagem fica melhor)
  const conflito = await sessaoRepository.buscarConflito(dados.monitorId, dados.inicio, dados.fim, sessaoIgnorada);
  if (conflito) {
    throw new ErroNegocio(
      409,
      'CONFLITO_DE_HORARIO',
      `O monitor já possui uma sessão entre ${conflito.inicio} e ${conflito.fim} nesta data.`
    );
  }
}

export async function criarSessao(dados: NovaSessao, usuario: UsuarioLogado) {
  // o MONITOR só cria sessão para si mesmo
  garantirProprioMonitor(usuario, dados.monitorId);

  await verificarRegras(dados, null);
  const id = await sessaoRepository.inserirSessao(dados);
  return sessaoRepository.buscarSessaoPorId(id);
}

export async function listarSessoes(filtros: FiltrosSessao) {
  return sessaoRepository.listarSessoes(filtros);
}

export async function buscarSessao(id: number) {
  const sessao = await sessaoRepository.buscarSessaoPorId(id);

  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  return sessao;
}

export async function atualizarSessao(id: number, dados: NovaSessao, usuario: UsuarioLogado) {
  const sessao = await sessaoRepository.buscarSessaoPorId(id);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // o MONITOR só altera as próprias sessões, e também não pode mandar outro monitorId no corpo
  garantirProprioMonitor(usuario, sessao.monitorId);
  garantirProprioMonitor(usuario, dados.monitorId);

  if (sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível alterar sessões com status ABERTA.');
  }

  // sessão que já aconteceu não muda mais: o certo é concluí-la
  if (await sessaoRepository.sessaoJaTerminou(id)) {
    throw new ErroNegocio(422, 'SESSAO_JA_TERMINOU', 'Não é possível alterar uma sessão que já terminou; conclua-a.');
  }

  // monitor e disciplina não mudam, os inscritos escolheram a sessão por causa deles
  if (dados.monitorId !== sessao.monitorId || dados.disciplinaId !== sessao.disciplinaId) {
    throw new ErroNegocio(
      422,
      'CAMPO_NAO_ALTERAVEL',
      'O monitor e a disciplina de uma sessão não podem ser alterados. Cancele a sessão e crie outra.'
    );
  }

  await verificarRegras(dados, id);

  const inscritos = await sessaoRepository.contarInscricoesAtivas(id);
  if (dados.vagas < inscritos) {
    throw erroVagasMenorQueInscritos(inscritos);
  }

  // o UPDATE confere as vagas de novo, mas um PUT junto com uma inscrição ainda pode passar (resolver exigiria transação)
  const atualizou = await sessaoRepository.atualizarSessao(id, dados);
  if (!atualizou) {
    throw erroVagasMenorQueInscritos(await sessaoRepository.contarInscricoesAtivas(id));
  }
  return sessaoRepository.buscarSessaoPorId(id);
}

function erroVagasMenorQueInscritos(inscritos: number) {
  return new ErroNegocio(
    422,
    'VAGAS_MENOR_QUE_INSCRITOS',
    `A sessão já tem ${inscritos} inscrições ativas; as vagas não podem ser menos que isso.`
  );
}

// sessão cancelada não conta na sessao_sem_sobreposicao, então o horário do monitor fica livre
export async function cancelarSessao(id: number, usuario: UsuarioLogado) {
  const sessao = await sessaoRepository.buscarSessaoPorId(id);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // MONITOR só cancela as próprias; COORDENADOR cancela qualquer uma
  garantirProprioMonitor(usuario, sessao.monitorId);

  if (sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível cancelar sessões com status ABERTA.');
  }

  // se o horário de fim já passou, a sessão aconteceu: o certo é concluir, não cancelar
  if (await sessaoRepository.sessaoJaTerminou(id)) {
    throw new ErroNegocio(422, 'SESSAO_JA_TERMINOU', 'Não é possível cancelar uma sessão que já terminou; conclua-a.');
  }

  await sessaoRepository.atualizarStatusSessao(id, 'CANCELADA');
  return sessaoRepository.buscarSessaoPorId(id);
}

// a avaliação só é liberada depois que a sessão é concluída
export async function concluirSessao(id: number, usuario: UsuarioLogado) {
  const sessao = await sessaoRepository.buscarSessaoPorId(id);
  if (!sessao) {
    throw new ErroNegocio(404, 'SESSAO_NAO_ENCONTRADA', 'Sessão não encontrada.');
  }

  // o MONITOR só conclui as próprias sessões; COORDENADOR conclui qualquer uma
  garantirProprioMonitor(usuario, sessao.monitorId);

  if (sessao.status !== 'ABERTA') {
    throw new ErroNegocio(422, 'SESSAO_NAO_ABERTA', 'Só é possível concluir sessões com status ABERTA.');
  }

  const terminou = await sessaoRepository.sessaoJaTerminou(id);
  if (!terminou) {
    throw new ErroNegocio(422, 'SESSAO_NAO_TERMINOU', 'A sessão só pode ser concluída depois do horário de fim.');
  }

  await sessaoRepository.atualizarStatusSessao(id, 'CONCLUIDA');
  return sessaoRepository.buscarSessaoPorId(id);
}