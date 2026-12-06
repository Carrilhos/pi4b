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
  semDisciplinas?: boolean;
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
  // true: só quem não atende nenhuma disciplina; false: só quem atende pelo menos uma
  if (filtros.semDisciplinas !== undefined) {
    condicoes.push(
      (filtros.semDisciplinas ? 'NOT ' : '') + 'EXISTS (SELECT 1 FROM monitor_disciplina v WHERE v.monitor_id = m.id)'
    );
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

export type DisciplinaComSessaoAberta = { nome: string; sessoes: number };

// troca a lista de disciplinas do monitor pela nova, no mesmo comando: ou grava tudo ou nada
// apaga só as que saíram e insere só as que entraram (as que ficam não são mexidas)
// lista vazia apaga todas: "<> ALL" de lista vazia é sempre verdadeiro
// se alguma que sai tem sessão ABERTA do monitor (mesmo com o horário já passado), nada é gravado
// e o comando devolve essas disciplinas; a checagem e a gravação são o mesmo comando, então
// não há intervalo entre conferir e apagar
// limitação: um POST /sessoes ao mesmo tempo pode conferir que o monitor atende a disciplina antes
// deste comando e gravar a sessão depois; resolver isso exigiria transação com trava nos dois lados
export async function substituirDisciplinasDoMonitor(monitorId: number, disciplinaIds: number[]) {
  const resultado = await pool.query<DisciplinaComSessaoAberta>(
    `WITH bloqueadas AS (
       SELECT s.disciplina_id, COUNT(*)::int AS sessoes
       FROM sessao s
       JOIN monitor_disciplina md ON md.monitor_id = s.monitor_id AND md.disciplina_id = s.disciplina_id
       WHERE s.monitor_id = $1 AND s.status = 'ABERTA' AND s.disciplina_id <> ALL($2::int[])
       GROUP BY s.disciplina_id
     ), removidas AS (
       DELETE FROM monitor_disciplina
       WHERE monitor_id = $1 AND disciplina_id <> ALL($2::int[])
         AND NOT EXISTS (SELECT 1 FROM bloqueadas)
     ), novas AS (
       INSERT INTO monitor_disciplina (monitor_id, disciplina_id)
       SELECT $1, d FROM unnest($2::int[]) AS d
       WHERE NOT EXISTS (SELECT 1 FROM bloqueadas)
       ON CONFLICT (monitor_id, disciplina_id) DO NOTHING
     )
     SELECT d.nome, b.sessoes
     FROM bloqueadas b
     JOIN disciplina d ON d.id = b.disciplina_id
     ORDER BY d.nome, d.id`,
    [monitorId, disciplinaIds]
  );
  // lista vazia = gravou
  return resultado.rows;
}

export async function atualizarAtivoMonitor(id: number, ativo: boolean) {
  await pool.query('UPDATE monitor SET ativo = $1 WHERE id = $2', [ativo, id]);
}
// quantas sessões o monitor tem, de qualquer status (ABERTA, CANCELADA ou CONCLUIDA)
export async function contarSessoesDoMonitor(monitorId: number) {
  const resultado = await pool.query<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM sessao WHERE monitor_id = $1',
    [monitorId]
  );
  return resultado.rows[0].total;
}

// apaga os vínculos com disciplinas e o monitor no mesmo comando: ou apaga tudo ou nada
// se o monitor tiver sessão, a FK da sessao barra (erro 23503) e nada é apagado
export async function removerMonitor(monitorId: number) {
  await pool.query(
    `WITH vinculos AS (
       DELETE FROM monitor_disciplina WHERE monitor_id = $1
     )
     DELETE FROM monitor WHERE id = $1`,
    [monitorId]
  );
}
