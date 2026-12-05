// gera o senha_hash de uma senha nova, pra colar num INSERT da tabela usuario
// uso: npm run hash-senha -- minhaSenha
import { gerarHashDeSenha } from '../senha';

async function main() {
  const senha = process.argv[2];
  if (!senha) {
    console.log('Uso: npm run hash-senha -- minhaSenha');
    process.exit(1);
  }

  console.log(await gerarHashDeSenha(senha));
}

main();
