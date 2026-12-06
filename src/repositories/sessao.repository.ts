import { pool } from '../db';


export type Sessao = {
  id: number;
  monitorId: number;
  monitorNome: string;
  disciplinaId: number;
  disciplinaNome: string;
  inicio: string;
  fim: string;
  duracaoMinutos: number;
  local: string;
  vagas: number;
  vagasDisponiveis: number;
  status: string;
};

// o fim vem calculado pelo controller (inicio + duracaoMinutos)
export type NovaSessao = {
  monitorId: number;
  disciplinaId: number;
  inicio: string;
  fim: string;
  local: string;
  vagas: number;
};

// filtros do GET, todos opcionais
export type FiltrosSessao = {
  disciplina?: number;
  status?: string;
  data?: string;
};

// to_char pra data vir como texto e não como Date (evita problema de fuso)
export const CONSULTA_BASE = `
  SELECT s.id,
         s.monitor_id    AS "monitorId",
         a.nome          AS "monitorNome",
         s.disciplina_id AS "disciplinaId",
         d.nome          AS "disciplinaNome",
         to_char(s.inicio, 'YYYY-MM-DD"T"HH24:MI:SS') AS inicio,
         to_char(s.fim,    'YYYY-MM-DD"T"HH24:MI:SS') AS fim,
         -- fim - inicio em minutos; sessões antigas podem ter duração fora da lista
         (EXTRACT(EPOCH FROM s.fim - s.inicio) / 60)::int AS "duracaoMinutos",
         s.local,
         s.vagas,
         -- vagas menos as inscrições ativas (::int porque o COUNT é bigint e o pg devolveria texto)
         (s.vagas - (SELECT COUNT(*) FROM inscricao i
                     WHERE i.sessao_id = s.id AND i.status = 'ATIVA'))::int AS "vagasDisponiveis",
         s.status
  FROM sessao s
  JOIN monitor m     ON m.id = s.monitor_id
  JOIN aluno a       ON a.id = m.aluno_id
  JOIN disciplina d  ON d.id = s.disciplina_id
`;

export async function listarSessoes(filtros: FiltrosSessao) {
  const condicoes: string[] = [];
  const valores: (string | number)[] = [];

  // só adiciona os filtros que vieram, numerando $1, $2...
  if (filtros.disciplina !== undefined) {
    valores.push(filtros.disciplina);
    condicoes.push('s.disciplina_id = $' + valores.length);
  }
  if (filtros.status !== undefined) {
    valores.push(filtros.status);
    condicoes.push('s.status = $' + valores.length);
  }
  if (filtros.data !== undefined) {
    valores.push(filtros.data);
    condicoes.push('s.inicio::date = $' + valores.length);
  }

  let sql = CONSULTA_BASE;
  if (condicoes.length > 0) {
    sql += ' WHERE ' + condicoes.join(' AND ');
  }
  sql += ' ORDER BY s.inicio, s.id';

  const resultado = await pool.query<Sessao>(sql, valores);
  return resultado.rows;
}

export async function buscarSessaoPorId(id: number) {
  const resultado = await pool.query<Sessao>(CONSULTA_BASE + ' WHERE s.id = $1', [id]);
  return resultado.rows[0];
}

// conflito de horário: sobrepõe se inicio_existente < novo_fim e fim_existente > novo_inicio
// devolve data e hora (DD/MM/YYYY HH:MM) pra mensagem, porque a sessão pode virar o dia
export async function buscarConflito(monitorId: number, inicio: string, fim: string, sessaoIgnorada: number | null = null) {
  const resultado = await pool.query<{ inicio: string; fim: string }>(
    `SELECT to_char(inicio, 'DD/MM/YYYY HH24:MI') AS inicio, to_char(fim, 'DD/MM/YYYY HH24:MI') AS fim
     FROM sessao
     WHERE monitor_id = $1
       AND status <> 'CANCELADA'
       AND inicio < $3
       AND fim > $2
       AND ($4::int IS NULL OR id <> $4)
     LIMIT 1`,
    [monitorId, inicio, fim, sessaoIgnorada]
  );
  return resultado.rows[0];
}

export async function inserirSessao(dados: NovaSessao) {
  const resultado = await pool.query<{ id: number }>(
    `INSERT INTO sessao (monitor_id, disciplina_id, inicio, fim, local, vagas, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'ABERTA')
     RETURNING id`,
    [dados.monitorId, dados.disciplinaId, dados.inicio, dados.fim, dados.local, dados.vagas]
  );
  return resultado.rows[0].id;
}


export async function contarInscricoesAtivas(sessaoId: number): Promise<number> {
  const resultado = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM inscricao WHERE sessao_id = $1 AND status = 'ATIVA'`,
    [sessaoId]
  );
  return resultado.rows[0].total;
}

// não altera nada (devolve false) se as vagas novas ficarem abaixo das inscrições ativas
export async function atualizarSessao(id: number, dados: NovaSessao): Promise<boolean> {
  const resultado = await pool.query(
    `UPDATE sessao
     SET inicio = $1, fim = $2, local = $3, vagas = $4
     WHERE id = $5
       AND $4 >= (SELECT COUNT(*) FROM inscricao WHERE sessao_id = $5 AND status = 'ATIVA')`,
    [dados.inicio, dados.fim, dados.local, dados.vagas, id]
  );
  return resultado.rowCount === 1;
}
export async function atualizarStatusSessao(id: number, novoStatus: string) {
  await pool.query('UPDATE sessao SET status = $1 WHERE id = $2', [novoStatus, id]);
}

// os horários são de Pelotas e o banco roda em UTC, por isso o AT TIME ZONE
// true se a data e hora (sem fuso, hora de Pelotas) já passou; mesma comparação do sessaoJaTerminou
export async function horarioJaPassou(dataHora: string): Promise<boolean> {
  const resultado = await pool.query<{ passou: boolean }>(
    `SELECT $1::timestamp < (now() AT TIME ZONE 'America/Sao_Paulo') AS passou`,
    [dataHora]
  );
  return resultado.rows[0].passou;
}

export async function sessaoJaTerminou(id: number): Promise<boolean> {
  const resultado = await pool.query<{ terminou: boolean }>(
    `SELECT fim <= (now() AT TIME ZONE 'America/Sao_Paulo') AS terminou FROM sessao WHERE id = $1`,
    [id]
  );
  return resultado.rows[0].terminou;
}
