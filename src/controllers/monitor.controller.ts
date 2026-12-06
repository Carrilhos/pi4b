import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as monitorService from '../services/monitor.service';
import { FiltrosMonitor } from '../repositories/monitor.repository';

const MAIOR_INTEGER = 2147483647;

function erroDeValidacao(detalhes: Detalhe[]) {
  return new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
}

function ehIdValido(texto: string) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
}

function ehInteiroPositivo(valor: unknown) {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= MAIOR_INTEGER;
}

// GET /monitores
export async function listarMonitores(req: Request, res: Response, next: NextFunction) {
  try {
    const { disciplina, ativo, semDisciplinas } = req.query;
    const filtros: FiltrosMonitor = {};
    const detalhes: Detalhe[] = [];

    if (disciplina !== undefined) {
      if (typeof disciplina === 'string' && ehIdValido(disciplina)) {
        filtros.disciplina = Number(disciplina);
      } else {
        detalhes.push({ campo: 'disciplina', problema: 'deve ser um inteiro entre 1 e 2147483647' });
      }
    }

    if (ativo !== undefined) {
      if (ativo === 'true' || ativo === 'false') {
        filtros.ativo = ativo === 'true';
      } else {
        detalhes.push({ campo: 'ativo', problema: 'deve ser true ou false' });
      }
    }

    if (semDisciplinas !== undefined) {
      if (semDisciplinas === 'true' || semDisciplinas === 'false') {
        filtros.semDisciplinas = semDisciplinas === 'true';
      } else {
        detalhes.push({ campo: 'semDisciplinas', problema: 'deve ser true ou false' });
      }
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const monitores = await monitorService.listarMonitores(filtros);
    res.status(200).json(monitores);
  } catch (erro) {
    next(erro);
  }
}

// GET /monitores/:id
export async function buscarMonitor(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    if (!ehIdValido(texto)) {
      throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' }]);
    }

    const monitor = await monitorService.buscarMonitor(Number(texto));
    res.status(200).json(monitor);
  } catch (erro) {
    next(erro);
  }
}

// POST /monitores
export async function criarMonitor(req: Request, res: Response, next: NextFunction) {
  try {
    const { alunoId, disciplinaIds } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!ehInteiroPositivo(alunoId)) {
      detalhes.push({ campo: 'alunoId', problema: 'obrigatório, deve ser um inteiro entre 1 e 2147483647' });
    }

    if (!Array.isArray(disciplinaIds) || disciplinaIds.length === 0 || !disciplinaIds.every(ehInteiroPositivo)) {
      detalhes.push({
        campo: 'disciplinaIds',
        problema: 'obrigatório, lista com pelo menos uma disciplina (inteiros entre 1 e 2147483647)',
      });
    } else if (new Set(disciplinaIds).size !== disciplinaIds.length) {
      detalhes.push({ campo: 'disciplinaIds', problema: 'não pode ter ids repetidos' });
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const monitor = await monitorService.criarMonitor(alunoId, disciplinaIds);
    res.status(201).location(`/monitores/${monitor!.id}`).json(monitor);
  } catch (erro) {
    next(erro);
  }
}

// PUT /monitores/:id
export async function atualizarMonitor(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    const { ativo } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!ehIdValido(texto)) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }
    if (typeof ativo !== 'boolean') {
      detalhes.push({ campo: 'ativo', problema: 'obrigatório, deve ser true ou false' });
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const monitor = await monitorService.atualizarMonitor(Number(texto), ativo);
    res.status(200).json(monitor);
  } catch (erro) {
    next(erro);
  }
}

// PUT /monitores/:id/disciplinas
export async function definirDisciplinasDoMonitor(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    const { disciplinaIds } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!ehIdValido(texto)) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }

    // lista vazia vale: deixa o monitor sem disciplinas
    if (!Array.isArray(disciplinaIds) || !disciplinaIds.every(ehInteiroPositivo)) {
      detalhes.push({
        campo: 'disciplinaIds',
        problema: 'obrigatório, lista de inteiros entre 1 e 2147483647 (pode ser vazia)',
      });
    } else if (new Set(disciplinaIds).size !== disciplinaIds.length) {
      detalhes.push({ campo: 'disciplinaIds', problema: 'não pode ter ids repetidos' });
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const monitor = await monitorService.definirDisciplinasDoMonitor(Number(texto), disciplinaIds);
    res.status(200).json(monitor);
  } catch (erro) {
    next(erro);
  }
}
