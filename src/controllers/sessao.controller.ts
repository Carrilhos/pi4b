import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as sessaoService from '../services/sessao.service';
import { FiltrosSessao, NovaSessao } from '../repositories/sessao.repository';

// Formatos aceitos: data e hora sem fuso e sem milissegundos, e só data.
const FORMATO_DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_VALIDOS = ['ABERTA', 'CANCELADA', 'CONCLUIDA'];

function ehInteiroPositivo(valor: unknown) {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0;
}

// Confere o formato com a regex e se a data existe de verdade.
// O new Date() aceita dias que não existem (30/02 vira 02/03), então convertemos a data
// e comparamos o texto de volta com o valor recebido: se mudou, a data não existe.
function ehDataValida(valor: unknown, formato: RegExp) {
  if (typeof valor !== 'string' || !formato.test(valor)) {
    return false;
  }

  // Só data (10 caracteres) ganha meia-noite. O "Z" evita que o fuso do computador mexa na conta.
  const completo = valor.length === 10 ? valor + 'T00:00:00' : valor;
  const data = new Date(completo + 'Z');
  if (isNaN(data.getTime())) {
    return false;
  }

  // toISOString() devolve YYYY-MM-DDTHH:MM:SS.sssZ; cortamos no tamanho do valor recebido.
  return data.toISOString().slice(0, valor.length) === valor;
}

// Mensagem do campo inicio/fim: formato errado ou data que não existe (ex.: 30/02, hora 25).
function problemaDeDataHora(valor: unknown) {
  if (typeof valor === 'string' && FORMATO_DATA_HORA.test(valor)) {
    return 'data ou hora inexistente';
  }
  return 'obrigatório, no formato YYYY-MM-DDTHH:MM:SS';
}

// Monta o erro 400 com todos os problemas encontrados, para devolver de uma vez.
function erroDeValidacao(detalhes: Detalhe[]) {
  return new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
}

// Lê o id que vem na URL (/sessoes/:id). Se não for um inteiro positivo, lança 400.
function lerId(valor: unknown) {
  const texto = String(valor);

  // Aceita só dígitos (barra "abc", "-1" e "1.5") e valor entre 1 e o maior INTEGER do Postgres
  const valido = /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= 2147483647;
  if (!valido) {
    throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro positivo' }]);
  }

  return Number(texto);
}

// Valida o corpo do POST e do PUT (os dois usam o mesmo formato).
// Junta todos os problemas antes de responder. Se houver algum, lança o 400;
// se estiver tudo certo, devolve os dados prontos para o service.
function validarCorpoSessao(corpo: any): NovaSessao {
  const { monitorId, disciplinaId, inicio, fim, local, vagas } = corpo;
  const detalhes: Detalhe[] = [];

  if (!ehInteiroPositivo(monitorId)) {
    detalhes.push({ campo: 'monitorId', problema: 'obrigatório, deve ser um inteiro maior que zero' });
  }
  if (!ehInteiroPositivo(disciplinaId)) {
    detalhes.push({ campo: 'disciplinaId', problema: 'obrigatório, deve ser um inteiro maior que zero' });
  }

  const inicioValido = ehDataValida(inicio, FORMATO_DATA_HORA);
  const fimValido = ehDataValida(fim, FORMATO_DATA_HORA);
  if (!inicioValido) {
    detalhes.push({ campo: 'inicio', problema: problemaDeDataHora(inicio) });
  }
  if (!fimValido) {
    detalhes.push({ campo: 'fim', problema: problemaDeDataHora(fim) });
  }
  // Como as duas datas têm exatamente o mesmo formato, comparar os textos
  // dá o mesmo resultado que comparar as datas.
  if (inicioValido && fimValido && fim <= inicio) {
    detalhes.push({ campo: 'fim', problema: 'deve ser maior que inicio' });
  }

  if (typeof local !== 'string' || local.trim() === '' || local.trim().length > 100) {
    detalhes.push({ campo: 'local', problema: 'obrigatório, texto de 1 a 100 caracteres' });
  }
  if (!ehInteiroPositivo(vagas)) {
    detalhes.push({ campo: 'vagas', problema: 'obrigatório, deve ser um inteiro maior que zero' });
  }

  if (detalhes.length > 0) {
    throw erroDeValidacao(detalhes);
  }

  return { monitorId, disciplinaId, inicio, fim, local: local.trim(), vagas };
}

// POST /sessoes
export async function criarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    // Se o corpo vier vazio, usamos um objeto vazio para que cada campo vire "obrigatório".
    const dados = validarCorpoSessao(req.body ?? {});

    // Formato ok: as regras de negócio ficam com o service.
    const sessao = await sessaoService.criarSessao(dados);

    // 201 Created + header Location apontando para o novo recurso.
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

    // Cada filtro é opcional: só validamos (e usamos) os que vieram na URL.
    // Os valores da query string sempre chegam como texto.
    if (disciplina !== undefined) {
      if (typeof disciplina === 'string' && /^\d+$/.test(disciplina) && Number(disciplina) > 0) {
        filtros.disciplina = Number(disciplina);
      } else {
        detalhes.push({ campo: 'disciplina', problema: 'deve ser um inteiro maior que zero' });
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
    // Sem resultados devolve [] com 200: uma lista vazia não é um erro.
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
// Usa a mesma validação do POST, porque o corpo tem o mesmo formato.
export async function atualizarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const dados = validarCorpoSessao(req.body ?? {});
    const sessao = await sessaoService.atualizarSessao(id, dados);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /sessoes/:id
// Não apaga a linha: o service muda o status para CANCELADA.
export async function cancelarSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const sessao = await sessaoService.cancelarSessao(id);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}

// PUT /sessoes/:id/concluir
export async function concluirSessao(req: Request, res: Response, next: NextFunction) {
  try {
    const id = lerId(req.params.id);
    const sessao = await sessaoService.concluirSessao(id);
    res.status(200).json(sessao);
  } catch (erro) {
    next(erro);
  }
}
