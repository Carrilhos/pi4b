import { Pool } from 'pg';

// pool de conexões usado por todos os repositories
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // supabase exige SSL
});

// sem isso a API cai quando o banco derruba uma conexão parada
pool.on('error', (erro) => {
  console.error('Erro em conexão ociosa do banco:', erro.message);
});
