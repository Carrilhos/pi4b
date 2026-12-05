import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as inscricaoService from '../services/inscricao.service';

const MAIOR_INTEGER = 2147483647;

function ehInteiroPositivo(valor: unknown) {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= MAIOR_INTEGER;
}

// POST /sessoes/:id/inscricoes
export async function criarInscricao(req: Request, res: Response, next: NextFunction) {
  try {
    // req.usuario foi preenchido pelo exigirLogin da rota
    const usuario = req.usuario!;
    const detalhes: Detalhe[] = [];

    const texto = String(req.params.id);
    const idValido = /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
    if (!idValido) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }

    // ALUNO e MONITOR podem deixar o alunoId de fora: aí vale o aluno logado (o ADMIN precisa informar)
    let alunoId = (req.body ?? {}).alunoId;
    if (alunoId === undefined && (usuario.papel === 'ALUNO' || usuario.papel === 'MONITOR')) {
      alunoId = usuario.alunoId;
    }
    if (!ehInteiroPositivo(alunoId)) {
      detalhes.push({ campo: 'alunoId', problema: 'obrigatório, deve ser um inteiro entre 1 e 2147483647' });
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    const inscricao = await inscricaoService.criarInscricao(Number(texto), alunoId, usuario);
    res.status(201).json(inscricao);
  } catch (erro) {
    next(erro);
  }
}

function lerId(valor: unknown) {
  const texto = String(valor);
  const valido = /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
  if (!valido) {
    throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', [
      { campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' },
    ]);
  }
  return Number(texto);
}

// GET /alunos/:id/inscricoes
export async function listarInscricoesDoAluno(req: Request, res: Response, next: NextFunction) {
  try {
    const alunoId = lerId(req.params.id);
    const inscricoes = await inscricaoService.listarInscricoesDoAluno(alunoId, req.usuario!);
    res.status(200).json(inscricoes);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /inscricoes/:id
export async function cancelarInscricao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const inscricao = await inscricaoService.cancelarInscricao(id, req.usuario!);
    res.status(200).json(inscricao);
  } catch (erro) {
    next(erro);
  }
}

// GET /sessoes/:id/inscricoes
export async function listarInscricoesDaSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    const { status } = req.query;
    const detalhes: Detalhe[] = [];

    if (!/^\d+$/.test(texto) || Number(texto) < 1 || Number(texto) > MAIOR_INTEGER) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }
    if (status !== undefined && status !== 'ATIVA' && status !== 'CANCELADA') {
      detalhes.push({ campo: 'status', problema: 'deve ser ATIVA ou CANCELADA' });
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    const inscricoes = await inscricaoService.listarInscricoesDaSessao(
      Number(texto),
      status as string | undefined,
      req.usuario!
    );
    res.status(200).json(inscricoes);
  } catch (erro) {
    next(erro);
  }
}