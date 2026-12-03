import * as disciplinaRepository from '../repositories/disciplina.repository';
import * as alunoRepository from '../repositories/aluno.repository';

export async function listarDisciplinas() {
  return disciplinaRepository.listarDisciplinas();
}

export async function listarAlunos() {
  return alunoRepository.listarAlunos();
}