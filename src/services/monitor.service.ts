import { ErroNegocio } from '../erros';
import * as monitorRepository from '../repositories/monitor.repository';
import * as alunoRepository from '../repositories/aluno.repository';
import * as disciplinaRepository from '../repositories/disciplina.repository';
import { FiltrosMonitor, DisciplinaComSessaoAberta } from '../repositories/monitor.repository';

export async function listarMonitores(filtros: FiltrosMonitor) {
  return monitorRepository.listarMonitores(filtros);
}

export async function buscarMonitor(id: number) {
  const monitor = await monitorRepository.buscarMonitorComDisciplinas(id);

  if (!monitor) {
    throw new ErroNegocio(404, 'MONITOR_NAO_ENCONTRADO', `Monitor ${id} não encontrado.`);
  }

  return monitor;
}

// 404 na primeira disciplina que não existe
async function garantirDisciplinasExistem(disciplinaIds: number[]) {
  for (const disciplinaId of disciplinaIds) {
    const disciplina = await disciplinaRepository.buscarDisciplinaPorId(disciplinaId);
    if (!disciplina) {
      throw new ErroNegocio(404, 'DISCIPLINA_NAO_ENCONTRADA', `Disciplina ${disciplinaId} não encontrada.`);
    }
  }
}

export async function criarMonitor(alunoId: number, disciplinaIds: number[]) {
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  await garantirDisciplinasExistem(disciplinaIds);

  const jaMonitor = await monitorRepository.buscarMonitorPorAlunoId(alunoId);
  if (jaMonitor) {
    throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
  }

  try {
    const id = await monitorRepository.inserirMonitor(alunoId, disciplinaIds);
    return await monitorRepository.buscarMonitorComDisciplinas(id);
  } catch (erro) {
    // 23505 = aluno_id é UNIQUE na tabela monitor
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
    }
    throw erro;
  }
}

// desativar não cancela as sessões abertas do monitor, pra não prejudicar quem já se inscreveu;
// ele só não pode criar nem alterar sessões (RN-A)
export async function atualizarMonitor(id: number, ativo: boolean) {
  const monitor = await monitorRepository.buscarMonitorPorId(id);
  if (!monitor) {
    throw new ErroNegocio(404, 'MONITOR_NAO_ENCONTRADO', `Monitor ${id} não encontrado.`);
  }

  await monitorRepository.atualizarAtivoMonitor(id, ativo);
  return monitorRepository.buscarMonitorComDisciplinas(id);
}

// troca a lista inteira de disciplinas do monitor (lista vazia deixa o monitor sem disciplinas)
export async function definirDisciplinasDoMonitor(id: number, disciplinaIds: number[]) {
  const monitor = await monitorRepository.buscarMonitorComDisciplinas(id);
  if (!monitor) {
    throw new ErroNegocio(404, 'MONITOR_NAO_ENCONTRADO', `Monitor ${id} não encontrado.`);
  }

  await garantirDisciplinasExistem(disciplinaIds);

  // não pode sair disciplina em que o monitor ainda tem sessão ABERTA, nem a que já passou do horário:
  // ela ainda precisa ser concluída (e avaliada) ou cancelada; o repositório confere e grava no mesmo comando
  const bloqueadas = await monitorRepository.substituirDisciplinasDoMonitor(id, disciplinaIds);
  if (bloqueadas.length > 0) {
    throw new ErroNegocio(422, 'DISCIPLINA_COM_SESSAO_ABERTA', mensagemDisciplinasBloqueadas(bloqueadas));
  }

  return monitorRepository.buscarMonitorComDisciplinas(id);
}

// ex.: "Não é possível remover a disciplina Cálculo I: o monitor ainda tem 1 sessão aberta nela. ..."
function mensagemDisciplinasBloqueadas(bloqueadas: DisciplinaComSessaoAberta[]) {
  const qtd = (n: number) => (n === 1 ? '1 sessão aberta' : `${n} sessões abertas`);

  if (bloqueadas.length === 1) {
    const { nome, sessoes } = bloqueadas[0];
    return (
      `Não é possível remover a disciplina ${nome}: o monitor ainda tem ${qtd(sessoes)} nela. ` +
      (sessoes === 1 ? 'Cancele ou conclua essa sessão antes.' : 'Cancele ou conclua essas sessões antes.') +
      ' Nada foi alterado.'
    );
  }

  const itens = bloqueadas.map((b) => `${b.nome} (${qtd(b.sessoes)})`);
  const lista = itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1];
  return (
    `Não é possível remover as disciplinas ${lista}: o monitor ainda tem sessões abertas nelas. ` +
    'Cancele ou conclua essas sessões antes. Nada foi alterado.'
  );
}
