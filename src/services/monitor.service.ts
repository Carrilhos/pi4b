import { ErroNegocio } from '../erros';
import * as monitorRepository from '../repositories/monitor.repository';
import * as alunoRepository from '../repositories/aluno.repository';
import * as disciplinaRepository from '../repositories/disciplina.repository';
import { FiltrosMonitor } from '../repositories/monitor.repository';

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

export async function criarMonitor(alunoId: number, disciplinaIds: number[]) {
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  for (const disciplinaId of disciplinaIds) {
    const disciplina = await disciplinaRepository.buscarDisciplinaPorId(disciplinaId);
    if (!disciplina) {
      throw new ErroNegocio(404, 'DISCIPLINA_NAO_ENCONTRADA', `Disciplina ${disciplinaId} não encontrada.`);
    }
  }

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