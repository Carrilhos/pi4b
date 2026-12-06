import { Request, Response, NextFunction } from 'express';
import { ErroNegocio, Detalhe } from '../erros';
import * as alunoService from '../services/aluno.service';

const MAIOR_INTEGER = 2147483647;

// limites dos textos do cadastro; 254 é o maior e-mail possível e 200 é o mesmo limite de senha do login
const MAX_NOME = 100;
const MAX_EMAIL = 254;
const MAX_MATRICULA = 20;
const MAX_CURSO = 100;
const MIN_SENHA = 6;
const MAX_SENHA = 200;

// formato simples: algo@algo.algo, sem espaços (quem confere se o e-mail existe é quem recebe)
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

// POST /alunos
export async function criarAluno(req: Request, res: Response, next: NextFunction) {
  try {
    const { nome, email, matricula, curso, senha, monitor } = req.body ?? {};
    const detalhes: Detalhe[] = [];

    if (!ehTextoValido(nome, MAX_NOME)) {
      detalhes.push({ campo: 'nome', problema: `obrigatório, texto de 1 a ${MAX_NOME} caracteres` });
    }

    if (!ehTextoValido(email, MAX_EMAIL)) {
      detalhes.push({ campo: 'email', problema: `obrigatório, texto de 1 a ${MAX_EMAIL} caracteres` });
    } else if (!FORMATO_EMAIL.test(email.trim())) {
      detalhes.push({ campo: 'email', problema: 'deve ser um e-mail válido, como nome@exemplo.edu.br' });
    }

    if (!ehTextoValido(matricula, MAX_MATRICULA)) {
      detalhes.push({ campo: 'matricula', problema: `obrigatório, texto de 1 a ${MAX_MATRICULA} caracteres` });
    }

    if (!ehTextoValido(curso, MAX_CURSO)) {
      detalhes.push({ campo: 'curso', problema: `obrigatório, texto de 1 a ${MAX_CURSO} caracteres` });
    }

    // a senha vai do jeito que veio (sem trim), como no login
    if (typeof senha !== 'string' || senha.length < MIN_SENHA || senha.length > MAX_SENHA) {
      detalhes.push({ campo: 'senha', problema: `obrigatório, texto de ${MIN_SENHA} a ${MAX_SENHA} caracteres` });
    }

    // opcional: sem ele, o cadastro é só de aluno
    if (monitor !== undefined && typeof monitor !== 'boolean') {
      detalhes.push({ campo: 'monitor', problema: 'deve ser true ou false' });
    }

    if (detalhes.length > 0) {
      throw erroDeValidacao(detalhes);
    }

    // espaços em volta são ignorados; o e-mail é guardado em minúsculas (o login não diferencia maiúsculas)
    const aluno = await alunoService.criarAluno({
      nome: nome.trim(),
      email: email.trim().toLowerCase(),
      matricula: matricula.trim(),
      curso: curso.trim(),
      senha,
      monitor: monitor === true,
    });
    // sem header Location: não existe GET /alunos/{id}
    res.status(201).json(aluno);
  } catch (erro) {
    next(erro);
  }
}

// POST /alunos/:id/monitor
export async function tornarMonitor(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    if (!ehIdValido(texto)) {
      throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' }]);
    }

    const monitor = await alunoService.tornarMonitor(Number(texto));
    res.status(201).location(`/monitores/${monitor!.id}`).json(monitor);
  } catch (erro) {
    next(erro);
  }
}

// DELETE /alunos/:id/monitor
export async function voltarASerAluno(req: Request, res: Response, next: NextFunction) {
  try {
    const texto = String(req.params.id);
    if (!ehIdValido(texto)) {
      throw erroDeValidacao([{ campo: 'id', problema: 'deve ser um inteiro entre 1 e 2147483647' }]);
    }

    const aluno = await alunoService.voltarASerAluno(Number(texto));
    res.status(200).json(aluno);
  } catch (erro) {
    next(erro);
  }
}
