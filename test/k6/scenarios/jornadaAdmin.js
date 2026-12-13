import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { BASE_URL, THINK_TIME } from '../config/env.js';
import { massaNotas } from '../data/loaders.js';
import { buildHeaders } from '../helpers/auth.js';
import { gerarAlunoUnico } from '../helpers/generators.js';
import {
  taxaSucessoJornadaAdmin,
  tempoCadastroAluno,
  tempoLancamentoNota,
  tempoMatriculaAluno,
  totalAlunosCadastrados,
} from '../helpers/metrics.js';

/**
 * Cenário de Modelo Fechado (ramping-vus):
 * Simula a jornada completa do administrador com Think Time (sleep):
 * 1. Cadastra um aluno com e-mail e matrícula gerados dinamicamente;
 * 2. Reaproveita o alunoId retornado e a disciplinaId do setup() para matricular o aluno;
 * 3. Lança uma nota usando massa externa carregada via SharedArray;
 * 4. Consulta o aluno cadastrado para confirmar persistência.
 */
export function jornadaAdmin(data) {
  const headers = buildHeaders(data.adminToken);
  let sucessoFluxo = false;

  group('Jornada Administrativa (Modelo Fechado)', () => {
    // 1) Cadastro de aluno com dados dinâmicos únicos (evita 409)
    const novoAluno = gerarAlunoUnico(__VU, __ITER);
    const resCadastro = http.post(`${BASE_URL}/api/admin/alunos`, JSON.stringify(novoAluno), {
      headers,
      tags: { endpoint: 'admin_criar_aluno' },
    });

    tempoCadastroAluno.add(resCadastro.timings.duration);

    const alunoCriado = resCadastro.status === 201 ? resCadastro.json() : null;
    const cadastroOk = check(resCadastro, {
      'cadastro aluno: status é 201': (r) => r.status === 201,
      'cadastro aluno: retornou id': () => Boolean(alunoCriado && alunoCriado.id),
      'cadastro aluno: e-mail corresponde': () =>
        Boolean(alunoCriado && alunoCriado.email === novoAluno.email),
    });

    if (!cadastroOk || !alunoCriado) {
      taxaSucessoJornadaAdmin.add(false);
      return;
    }

    totalAlunosCadastrados.add(1);

    // Think time simulando pausa do usuário entre cadastrar e matricular
    sleep(THINK_TIME);

    // 2) Matrícula reaproveitando alunoCriado.id e data.disciplinaId (do setup)
    const resMatricula = http.post(
      `${BASE_URL}/api/admin/disciplinas/${data.disciplinaId}/matriculas`,
      JSON.stringify({ alunoId: alunoCriado.id }),
      {
        headers,
        tags: { endpoint: 'admin_matricular_aluno' },
      }
    );

    tempoMatriculaAluno.add(resMatricula.timings.duration);

    const matriculaOk = check(resMatricula, {
      'matrícula: status é 201': (r) => r.status === 201,
      'matrícula: vinculou alunoId correto': (r) =>
        r.status === 201 && r.json('alunoId') === alunoCriado.id,
    });

    if (!matriculaOk) {
      taxaSucessoJornadaAdmin.add(false);
      return;
    }

    sleep(THINK_TIME * 0.5);

    // 3) Lançamento de nota (Data-Driven via SharedArray massaNotas)
    const modeloNota = massaNotas[(__VU + __ITER) % massaNotas.length];
    const resNota = http.post(
      `${BASE_URL}/api/admin/notas`,
      JSON.stringify({
        alunoId: alunoCriado.id,
        disciplinaId: data.disciplinaId,
        valor: modeloNota.valor,
        tipo: modeloNota.tipo,
        descricao: modeloNota.descricao,
      }),
      {
        headers,
        tags: { endpoint: 'admin_lancar_nota' },
      }
    );

    tempoLancamentoNota.add(resNota.timings.duration);

    const notaOk = check(resNota, {
      'lançamento nota: status é 201': (r) => r.status === 201,
      'lançamento nota: valor confere': (r) =>
        r.status === 201 && r.json('valor') === modeloNota.valor,
    });

    sleep(THINK_TIME * 0.5);

    // 4) Consulta do aluno recém-cadastrado
    const resConsulta = http.get(`${BASE_URL}/api/admin/alunos/${alunoCriado.id}`, {
      headers,
      tags: { endpoint: 'admin_buscar_aluno' },
    });

    const consultaOk = check(resConsulta, {
      'consulta aluno: status é 200': (r) => r.status === 200,
      'consulta aluno: id confere': (r) => r.status === 200 && r.json('id') === alunoCriado.id,
    });

    sucessoFluxo = cadastroOk && matriculaOk && notaOk && consultaOk;
  });

  taxaSucessoJornadaAdmin.add(sucessoFluxo);
}

