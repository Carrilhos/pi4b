import { pool } from '../db';

// Avaliação como a API devolve (camelCase). O comentário é null quando o aluno não escreve nada.
export type Avaliacao = {
  id: number;
  inscricaoId: number;
  nota: number;
  comentario: string | null;
  criadaEm: string;
};

// Uma linha do relatório: média e quantidade de avaliações de um monitor em uma disciplina.
export type LinhaRelatorio = {
  monitorId: number;
  monitorNome: string;
  disciplinaId: number;
  disciplinaNome: string;
  media: number;
  quantidade: number;
};

// Campos devolvidos ao cliente, com a data em texto (sem objeto Date).
const CAMPOS_AVALIACAO = `
  id,
  inscricao_id AS "inscricaoId",
  nota,
  comentario,
  to_char(criada_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS "criadaEm"
`;

// Devolve a avaliação desta inscrição, ou undefined se ela ainda não foi avaliada.
export async function buscarAvaliacaoPorInscricao(inscricaoId: number) {
  const resultado = await pool.query<Avaliacao>(
    `SELECT ${CAMPOS_AVALIACAO} FROM avaliacao WHERE inscricao_id = $1`,
    [inscricaoId]
  );
  return resultado.rows[0];
}

// Grava a avaliação e devolve o que foi gravado.
export async function inserirAvaliacao(inscricaoId: number, nota: number, comentario: string | null) {
  const resultado = await pool.query<Avaliacao>(
    `INSERT INTO avaliacao (inscricao_id, nota, comentario)
     VALUES ($1, $2, $3)
     RETURNING ${CAMPOS_AVALIACAO}`,
    [inscricaoId, nota, comentario]
  );
  return resultado.rows[0];
}

// Relatório para a coordenação: média e quantidade de avaliações por monitor e disciplina.
// O caminho é avaliação -> inscrição -> sessão (de onde vêm o monitor e a disciplina).
// ROUND(AVG(nota), 1)::float e COUNT(*)::int: o pg devolve numeric e bigint como texto,
// então convertemos no SQL para a API devolver números de verdade.
// Sem avaliações, o GROUP BY não gera nenhuma linha e o resultado é uma lista vazia.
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