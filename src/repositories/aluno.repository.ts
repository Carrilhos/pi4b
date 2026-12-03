import { pool } from '../db';

export async function buscarAlunoPorId(id: number) {
  const resultado = await pool.query<{ id: number; nome: string }>(
    'SELECT id, nome FROM aluno WHERE id = $1',
    [id]
  );
  return resultado.rows[0];
}

// o e-mail não vai na resposta
export type Aluno = { id: number; nome: string; matricula: string; curso: string };

export async function listarAlunos() {
  const resultado = await pool.query<Aluno>(
    'SELECT id, nome, matricula, curso FROM aluno ORDER BY nome'
  );
  return resultado.rows;
}