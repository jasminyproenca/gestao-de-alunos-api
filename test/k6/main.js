import http from 'k6/http';
import { check } from 'k6';
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE_URL } from './config/env.js';
import { options } from './config/options.js';
import { alunosSeed } from './data/loaders.js';
import { autenticar, buildHeaders } from './helpers/auth.js';
import { gerarDisciplinaUnica } from './helpers/generators.js';
import { autoatendimentoAluno } from './scenarios/autoatendimentoAluno.js';
import { jornadaAdmin } from './scenarios/jornadaAdmin.js';

export { options, jornadaAdmin, autoatendimentoAluno };

/**
 * Função setup() executada uma única vez antes da aplicação de carga:
 * 1. Autentica o administrador e obtém o token JWT;
 * 2. Cria uma disciplina exclusiva para a execução atual (com código único);
 * 3. Autentica os alunos carregados do arquivo JSON via SharedArray.
 * Os dados retornados são compartilhados com todos os VUs nos cenários.
 */
export function setup() {
  const { token: adminToken } = autenticar(ADMIN_EMAIL, ADMIN_PASSWORD, 'setup_login_admin');
  if (!adminToken) {
    throw new Error(
      `Falha ao autenticar admin em ${BASE_URL}/api/auth/login. Verifique se a API está rodando.`
    );
  }

  const novaDisciplina = gerarDisciplinaUnica();
  const resDisciplina = http.post(
    `${BASE_URL}/api/admin/disciplinas`,
    JSON.stringify(novaDisciplina),
    {
      headers: buildHeaders(adminToken),
      tags: { endpoint: 'setup_criar_disciplina' },
    }
  );

  const disciplinaCriada = resDisciplina.status === 201 ? resDisciplina.json() : null;
  const disciplinaOk = check(resDisciplina, {
    'setup disciplina: status é 201': (r) => r.status === 201,
    'setup disciplina: retornou id': () => Boolean(disciplinaCriada && disciplinaCriada.id),
  });

  if (!disciplinaOk || !disciplinaCriada) {
    throw new Error(
      `Falha ao criar disciplina no setup(). Status recebido: ${resDisciplina.status}`
    );
  }

  const alunosAutenticados = alunosSeed.map((aluno) => {
    const { token } = autenticar(aluno.email, aluno.senha, 'setup_login_aluno');
    if (!token) {
      throw new Error(`Falha ao autenticar aluno "${aluno.email}" no setup().`);
    }
    return {
      id: aluno.id,
      nome: aluno.nome,
      disciplinaId: aluno.disciplinaId,
      token,
    };
  });

  return {
    adminToken,
    disciplinaId: disciplinaCriada.id,
    alunosAutenticados,
  };
}

