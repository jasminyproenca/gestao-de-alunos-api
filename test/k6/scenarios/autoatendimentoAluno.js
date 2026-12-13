import http from 'k6/http';
import { check, group } from 'k6';
import { BASE_URL } from '../config/env.js';
import { massaTrabalhos } from '../data/loaders.js';
import { buildHeaders } from '../helpers/auth.js';
import {
  taxaSucessoAutoatendimento,
  tempoRegistroTrabalho,
  totalTrabalhosRegistrados,
} from '../helpers/metrics.js';

/**
 * Cenário de Modelo Aberto (ramping-arrival-rate):
 * Controla a carga por throughput (iterações por segundo) simulando alunos autenticados:
 * 1. Consulta suas disciplinas matriculadas;
 * 2. Consulta suas notas;
 * 3. Registra um trabalho usando a massa externa (SharedArray massaTrabalhos)
 *    e reaproveitando o token JWT obtido no setup().
 */
export function autoatendimentoAluno(data) {
  const alunos = data.alunosAutenticados;
  const aluno = alunos[(__VU + __ITER) % alunos.length];
  const trabalhoBase = massaTrabalhos[(__VU * 7 + __ITER) % massaTrabalhos.length];
  const headers = buildHeaders(aluno.token);

  let sucessoFluxo = false;

  group('Autoatendimento do Aluno (Modelo Aberto)', () => {
    // 1) Consultar disciplinas do aluno
    const resDisciplinas = http.get(`${BASE_URL}/api/alunos/${aluno.id}/disciplinas`, {
      headers,
      tags: { endpoint: 'aluno_listar_disciplinas' },
    });

    const disciplinasOk = check(resDisciplinas, {
      'aluno disciplinas: status é 200': (r) => r.status === 200,
      'aluno disciplinas: retornou lista não vazia': (r) =>
        r.status === 200 && Array.isArray(r.json()) && r.json().length > 0,
    });

    // 2) Consultar notas do aluno
    const resNotas = http.get(`${BASE_URL}/api/alunos/${aluno.id}/notas`, {
      headers,
      tags: { endpoint: 'aluno_listar_notas' },
    });

    const notasOk = check(resNotas, {
      'aluno notas: status é 200': (r) => r.status === 200,
      'aluno notas: retornou array': (r) => r.status === 200 && Array.isArray(r.json()),
    });

    // 3) Registrar entrega de trabalho (Data-Driven via SharedArray massaTrabalhos)
    const payloadTrabalho = JSON.stringify({
      disciplinaId: aluno.disciplinaId,
      titulo: `${trabalhoBase.titulo} [VU${__VU}-IT${__ITER}]`,
      descricao: trabalhoBase.descricao,
    });

    const resTrabalho = http.post(`${BASE_URL}/api/alunos/${aluno.id}/trabalhos`, payloadTrabalho, {
      headers,
      tags: { endpoint: 'aluno_registrar_trabalho' },
    });

    tempoRegistroTrabalho.add(resTrabalho.timings.duration);

    const trabalhoOk = check(resTrabalho, {
      'registro trabalho: status é 201': (r) => r.status === 201,
      'registro trabalho: status inicial é entregue': (r) =>
        r.status === 201 && r.json('status') === 'entregue',
    });

    if (trabalhoOk) {
      totalTrabalhosRegistrados.add(1);
    }

    sucessoFluxo = disciplinasOk && notasOk && trabalhoOk;
  });

  taxaSucessoAutoatendimento.add(sucessoFluxo);
}

