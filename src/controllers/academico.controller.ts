import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as academicoService from '../services/academico.service';

const MAIOR_INTEGER = 2147483647;

// limites dos textos da disciplina (os códigos de hoje são como "ADS101")
const MAX_CODIGO = 20;
const MAX_NOME = 100;

// código: letras sem acento e números, com hífen só entre eles ("ADS-101" sim; "-", "ADS-" e "ADS--101" não)
// conferido como veio e depois de passar para maiúsculas
const FORMATO_DIGITADO = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;
const FORMATO_CODIGO = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;

function erroDeValidacao(detalhes: Detalhe[]) {
  return new ErroNegocio(400, 'REQUISICAO_INVALIDA', 'Dados inválidos na requisição.', detalhes);
}

function ehIdValido(texto: string) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= MAIOR_INTEGER;
}

// texto obrigatório: não pode ser vazio nem só espaços, e o limite vale depois de tirar os espaços em volta
function ehTextoValido(valor: unknown, maximo: number) {
  return typeof valor === 'string' && valor.trim().length > 0 && valor.trim().length <= maximo;
}

// corpo do POST e do PUT: { codigo, nome }
// junta os problemas em detalhes e devolve os dados limpos (código em maiúsculas, sem espaços em volta)
function lerDisciplina(corpo: unknown, detalhes: Detalhe[]) {
  const { codigo, nome } = (corpo ?? {}) as { codigo?: unknown; nome?: unknown };

  // o formato é conferido no que veio (só ASCII: "ß" e "ﬁ" não viram "SS" e "FI" sem aviso) e de novo em maiúsculas;
  // o limite vale para o código já em maiúsculas, que é o que fica guardado
  const codigoDigitado = typeof codigo === 'string' ? codigo.trim() : '';
  const codigoLimpo = codigoDigitado.toUpperCase();
  if (
    !FORMATO_DIGITADO.test(codigoDigitado) ||
    !FORMATO_CODIGO.test(codigoLimpo) ||
    !ehTextoValido(codigoLimpo, MAX_CODIGO)
  ) {
    detalhes.push({
      campo: 'codigo',
      problema: `obrigatório, de 1 a ${MAX_CODIGO} caracteres: letras sem acento e números, com hífen só entre eles`,
    });
  }

  if (!ehTextoValido(nome, MAX_NOME)) {
    detalhes.push({ campo: 'nome', problema: `obrigatório, texto de 1 a ${MAX_NOME} caracteres` });
  }

  return { codigo: codigoLimpo, nome: typeof nome === 'string' ? nome.trim() : '' };
}

// GET /disciplinas
export async function listarDisciplinas(req: Request, res: Response, next: NextFunction) {
  try {
    const disciplinas = await academicoService.listarDisciplinas();
    res.status(200).json(disciplinas);
  } catch (erro) {
    next(erro);
  }
}

// POST /disciplinas
export async function criarDisciplina(req: Request, res: Response, next: NextFunction) {
  try {
    const detalhes: Detalhe[] = [];
    const { codigo, nome } = lerDisciplina(req.body, detalhes);
    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const disciplina = await academicoService.criarDisciplina(codigo, nome);
    // sem header Location: não existe GET /disciplinas/{id}
    res.status(201).json(disciplina);
  } catch (erro) {
    next(erro);
  }
}

// PUT /disciplinas/:id
export async function atualizarDisciplina(req: Request, res: Response, next: NextFunction) {
  try {
    // id e corpo conferidos juntos: o 400 lista todos os problemas
    const texto = String(req.params.id);
    const detalhes: Detalhe[] = [];
    if (!ehIdValido(texto)) {
      detalhes.push({ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' });
    }
    const { codigo, nome } = lerDisciplina(req.body, detalhes);
    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    const disciplina = await academicoService.atualizarDisciplina(Number(texto), codigo, nome);
    res.status(200).json(disciplina);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /disciplinas/:id
export async function removerDisciplina(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    if (!ehIdValido(texto)) {
      throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' }]);
    }

    const disciplina = await academicoService.removerDisciplina(Number(texto));
    // devolve a disciplina apagada, como os outros DELETE devolvem o recurso
    res.status(200).json(disciplina);
  } catch (erro) {
    next(erro);
  }
}

// GET /alunos
export async function listarAlunos(req: Request, res: Response, next: NextFunction) {
  try {
    const alunos = await academicoService.listarAlunos();
    res.status(200).json(alunos);
  } catch (erro) {
    next(erro);
  }
}
