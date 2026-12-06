import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as authService from '../services/auth.service';

// 254 é o maior e-mail possível; a senha tem limite pra ninguém mandar um texto enorme pro scrypt
const MAX_EMAIL = 254;
const MAX_SENHA = 200;

function ehTextoValido(valor: unknown, maximo: number) {
  return typeof valor === 'string' && valor.trim().length > 0 && valor.length <= maximo;
}

// POST /login
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, senha } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!ehTextoValido(email, MAX_EMAIL)) {
      detalhes.push({ campo: 'email', problema: `obrigatório, texto de 1 a ${MAX_EMAIL} caracteres` });
    }
    if (!ehTextoValido(senha, MAX_SENHA)) {
      detalhes.push({ campo: 'senha', problema: `obrigatório, texto de 1 a ${MAX_SENHA} caracteres` });
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    // espaços em volta do e-mail são ignorados; a senha vai do jeito que veio
    const resultado = await authService.login(email.trim(), senha);
    res.status(200).json(resultado);
  } catch (erro) {
    next(erro);
  }
}

// GET /me
export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    // o exigirLogin já preencheu req.usuario
    const usuario = await authService.buscarMe(req.usuario!.id);
    res.status(200).json(usuario);
  } catch (erro) {
    next(erro);
  }
}
