import { ErroNegocio } from '../erros';
import * as disciplinaRepository from '../repositories/disciplina.repository';
import * as alunoRepository from '../repositories/aluno.repository';

export async function listarDisciplinas() {
  return disciplinaRepository.listarDisciplinas();
}

export async function listarAlunos() {
  return alunoRepository.listarAlunos();
}

function codigoJaCadastrado() {
  return new ErroNegocio(409, 'DISCIPLINA_JA_CADASTRADA', 'Já existe uma disciplina com esse código.');
}

function disciplinaNaoEncontrada(id: number) {
  return new ErroNegocio(404, 'DISCIPLINA_NAO_ENCONTRADA', `Disciplina ${id} não encontrada.`);
}

// 23505 = duas requisições ao mesmo tempo com o mesmo código (passaram juntas pela checagem do código)
function ehCodigoRepetido(erro: unknown) {
  return (erro as { code?: string }).code === '23505';
}

// o controller já validou e limpou: código em maiúsculas, textos sem espaços em volta
export async function criarDisciplina(codigo: string, nome: string) {
  if (await disciplinaRepository.codigoEmUso(codigo)) {
    throw codigoJaCadastrado();
  }

  try {
    return await disciplinaRepository.inserirDisciplina(codigo, nome);
  } catch (erro) {
    if (ehCodigoRepetido(erro)) {
      throw codigoJaCadastrado();
    }
    throw erro;
  }
}

// troca código e nome; o código não pode ser o de outra disciplina
export async function atualizarDisciplina(id: number, codigo: string, nome: string) {
  if (!(await disciplinaRepository.buscarDisciplina(id))) {
    throw disciplinaNaoEncontrada(id);
  }
  if (await disciplinaRepository.codigoEmUso(codigo, id)) {
    throw codigoJaCadastrado();
  }

  try {
    const disciplina = await disciplinaRepository.atualizarDisciplina(id, codigo, nome);
    // apagada entre a busca e o UPDATE
    if (!disciplina) {
      throw disciplinaNaoEncontrada(id);
    }
    return disciplina;
  } catch (erro) {
    if (ehCodigoRepetido(erro)) {
      throw codigoJaCadastrado();
    }
    throw erro;
  }
}

function disciplinaEmUso(codigo: string, usos: { monitores: number; sessoes: number }) {
  const motivos: string[] = [];
  // o que fazer, para cada motivo
  const saidas: string[] = [];
  if (usos.monitores > 0) {
    motivos.push(usos.monitores === 1 ? 'é atendida por 1 monitor' : `é atendida por ${usos.monitores} monitores`);
    saidas.push('Para excluir, tire a disciplina dos monitores antes.');
  }
  if (usos.sessoes > 0) {
    motivos.push(
      (usos.sessoes === 1 ? 'tem 1 sessão registrada' : `tem ${usos.sessoes} sessões registradas`) +
        ' (contando as canceladas e as concluídas)'
    );
    saidas.push('O histórico de sessões não pode ser apagado.');
  }
  // corrida: o vínculo que barrou o DELETE já sumiu na nova contagem
  if (motivos.length === 0) {
    motivos.push('passou a ser usada por um monitor ou por uma sessão');
  }
  return new ErroNegocio(
    422,
    'DISCIPLINA_EM_USO',
    [`A disciplina ${codigo} não pode ser excluída porque ${motivos.join(' e ')}.`, ...saidas].join(' ')
  );
}

// só apaga disciplina sem monitores e sem sessões (de qualquer status), pra não perder o histórico
export async function removerDisciplina(id: number) {
  const disciplina = await disciplinaRepository.buscarDisciplina(id);
  if (!disciplina) {
    throw disciplinaNaoEncontrada(id);
  }

  const usos = await disciplinaRepository.contarUsosDaDisciplina(id);
  if (usos.monitores > 0 || usos.sessoes > 0) {
    throw disciplinaEmUso(disciplina.codigo, usos);
  }

  try {
    const removida = await disciplinaRepository.removerDisciplina(id);
    // apagada por outra requisição entre a busca e o DELETE
    if (!removida) {
      throw disciplinaNaoEncontrada(id);
    }
    return removida;
  } catch (erro) {
    // 23503 = um vínculo ou sessão foi criado entre a contagem e o DELETE; a FK barrou e nada foi apagado
    if ((erro as { code?: string }).code === '23503') {
      throw disciplinaEmUso(disciplina.codigo, await disciplinaRepository.contarUsosDaDisciplina(id));
    }
    throw erro;
  }
}
