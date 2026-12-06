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

// a disciplina inteira (com o código), para o PUT e o DELETE
export async function buscarDisciplina(id: number) {
  const resultado = await pool.query<Disciplina>('SELECT id, codigo, nome FROM disciplina WHERE id = $1', [id]);
  return resultado.rows[0];
}

// UPPER nos dois lados: "ads101" e "ADS101" são o mesmo código
// no PUT, ignorarId tira da conta a própria disciplina (manter o código não é repetir)
export async function codigoEmUso(codigo: string, ignorarId?: number) {
  const resultado = await pool.query(
    'SELECT 1 FROM disciplina WHERE UPPER(codigo) = UPPER($1) AND id <> $2',
    [codigo, ignorarId ?? 0]
  );
  return resultado.rows.length > 0;
}

export async function inserirDisciplina(codigo: string, nome: string) {
  const resultado = await pool.query<Disciplina>(
    'INSERT INTO disciplina (codigo, nome) VALUES ($1, $2) RETURNING id, codigo, nome',
    [codigo, nome]
  );
  return resultado.rows[0];
}

// undefined = a disciplina não existe (foi apagada no meio do caminho)
export async function atualizarDisciplina(id: number, codigo: string, nome: string) {
  const resultado = await pool.query<Disciplina>(
    'UPDATE disciplina SET codigo = $2, nome = $3 WHERE id = $1 RETURNING id, codigo, nome',
    [id, codigo, nome]
  );
  return resultado.rows[0];
}

// quantos monitores atendem a disciplina e quantas sessões (de qualquer status) ela tem
export async function contarUsosDaDisciplina(id: number) {
  const resultado = await pool.query<{ monitores: number; sessoes: number }>(
    `SELECT (SELECT COUNT(*) FROM monitor_disciplina WHERE disciplina_id = $1)::int AS monitores,
            (SELECT COUNT(*) FROM sessao WHERE disciplina_id = $1)::int AS sessoes`,
    [id]
  );
  return resultado.rows[0];
}

// undefined = a disciplina não existe; com vínculo ou sessão, a FK barra com 23503
export async function removerDisciplina(id: number) {
  const resultado = await pool.query<Disciplina>(
    'DELETE FROM disciplina WHERE id = $1 RETURNING id, codigo, nome',
    [id]
  );
  return resultado.rows[0];
}
