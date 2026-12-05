import { pool } from '../db';

export type UsuarioDoBanco = {
  id: number;
  nome: string;
  senhaHash: string;
  papel: string;
  alunoId: number | null;
  monitorId: number | null;
};

// mesma consulta no login (por e-mail) e no exigirLogin (por id), só muda o WHERE
// LEFT JOIN no monitor: se o aluno do usuário é monitor, já vem o monitorId (senão vem null)
const SELECT_USUARIO = `
  SELECT u.id,
         u.nome,
         u.senha_hash AS "senhaHash",
         u.papel,
         u.aluno_id AS "alunoId",
         m.id AS "monitorId"
  FROM usuario u
  LEFT JOIN monitor m ON m.aluno_id = u.aluno_id`;

// LOWER pra "Ana.Souza@..." achar o mesmo usuário que "ana.souza@..."
export async function buscarUsuarioPorEmail(email: string) {
  const resultado = await pool.query<UsuarioDoBanco>(`${SELECT_USUARIO} WHERE LOWER(u.email) = LOWER($1)`, [email]);
  return resultado.rows[0];
}

export async function buscarUsuarioPorId(id: number) {
  const resultado = await pool.query<UsuarioDoBanco>(`${SELECT_USUARIO} WHERE u.id = $1`, [id]);
  return resultado.rows[0];
}
