import { pool } from '../db';

export async function buscarAlunoPorId(id: number) {
  const resultado = await pool.query<{ id: number; nome: string }>(
    'SELECT id, nome FROM aluno WHERE id = $1',
    [id]
  );
  return resultado.rows[0];
}

// o e-mail não vai na resposta; monitorId é null para quem não é monitor
export type Aluno = { id: number; nome: string; matricula: string; curso: string; monitorId: number | null };

// LEFT JOIN no monitor: quem não é monitor vem com monitorId null
const CONSULTA_ALUNO = `
  SELECT a.id, a.nome, a.matricula, a.curso, m.id AS "monitorId"
  FROM aluno a
  LEFT JOIN monitor m ON m.aluno_id = a.id
`;

export async function listarAlunos() {
  const resultado = await pool.query<Aluno>(CONSULTA_ALUNO + ' ORDER BY a.nome, a.id');
  return resultado.rows;
}

export async function buscarAlunoComMonitor(id: number) {
  const resultado = await pool.query<Aluno>(CONSULTA_ALUNO + ' WHERE a.id = $1', [id]);
  return resultado.rows[0];
}

// o e-mail não pode repetir nem entre os alunos nem entre os usuários (coordenação e admin não são alunos)
// LOWER nos dois lados: "Ana@x" e "ana@x" são o mesmo e-mail
export async function emailEmUso(email: string) {
  const resultado = await pool.query(
    `SELECT 1 FROM aluno WHERE LOWER(email) = LOWER($1)
     UNION ALL
     SELECT 1 FROM usuario WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return resultado.rows.length > 0;
}

export async function matriculaEmUso(matricula: string) {
  const resultado = await pool.query('SELECT 1 FROM aluno WHERE matricula = $1', [matricula]);
  return resultado.rows.length > 0;
}

export type NovoAluno = {
  nome: string;
  email: string;
  matricula: string;
  curso: string;
  senhaHash: string;
  monitor: boolean;
};

// aluno, usuário (login) e, se pedido, monitor no mesmo comando: ou grava tudo ou nada
// o usuário fica com papel ALUNO mesmo sendo monitor: quem decide o MONITOR no login é a tabela monitor
// o monitor nasce ativo e sem disciplinas
export async function inserirAlunoComUsuario(novo: NovoAluno) {
  const resultado = await pool.query<{ id: number }>(
    `WITH novo AS (
       INSERT INTO aluno (nome, email, matricula, curso) VALUES ($1, $2, $3, $4) RETURNING id
     ), login AS (
       INSERT INTO usuario (nome, email, senha_hash, papel, aluno_id)
       SELECT $1, $2, $5, 'ALUNO', novo.id FROM novo
     ), monitor AS (
       INSERT INTO monitor (aluno_id)
       SELECT novo.id FROM novo WHERE $6::boolean
     )
     SELECT id FROM novo`,
    [novo.nome, novo.email, novo.matricula, novo.curso, novo.senhaHash, novo.monitor]
  );
  return resultado.rows[0].id;
}
