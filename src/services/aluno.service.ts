import { ErroNegocio } from '../erros';
import { gerarHashDeSenha } from '../senha';
import * as alunoRepository from '../repositories/aluno.repository';
import * as monitorRepository from '../repositories/monitor.repository';

// o que o controller já validou e limpou (e-mail em minúsculas, textos sem espaços em volta)
export type DadosNovoAluno = {
  nome: string;
  email: string;
  matricula: string;
  curso: string;
  senha: string;
  monitor: boolean;
};

function emailJaCadastrado() {
  return new ErroNegocio(409, 'EMAIL_JA_CADASTRADO', 'Já existe um cadastro com esse e-mail.');
}

function matriculaJaCadastrada() {
  return new ErroNegocio(409, 'MATRICULA_JA_CADASTRADA', 'Já existe um aluno com essa matrícula.');
}

function alunoNaoEncontrado(id: number) {
  return new ErroNegocio(404, 'ALUNO_NAO_ENCONTRADO', `Aluno ${id} não encontrado.`);
}

// cria o aluno e o login dele (papel ALUNO); com monitor = true, cria também o monitor, sem disciplinas
export async function criarAluno(dados: DadosNovoAluno) {
  if (await alunoRepository.emailEmUso(dados.email)) {
    throw emailJaCadastrado();
  }
  if (await alunoRepository.matriculaEmUso(dados.matricula)) {
    throw matriculaJaCadastrada();
  }

  const senhaHash = await gerarHashDeSenha(dados.senha);

  try {
    const id = await alunoRepository.inserirAlunoComUsuario({
      nome: dados.nome,
      email: dados.email,
      matricula: dados.matricula,
      curso: dados.curso,
      senhaHash,
      monitor: dados.monitor,
    });
    return await alunoRepository.buscarAlunoComMonitor(id);
  } catch (erro) {
    // 23505 = duas requisições ao mesmo tempo com o mesmo e-mail ou matrícula (passaram juntas pela checagem acima)
    const { code, constraint } = erro as { code?: string; constraint?: string };
    if (code === '23505') {
      if (constraint === 'aluno_matricula_key') {
        throw matriculaJaCadastrada();
      }
      // aluno_email_key, usuario_email_key ou usuario_email_minusculo
      throw emailJaCadastrado();
    }
    throw erro;
  }
}

// "tornar monitor": o monitor nasce ativo e sem disciplinas (elas são vinculadas depois)
export async function tornarMonitor(alunoId: number) {
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw alunoNaoEncontrado(alunoId);
  }

  const jaMonitor = await monitorRepository.buscarMonitorPorAlunoId(alunoId);
  if (jaMonitor) {
    throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
  }

  try {
    // lista vazia: só o monitor, sem vínculos com disciplinas
    const id = await monitorRepository.inserirMonitor(alunoId, []);
    return await monitorRepository.buscarMonitorComDisciplinas(id);
  } catch (erro) {
    // 23505 = aluno_id é UNIQUE na tabela monitor
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroNegocio(409, 'ALUNO_JA_E_MONITOR', 'O aluno já é monitor.');
    }
    throw erro;
  }
}

function monitorComSessoes(nome: string, total: number) {
  const quantas = total === 1 ? '1 sessão registrada' : `${total} sessões registradas`;
  return new ErroNegocio(
    422,
    'MONITOR_TEM_SESSOES',
    `${nome} não pode voltar a ser só aluno porque já tem ${quantas} como monitor ` +
      '(contando as canceladas e as concluídas), e esse histórico não pode ser apagado. ' +
      'Para que não atenda mais, desative o monitor.'
  );
}

// "voltar a ser aluno": apaga o monitor e os vínculos com disciplinas
// só é possível se o monitor nunca teve sessão (de qualquer status), pra não perder o histórico
export async function voltarASerAluno(alunoId: number) {
  const aluno = await alunoRepository.buscarAlunoPorId(alunoId);
  if (!aluno) {
    throw alunoNaoEncontrado(alunoId);
  }

  const monitor = await monitorRepository.buscarMonitorPorAlunoId(alunoId);
  if (!monitor) {
    throw new ErroNegocio(404, 'ALUNO_NAO_E_MONITOR', `O aluno ${alunoId} não é monitor.`);
  }

  const totalSessoes = await monitorRepository.contarSessoesDoMonitor(monitor.id);
  if (totalSessoes > 0) {
    throw monitorComSessoes(aluno.nome, totalSessoes);
  }

  try {
    await monitorRepository.removerMonitor(monitor.id);
  } catch (erro) {
    // 23503 = uma sessão foi criada entre a contagem e o DELETE; a FK barrou e nada foi apagado
    if ((erro as { code?: string }).code === '23503') {
      throw monitorComSessoes(aluno.nome, await monitorRepository.contarSessoesDoMonitor(monitor.id));
    }
    throw erro;
  }

  return alunoRepository.buscarAlunoComMonitor(alunoId);
}
