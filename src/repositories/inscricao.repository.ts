import { pool } from '../db';
import { CONSULTA_BASE } from './sessao.repository';

// Campos devolvidos ao cliente, já em camelCase e com a data em texto (sem objeto Date).
const CAMPOS_INSCRICAO = `
  id,
  sessao_id AS "sessaoId",
  aluno_id AS "alunoId",
  status,
  to_char(criada_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS "criadaEm"
`;

// O aluno é o monitor desta sessão? (o monitor não pode se inscrever na própria sessão)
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

// O aluno já tem inscrição ATIVA nesta sessão?
export async function existeInscricaoAtiva(sessaoId: number, alunoId: number): Promise<boolean> {
  const resultado = await pool.query(
    `SELECT 1 FROM inscricao
     WHERE sessao_id = $1 AND aluno_id = $2 AND status = 'ATIVA'`,
    [sessaoId, alunoId]
  );
  return resultado.rows.length > 0;
}

// Insere a inscrição SOMENTE se ainda houver vaga: a conta de vagas e o INSERT
// acontecem no mesmo comando. Se não houver vaga, nada é inserido e devolve undefined.
export async function inserirInscricaoSeHouverVaga(sessaoId: number, alunoId: number) {
  const resultado = await pool.query(
    `INSERT INTO inscricao (sessao_id, aluno_id)
     SELECT $1::int, $2::int
     WHERE (SELECT vagas FROM sessao WHERE id = $1)
         > (SELECT COUNT(*) FROM inscricao WHERE sessao_id = $1 AND status = 'ATIVA')
     RETURNING ${CAMPOS_INSCRICAO}`,
    [sessaoId, alunoId]
  );
  return resultado.rows[0];
}

// ---------- T15: cancelar inscrição ----------

// Devolve a inscrição com o id informado, ou undefined se não existir.
export async function buscarInscricaoPorId(id: number) {
  const resultado = await pool.query(`SELECT ${CAMPOS_INSCRICAO} FROM inscricao WHERE id = $1`, [id]);
  return resultado.rows[0];
}

// Muda o status para CANCELADA. A condição "status = 'ATIVA'" evita cancelar duas vezes
// se dois pedidos chegarem juntos. Devolve a inscrição atualizada, ou undefined se não havia ATIVA.
// A vaga é liberada sozinha: vagasDisponiveis conta só as inscrições ATIVAS.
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

// ---------- T17: inscrições de um aluno ----------

// Lista as inscrições do aluno (de qualquer status), cada uma com a sessão completa em "sessao".
// A CONSULTA_BASE entra como subconsulta, então o objeto Sessao é o mesmo dos outros endpoints.
// Ordenadas pelo início da sessão (o texto ISO ordena igual à data).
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

// ---------- T16: inscritos de uma sessão ----------

// Lista quem se inscreveu na sessão (id da inscrição, aluno, nome, matrícula e status), ordenados pelo nome.
// O filtro de status é opcional: sem ele, devolve as inscrições de qualquer status.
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