import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as avaliacaoService from '../services/avaliacao.service';

const MAIOR_INTEGER = 2147483647;
const MAXIMO_COMENTARIO = 500;

// POST /inscricoes/:id/avaliacao
export async function criarAvaliacao(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    const { nota, comentario } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!/^\d+$/.test(texto) || Number(texto) < 1 || Number(texto) > MAIOR_INTEGER) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }

    if (typeof nota !== 'number' || !Number.isInteger(nota) || nota < 1 || nota > 5) {
      detalhes.push({ campo: 'nota', problema: 'obrigatório, deve ser um inteiro de 1 a 5' });
    }

    // comentário vazio ou só com espaços vira null
    let comentarioLimpo: string | null = null;
    if (comentario !== undefined && comentario !== null) {
      if (typeof comentario !== 'string' || comentario.trim().length > MAXIMO_COMENTARIO) {
        detalhes.push({ campo: 'comentario', problema: 'opcional, texto de até 500 caracteres' });
      } else if (comentario.trim() !== '') {
        comentarioLimpo = comentario.trim();
      }
    }

    if (detalhes.length > 0) {
      throw new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
    }

    const avaliacao = await avaliacaoService.criarAvaliacao(Number(texto), nota, comentarioLimpo, req.usuario!);
    res.status(201).json(avaliacao);
  } catch (erro) {
    next(erro);
  }
}

// GET /relatorios/avaliacoes
export async function relatorioDeAvaliacoes(req: Request, res: Response, next: NextFunction) {
  try {
    const relatorio = await avaliacaoService.relatorioDeAvaliacoes();
    res.status(200).json(relatorio);
  } catch (erro) {
    next(erro);
  }
}