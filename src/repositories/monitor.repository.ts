import { pool } from '../db';

export async function buscarMonitorPorId(id: number) {
  const resultado = await pool.query<{ id: number; ativo: boolean }>(
    'SELECT id, ativo FROM monitor WHERE id = $1',
    [id]
  );
  return resultado.rows[0];
}

// RN1: o monitor atende a disciplina?
export async function monitorAtendeDisciplina(monitorId: number, disciplinaId: number) {
  const resultado = await pool.query(
    'SELECT 1 FROM monitor_disciplina WHERE monitor_id = $1 AND disciplina_id = $2',
    [monitorId, disciplinaId]
  );
  return resultado.rows.length > 0;
}

export type Monitor = {
  id: number;
  alunoId: number;
  nome: string;
  ativo: boolean;
  disciplinas: number[];
};

export type FiltrosMonitor = {
  disciplina?: number;
  ativo?: boolean;
};

// COALESCE pra vir [] em vez de null quando o monitor não tem disciplina
const CONSULTA_MONITOR = `
  SELECT m.id,
         m.aluno_id AS "alunoId",
         a.nome,
         m.ativo,
         COALESCE(
           (SELECT array_agg(md.disciplina_id ORDER BY md.disciplina_id)
            FROM monitor_disciplina md
            WHERE md.monitor_id = m.id),
           '{}'::int[]
         ) AS disciplinas
  FROM monitor m
  JOIN aluno a ON a.id = m.aluno_id
`;

export async function listarMonitores(filtros: FiltrosMonitor) {
  const condicoes: string[] = [];
  const valores: (number | boolean)[] = [];

  if (filtros.disciplina !== undefined) {
    valores.push(filtros.disciplina);
    condicoes.push(
      'EXISTS (SELECT 1 FROM monitor_disciplina f WHERE f.monitor_id = m.id AND f.disciplina_id = $' + valores.length + ')'
    );
  }
  if (filtros.ativo !== undefined) {
    valores.push(filtros.ativo);
    condicoes.push('m.ativo = $' + valores.length);
  }

  const where = condicoes.length > 0 ? ' WHERE ' + condicoes.join(' AND ') : '';
  const resultado = await pool.query<Monitor>(CONSULTA_MONITOR + where + ' ORDER BY a.nome, m.id', valores);
  return resultado.rows;
}

export async function buscarMonitorComDisciplinas(id: number) {
  const resultado = await pool.query<Monitor>(CONSULTA_MONITOR + ' WHERE m.id = $1', [id]);
  return resultado.rows[0];
}

export async function buscarMonitorPorAlunoId(alunoId: number) {
  const resultado = await pool.query<{ id: number }>('SELECT id FROM monitor WHERE aluno_id = $1', [alunoId]);
  return resultado.rows[0];
}

// monitor e disciplinas no mesmo comando: ou grava tudo ou nada
export async function inserirMonitor(alunoId: number, disciplinaIds: number[]) {
  const resultado = await pool.query<{ id: number }>(
    `WITH novo AS (
       INSERT INTO monitor (aluno_id) VALUES ($1) RETURNING id
     ), vinculos AS (
       INSERT INTO monitor_disciplina (monitor_id, disciplina_id)
       SELECT novo.id, d FROM novo, unnest($2::int[]) AS d
     )
     SELECT id FROM novo`,
    [alunoId, disciplinaIds]
  );
  return resultado.rows[0].id;
}

export async function atualizarAtivoMonitor(id: number, ativo: boolean) {
  await pool.query('UPDATE monitor SET ativo = $1 WHERE id = $2', [ativo, id]);
}