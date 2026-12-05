import crypto from 'crypto';
import { promisify } from 'util';

// versão do scrypt que devolve Promise, pra não travar o servidor enquanto calcula
const scrypt = promisify(crypto.scrypt) as (senha: string, salt: string, tamanho: number) => Promise<Buffer>;

// formato guardado no banco: "<salt>:<hash>", os dois em hex
// o salt entra no scrypt como texto (a string hex), não convertido pra bytes
export async function gerarHashDeSenha(senha: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(senha, salt, 64);
  return salt + ':' + hash.toString('hex');
}

export async function senhaConfere(senha: string, senhaHash: string) {
  const [salt, hashGuardado] = senhaHash.split(':');
  if (!salt || !hashGuardado) {
    return false;
  }

  const guardado = Buffer.from(hashGuardado, 'hex');
  const calculado = await scrypt(senha, salt, 64);

  // timingSafeEqual dá erro se os tamanhos forem diferentes
  if (guardado.length !== calculado.length) {
    return false;
  }

  // compara em tempo constante, pra não dar pista de quantos bytes bateram
  return crypto.timingSafeEqual(guardado, calculado);
}
