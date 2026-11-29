import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as inscricaoService from '../services/inscricao.service';

const MAIOR_INTEGER = 2147483647;

function ehInteiroPositivo(valor: unknown) {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= MAIOR_INTEGER;
}

// POST /sessoes/:id/inscricoes
// Enquanto não existe login, o alunoId vem no corpo (a T24 troca pelo usuário logado).
export async function criarInscricao(req: Request, res: Response, next: NextFunction) {
  try {
    const detalhes: Detalhe[] = [];

    // O id da sessão vem na URL, sempre como texto.
    const texto = String(req.params.id);
    const idValido = /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
    if (!idValido) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro positivo' });
    }

    const { alunoId } = req.body ?? {};
    if (!ehInteiroPositivo(alunoId)) {
      detalhes.push({ campo: 'alunoId', problema: 'obrigatório, deve ser um inteiro maior que zero' });
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    const inscricao = await inscricaoService.criarInscricao(Number(texto), alunoId);
    res.status(201).json(inscricao);
  } catch (erro) {
    next(erro);
  }
}

// Lê o id que vem na URL. Se não for um inteiro positivo, lança 400.
function lerId(valor: unknown) {
  const texto = String(valor);
  const valido = /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
  if (!valido) {
    throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', [
      { campo: 'id', problema: 'deve ser um inteiro positivo' },
    ]);
  }
  return Number(texto);
}

// GET /alunos/:id/inscricoes
export async function listarInscricoesDoAluno(req: Request, res: Response, next: NextFunction) {
  try {
    const alunoId = lerId(req.params.id);
    const inscricoes = await inscricaoService.listarInscricoesDoAluno(alunoId);
    // Sem inscrições devolve [] com 200: uma lista vazia não é um erro.
    res.status(200).json(inscricoes);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /inscricoes/:id
// Não apaga a linha: o service muda o status para CANCELADA.
export async function cancelarInscricao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const inscricao = await inscricaoService.cancelarInscricao(id);
    res.status(200).json(inscricao);
  } catch (erro) {
    next(erro);
  }
}

// GET /sessoes/:id/inscricoes
// Filtro opcional: ?status=ATIVA ou ?status=CANCELADA.
export async function listarInscricoesDaSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    const { status } = req.query;
    const detalhes: Detalhe[] = [];

    if (!/^\d+$/.test(texto) || Number(texto) < 1 || Number(texto) > MAIOR_INTEGER) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro positivo' });
    }
    if (status !== undefined && status !== 'ATIVA' && status !== 'CANCELADA') {
      detalhes.push({ campo: 'status', problema: 'deve ser ATIVA ou CANCELADA' });
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    const inscricoes = await inscricaoService.listarInscricoesDaSessao(Number(texto), status as string | undefined);
    // Sem inscritos devolve [] com 200: uma lista vazia não é um erro.
    res.status(200).json(inscricoes);
  } catch (erro) {
    next(erro);
  }
}