import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as sessaoService from '../services/sessao.service';
import { FiltrosSessao, NovaSessao } from '../repositories/sessao.repository';
import { UsuarioLogado } from '../auth';

// datas sem fuso e sem milissegundos
const FORMATO_DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_VALIDOS = ['ABERTA', 'CANCELADA', 'CONCLUIDA'];
const MAIOR_INTEGER = 2147483647; // maior valor do INTEGER no Postgres

function ehInteiroPositivo(valor: unknown) {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= MAIOR_INTEGER;
}

// id que chega como texto: só dígitos (barra "abc", "-1" e "1.5")
function ehIdValido(texto: string) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
}

// o new Date() aceita 30/02 (vira 02/03), então converte e compara com o texto original
function ehDataValida(valor: unknown, formato: RegExp) {
  if (typeof valor !== 'string' || !formato.test(valor)) {
    return false;
  }

  // o Z é pro fuso do servidor não mexer na data
  const completo = valor.length === 10 ? valor + 'T00:00:00' : valor;
  const data = new Date(completo + 'Z');
  if (isNaN(data.getTime())) {
    return false;
  }

  // O JavaScript aceita o ano 0000, mas o Postgres não.
  if (Number(valor.slice(0, 4)) < 1) {
    return false;
  }

  return data.toISOString().slice(0, valor.length) === valor;
}

function problemaDeDataHora(valor: unknown) {
  if (typeof valor === 'string' && FORMATO_DATA_HORA.test(valor)) {
    return 'data ou hora inexistente';
  }
  return 'obrigatório, no formato YYYY-MM-DDTHH:MM:SS';
}

function erroDeValidacao(detalhes: Detalhe[]) {
  return new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
}

function lerId(valor: unknown) {
  const texto = String(valor);
  if (!ehIdValido(texto)) {
    throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' }]);
  }

  return Number(texto);
}

// usada no POST e no PUT, que têm o mesmo corpo
function validarCorpoSessao(corpo: any, usuario: UsuarioLogado): NovaSessao {
  const { disciplinaId, inicio, fim, local, vagas } = corpo;
  const detalhes: Detalhe[] = [];

  // o MONITOR pode deixar o monitorId de fora: aí vale o monitor logado (o ADMIN precisa informar)
  let monitorId = corpo.monitorId;
  if (monitorId === undefined && usuario.papel === 'MONITOR') {
    monitorId = usuario.monitorId;
  }

  if (!ehInteiroPositivo(monitorId)) {
    detalhes.push({ campo: 'monitorId', problema: 'obrigatório, deve ser um inteiro entre 1 e 2147483647' });
  }
  if (!ehInteiroPositivo(disciplinaId)) {
    detalhes.push({ campo: 'disciplinaId', problema: 'obrigatório, deve ser um inteiro entre 1 e 2147483647' });
  }

  const inicioValido = ehDataValida(inicio, FORMATO_DATA_HORA);
  const fimValido = ehDataValida(fim, FORMATO_DATA_HORA);
  if (!inicioValido) {
    detalhes.push({ campo: 'inicio', problema: problemaDeDataHora(inicio) });
  }
  if (!fimValido) {
    detalhes.push({ campo: 'fim', problema: problemaDeDataHora(fim) });
  }
  // as duas têm o mesmo formato, então dá pra comparar como texto
  if (inicioValido && fimValido && fim <= inicio) {
    detalhes.push({ campo: 'fim', problema: 'deve ser maior que inicio' });
  }

  if (typeof local !== 'string' || local.trim() === '' || local.trim().length > 100) {
    detalhes.push({ campo: 'local', problema: 'obrigatório, texto de 1 a 100 caracteres' });
  }
  if (!ehInteiroPositivo(vagas)) {
    detalhes.push({ campo: 'vagas', problema: 'obrigatório, deve ser um inteiro entre 1 e 2147483647' });
  }

  if (detalhes.length > 0) {
    throw erroDeValidacao(detalhes);
  }

  return { monitorId, disciplinaId, inicio, fim, local: local.trim(), vagas };
}

// POST /sessoes
export async function criarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    // req.usuario foi preenchido pelo exigirLogin da rota
    const dados = validarCorpoSessao(req.body ?? {}, req.usuario!);
    const sessao = await sessaoService.criarSessao(dados, req.usuario!);
    res.status(201).location(`/sessoes/${sessao.id}`).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// GET /sessoes
export async function listarSessoes(req: Request, res: Response, next: NextFunction) {
  try {
    const { disciplina, status, data } = req.query;
    const filtros: FiltrosSessao = {};
    const detalhes: Detalhe[] = [];

    // filtros opcionais, chegam como texto
    if (disciplina !== undefined) {
      if (typeof disciplina === 'string' && ehIdValido(disciplina)) {
        filtros.disciplina = Number(disciplina);
      } else {
        detalhes.push({ campo: 'disciplina', problema: 'deve ser um inteiro entre 1 e 2147483647' });
      }
    }

    if (status !== undefined) {
      if (typeof status === 'string' && STATUS_VALIDOS.includes(status)) {
        filtros.status = status;
      } else {
        detalhes.push({ campo: 'status', problema: 'deve ser ABERTA, CANCELADA ou CONCLUIDA' });
      }
    }

    if (data !== undefined) {
      if (ehDataValida(data, FORMATO_DATA)) {
        filtros.data = data as string;
      } else {
        detalhes.push({ campo: 'data', problema: 'deve ser uma data existente, no formato YYYY-MM-DD' });
      }
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const sessoes = await sessaoService.listarSessoes(filtros);
    res.status(200).json(sessoes);
  } catch (erro) {
    next(erro);
  }
}

// GET /sessoes/:id
export async function buscarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const sessao = await sessaoService.buscarSessao(id);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// PUT /sessoes/:id
export async function atualizarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const dados = validarCorpoSessao(req.body ?? {}, req.usuario!);
    const sessao = await sessaoService.atualizarSessao(id, dados, req.usuario!);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /sessoes/:id
export async function cancelarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const sessao = await sessaoService.cancelarSessao(id, req.usuario!);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// PUT /sessoes/:id/concluir
export async function concluirSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const sessao = await sessaoService.concluirSessao(id, req.usuario!);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}