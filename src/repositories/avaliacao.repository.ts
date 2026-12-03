import { pool } from '../db';

export type Avaliacao = {
  id: number;
  inscricaoId: number;
  nota: number;
  comentario: string | null;
  criadaEm: string;
};

export type LinhaRelatorio = {
  monitorId: number;
  monitorNome: string;
  disciplinaId: number;
  disciplinaNome: string;
  media: number;
  quantidade: number;
};

const CAMPOS_AVALIACAO = `
  id,
  inscricao_id AS "inscricaoId",
  nota,
  comentario,
  to_char(criada_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS "criadaEm"
`;

export async function buscarAvaliacaoPorInscricao(inscricaoId: number) {
  const resultado = await pool.query<Avaliacao>(
    `SELECT ${CAMPOS_AVALIACAO} FROM avaliacao WHERE inscricao_id = $1`,
    [inscricaoId]
  );
  return resultado.rows[0];
}

// o banco roda em UTC, então criada_em vai na hora de Pelotas
export async function inserirAvaliacao(inscricaoId: number, nota: number, comentario: string | null) {
  const resultado = await pool.query<Avaliacao>(
    `INSERT INTO avaliacao (inscricao_id, nota, comentario, criada_em)
     VALUES ($1, $2, $3, now() AT TIME ZONE 'America/Sao_Paulo')
     RETURNING ${CAMPOS_AVALIACAO}`,
    [inscricaoId, nota, comentario]
  );
  return resultado.rows[0];
}

// ::float e ::int porque o pg devolve numeric e bigint como texto
export async function relatorioDeAvaliacoes() {
  const resultado = await pool.query<LinhaRelatorio>(
    `SELECT s.monitor_id    AS "monitorId",
            al.nome         AS "monitorNome",
            s.disciplina_id AS "disciplinaId",
            d.nome          AS "disciplinaNome",
            ROUND(AVG(a.nota), 1)::float AS media,
            COUNT(*)::int                AS quantidade
     FROM avaliacao a
     JOIN inscricao i ON i.id = a.inscricao_id
     JOIN sessao s    ON s.id = i.sessao_id
     JOIN monitor m   ON m.id = s.monitor_id
     JOIN aluno al    ON al.id = m.aluno_id
     JOIN disciplina d ON d.id = s.disciplina_id
     GROUP BY s.monitor_id, al.nome, s.disciplina_id, d.nome
     ORDER BY al.nome, d.nome`
  );
  return resultado.rows;
}