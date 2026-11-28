import { ErroNegocio } from '../erros';
import * as monitorRepository from '../repositories/monitor.repository';
import * as alunoRepository from '../repositories/aluno.repository';
import * as disciplinaRepository from '../repositories/disciplina.repository';
import { FiltrosMonitor } from '../repositories/monitor.repository';

// Lista os monitores. Não há regra de negócio aqui por enquanto, só repassa os filtros.
export async function listarMonitores(filtros: FiltrosMonitor) {
  return monitorRepository.listarMonitores(filtros);
}

// Busca um monitor pelo id. Se não existir, lança 404.
export async function buscarMonitor(id: number) {
  const monitor = await monitorRepository.buscarMonitorComDisciplinas(id);

  if (!monitor) {
    throw new ErroNegocio(404, 'MONITOR_NAO_ENCONTRADO', `Monitor ${id} não encontrado.`);
  }

  return monitor;
}

// Transforma um aluno em monitor e define as disciplinas que ele atende.
// Todas as verificações acontecem ANTES de gravar, para não sobrar monitor sem disciplina.
// Para no primeiro problema encontrado.
export async function criarMonitor(alunoId: number, disciplinaIds: number[]) {
  // 1. O aluno existe?
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${alunoId} não encontrado.`);
  }

  // 2. Todas as disciplinas existem?
  for (const disciplinaId of disciplinaIds) {
    const disciplina = await disciplinaRepository.buscarDisciplinaPorId(disciplinaId);
    if (!disciplina) {
      throw new ErroNegocio(404, 'DISCIPLINA_NAO_ENCONTRADA', `Disciplina ${disciplinaId} não encontrada.`);
    }
  }

  // 3. O aluno já é monitor?
  const jaMonitor = await monitorRepository.buscarMonitorPorAlunoId(alunoId);
  if (jaMonitor) {
    throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
  }

  // 4. Tudo certo: grava o monitor e as disciplinas de uma vez e devolve o monitor completo.
  try {
    const id = await monitorRepository.inserirMonitor(alunoId, disciplinaIds);
    return await monitorRepository.buscarMonitorComDisciplinas(id);
  } catch (erro) {
    // 23505 = violação de unicidade: duas requisições para o mesmo aluno chegaram ao mesmo tempo.
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
    }
    throw erro;
  }
}