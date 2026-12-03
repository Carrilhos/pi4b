import { pool } from '../db';
import { CONSULTA_BASE } from './sessao.repository';

const CAMPOS_INSCRICAO = `
  id,
  sessao_id AS "sessaoId",
  aluno_id AS "alunoId",
  status,
  to_char(criada_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS "criadaEm"
`;

export async function alunoEhMonitorDaSessao(sessaoId: number, alunoId: number): Promise<boolean> {
  const resultado = await pool.query(
    `SELECT 1
     FROM sessao s
     JOIN monitor m ON m.id = s.monitor_id
     WHERE s.id = $1 AND m.aluno_id = $2`,
    [sessaoId, alunoId]
  );
  return resultado.rows.length > 0;
}

export async function existeInscricaoAtiva(sessaoId: number, alunoId: number): Promise<boolean> {
  const resultado = await pool.query(
    `SELECT 1 FROM inscricao
     WHERE sessao_id = $1 AND aluno_id = $2 AND status = 'ATIVA'`,
    [sessaoId, alunoId]
  );
  return resultado.rows.length > 0;
}

// só insere se ainda tiver vaga; se estiver lotada não insere nada e devolve undefined
// criada_em na hora de Pelotas (o banco roda em UTC)
export async function inserirInscricaoSeHouverVaga(sessaoId: number, alunoId: number) {
  const resultado = await pool.query(
    `INSERT INTO inscricao (sessao_id, aluno_id, criada_em)
     SELECT $1::int, $2::int, now() AT TIME ZONE 'America/Sao_Paulo'
     WHERE (SELECT vagas FROM sessao WHERE id = $1 FOR SHARE)
         > (SELECT COUNT(*) FROM inscricao WHERE sessao_id = $1 AND status = 'ATIVA')
     RETURNING ${CAMPOS_INSCRICAO}`,
    [sessaoId, alunoId]
  );
  return resultado.rows[0];
}

export async function buscarInscricaoPorId(id: number) {
  const resultado = await pool.query(`SELECT ${CAMPOS_INSCRICAO} FROM inscricao WHERE id = $1`, [id]);
  return resultado.rows[0];
}

// não precisa mexer nas vagas: vagasDisponiveis só conta as inscrições ATIVAS
export async function cancelarInscricao(id: number) {
  const resultado = await pool.query(
    `UPDATE inscricao
     SET status = 'CANCELADA'
     WHERE id = $1 AND status = 'ATIVA'
     RETURNING ${CAMPOS_INSCRICAO}`,
    [id]
  );
  return resultado.rows[0];
}

// usa a CONSULTA_BASE pra sessão vir igual à dos outros endpoints
export async function listarInscricoesDoAluno(alunoId: number) {
  const resultado = await pool.query(
    `SELECT i.id,
            i.sessao_id AS "sessaoId",
            i.aluno_id AS "alunoId",
            i.status,
            to_char(i.criada_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS "criadaEm",
            to_jsonb(sc) AS sessao
     FROM inscricao i
     JOIN (${CONSULTA_BASE}) sc ON sc.id = i.sessao_id
     WHERE i.aluno_id = $1
     ORDER BY sc.inicio, i.id`,
    [alunoId]
  );
  return resultado.rows;
}

export async function listarInscricoesDaSessao(sessaoId: number, status?: string) {
  const valores: (number | string)[] = [sessaoId];
  let condicaoStatus = '';

  if (status !== undefined) {
    valores.push(status);
    condicaoStatus = ' AND i.status = $2';
  }

  const resultado = await pool.query(
    `SELECT i.id,
            i.aluno_id AS "alunoId",
            a.nome,
            a.matricula,
            i.status
     FROM inscricao i
     JOIN aluno a ON a.id = i.aluno_id
     WHERE i.sessao_id = $1${condicaoStatus}
     ORDER BY a.nome, i.id`,
    valores
  );
  return resultado.rows;
}