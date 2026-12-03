import { pool } from '../db';

export async function buscarDisciplinaPorId(id: number) {
  const resultado = await pool.query<{ id: number; nome: string }>(
    'SELECT id, nome FROM disciplina WHERE id = $1',
    [id]
  );
  return resultado.rows[0];
}

export type Disciplina = { id: number; codigo: string; nome: string };

export async function listarDisciplinas() {
  const resultado = await pool.query<Disciplina>(
    'SELECT id, codigo, nome FROM disciplina ORDER BY codigo'
  );
  return resultado.rows;
}